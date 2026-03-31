'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import styles from '../auth.module.css';

export default function ResetPasswordPage() {
    const router = useRouter();
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [msg, setMsg] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        // Triggered by the email link to handle the actual recovery session via hash
        supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'PASSWORD_RECOVERY') {
                console.log('Password recovery mode enabled.');
            }
        });
    }, []);

    const handleUpdate = async (e) => {
        e.preventDefault();
        if (password.length < 6) { setError('Password must be at least 6 characters'); return; }

        setLoading(true);
        setError('');

        const { error: err } = await supabase.auth.updateUser({ password });

        if (err) {
            setError(err.message);
        } else {
            setMsg('Password updated successfully! Redirecting...');
            setTimeout(() => router.push('/dashboard'), 2000);
        }
        setLoading(false);
    };

    return (
        <div className={styles.page}>
            <div className={styles.orb1} />
            <div className={styles.orb2} />
            <div className={styles.card}>
                <div className={styles.header}>
                    <h1 className={styles.title}>Update Password</h1>
                    <p className={styles.subtitle}>Enter your new password below</p>
                </div>

                <form onSubmit={handleUpdate} className={styles.form}>
                    {msg && <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', color: '#34d399', padding: '0.65rem', borderRadius: '8px', fontSize: '0.85rem' }}>{msg}</div>}
                    {error && <div className={styles.errorMsg}>{error}</div>}

                    <div className="input-group">
                        <label htmlFor="new-password">New Password</label>
                        <input
                            id="new-password"
                            className="input"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>

                    <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', marginTop: '0.5rem' }}>
                        {loading ? 'Updating...' : 'Update Password'}
                    </button>
                </form>
            </div>
        </div>
    );
}
