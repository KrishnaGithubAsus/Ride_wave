'use client';
import { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import RideCard from '@/components/RideCard';
import VerifiedBadge from '@/components/VerifiedBadge';
import { getInitials, formatDate } from '@/lib/utils';
import styles from './profile.module.css';

export default function ProfilePage() {
    const { id } = useParams();
    const [profile, setProfile] = useState(null);
    const [rides, setRides] = useState([]);
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const reviewsRef = useRef(null);

    useEffect(() => {
        const fetch = async () => {
            const [{ data: p }, { data: r }, { data: rev }] = await Promise.all([
                supabase.from('profiles').select('*').eq('id', id).single(),
                supabase.from('rides').select('*, from_city:cities!rides_from_city_id_fkey(id,name,state,lat,lng), to_city:cities!rides_to_city_id_fkey(id,name,state,lat,lng), driver:profiles!rides_driver_id_fkey(id,full_name,avatar_url,rating,is_verified), vehicle:vehicles(make,model,color,ac)').eq('driver_id', id).eq('status', 'active').gte('departure_time', new Date().toISOString()).order('departure_time').limit(5),
                supabase.from('reviews').select('*, reviewer:profiles!reviews_reviewer_id_fkey(full_name, avatar_url)').eq('reviewee_id', id).order('created_at', { ascending: false }),
            ]);
            setProfile(p);
            setRides(r || []);
            setReviews(rev || []);
            setLoading(false);
        };
        fetch();
    }, [id]);

    const scrollToReviews = () => {
        reviewsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const getRatingDisplay = (rating) => {
        if (rating == null) return 'New';
        return rating.toFixed(1);
    };

    if (loading) return <div className={styles.loading}>Loading profile…</div>;
    if (!profile) return <div className={styles.loading}>Profile not found</div>;

    return (
        <div className={styles.page}>
            <div className={styles.heroBg} />
            <div className="container">
                {/* Profile card */}
                <div className={`${styles.profileCard} glass-card`}>
                    <div className="avatar avatar-xl">
                        {profile.avatar_url ? <img src={profile.avatar_url} alt={profile.full_name} /> : getInitials(profile.full_name)}
                    </div>
                    <div className={styles.info}>
                        <div className={styles.nameRow}>
                            <h1 className={styles.name}>{profile.full_name || 'RideWave User'}</h1>
                            <VerifiedBadge
                                isVerified={profile.is_verified}
                                status={profile.verification_status}
                            />
                        </div>
                        <div className={styles.statsRow}>
                            <button
                                className={styles.ratingBtn}
                                onClick={scrollToReviews}
                                title="Click to see reviews"
                            >
                                ⭐ {getRatingDisplay(profile.rating)} rating
                                {reviews.length > 0 && <span className={styles.reviewCount}>({reviews.length})</span>}
                            </button>
                            <span>🚗 {profile.total_trips || 0} trips completed</span>
                            <span>📅 Member since {formatDate(profile.created_at).split(',')[1]}</span>
                        </div>
                        {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
                    </div>
                </div>

                <div className={styles.grid}>
                    {/* Upcoming rides */}
                    <div>
                        <h2 className={styles.sectionTitle}>Upcoming Rides</h2>
                        {rides.length === 0 ? (
                            <div className={styles.empty}>No upcoming rides</div>
                        ) : (
                            <div className={styles.ridesList}>
                                {rides.map(r => <RideCard key={r.id} ride={r} />)}
                            </div>
                        )}
                    </div>

                    {/* Reviews */}
                    <div ref={reviewsRef}>
                        <h2 className={styles.sectionTitle}>Reviews ({reviews.length})</h2>
                        {reviews.length === 0 ? (
                            <div className={styles.empty}>No reviews yet</div>
                        ) : (
                            <div className={styles.reviewsList}>
                                {reviews.map(r => (
                                    <div key={r.id} className={`${styles.reviewCard} glass-card`}>
                                        <div className={styles.reviewHeader}>
                                            <div className="avatar" style={{ width: 32, height: 32, fontSize: '0.7rem' }}>
                                                {r.reviewer?.avatar_url ? <img src={r.reviewer.avatar_url} alt="" /> : getInitials(r.reviewer?.full_name)}
                                            </div>
                                            <span className={styles.reviewerName}>{r.reviewer?.full_name}</span>
                                            <span className={styles.reviewStars}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
                                        </div>
                                        {r.comment && <p className={styles.reviewComment}>{r.comment}</p>}
                                        <div className={styles.reviewDate}>{formatDate(r.created_at)}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
