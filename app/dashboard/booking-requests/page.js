'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { formatDate, formatTime, getInitials } from '@/lib/utils';
import styles from '../sub.module.css';
import reqStyles from './requests.module.css';

export default function BookingRequestsPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState({});
    const [toast, setToast] = useState(null);

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };

    const fetchRequests = useCallback(async (userId) => {
        // Fetch driver's ride IDs first
        const { data: myRides } = await supabase
            .from('rides')
            .select('id')
            .eq('driver_id', userId);

        if (!myRides || myRides.length === 0) {
            setRequests([]);
            return;
        }

        const myRideIds = myRides.map(r => r.id);

        // Now query bookings directly filtered by ride_id — correct approach
        const { data } = await supabase
            .from('bookings')
            .select(`
                id, ride_id, seats_booked, status, booked_at, updated_at, booking_deadline,
                passenger:profiles!bookings_passenger_id_fkey(id, full_name, avatar_url, rating, total_trips),
                ride:rides!bookings_ride_id_fkey(
                    id, departure_time,
                    from_city:cities!rides_from_city_id_fkey(name),
                    to_city:cities!rides_to_city_id_fkey(name)
                )
            `)
            .in('ride_id', myRideIds)
            .in('status', ['pending', 'confirmed', 'rejected', 'expired'])
            .order('booked_at', { ascending: false });

        setRequests(data || []);
    }, []);

    useEffect(() => {
        const init = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { router.push('/auth/login'); return; }
            const { data: prof } = await supabase.from('profiles').select('is_verified').eq('id', user.id).single();
            if (!prof?.is_verified) { router.push('/dashboard/verify'); return; }
            setUser(user);
            await fetchRequests(user.id);
            setLoading(false);

            // Real-time: listen for new bookings so the publisher sees them instantly
            const channel = supabase
                .channel('booking-requests-realtime')
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bookings' }, () => {
                    fetchRequests(user.id);
                })
                .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings' }, () => {
                    fetchRequests(user.id);
                })
                .subscribe();

            return () => supabase.removeChannel(channel);
        };
        const cleanup = init();
        return () => { cleanup.then(fn => fn && fn()); };
    }, [fetchRequests]);

    const handleAction = async (bookingId, action, passengerId, rideRoute) => {
        setActionLoading(prev => ({ ...prev, [bookingId]: action }));
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(
            `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/respond-booking`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${session.access_token}`,
                    apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
                },
                body: JSON.stringify({ booking_id: bookingId, action }),
            }
        );
        const result = await res.json();
        if (result.success) {
            setRequests(prev => prev.map(b =>
                b.id === bookingId ? { ...b, status: result.status } : b
            ));
            // Notifications are now sent server-side by the edge function
            const toastMsg = action === 'accept' ? '✅ Booking accepted!'
                : action === 'cancel' ? '🚫 Booking cancelled. Passenger notified.'
                    : '🚫 Booking rejected.';
            showToast(toastMsg, action === 'accept' ? 'success' : 'error');
        } else {
            showToast(result.error || 'Something went wrong', 'error');
        }
        setActionLoading(prev => ({ ...prev, [bookingId]: null }));
    };

    const pendingCount = requests.filter(r => r.status === 'pending').length;

    const statusBadge = (status) => {
        const map = { pending: 'warning', confirmed: 'success', rejected: 'danger', expired: 'danger' };
        return map[status] || 'warning';
    };

    return (
        <div className={styles.page}>
            <div className="container">
                <div className={styles.header}>
                    <div>
                        <Link href="/dashboard" className={styles.back}>← Dashboard</Link>
                        <h1 className={styles.title}>
                            Booking Requests
                            {pendingCount > 0 && (
                                <span className={reqStyles.pendingBadge}>{pendingCount} pending</span>
                            )}
                        </h1>
                    </div>
                    <Link href="/dashboard/my-rides" className="btn btn-secondary">My Rides</Link>
                </div>

                {toast && (
                    <div className={`${reqStyles.toast} ${toast.type === 'error' ? reqStyles.toastError : reqStyles.toastSuccess}`}>
                        {toast.msg}
                    </div>
                )}

                {loading ? (
                    <div className={styles.skeletons}>
                        {[1, 2, 3].map(i => <div key={i} className={styles.skeleton} />)}
                    </div>
                ) : requests.length === 0 ? (
                    <div className={styles.empty}>
                        <span>📬</span>
                        <p>No booking requests yet</p>
                        <Link href="/publish" className="btn btn-primary">Offer a Ride</Link>
                    </div>
                ) : (
                    <div className={styles.list}>
                        {requests.map(b => {
                            const isPending = b.status === 'pending';
                            const deadline = b.booking_deadline ? new Date(b.booking_deadline) : null;
                            const deadlinePassed = deadline && deadline < new Date();
                            const minutesLeft = deadline && !deadlinePassed
                                ? Math.round((deadline - new Date()) / 60000)
                                : null;
                            const rideRoute = `${b.ride?.from_city?.name} → ${b.ride?.to_city?.name}`;

                            return (
                                <div key={b.id} className={`${styles.card} glass-card ${isPending ? reqStyles.pendingCard : ''}`}>
                                    <div className={styles.cardTop}>
                                        <Link href={`/ride/${b.ride?.id}`} className={styles.route}>
                                            {rideRoute}
                                        </Link>
                                        <span className={`badge badge-${statusBadge(b.status)}`}>
                                            {b.status}
                                        </span>
                                    </div>

                                    <div className={reqStyles.passengerRow}>
                                        <div className="avatar">
                                            {b.passenger?.avatar_url
                                                ? <img src={b.passenger.avatar_url} alt={b.passenger?.full_name} />
                                                : getInitials(b.passenger?.full_name || 'P')
                                            }
                                        </div>
                                        <div className={reqStyles.passengerInfo}>
                                            <div className={reqStyles.passengerName}>{b.passenger?.full_name || 'Passenger'}</div>
                                            <div className={reqStyles.passengerMeta}>
                                                <span>⭐ {b.passenger?.rating != null ? Number(b.passenger.rating).toFixed(1) : 'New'}</span>
                                                <span>🚗 {b.passenger?.total_trips || 0} trips</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className={styles.cardMeta}>
                                        <span>📅 {b.ride?.departure_time ? formatDate(b.ride.departure_time) : '—'}</span>
                                        <span>🕐 {b.ride?.departure_time ? formatTime(b.ride.departure_time) : '—'}</span>
                                        <span>💺 {b.seats_booked} seat{b.seats_booked !== 1 ? 's' : ''} requested</span>
                                        <span>📨 {new Date(b.booked_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</span>
                                    </div>

                                    {isPending && (
                                        <div className={reqStyles.deadlineRow}>
                                            {deadlinePassed
                                                ? <span className={reqStyles.deadlineOver}>⚠️ Deadline passed — auto-expiring</span>
                                                : minutesLeft != null && minutesLeft < 30
                                                    ? <span className={reqStyles.deadlineUrgent}>⏰ {minutesLeft} min left to respond</span>
                                                    : deadline
                                                        ? <span className={reqStyles.deadlineOk}>⏳ Respond by {deadline.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                                                        : null
                                            }
                                        </div>
                                    )}

                                    {isPending && (
                                        <div className={styles.cardActions}>
                                            <button
                                                className="btn btn-primary btn-sm"
                                                onClick={() => handleAction(b.id, 'accept', b.passenger?.id, rideRoute)}
                                                disabled={!!actionLoading[b.id]}
                                            >
                                                {actionLoading[b.id] === 'accept' ? 'Accepting…' : '✓ Accept'}
                                            </button>
                                            <button
                                                className="btn btn-danger btn-sm"
                                                onClick={() => handleAction(b.id, 'reject', b.passenger?.id, rideRoute)}
                                                disabled={!!actionLoading[b.id]}
                                            >
                                                {actionLoading[b.id] === 'reject' ? 'Rejecting…' : '✕ Reject'}
                                            </button>
                                            <Link href={`/ride/${b.ride?.id}`} className="btn btn-secondary btn-sm">View Ride</Link>
                                        </div>
                                    )}

                                    {b.status === 'confirmed' && (
                                        <div className={styles.cardActions}>
                                            <button
                                                className="btn btn-danger btn-sm"
                                                onClick={() => {
                                                    if (confirm('Are you sure you want to cancel this confirmed booking? The passenger will be notified and your rating will be reduced by 0.2.')) {
                                                        handleAction(b.id, 'cancel', b.passenger?.id, rideRoute);
                                                    }
                                                }}
                                                disabled={!!actionLoading[b.id]}
                                            >
                                                {actionLoading[b.id] === 'cancel' ? 'Cancelling…' : '✕ Cancel Booking'}
                                            </button>
                                            <Link href={`/ride/${b.ride?.id}`} className="btn btn-secondary btn-sm">View Ride</Link>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
