'use client';
import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { formatPrice, formatDate, formatTime, getInitials, haversineDistance, calculateETA } from '@/lib/utils';
import RouteMap from '@/components/RouteMap';
import styles from './ride.module.css';

export default function RidePage() {
    const { id } = useParams();
    const router = useRouter();
    const [ride, setRide] = useState(null);
    const [user, setUser] = useState(null);
    const [booking, setBooking] = useState(null);
    const [rideBookings, setRideBookings] = useState([]);
    const [driverStats, setDriverStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [booking_loading, setBookingLoading] = useState(false);
    const [respondLoading, setRespondLoading] = useState({});
    const [seats, setSeats] = useState(1);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        fetchRide();
        fetchUser();

        // Real-time: listen for booking changes on this ride
        const channel = supabase
            .channel(`ride-${id}-bookings`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, (payload) => {
                // Refresh if the booking is for this ride
                if (payload.new?.ride_id === id || payload.old?.ride_id === id) {
                    fetchRide();
                    fetchUser();
                }
            })
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [id]);

    const fetchRide = async () => {
        const { data } = await supabase
            .from('rides')
            .select(`
        *,
        driver:profiles!rides_driver_id_fkey(id, full_name, avatar_url, rating, total_trips, is_verified, bio),
        vehicle:vehicles(make, model, year, color, ac, plate_number),
        from_city:cities!rides_from_city_id_fkey(id, name, state, lat, lng),
        to_city:cities!rides_to_city_id_fkey(id, name, state, lat, lng)
      `)
            .eq('id', id)
            .single();
        setRide(data);

        // Fetch bookings (passengers) for this ride
        const { data: bookingsData } = await supabase
            .from('bookings')
            .select('id, status, seats_booked, passenger:profiles!bookings_passenger_id_fkey(id, full_name, avatar_url, rating)')
            .eq('ride_id', id)
            .not('status', 'in', '("cancelled_by_passenger","cancelled_by_driver","rejected","expired")');
        setRideBookings(bookingsData || []);

        // Fetch driver stats
        if (data?.driver_id) {
            const { data: rideStats } = await supabase
                .from('rides')
                .select('status')
                .eq('driver_id', data.driver_id);
            if (rideStats) {
                const published = rideStats.length;
                const completed = rideStats.filter(r => r.status === 'completed').length;
                const cancelled = rideStats.filter(r => r.status === 'cancelled').length;
                setDriverStats({ published, completed, cancelled });
            }
        }

        setLoading(false);
    };

    const fetchUser = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        setUser(user);
        if (user) {
            // Get the latest booking for this user on this ride (including rejected/expired)
            const { data } = await supabase
                .from('bookings')
                .select('id, status')
                .eq('ride_id', id)
                .eq('passenger_id', user.id)
                .order('booked_at', { ascending: false })
                .limit(1)
                .maybeSingle();
            setBooking(data);
        }
    };

    const handleBook = async () => {
        if (!user) { router.push('/auth/login'); return; }

        const { data: profile } = await supabase.from('profiles').select('is_verified').eq('id', user.id).single();
        if (!profile?.is_verified) {
            router.push('/dashboard/verify');
            return;
        }
        setBookingLoading(true);
        setError('');
        setSuccess('');

        try {
            // Get current session token
            const { data: sessionData } = await supabase.auth.getSession();
            const token = sessionData?.session?.access_token;
            if (!token) {
                setError('Your session has expired. Please log in again.');
                setBookingLoading(false);
                router.push('/auth/login');
                return;
            }

            const res = await fetch(
                `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/create-booking-v2`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
                    },
                    body: JSON.stringify({ ride_id: id, seats_booked: seats }),
                }
            );

            let result;
            try {
                result = await res.json();
            } catch (_) {
                setError(`Server error (${res.status}). Please try again.`);
                setBookingLoading(false);
                return;
            }

            if (!res.ok || result.error) {
                setError(result.error || `Request failed (${res.status})`);
                setBookingLoading(false);
                return;
            }

            setSuccess('📨 Booking request sent! Awaiting driver confirmation.');
            setBooking(result.booking);
            fetchRide();
        } catch (e) {
            console.error('Booking error:', e);
            setError('Something went wrong. Please try again.');
        }
        setBookingLoading(false);
    };

    const handleRespond = async (bookingId, action) => {
        setRespondLoading(prev => ({ ...prev, [bookingId]: action }));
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
            setRideBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: result.status } : b));
            fetchRide(); // refresh seats count
        } else {
            alert(result.error || 'Failed to respond');
        }
        setRespondLoading(prev => ({ ...prev, [bookingId]: null }));
    };

    if (loading) return (
        <div className={styles.page}>
            <div className="container">
                <div className={styles.skeletonCard} />
            </div>
        </div>
    );

    if (!ride) return (
        <div className={styles.page}>
            <div className="container">
                <div className={styles.notFound}>
                    <h2>Ride not found</h2>
                    <Link href="/search" className="btn btn-primary">Search Rides</Link>
                </div>
            </div>
        </div>
    );

    const distance = ride.from_city && ride.to_city
        ? haversineDistance(ride.from_city.lat, ride.from_city.lng, ride.to_city.lat, ride.to_city.lng)
        : null;
    const eta = distance ? calculateETA(distance) : null;
    const isDriver = user?.id === ride.driver_id;
    const isActiveBooking = booking && !['cancelled_by_passenger', 'cancelled_by_driver', 'rejected', 'expired'].includes(booking?.status);
    const isPending = booking?.status === 'pending';
    const isConfirmed = booking?.status === 'confirmed';
    const isRejected = booking?.status === 'rejected';
    const isExpired = booking?.status === 'expired';
    const isCancelledByUser = booking?.status === 'cancelled_by_passenger';
    const isCancelledByDriver = booking?.status === 'cancelled_by_driver';

    return (
        <div className={styles.page}>
            <div className="container">
                {/* BREADCRUMB */}
                <div className={styles.breadcrumb}>
                    <Link href="/search">← Back to search</Link>
                </div>

                <div className={styles.grid}>
                    {/* LEFT — Main info */}
                    <div className={styles.main}>
                        {/* Route card */}
                        <div className={`${styles.routeCard} glass-card`}>
                            <div className={styles.routeRow}>
                                <div className={styles.routeCity}>
                                    <span className={styles.routeDot} />
                                    <div>
                                        <div className={styles.routeCityName}>{ride.from_address || ride.from_city?.name}</div>
                                        <div className={styles.routeCityState}>{ride.from_address ? ride.from_city?.name + ', ' + ride.from_city?.state : ride.from_city?.state}</div>
                                    </div>
                                </div>
                                <div className={styles.routeMiddle}>
                                    <div className={styles.routeTime}>{eta}</div>
                                    <div className={styles.routeArrow}>
                                        <div className={styles.routeLine} />
                                        <span>→</span>
                                    </div>
                                    {distance && <div className={styles.routeDist}>{Math.round(distance)} km</div>}
                                </div>
                                <div className={styles.routeCity}>
                                    <span className={`${styles.routeDot} ${styles.routeDotEnd}`} />
                                    <div>
                                        <div className={styles.routeCityName}>{ride.to_address || ride.to_city?.name}</div>
                                        <div className={styles.routeCityState}>{ride.to_address ? ride.to_city?.name + ', ' + ride.to_city?.state : ride.to_city?.state}</div>
                                    </div>
                                </div>
                            </div>
                            <div className={styles.routeMeta}>
                                <span>📅 {formatDate(ride.departure_time)}</span>
                                <span>🕐 {formatTime(ride.departure_time)}</span>
                                <span>💺 {ride.seats_available} seats left</span>
                                {ride.vehicle?.ac && <span className="badge badge-primary">AC</span>}
                            </div>
                        </div>

                        {/* Route Map */}
                        <RouteMap
                            fromCity={ride.from_city}
                            toCity={ride.to_city}
                            fromLat={ride.from_lat}
                            fromLng={ride.from_lng}
                            toLat={ride.to_lat}
                            toLng={ride.to_lng}
                        />

                        {/* Driver card */}
                        <div className={`${styles.driverCard} glass-card`}>
                            <h3 className={styles.sectionTitle}>Your Driver</h3>
                            <div className={styles.driverRow}>
                                <div className="avatar avatar-lg">
                                    {ride.driver?.avatar_url
                                        ? <img src={ride.driver.avatar_url} alt={ride.driver.full_name} />
                                        : getInitials(ride.driver?.full_name)
                                    }
                                </div>
                                <div className={styles.driverInfo}>
                                    <div className={styles.driverName}>
                                        {ride.driver?.full_name}
                                        {ride.driver?.is_verified && (
                                            <span className={`badge badge-success`} style={{ marginLeft: 8 }}>✓ Verified</span>
                                        )}
                                    </div>
                                    <div className={styles.driverStats}>
                                        <span>⭐ {ride.driver?.rating != null ? Number(ride.driver.rating).toFixed(1) : 'New'}</span>
                                        <span>🚗 {ride.driver?.total_trips || 0} trips</span>
                                        {driverStats && (
                                            <>
                                                <span title="Total rides published">📋 {driverStats.published} published</span>
                                                <span title="Completed rides" style={{ color: '#34d399' }}>✅ {driverStats.completed} done</span>
                                                {driverStats.cancelled > 0 && (
                                                    <span title="Cancelled rides" style={{ color: '#f87171' }}>❌ {driverStats.cancelled} cancelled</span>
                                                )}
                                            </>
                                        )}
                                    </div>
                                    {ride.driver?.bio && <p className={styles.driverBio}>{ride.driver.bio}</p>}
                                </div>
                            </div>
                        </div>

                        {/* Vehicle card */}
                        {ride.vehicle && (
                            <div className={`${styles.vehicleCard} glass-card`}>
                                <h3 className={styles.sectionTitle}>Vehicle</h3>
                                <div className={styles.vehicleInfo}>
                                    <span className={styles.vehicleMain}>
                                        {ride.vehicle.year} {ride.vehicle.make} {ride.vehicle.model}
                                    </span>
                                    {ride.vehicle.color && <span className={styles.vehicleSub}>{ride.vehicle.color}</span>}
                                    {ride.vehicle?.plate_number && (
                                        <span className={styles.vehicleSub} style={{ fontWeight: 600, letterSpacing: '0.08em' }}>🔢 {ride.vehicle.plate_number}</span>
                                    )}
                                    {ride.vehicle.ac && <span className="badge badge-primary">AC Available</span>}
                                </div>
                            </div>
                        )}

                        {/* Preferences */}
                        {ride.preferences && Object.keys(ride.preferences).length > 0 && (
                            <div className={`${styles.prefsCard} glass-card`}>
                                <h3 className={styles.sectionTitle}>Ride Preferences</h3>
                                <div className={styles.prefsList}>
                                    {ride.preferences.no_smoking && <span>🚭 No smoking</span>}
                                    {ride.preferences.pets && <span>🐾 Pets allowed</span>}
                                    {ride.preferences.music && <span>🎵 Music friendly</span>}
                                    {ride.preferences.luggage_small && <span>🎒 Small luggage only</span>}
                                </div>
                            </div>
                        )}

                        {/* Passengers Section */}
                        {rideBookings.length > 0 && (
                            <div className={`${styles.driverCard} glass-card`}>
                                <h3 className={styles.sectionTitle}>
                                    👥 Passengers ({rideBookings.filter(b => b.status === 'confirmed').length} confirmed
                                    {rideBookings.filter(b => b.status === 'pending').length > 0 && `, ${rideBookings.filter(b => b.status === 'pending').length} pending`})
                                </h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                    {rideBookings.map(b => (
                                        <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.6rem 0.75rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                                            <div className="avatar">
                                                {b.passenger?.avatar_url
                                                    ? <img src={b.passenger.avatar_url} alt={b.passenger?.full_name} />
                                                    : getInitials(b.passenger?.full_name || 'P')
                                                }
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{b.passenger?.full_name || 'Passenger'}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>⭐ {b.passenger?.rating != null ? Number(b.passenger.rating).toFixed(1) : 'New'} · {b.seats_booked} seat{b.seats_booked !== 1 ? 's' : ''}</div>
                                            </div>
                                            <span className={`badge badge-${b.status === 'confirmed' ? 'success' : 'warning'}`} style={{ fontSize: '0.65rem' }}>
                                                {b.status}
                                            </span>
                                            {isDriver && b.status === 'pending' && (
                                                <div style={{ display: 'flex', gap: '0.4rem' }}>
                                                    <button className="btn btn-primary btn-sm" style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }} onClick={() => handleRespond(b.id, 'accept')} disabled={!!respondLoading[b.id]}>✓ Accept</button>
                                                    <button className="btn btn-danger btn-sm" style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }} onClick={() => handleRespond(b.id, 'reject')} disabled={!!respondLoading[b.id]}>✕ Reject</button>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {ride.description && (
                            <div className={`${styles.descCard} glass-card`}>
                                <h3 className={styles.sectionTitle}>About this ride</h3>
                                <p className={styles.description}>{ride.description}</p>
                            </div>
                        )}

                    </div>

                    {/* RIGHT — Booking sidebar */}
                    <div className={styles.sidebar}>
                        <div className={`${styles.bookingCard} glass-card`}>
                            <div className={styles.bookingPrice}>{formatPrice(ride.price)}</div>
                            <div className={styles.bookingPriceSub}>per seat</div>

                            {success && <div className={styles.successMsg}>{success}</div>}
                            {error && <div className={styles.errorMsg}>{error}</div>}

                            {isConfirmed ? (
                                <div className={styles.alreadyBooked}>
                                    <span style={{ color: '#34d399' }}>✅ Booking Confirmed!</span>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.5rem 0 0' }}>Your seat is confirmed. See you on the ride day!</p>
                                    <Link href="/dashboard/my-bookings" className="btn btn-secondary" style={{ width: '100%', marginTop: '0.75rem' }}>
                                        View My Bookings
                                    </Link>
                                </div>
                            ) : isPending ? (
                                <div className={styles.alreadyBooked}>
                                    <span style={{ color: '#f59e0b' }}>⏳ Booking Request Sent</span>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.5rem 0 0' }}>Awaiting driver confirmation. You'll be notified once the driver responds.</p>
                                    <Link href="/dashboard/my-bookings" className="btn btn-secondary" style={{ width: '100%', marginTop: '0.75rem' }}>
                                        View My Bookings
                                    </Link>
                                </div>
                            ) : isRejected ? (
                                <div className={styles.alreadyBooked}>
                                    <span style={{ color: '#ef4444' }}>🚫 Booking Rejected</span>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.5rem 0 0' }}>The driver has declined your booking request. You can try booking again or find another ride.</p>
                                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                                        <Link href="/search" className="btn btn-primary" style={{ flex: 1 }}>Find Another Ride</Link>
                                    </div>
                                </div>
                            ) : isExpired ? (
                                <div className={styles.alreadyBooked}>
                                    <span style={{ color: '#f59e0b' }}>⌛ Booking Expired</span>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.5rem 0 0' }}>The driver didn't respond in time. Your request has expired. Try booking again.</p>
                                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                                        <Link href="/search" className="btn btn-primary" style={{ flex: 1 }}>Find Another Ride</Link>
                                    </div>
                                </div>
                            ) : (isCancelledByUser || isCancelledByDriver) ? (
                                <div className={styles.alreadyBooked}>
                                    <span style={{ color: '#ef4444' }}>❌ Booking Cancelled</span>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.5rem 0 0' }}>
                                        {isCancelledByDriver ? 'The driver cancelled this booking.' : 'You cancelled this booking.'}
                                    </p>
                                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                                        <Link href="/search" className="btn btn-primary" style={{ flex: 1 }}>Find Another Ride</Link>
                                    </div>
                                </div>
                            ) : isDriver ? (
                                <div className={styles.alreadyBooked}>
                                    <span>🚗 You're the driver</span>
                                    {rideBookings.filter(b => b.status === 'pending').length > 0 && (
                                        <Link href="/dashboard/booking-requests" className="btn btn-primary" style={{ width: '100%', marginTop: '0.75rem' }}>
                                            📬 Manage {rideBookings.filter(b => b.status === 'pending').length} Request{rideBookings.filter(b => b.status === 'pending').length !== 1 ? 's' : ''}
                                        </Link>
                                    )}
                                </div>
                            ) : ride.status !== 'active' || ride.seats_available === 0 ? (
                                <div className={styles.alreadyBooked}>
                                    <span>😔 No seats available</span>
                                </div>
                            ) : (
                                <>
                                    <div className="input-group" style={{ marginBottom: '1rem' }}>
                                        <label htmlFor="bookSeats">Number of seats</label>
                                        <select
                                            id="bookSeats"
                                            className="input"
                                            value={seats}
                                            onChange={(e) => setSeats(Number(e.target.value))}
                                        >
                                            {Array.from({ length: ride.seats_available }, (_, i) => i + 1).map((n) => (
                                                <option key={n} value={n}>{n}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className={styles.bookingTotal}>
                                        Total: <strong>{formatPrice(ride.price * seats)}</strong>
                                    </div>
                                    <button
                                        className="btn btn-primary"
                                        style={{ width: '100%', marginTop: '1rem' }}
                                        onClick={handleBook}
                                        disabled={booking_loading}
                                    >
                                        {booking_loading ? 'Booking…' : 'Book Now'}
                                    </button>
                                    <p className={styles.bookingNote}>No charge now. Pay the driver on the day.</p>
                                </>
                            )}
                        </div>

                        <div className={`${styles.safetyCard} glass-card`}>
                            <h4 className={styles.safetyTitle}>🛡️ Safety Promise</h4>
                            <ul className={styles.safetyList}>
                                <li>Verified driver ID</li>
                                <li>Rated community</li>
                                <li>Live GPS tracking</li>
                                <li>24/7 support</li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
