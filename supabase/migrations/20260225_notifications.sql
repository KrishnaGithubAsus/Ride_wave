-- ================================================================
-- DB Migration: notifications_table
-- Run this in Supabase Dashboard > SQL Editor
-- https://supabase.com/dashboard/project/ryqaaqpkbmfpkxehttrr/sql/new
-- Run AFTER 20260225_booking_request_flow.sql
-- ================================================================

CREATE TABLE IF NOT EXISTS notifications (
    id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id     uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    type        text NOT NULL,      -- 'booking_request' | 'booking_accepted' | 'booking_rejected' | 'booking_cancelled' | 'booking_expired'
    title       text NOT NULL,
    body        text,
    booking_id  uuid REFERENCES bookings(id) ON DELETE CASCADE,
    ride_id     uuid REFERENCES rides(id) ON DELETE CASCADE,
    is_read     boolean DEFAULT false,
    created_at  timestamptz DEFAULT NOW()
);

-- Indexes for fast user queries
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id, is_read) WHERE is_read = false;

-- Row Level Security
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Users can see their own notifications
CREATE POLICY "Users can view own notifications"
    ON notifications FOR SELECT
    USING (auth.uid() = user_id);

-- Any authenticated user can insert a notification (needed so passenger can notify driver and vice versa)
CREATE POLICY "Auth users can insert notifications"
    ON notifications FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Users can mark their own notifications as read
CREATE POLICY "Users can update own notifications"
    ON notifications FOR UPDATE
    USING (auth.uid() = user_id);

-- Enable Realtime for the notifications table (required for live bell updates)
-- Run this once:
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
