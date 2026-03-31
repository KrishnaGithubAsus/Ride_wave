'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import ChatWindow from '@/components/ChatWindow';
import styles from './chat.module.css';

export default function ChatPage() {
    const { id: bookingId } = useParams();
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [booking, setBooking] = useState(null);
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
            const { data } = await supabase
                .from('bookings')
                .select('*, ride:rides(from_city:cities!rides_from_city_id_fkey(name), to_city:cities!rides_to_city_id_fkey(name))')
                .eq('id', bookingId)
                .single();
            setBooking(data);
            setLoading(false);
        };
        init();
    }, [bookingId]);

    if (loading) return <div className={styles.loading}>Loading…</div>;
    if (!booking) return <div className={styles.loading}>Booking not found</div>;

    return (
        <div className={styles.page}>
            <div className={styles.header}>
                <Link href="/dashboard/my-bookings" className={styles.back}>← My Bookings</Link>
                <div className={styles.routeLabel}>
                    💬 {booking.ride?.from_city?.name} → {booking.ride?.to_city?.name}
                </div>
            </div>
            <div className={styles.chatWrap}>
                <ChatWindow bookingId={bookingId} currentUserId={user?.id} />
            </div>
        </div>
    );
}
