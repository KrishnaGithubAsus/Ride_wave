'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import styles from '../auth.module.css';

export default function RegisterPage() {
    const router = useRouter();
    const [full_name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    const handleRegister = async (e) => {
        e.preventDefault();
        if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
        setLoading(true);
        setError('');
        const { error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: { full_name },
                emailRedirectTo: `${window.location.origin}/auth/callback`,
            },
        });
        if (error) {
            setError(error.message);
            setLoading(false);
        } else {
            setSuccess(true);
        }
    };

    const handleGoogle = async () => {
        await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: `${window.location.origin}/auth/callback` },
        });
    };

    if (success) {
        return (
            <div className={styles.page}>
                <div className={styles.orb1} />
                <div className={styles.orb2} />
                <div className={styles.card}>
                    <div className={styles.successIcon}>✉️</div>
                    <h2 className={styles.title}>Check your inbox!</h2>
                    <p className={styles.subtitle}>
                        We sent a confirmation email to <strong>{email}</strong>. Click the link to activate your account.
                    </p>
                    <Link href="/auth/login" className="btn btn-primary" style={{ marginTop: '1.5rem', width: '100%', justifyContent: 'center' }}>
                        Go to Login →
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.page}>
            <div className={styles.orb1} />
            <div className={styles.orb2} />
            <div className={styles.card}>
                <div className={styles.header}>
                    <Link href="/" className={styles.logo}>
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                            <path d="M12 2L2 7L12 12L22 7L12 2Z" fill="url(#lg1r)" />
                            <path d="M2 17L12 22L22 17" stroke="url(#lg2r)" strokeWidth="2" strokeLinecap="round" />
                            <path d="M2 12L12 17L22 12" stroke="url(#lg2r)" strokeWidth="2" strokeLinecap="round" />
                            <defs>
                                <linearGradient id="lg1r" x1="2" y1="2" x2="22" y2="12">
                                    <stop stopColor="#6366f1" /><stop offset="1" stopColor="#a855f7" />
                                </linearGradient>
                                <linearGradient id="lg2r" x1="2" y1="12" x2="22" y2="22">
                                    <stop stopColor="#6366f1" /><stop offset="1" stopColor="#a855f7" />
                                </linearGradient>
                            </defs>
                        </svg>
                        RideWave
                    </Link>
                    <h1 className={styles.title}>Create your account</h1>
                    <p className={styles.subtitle}>Join 2M+ Indians sharing rides</p>
                </div>

                <button type="button" className={styles.googleBtn} onClick={handleGoogle}>
                    <svg width="18" height="18" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    Continue with Google
                </button>

                <div className={styles.divider}><span>or</span></div>

                <form onSubmit={handleRegister} className={styles.form}>
                    {error && <div className={styles.errorMsg}>{error}</div>}

                    <div className="input-group">
                        <label htmlFor="name">Full Name</label>
                        <input
                            id="name"
                            className="input"
                            type="text"
                            placeholder="Your full name"
                            value={full_name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />
                    </div>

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

                    <div className="input-group">
                        <label htmlFor="password">Password</label>
                        <input
                            id="password"
                            className="input"
                            type="password"
                            placeholder="At least 6 characters"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            minLength={6}
                        />
                    </div>

                    <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', marginTop: '0.5rem' }}>
                        {loading ? 'Creating account…' : 'Create Account'}
                    </button>
                </form>

                <p className={styles.switchLink}>
                    Already have an account?{' '}
                    <Link href="/auth/login">Sign in →</Link>
                </p>
            </div>
        </div>
    );
}
