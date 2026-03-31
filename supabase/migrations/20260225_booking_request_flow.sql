-- =============================================================
-- DB Migration: booking_request_flow
-- Run this in Supabase Dashboard > SQL Editor
-- https://supabase.com/dashboard/project/ryqaaqpkbmfpkxehttrr/sql/new
-- =============================================================

-- 1. Change default booking status to 'pending' (publisher must accept)
ALTER TABLE bookings 
    ALTER COLUMN status SET DEFAULT 'pending';

-- 2. Add booking_deadline column to rides (15 min before departure)
ALTER TABLE rides
    ADD COLUMN IF NOT EXISTS booking_deadline timestamptz;

-- 3. Backfill existing rides
UPDATE rides SET booking_deadline = departure_time - interval '15 minutes';

-- 4. Trigger: keep booking_deadline synced if departure_time changes
CREATE OR REPLACE FUNCTION sync_booking_deadline()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.booking_deadline := NEW.departure_time - interval '15 minutes';
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_booking_deadline ON rides;
CREATE TRIGGER trg_sync_booking_deadline
BEFORE INSERT OR UPDATE OF departure_time ON rides
FOR EACH ROW EXECUTE FUNCTION sync_booking_deadline();

-- 5. Trigger: restore seats when a booking is cancelled/rejected/expired
CREATE OR REPLACE FUNCTION restore_seats_on_cancel()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.status IN ('cancelled_by_passenger', 'cancelled_by_driver', 'expired', 'rejected')
       AND OLD.status NOT IN ('cancelled_by_passenger', 'cancelled_by_driver', 'expired', 'rejected') THEN
        UPDATE rides 
        SET seats_available = seats_available + NEW.seats_booked,
            status = CASE WHEN status = 'full' THEN 'active' ELSE status END
        WHERE id = NEW.ride_id;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restore_seats ON bookings;
CREATE TRIGGER trg_restore_seats
AFTER UPDATE ON bookings
FOR EACH ROW EXECUTE FUNCTION restore_seats_on_cancel();

-- 6. Function to auto-expire pending bookings past deadline (call via cron or manually)
CREATE OR REPLACE FUNCTION expire_pending_bookings()
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
    expired_driver_ids uuid[];
BEGIN
    -- Collect driver IDs who missed the response deadline
    SELECT ARRAY_AGG(DISTINCT r.driver_id)
    INTO expired_driver_ids
    FROM bookings b
    JOIN rides r ON b.ride_id = r.id
    WHERE b.status = 'pending'
      AND r.booking_deadline < NOW();

    -- Expire the bookings
    UPDATE bookings
    SET status = 'expired', updated_at = NOW()
    WHERE status = 'pending'
      AND ride_id IN (SELECT id FROM rides WHERE booking_deadline < NOW());

    -- Penalize publishers who missed the deadline (0.1 rating reduction)
    IF expired_driver_ids IS NOT NULL THEN
        UPDATE profiles
        SET rating = GREATEST(1.0, COALESCE(rating, 5.0) - 0.1)
        WHERE id = ANY(expired_driver_ids);
    END IF;
END;
$$;

-- Optional: set up a pg_cron job to run expire_pending_bookings every 5 minutes
-- Requires pg_cron extension enabled in Supabase Dashboard > Extensions
-- SELECT cron.schedule('expire-pending-bookings', '*/5 * * * *', 'SELECT expire_pending_bookings();');
