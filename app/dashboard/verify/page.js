'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

export default function VerifyGatePage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // OTP State
    const [phone, setPhone] = useState('');
    const [sendingOtp, setSendingOtp] = useState(false);
    const [verifyingOtp, setVerifyingOtp] = useState(false);
    const [otpSent, setOtpSent] = useState(false);
    const [otpCode, setOtpCode] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        const init = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { router.push('/auth/login'); return; }
            setUser(user);

            const { data: profile } = await supabase
                .from('profiles')
                .select('is_verified, phone')
                .eq('id', user.id)
                .single();

            if (profile?.is_verified) {
                router.push('/dashboard'); // Already verified!
                return;
            }
            if (profile?.phone) {
                setPhone(profile.phone);
            }
            setLoading(false);
        };
        init();
    }, [router]);

    const handleSendOtp = async () => {
        if (!phone.trim()) { setError('Please enter a phone number'); return; }
        setSendingOtp(true);
        setError('');
        setSuccess('');

        // MOCK OTP for demo purposes to avoid needing Twilio
        setTimeout(() => {
            setOtpSent(true);
            setSuccess('DEMO MODE: Use OTP 123456');
            setSendingOtp(false);
        }, 800);
    };

    const handleVerifyOtp = async () => {
        if (!otpCode.trim()) { setError('Please enter the OTP'); return; }
        setVerifyingOtp(true);
        setError('');
        setSuccess('');

        // MOCK OTP Verification
        setTimeout(async () => {
            if (otpCode.trim() === '123456') {
                // Update profile
                const { error: err } = await supabase.from('profiles').update({ is_verified: true, phone: phone.trim() }).eq('id', user.id);
                if (err) {
                    setError(err.message);
                } else {
                    setSuccess('Verified successfully! Redirecting...');
                    setTimeout(() => {
                        router.push('/dashboard');
                    }, 1000);
                }
            } else {
                setError('Invalid OTP code. Please use 123456.');
            }
            setVerifyingOtp(false);
        }, 800);
    };

    if (loading) return (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '10vh' }}>Loading...</div>
    );

    return (
        <div style={{ padding: '2rem 1rem', maxWidth: 500, margin: '10vh auto' }}>
            <div className="glass-card" style={{ padding: '2rem', textAlign: 'center' }}>
                <h1 style={{ marginBottom: '0.5rem', background: 'var(--primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                    Verify Your Account
                </h1>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
                    To ensure the safety of our community, all users must verify their phone number before booking or offering rides.
                </p>

                {error && <div style={{ background: '#fef2f2', color: '#dc2626', padding: '0.75rem', borderRadius: 8, marginBottom: '1rem', fontSize: '0.875rem' }}>{error}</div>}
                {success && <div style={{ background: '#f0fdf4', color: '#16a34a', padding: '0.75rem', borderRadius: 8, marginBottom: '1rem', fontSize: '0.875rem' }}>{success}</div>}

                <div style={{ textAlign: 'left', marginBottom: '1.5rem' }}>
                    <div className="input-group">
                        <label>Phone Number</label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <input
                                className="input"
                                type="tel"
                                placeholder="+91 9876543210"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                disabled={otpSent}
                                style={{ flex: 1 }}
                            />
                            {!otpSent && (
                                <button className="btn btn-primary" onClick={handleSendOtp} disabled={sendingOtp}>
                                    {sendingOtp ? 'Sending...' : 'Send OTP'}
                                </button>
                            )}
                        </div>
                    </div>

                    {otpSent && (
                        <div className="input-group" style={{ marginTop: '1rem' }}>
                            <label>Enter OTP</label>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <input
                                    className="input"
                                    type="text"
                                    placeholder="123456"
                                    value={otpCode}
                                    onChange={(e) => setOtpCode(e.target.value)}
                                    style={{ flex: 1 }}
                                />
                                <button className="btn btn-primary" onClick={handleVerifyOtp} disabled={verifyingOtp}>
                                    {verifyingOtp ? 'Checking...' : 'Verify'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <div style={{ marginTop: '2rem', fontSize: '0.875rem' }}>
                    <button onClick={() => supabase.auth.signOut().then(() => router.push('/'))} style={{ background: 'transparent', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', textDecoration: 'underline' }}>
                        Log out
                    </button>
                </div>
            </div>
        </div>
    );
}
