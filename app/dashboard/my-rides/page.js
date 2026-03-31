'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { formatPrice, formatDate, formatTime } from '@/lib/utils';
import styles from '../sub.module.css';

export default function MyRidesPage() {
    const router = useRouter();
    const [rides, setRides] = useState([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState('upcoming');

    useEffect(() => {
        let realtimeChannel = null;

        const init = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { router.push('/auth/login'); return; }

            const { data: prof } = await supabase.from('profiles').select('is_verified').eq('id', user.id).single();
            if (!prof?.is_verified) {
                router.push('/dashboard/verify');
                return;
            }

            const fetchRides = async () => {
                const now = new Date().toISOString();
                let query = supabase
                    .from('rides')
                    .select('*, from_city:cities!rides_from_city_id_fkey(name,state), to_city:cities!rides_to_city_id_fkey(name,state), bookings(id,status)')
                    .eq('driver_id', user.id)
                    .order('departure_time', { ascending: tab === 'upcoming' });
                if (tab === 'upcoming') {
                    query = query.gte('departure_time', now).in('status', ['active', 'full']);
                } else {
                    query = query.lt('departure_time', now);
                }
                const { data } = await query;
                setRides(data || []);
                setLoading(false);
            };

            await fetchRides();

            // Real-time: listen for new rides and booking changes
            realtimeChannel = supabase
                .channel('my-rides-realtime')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'rides', filter: `driver_id=eq.${user.id}` }, () => {
                    fetchRides();
                })
                .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
                    fetchRides();
                })
                .subscribe();
        };
        init();
        return () => { if (realtimeChannel) supabase.removeChannel(realtimeChannel); };
    }, [tab]);

    const cancelRide = async (id) => {
        if (!confirm('Cancel this ride? All bookings will be notified.')) return;
        await supabase.from('rides').update({ status: 'cancelled' }).eq('id', id);
        setRides(rides.filter(r => r.id !== id));
    };

    return (
        <div className={styles.page}>
            <div className="container">
                <div className={styles.header}>
                    <div>
                        <Link href="/dashboard" className={styles.back}>← Dashboard</Link>
                        <h1 className={styles.title}>My Rides</h1>
                    </div>
                    <Link href="/publish" className="btn btn-primary">+ Offer New Ride</Link>
                </div>

                <div className={styles.tabs}>
                    <button className={`${styles.tab} ${tab === 'upcoming' ? styles.tabActive : ''}`} onClick={() => { setTab('upcoming'); setLoading(true); }}>Upcoming</button>
                    <button className={`${styles.tab} ${tab === 'past' ? styles.tabActive : ''}`} onClick={() => { setTab('past'); setLoading(true); }}>Past</button>
                </div>

                {loading ? (
                    <div className={styles.skeletons}>{[1, 2, 3].map(i => <div key={i} className={styles.skeleton} />)}</div>
                ) : rides.length === 0 ? (
                    <div className={styles.empty}>
                        <span>🚗</span>
                        <p>No {tab} rides found</p>
                        <Link href="/publish" className="btn btn-primary">Offer a Ride</Link>
                    </div>
                ) : (
                    <div className={styles.list}>
                        {rides.map(r => {
                            const confirmed = r.bookings?.filter(b => b.status === 'confirmed').length || 0;
                            return (
                                <div key={r.id} className={`${styles.card} glass-card`}>
                                    <div className={styles.cardTop}>
                                        <Link href={`/ride/${r.id}`} className={styles.route}>
                                            {r.from_city?.name} → {r.to_city?.name}
                                        </Link>
                                        <span className={`badge badge-${r.status === 'active' ? 'success' : r.status === 'cancelled' ? 'danger' : 'warning'}`}>{r.status}</span>
                                    </div>
                                    <div className={styles.cardMeta}>
                                        <span>📅 {formatDate(r.departure_time)}</span>
                                        <span>🕐 {formatTime(r.departure_time)}</span>
                                        <span>💺 {r.seats_available}/{r.seats_total} seats</span>
                                        <span>💰 {formatPrice(r.price)}/seat</span>
                                        <span>👥 {confirmed} booked</span>
                                    </div>
                                    {tab === 'upcoming' && r.status === 'active' && (
                                        <div className={styles.cardActions}>
                                            <Link href={`/ride/${r.id}`} className="btn btn-secondary btn-sm">View</Link>
                                            <button className="btn btn-danger btn-sm" onClick={() => cancelRide(r.id)}>Cancel</button>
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
