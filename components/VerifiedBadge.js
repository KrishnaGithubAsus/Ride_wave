import React from 'react';

// Badge Tier Logic:
// 1. none/false -> No badge
// 2. true / 'pending' -> Yellow Badge (Phone/Email verified, awaiting admin approval)
// 3. 'approved' -> Green Badge (Admin Approved)

export default function VerifiedBadge({ isVerified, status }) {
    if (!isVerified) return null;

    const isApproved = status === 'approved';
    const badgeClass = isApproved ? 'badge-success' : 'badge-warning';
    const text = isApproved ? '✓ Official' : '✓ Verified';
    const title = isApproved ? 'Admin Approved Driver' : 'Phone & Email Verified';

    return (
        <span
            className={`badge ${badgeClass}`}
            style={{ fontSize: '0.65rem', marginLeft: '0.5rem', display: 'inline-flex', alignItems: 'center' }}
            title={title}
        >
            {text}
        </span>
    );
}
