'use client';
import { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import styles from '../auth.module.css';

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [msg, setMsg] = useState('');
    const [error, setError] = useState('');

    const handleReset = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setMsg('');

        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/auth/reset-password`,
        });

        if (err) {
            setError(err.message);
        } else {
            setMsg('Password reset link sent! Check your email.');
        }
        setLoading(false);
    };

    return (
        <div className={styles.page}>
            <div className={styles.orb1} />
            <div className={styles.orb2} />
            <div className={styles.card}>
                <div className={styles.header}>
                    <Link href="/" className={styles.logo}>
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                            <path d="M12 2L2 7L12 12L22 7L12 2Z" fill="url(#lg1)" />
                            <path d="M2 17L12 22L22 17" stroke="url(#lg2)" strokeWidth="2" strokeLinecap="round" />
                            <path d="M2 12L12 17L22 12" stroke="url(#lg2)" strokeWidth="2" strokeLinecap="round" />
                            <defs>
                                <linearGradient id="lg1" x1="2" y1="2" x2="22" y2="12">
                                    <stop stopColor="#6366f1" /><stop offset="1" stopColor="#a855f7" />
                                </linearGradient>
                                <linearGradient id="lg2" x1="2" y1="12" x2="22" y2="22">
                                    <stop stopColor="#6366f1" /><stop offset="1" stopColor="#a855f7" />
                                </linearGradient>
                            </defs>
                        </svg>
                        RideWave
                    </Link>
                    <h1 className={styles.title}>Reset Password</h1>
                    <p className={styles.subtitle}>Enter your email to receive a reset link</p>
                </div>

                <form onSubmit={handleReset} className={styles.form}>
                    {msg && <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', color: '#34d399', padding: '0.65rem', borderRadius: '8px', fontSize: '0.85rem' }}>{msg}</div>}
                    {error && <div className={styles.errorMsg}>{error}</div>}

                    <div className="input-group">
                        <label htmlFor="email">Email address</label>
                        <input
                            id="email"
                            className="input"
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', marginTop: '0.5rem' }}>
                        {loading ? 'Sending...' : 'Send Reset Link'}
                    </button>
                </form>

                <p className={styles.switchLink}>
                    <Link href="/auth/login">← Back to Login</Link>
                </p>
            </div>
        </div>
    );
}
