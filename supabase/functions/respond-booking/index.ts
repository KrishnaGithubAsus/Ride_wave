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

        // Verify caller's JWT
        const token = authHeader.replace('Bearer ', '');
        const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
        if (authErr || !user) {
            return new Response(JSON.stringify({ error: 'Unauthorized' }), {
                status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        const { booking_id, action } = await req.json();
        if (!booking_id || !['accept', 'reject', 'cancel'].includes(action)) {
            return new Response(JSON.stringify({ error: 'Missing booking_id or invalid action (accept/reject/cancel)' }), {
                status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // Fetch booking with ride info AND city names for notifications
        const { data: booking, error: bErr } = await supabase
            .from('bookings')
            .select(`
                id, ride_id, passenger_id, seats_booked, status,
                ride:rides(
                    id, driver_id, seats_available, booking_deadline,
                    from_city:cities!rides_from_city_id_fkey(name),
                    to_city:cities!rides_to_city_id_fkey(name)
                )
            `)
            .eq('id', booking_id)
            .single();

        if (bErr || !booking) {
            return new Response(JSON.stringify({ error: 'Booking not found' }), {
                status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        const ride = booking.ride as any;
        const routeName = `${ride?.from_city?.name || '?'} → ${ride?.to_city?.name || '?'}`;

        // Only the ride's driver can respond
        if (ride.driver_id !== user.id) {
            return new Response(JSON.stringify({ error: 'Only the driver can accept, reject, or cancel bookings' }), {
                status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // ─── DRIVER CANCEL (cancels a confirmed booking) ───
        if (action === 'cancel') {
            if (booking.status !== 'confirmed') {
                return new Response(JSON.stringify({ error: `Can only cancel confirmed bookings. This booking is '${booking.status}'` }), {
                    status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                });
            }

            // Update booking status
            await supabase.from('bookings').update({
                status: 'cancelled_by_driver',
                cancelled_reason: 'Cancelled by driver',
                updated_at: new Date().toISOString(),
            }).eq('id', booking_id);

            // Restore seats
            await supabase.from('rides').update({
                seats_available: ride.seats_available + booking.seats_booked,
                status: 'active',
            }).eq('id', booking.ride_id);

            // Rating penalty for driver
            const { data: driverProfile } = await supabase.from('profiles').select('rating, full_name').eq('id', user.id).single();
            const driverRating = Math.max(1.0, (Number(driverProfile?.rating) || 5.0) - 0.2);
            await supabase.from('profiles').update({ rating: driverRating }).eq('id', user.id);

            // Notify passenger
            const driverName = driverProfile?.full_name || 'The driver';
            await supabase.from('notifications').insert({
                user_id: booking.passenger_id,
                type: 'booking_cancelled_by_driver',
                title: '🚫 Ride Cancelled by Driver',
                body: `${driverName} cancelled your confirmed booking for ${routeName}. Your seats have been freed.`,
                booking_id: booking_id,
                ride_id: booking.ride_id,
            });

            return new Response(JSON.stringify({
                success: true,
                status: 'cancelled_by_driver',
                message: 'Booking cancelled. Your rating has been reduced by 0.2.',
                new_rating: driverRating,
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }

        // ─── ACCEPT / REJECT (must be pending) ───
        if (booking.status !== 'pending') {
            return new Response(JSON.stringify({ error: `Booking is already '${booking.status}'` }), {
                status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // Check if the deadline has already passed
        if (ride.booking_deadline && new Date(ride.booking_deadline) < new Date()) {
            await supabase.from('bookings').update({ status: 'expired', updated_at: new Date().toISOString() }).eq('id', booking_id);
            const { data: pub } = await supabase.from('profiles').select('rating').eq('id', user.id).single();
            const newRating = Math.max(1.0, (Number(pub?.rating) || 5.0) - 0.1);
            await supabase.from('profiles').update({ rating: newRating }).eq('id', user.id);
            return new Response(JSON.stringify({ error: 'Deadline passed. Booking has been auto-expired and your rating was reduced by 0.1.' }), {
                status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        if (action === 'accept') {
            if (ride.seats_available < booking.seats_booked) {
                return new Response(JSON.stringify({ error: 'Not enough seats available' }), {
                    status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                });
            }
            await supabase.from('bookings').update({ status: 'confirmed', updated_at: new Date().toISOString() }).eq('id', booking_id);
            const newSeats = ride.seats_available - booking.seats_booked;
            await supabase.from('rides').update({
                seats_available: newSeats,
                ...(newSeats === 0 ? { status: 'full' } : {}),
            }).eq('id', booking.ride_id);

            // Notify passenger of acceptance
            const { data: driverProfile } = await supabase.from('profiles').select('full_name').eq('id', user.id).single();
            await supabase.from('notifications').insert({
                user_id: booking.passenger_id,
                type: 'booking_accepted',
                title: '✅ Booking Accepted!',
                body: `${driverProfile?.full_name || 'The driver'} accepted your booking for ${routeName}.`,
                booking_id: booking_id,
                ride_id: booking.ride_id,
            });

            return new Response(JSON.stringify({ success: true, status: 'confirmed', message: 'Booking accepted!' }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        } else {
            // Reject — apply 0.1 rating penalty to publisher
            const { data: pub } = await supabase.from('profiles').select('rating, full_name').eq('id', user.id).single();
            const newRating = Math.max(1.0, (Number(pub?.rating) || 5.0) - 0.1);
            await supabase.from('profiles').update({ rating: newRating }).eq('id', user.id);
            await supabase.from('bookings').update({ status: 'rejected', updated_at: new Date().toISOString() }).eq('id', booking_id);

            // Notify passenger of rejection
            await supabase.from('notifications').insert({
                user_id: booking.passenger_id,
                type: 'booking_rejected',
                title: '🚫 Booking Rejected',
                body: `${pub?.full_name || 'The driver'} declined your booking for ${routeName}.`,
                booking_id: booking_id,
                ride_id: booking.ride_id,
            });

            return new Response(JSON.stringify({ success: true, status: 'rejected', message: 'Booking rejected. Your rating has been reduced by 0.1.', new_rating: newRating }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }
    } catch (err) {
        console.error('respond-booking error:', err);
        return new Response(JSON.stringify({ error: 'Internal server error' }), {
            status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
