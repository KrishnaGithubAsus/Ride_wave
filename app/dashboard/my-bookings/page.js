'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { formatPrice, formatDate, formatTime } from '@/lib/utils';
import ReviewModal from '@/components/ReviewModal';
import styles from '../sub.module.css';

export default function MyBookingsPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [reviewTarget, setReviewTarget] = useState(null);
    const [reviewedIds, setReviewedIds] = useState(new Set());
    const [cancelLoading, setCancelLoading] = useState({});

    useEffect(() => {
        let realtimeChannel = null;

        const init = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { router.push('/auth/login'); return; }
            const { data: prof } = await supabase.from('profiles').select('is_verified').eq('id', user.id).single();
            if (!prof?.is_verified) { router.push('/dashboard/verify'); return; }
            setUser(user);

            const fetchBookings = async () => {
                const [{ data: bs }, { data: revs }] = await Promise.all([
                    supabase
                        .from('bookings')
                        .select('*, ride:rides(id, departure_time, price, status, driver_id, from_city:cities!rides_from_city_id_fkey(name), to_city:cities!rides_to_city_id_fkey(name), driver:profiles!rides_driver_id_fkey(id, full_name))')
                        .eq('passenger_id', user.id)
                        .order('booked_at', { ascending: false }),
                    supabase.from('reviews').select('booking_id').eq('reviewer_id', user.id),
                ]);
                setBookings(bs || []);
                setReviewedIds(new Set((revs || []).map(r => r.booking_id)));
            };

            await fetchBookings();
            setLoading(false);

            // Real-time: listen for booking status changes (accepted/rejected/expired)
            realtimeChannel = supabase
                .channel('my-bookings-realtime')
                .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings' }, (payload) => {
                    // Update the booking in-place if it belongs to this user
                    setBookings(prev => prev.map(b =>
                        b.id === payload.new.id ? { ...b, status: payload.new.status } : b
                    ));
                })
                .subscribe();
        };
        init();
        return () => { if (realtimeChannel) supabase.removeChannel(realtimeChannel); };
    }, []);

    const cancelBooking = async (bookingId) => {
        if (!confirm('Cancel this booking? Your rating will be reduced by 0.1 stars.')) return;
        setCancelLoading(prev => ({ ...prev, [bookingId]: true }));
        const { data: { session } } = await supabase.auth.getSession();
        await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/cancel-booking-v2`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${session.access_token}`,
                apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
            },
            body: JSON.stringify({ booking_id: bookingId, reason: 'Cancelled by passenger' }),
        });
        const cancelled = bookings.find(b => b.id === bookingId);
        setBookings(bookings.map(b => b.id === bookingId ? { ...b, status: 'cancelled_by_passenger' } : b));
        // Notification is now sent atomically by the cancel-booking-v2 edge function
        setCancelLoading(prev => ({ ...prev, [bookingId]: false }));
    };

    const isCompleted = (b) =>
        b.status === 'completed' ||
        (b.status === 'confirmed' && b.ride?.departure_time && new Date(b.ride.departure_time) < new Date());

    const isCancelled = (b) =>
        b.status?.startsWith('cancelled') || b.status === 'rejected' || b.status === 'expired';

    const statusLabel = (status) => {
        const labels = {
            pending: '⏳ Awaiting Confirmation',
            confirmed: '✅ Confirmed',
            completed: '✓ Completed',
            cancelled_by_passenger: '❌ Cancelled by You',
            cancelled_by_driver: '❌ Cancelled by Driver',
            rejected: '🚫 Rejected',
            expired: '⌛ Expired (No Driver Response)',
        };
        return labels[status] || status;
    };

    const badgeVariant = (status) => {
        if (status === 'confirmed' || status === 'completed') return 'success';
        if (status === 'pending') return 'warning';
        return 'danger';
    };

    return (
        <div className={styles.page}>
            <div className="container">
                <div className={styles.header}>
                    <div>
                        <Link href="/dashboard" className={styles.back}>← Dashboard</Link>
                        <h1 className={styles.title}>My Bookings</h1>
                    </div>
                    <Link href="/search" className="btn btn-primary">Find a Ride</Link>
                </div>

                {loading ? (
                    <div className={styles.skeletons}>{[1, 2, 3].map(i => <div key={i} className={styles.skeleton} />)}</div>
                ) : bookings.length === 0 ? (
                    <div className={styles.empty}>
                        <span>🎫</span>
                        <p>No bookings yet</p>
                        <Link href="/search" className="btn btn-primary">Find a Ride</Link>
                    </div>
                ) : (
                    <div className={styles.list}>
                        {bookings.map(b => {
                            const completed = isCompleted(b);
                            const cancelled = isCancelled(b);
                            const alreadyReviewed = reviewedIds.has(b.id);
                            const canCancel = (b.status === 'pending' || b.status === 'confirmed') && !completed;

                            return (
                                <div key={b.id} className={`${styles.card} glass-card`}>
                                    <div className={styles.cardTop}>
                                        <Link href={`/ride/${b.ride_id}`} className={styles.route}>
                                            {b.ride?.from_city?.name} → {b.ride?.to_city?.name}
                                        </Link>
                                        <span className={`badge badge-${badgeVariant(b.status)}`}>
                                            {statusLabel(b.status)}
                                        </span>
                                    </div>

                                    {b.status === 'pending' && (
                                        <div style={{ fontSize: '0.8rem', color: '#f59e0b', marginBottom: '0.5rem', padding: '0.4rem 0.75rem', background: 'rgba(245,158,11,0.1)', borderRadius: '6px', border: '1px solid rgba(245,158,11,0.2)' }}>
                                            ⏳ Waiting for the driver to accept your request. You'll be notified once confirmed.
                                        </div>
                                    )}
                                    {b.status === 'expired' && (
                                        <div style={{ fontSize: '0.8rem', color: '#ef4444', marginBottom: '0.5rem', padding: '0.4rem 0.75rem', background: 'rgba(239,68,68,0.08)', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.2)' }}>
                                            ⌛ The driver didn't respond before the deadline. This booking was auto-cancelled and the driver's rating was reduced.
                                        </div>
                                    )}
                                    {b.status === 'rejected' && (
                                        <div style={{ fontSize: '0.8rem', color: '#ef4444', marginBottom: '0.5rem', padding: '0.4rem 0.75rem', background: 'rgba(239,68,68,0.08)', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.2)' }}>
                                            🚫 The driver has declined your booking request. Try finding another ride.
                                        </div>
                                    )}

                                    <div className={styles.cardMeta}>
                                        <span>👤 Driver: {b.ride?.driver?.full_name || '—'}</span>
                                        <span>📅 {b.ride?.departure_time ? formatDate(b.ride.departure_time) : '—'}</span>
                                        <span>🕐 {b.ride?.departure_time ? formatTime(b.ride.departure_time) : '—'}</span>
                                        <span>💰 {b.ride?.price ? formatPrice(b.ride.price * b.seats_booked) : '—'} total</span>
                                        <span>💺 {b.seats_booked} seat(s)</span>
                                    </div>

                                    <div className={styles.cardActions}>
                                        {b.status === 'confirmed' && !completed && (
                                            <>
                                                <Link href={`/ride/${b.ride_id}`} className="btn btn-secondary btn-sm">View Ride</Link>
                                                <Link href={`/dashboard/chat/${b.id}`} className="btn btn-outline btn-sm">💬 Chat</Link>
                                                <Link href={`/track/${b.ride_id}`} className="btn btn-outline btn-sm">📍 Track</Link>
                                            </>
                                        )}
                                        {b.status === 'pending' && (
                                            <Link href={`/ride/${b.ride_id}`} className="btn btn-secondary btn-sm">View Ride</Link>
                                        )}
                                        {canCancel && (
                                            <button
                                                className="btn btn-danger btn-sm"
                                                onClick={() => cancelBooking(b.id)}
                                                disabled={cancelLoading[b.id]}
                                            >
                                                {cancelLoading[b.id] ? 'Cancelling…' : 'Cancel'}
                                            </button>
                                        )}
                                        {(b.status === 'rejected' || b.status === 'expired') && (
                                            <Link href="/search" className="btn btn-primary btn-sm">Find Another Ride</Link>
                                        )}
                                        {completed && !alreadyReviewed && b.ride?.driver_id && (
                                            <button className="btn btn-primary btn-sm" onClick={() => setReviewTarget({ booking: b, revieweeId: b.ride.driver_id })}>
                                                ⭐ Leave Review
                                            </button>
                                        )}
                                        {completed && alreadyReviewed && (
                                            <span className="badge badge-success">✓ Reviewed</span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {reviewTarget && (
                <ReviewModal
                    booking={reviewTarget.booking}
                    currentUserId={user?.id}
                    revieweeId={reviewTarget.revieweeId}
                    onClose={() => setReviewTarget(null)}
                    onSuccess={() => {
                        setReviewedIds(prev => new Set([...prev, reviewTarget.booking.id]));
                    }}
                />
            )}
        </div>
    );
}
