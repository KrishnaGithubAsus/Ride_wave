'use client';
import Link from 'next/link';
import VerifiedBadge from './VerifiedBadge';
import { formatPrice, formatDate, formatTime, getInitials } from '@/lib/utils';
import styles from './RideCard.module.css';

export default function RideCard({ ride, isNearby = false }) {
    const { id, from_city, to_city, from_address, to_address, departure_time, price, seats_available, driver, vehicle } = ride;
    const driverName = driver?.full_name || 'Driver';

    // Show exact address if available, otherwise city name
    const fromLabel = from_address || from_city?.name || '—';
    const toLabel = to_address || to_city?.name || '—';

    return (
        <Link href={`/ride/${id}`} className={`${styles.card} glass-card`}>
            {isNearby && (
                <div className={styles.nearbyBadge}>
                    📍 Nearby ride
                </div>
            )}
            <div className={styles.route}>
                <div className={styles.city}>
                    <span className={styles.cityDot} />
                    <span className={styles.cityName}>{fromLabel}</span>
                    <span className={styles.cityState}>{from_city?.state}</span>
                </div>
                <div className={styles.routeLine}>
                    <div className={styles.routeLineInner} />
                    <svg className={styles.routeCar} width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M5 17H3a2 2 0 01-2-2V9a2 2 0 012-2h14l4 4v4a2 2 0 01-2 2h-2M5 17a2 2 0 104 0 2 2 0 00-4 0zm12 0a2 2 0 104 0 2 2 0 00-4 0z" />
                    </svg>
                </div>
                <div className={styles.city}>
                    <span className={`${styles.cityDot} ${styles.cityDotEnd}`} />
                    <span className={styles.cityName}>{toLabel}</span>
                    <span className={styles.cityState}>{to_city?.state}</span>
                </div>
            </div>

            <div className={styles.meta}>
                <div className={styles.timeInfo}>
                    <div className={styles.date}>{formatDate(departure_time)}</div>
                    <div className={styles.time}>{formatTime(departure_time)}</div>
                </div>

                <div className={styles.driver}>
                    <div className="avatar">
                        {driver?.avatar_url ? (
                            <img src={driver.avatar_url} alt={driverName} />
                        ) : (
                            getInitials(driverName)
                        )}
                    </div>
                    <div className={styles.driverInfo}>
                        <div className={styles.driverName}>{driverName}</div>
                        <div className={styles.driverRating}>
                            <span className={styles.starIcon}>★</span>
                            {driver?.rating?.toFixed(1) || '5.0'}
                            <VerifiedBadge
                                isVerified={driver?.is_verified}
                                status={driver?.verification_status}
                            />
                        </div>
                    </div>
                </div>

                <div className={styles.right}>
                    <div className={styles.price}>{formatPrice(price)}</div>
                    <div className={styles.seats}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
                        </svg>
                        {seats_available} seat{seats_available !== 1 ? 's' : ''}
                    </div>
                    {vehicle?.ac && (
                        <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>AC</span>
                    )}
                </div>
            </div>
        </Link>
    );
}
