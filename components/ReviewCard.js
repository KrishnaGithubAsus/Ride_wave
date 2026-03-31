import StarRating from './StarRating';
import VerifiedBadge from './VerifiedBadge';
import { getInitials, formatDate } from '@/lib/utils';
import styles from './ReviewCard.module.css';

export default function ReviewCard({ review }) {
    const { reviewer, rating, comment, created_at } = review;
    const name = reviewer?.full_name || 'Anonymous';

    return (
        <div className={`${styles.card} glass-card`}>
            <div className={styles.header}>
                <div className="avatar" style={{ width: 36, height: 36, fontSize: '0.75rem' }}>
                    {reviewer?.avatar_url
                        ? <img src={reviewer.avatar_url} alt={name} />
                        : getInitials(name)
                    }
                </div>
                <div className={styles.meta}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                        <span className={styles.name}>{name}</span>
                        <VerifiedBadge
                            isVerified={reviewer?.is_verified}
                            status={reviewer?.verification_status}
                        />
                    </div>
                    <span className={styles.date}>{formatDate(created_at)}</span>
                </div>
                <StarRating value={rating} readOnly size="sm" />
            </div>
            {comment && <p className={styles.comment}>"{comment}"</p>}
        </div>
    );
}
