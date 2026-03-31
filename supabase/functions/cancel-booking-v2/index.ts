import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        const authHeader = req.headers.get('Authorization');
        if (!authHeader) {
            return new Response(JSON.stringify({ error: 'Unauthorized' }), {
                status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        const supabase = createClient(
            Deno.env.get('SUPABASE_URL')!,
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
        );

        const token = authHeader.replace('Bearer ', '');
        const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
        if (authErr || !user) {
            return new Response(JSON.stringify({ error: 'Unauthorized' }), {
                status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        const { booking_id, reason } = await req.json();

        // Fetch booking WITH ride + city names for the notification message
        const { data: booking } = await supabase
            .from('bookings')
            .select(`
                id, passenger_id, status, ride_id, seats_booked,
                ride:rides(
                    id, driver_id,
                    from_city:cities!rides_from_city_id_fkey(name),
                    to_city:cities!rides_to_city_id_fkey(name)
                )
            `)
            .eq('id', booking_id)
            .single();

        if (!booking || booking.passenger_id !== user.id) {
            return new Response(JSON.stringify({ error: 'Booking not found or unauthorized' }), {
                status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        if (['cancelled_by_passenger', 'cancelled_by_driver', 'expired', 'rejected'].includes(booking.status)) {
            return new Response(JSON.stringify({ error: 'Booking is already cancelled' }), {
                status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        const ride = booking.ride as any;
        const routeName = `${ride?.from_city?.name || '?'} → ${ride?.to_city?.name || '?'}`;

        // Cancel the booking
        await supabase.from('bookings').update({
            status: 'cancelled_by_passenger',
            cancelled_reason: reason || 'Cancelled by passenger',
            updated_at: new Date().toISOString(),
        }).eq('id', booking_id);

        // Restore seats if booking was confirmed
        if (booking.status === 'confirmed') {
            const { data: rideData } = await supabase
                .from('rides')
                .select('seats_available')
                .eq('id', booking.ride_id)
                .single();
            if (rideData) {
                await supabase.from('rides').update({
                    seats_available: rideData.seats_available + booking.seats_booked,
                    status: 'active',
                }).eq('id', booking.ride_id);
            }
        }

        // Apply rating penalty: 0.1 reduction for cancellation
        const { data: passengerProfile } = await supabase.from('profiles').select('rating, full_name').eq('id', user.id).single();
        const currentRating = Number(passengerProfile?.rating) || 5.0;
        const newRating = Math.max(1.0, currentRating - 0.1);
        await supabase.from('profiles').update({ rating: newRating }).eq('id', user.id);

        // ── NOTIFY THE DRIVER ──
        if (ride?.driver_id) {
            const passengerName = passengerProfile?.full_name || 'A passenger';
            await supabase.from('notifications').insert({
                user_id: ride.driver_id,
                type: 'booking_cancelled',
                title: '❌ Booking Cancelled',
                body: `${passengerName} cancelled their booking for ${routeName}. ${booking.status === 'confirmed' ? 'Seats have been restored.' : ''}`,
                booking_id: booking_id,
                ride_id: booking.ride_id,
            });
        }

        return new Response(JSON.stringify({
            success: true,
            message: 'Booking cancelled. Your rating has been reduced by 0.1.',
            new_rating: newRating,
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    } catch (err) {
        console.error('cancel-booking error:', err);
        return new Response(JSON.stringify({ error: 'Internal server error' }), {
            status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
