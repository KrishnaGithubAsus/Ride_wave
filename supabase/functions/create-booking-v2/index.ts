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

        const { ride_id, seats_booked } = await req.json();
        if (!ride_id || !seats_booked || seats_booked < 1) {
            return new Response(JSON.stringify({ error: 'Missing ride_id or seats_booked' }), {
                status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // Fetch ride
        const { data: ride } = await supabase
            .from('rides')
            .select('id, driver_id, seats_available, status, departure_time, booking_deadline')
            .eq('id', ride_id)
            .single();

        if (!ride) return new Response(JSON.stringify({ error: 'Ride not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        if (ride.driver_id === user.id) return new Response(JSON.stringify({ error: "You can't book your own ride" }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        if (ride.status !== 'active') return new Response(JSON.stringify({ error: 'Ride is not accepting bookings' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        if (ride.seats_available < seats_booked) return new Response(JSON.stringify({ error: 'Not enough seats available' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

        // Check departure hasn't already passed
        if (new Date(ride.departure_time) < new Date()) {
            return new Response(JSON.stringify({ error: 'Ride has already departed' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }

        // Check booking deadline has not passed
        if (ride.booking_deadline && new Date(ride.booking_deadline) < new Date()) {
            return new Response(JSON.stringify({ error: 'Booking deadline has passed (15 min before departure)' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }

        // Check if passenger already has a booking for this ride
        const { data: existing } = await supabase
            .from('bookings')
            .select('id, status')
            .eq('ride_id', ride_id)
            .eq('passenger_id', user.id)
            .not('status', 'in', '("cancelled_by_passenger","cancelled_by_driver","rejected","expired")')
            .maybeSingle();

        if (existing) return new Response(JSON.stringify({ error: 'You already have a booking for this ride' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

        // Create booking with status 'pending' — publisher must accept
        const { data: booking, error: insertErr } = await supabase
            .from('bookings')
            .insert({
                ride_id,
                passenger_id: user.id,
                seats_booked,
                status: 'pending',
                booked_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            })
            .select()
            .single();

        if (insertErr) {
            return new Response(JSON.stringify({ error: 'Failed to create booking: ' + insertErr.message }), {
                status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        return new Response(JSON.stringify({
            booking,
            message: 'Booking request sent! Awaiting driver confirmation.',
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    } catch (err) {
        console.error('create-booking error:', err);
        return new Response(JSON.stringify({ error: 'Internal server error' }), {
            status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
