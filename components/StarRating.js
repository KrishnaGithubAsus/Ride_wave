'use client';
import styles from './StarRating.module.css';

export default function StarRating({ value = 0, onChange, size = 'md', readOnly = false }) {
    const stars = [1, 2, 3, 4, 5];

    const sizeClass = size === 'lg' ? styles.lg : size === 'sm' ? styles.sm : '';

    return (
        <div className={`${styles.stars} ${sizeClass} ${readOnly ? styles.readOnly : ''}`}>
            {stars.map((star) => (
                <button
                    key={star}
                    type="button"
                    disabled={readOnly}
                    className={`${styles.star} ${star <= value ? styles.filled : styles.empty}`}
                    onClick={() => onChange && onChange(star)}
                    aria-label={`Rate ${star} out of 5`}
                >
                    ★
                </button>
            ))}
        </div>
    );
}
