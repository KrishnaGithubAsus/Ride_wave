'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { formatPrice, formatDate, formatTime, getInitials } from '@/lib/utils';
import styles from './dashboard.module.css';

export default function DashboardPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [profile, setProfile] = useState(null);
    const [upcomingRides, setUpcomingRides] = useState([]);
    const [bookings, setBookings] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const init = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { router.push('/auth/login'); return; }

            const { data: prof } = await supabase.from('profiles').select('is_verified').eq('id', user.id).single();
            if (!prof?.is_verified) {
                router.push('/dashboard/verify');
                return;
            }

            setUser(user);
            await Promise.all([fetchProfile(user.id), fetchUpcomingRides(user.id), fetchBookings(user.id), fetchNotifications(user.id)]);
            setLoading(false);
        };
        init();
    }, []);

    const fetchProfile = async (uid) => {
        const { data } = await supabase.from('profiles').select('*').eq('id', uid).single();
        setProfile(data);
    };

    const fetchUpcomingRides = async (uid) => {
        const { data } = await supabase
            .from('rides')
            .select('*, from_city:cities!rides_from_city_id_fkey(name), to_city:cities!rides_to_city_id_fkey(name)')
            .eq('driver_id', uid)
            .eq('status', 'active')
            .gte('departure_time', new Date().toISOString())
            .order('departure_time', { ascending: true })
            .limit(3);
        setUpcomingRides(data || []);
    };

    const fetchBookings = async (uid) => {
        const { data } = await supabase
            .from('bookings')
            .select('*, ride:rides(departure_time, from_city:cities!rides_from_city_id_fkey(name), to_city:cities!rides_to_city_id_fkey(name), price)')
            .eq('passenger_id', uid)
            .in('status', ['confirmed', 'pending'])
            .order('booked_at', { ascending: false })
            .limit(3);
        setBookings(data || []);
    };

    const fetchNotifications = async (uid) => {
        const { data } = await supabase
            .from('notifications')
            .select('*')
            .eq('user_id', uid)
            .order('created_at', { ascending: false })
            .limit(5);
        setNotifications(data || []);
        // Mark as read
        if (data?.length) {
            await supabase.from('notifications').update({ is_read: true }).eq('user_id', uid).eq('is_read', false);
        }
    };

    if (loading) return (
        <div className={styles.page}>
            <div className="container">
                <div className={styles.skeleton} />
            </div>
        </div>
    );

    const name = profile?.full_name || user?.user_metadata?.full_name || 'Traveller';

    return (
        <div className={styles.page}>
            <div className={styles.heroBar}>
                <div className={styles.heroOrb} />
                <div className="container">
                    <div className={styles.heroContent}>
                        <div className="avatar avatar-xl">
                            {profile?.avatar_url ? <img src={profile.avatar_url} alt={name} /> : getInitials(name)}
                        </div>
                        <div>
                            <h1 className={styles.greeting}>Welcome back, {name.split(' ')[0]} 👋</h1>
                            <div className={styles.profileStats}>
                                <span>⭐ {profile?.rating != null ? Number(profile.rating).toFixed(1) : 'New'} rating</span>
                                <span>🚗 {profile?.total_trips || 0} trips</span>
                                {profile?.is_verified && <span className="badge badge-success">✓ Verified</span>}
                            </div>
                        </div>
                    </div>
                    <div className={styles.quickActions}>
                        <Link href="/search" className="btn btn-secondary">Find a Ride</Link>
                        <Link href="/publish" className="btn btn-primary">Offer a Ride</Link>
                    </div>
                </div>
            </div>

            <div className="container">
                <div className={styles.grid}>
                    {/* Left column */}
                    <div className={styles.main}>
                        {/* Upcoming rides (driver) */}
                        <section className={styles.section}>
                            <div className={styles.sectionHeader}>
                                <h2 className={styles.sectionTitle}>Your Upcoming Rides</h2>
                                <Link href="/dashboard/my-rides" className={styles.seeAll}>See all →</Link>
                            </div>
                            {upcomingRides.length === 0 ? (
                                <div className={styles.emptyCard}>
                                    <span>🚗</span>
                                    <p>No upcoming rides. <Link href="/publish">Offer one →</Link></p>
                                </div>
                            ) : (
                                <div className={styles.rideList}>
                                    {upcomingRides.map((r) => (
                                        <Link key={r.id} href={`/ride/${r.id}`} className={`${styles.miniRide} glass-card`}>
                                            <div className={styles.miniRoute}>{r.from_city?.name} → {r.to_city?.name}</div>
                                            <div className={styles.miniMeta}>
                                                <span>{formatDate(r.departure_time)}</span>
                                                <span>{formatTime(r.departure_time)}</span>
                                                <span>{formatPrice(r.price)}/seat</span>
                                                <span>{r.seats_available} seats left</span>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </section>

                        {/* Upcoming bookings (passenger) */}
                        <section className={styles.section}>
                            <div className={styles.sectionHeader}>
                                <h2 className={styles.sectionTitle}>Your Bookings</h2>
                                <Link href="/dashboard/my-bookings" className={styles.seeAll}>See all →</Link>
                            </div>
                            {bookings.length === 0 ? (
                                <div className={styles.emptyCard}>
                                    <span>🎫</span>
                                    <p>No active bookings. <Link href="/search">Find a ride →</Link></p>
                                </div>
                            ) : (
                                <div className={styles.rideList}>
                                    {bookings.map((b) => (
                                        <Link key={b.id} href={`/ride/${b.ride_id}`} className={`${styles.miniRide} glass-card`}>
                                            <div className={styles.miniRoute}>{b.ride?.from_city?.name} → {b.ride?.to_city?.name}</div>
                                            <div className={styles.miniMeta}>
                                                <span>{b.ride?.departure_time ? formatDate(b.ride.departure_time) : ''}</span>
                                                <span className={`badge badge-${b.status === 'confirmed' ? 'success' : 'warning'}`}>{b.status}</span>
                                                <span>{b.ride?.price ? formatPrice(b.ride.price) : ''}</span>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>

                    {/* Right column - notifications */}
                    <aside>
                        <section className={`${styles.notifCard} glass-card`}>
                            <h3 className={styles.notifTitle}>🔔 Notifications</h3>
                            {notifications.length === 0 ? (
                                <p className={styles.notifEmpty}>No notifications yet.</p>
                            ) : (
                                <div className={styles.notifList}>
                                    {notifications.map((n) => (
                                        <div key={n.id} className={styles.notifItem}>
                                            <div className={styles.notifItemTitle}>{n.title}</div>
                                            <div className={styles.notifItemBody}>{n.body}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </aside>
                </div>
            </div>
        </div>
    );
}
