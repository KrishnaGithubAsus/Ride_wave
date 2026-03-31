'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import StarRating from './StarRating';
import styles from './ReviewModal.module.css';

export default function ReviewModal({ booking, currentUserId, revieweeId, onClose, onSuccess }) {
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (rating === 0) { setError('Please select a star rating'); return; }
        setLoading(true);
        setError('');

        const { error: err } = await supabase.from('reviews').insert({
            booking_id: booking.id,
            reviewer_id: currentUserId,
            reviewee_id: revieweeId,
            rating,
            comment: comment.trim() || null,
        });

        if (err) {
            setError(err.message);
            setLoading(false);
        } else {
            onSuccess?.();
            onClose();
        }
    };

    return (
        <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className={styles.modal}>
                <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
                <h2 className={styles.title}>Leave a Review</h2>
                <p className={styles.subtitle}>Help the community by sharing your experience</p>

                <form onSubmit={handleSubmit} className={styles.form}>
                    {error && <div className={styles.error}>{error}</div>}

                    <div className={styles.ratingRow}>
                        <span className={styles.ratingLabel}>Your rating</span>
                        <StarRating value={rating} onChange={setRating} size="lg" />
                    </div>

                    <div className="input-group">
                        <label htmlFor="rev-comment">Comment (optional)</label>
                        <textarea
                            id="rev-comment"
                            className="input"
                            style={{ minHeight: 80, resize: 'vertical' }}
                            placeholder="Describe your experience..."
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                        />
                    </div>

                    <div className={styles.actions}>
                        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                        <button type="submit" className="btn btn-primary" disabled={loading || rating === 0}>
                            {loading ? 'Submitting…' : '⭐ Submit Review'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
