'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getInitials } from '@/lib/utils';
import styles from './profile-edit.module.css';

export default function ProfileEditPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [success, setSuccess] = useState('');
    const [error, setError] = useState('');

    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [profilePhone, setProfilePhone] = useState('');
    const [bio, setBio] = useState('');
    const [avatarUrl, setAvatarUrl] = useState('');
    const [emailVerified, setEmailVerified] = useState(false);

    // OTP State
    const [sendingOtp, setSendingOtp] = useState(false);
    const [verifyingOtp, setVerifyingOtp] = useState(false);
    const [otpSent, setOtpSent] = useState(false);
    const [otpCode, setOtpCode] = useState('');
    const [phoneVerified, setPhoneVerified] = useState(false);

    const fileInputRef = useRef(null);

    useEffect(() => {
        const init = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { router.push('/auth/login'); return; }
            setUser(user);
            setEmailVerified(!!user.email_confirmed_at);

            const { data: profile } = await supabase
                .from('profiles')
                .select('full_name, phone, bio, avatar_url')
                .eq('id', user.id)
                .single();

            if (profile) {
                setFullName(profile.full_name || '');
                setPhone(profile.phone || '');
                setProfilePhone(profile.phone || '');
                setBio(profile.bio || '');
                setAvatarUrl(profile.avatar_url || '');
                setPhoneVerified(!!profile.phone);
            }
            setLoading(false);
        };
        init();
    }, []);

    const handleSendOtp = async () => {
        if (!phone.trim()) { setError('Please enter a phone number first'); return; }
        if (phone.trim() === profilePhone) { setError('This is already your saved phone number.'); return; }
        setSendingOtp(true);
        setError('');
        setSuccess('');

        // MOCK OTP for demo purposes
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
                const { error: err } = await supabase.from('profiles').update({ is_verified: true, phone: phone.trim() }).eq('id', user.id);
                if (err) {
                    setError(err.message);
                } else {
                    setPhoneVerified(true);
                    setProfilePhone(phone.trim());
                    setOtpSent(false);
                    setSuccess('Phone verified successfully!');
                }
            } else {
                setError('Invalid OTP code. Please use 123456.');
            }
            setVerifyingOtp(false);
        }, 800);
    };

    const handleAvatarUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (!validTypes.includes(file.type)) {
            setError('Please select a valid image (JPG, PNG, GIF, or WebP).');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setError('Image must be smaller than 5MB.');
            return;
        }

        setUploading(true);
        setError('');
        setSuccess('');

        const ext = file.name.split('.').pop();
        const filePath = `${user.id}/avatar.${ext}`;

        const { error: uploadErr } = await supabase.storage
            .from('avatars')
            .upload(filePath, file, { upsert: true, contentType: file.type });

        if (uploadErr) {
            setError(`Upload failed: ${uploadErr.message}`);
            setUploading(false);
            return;
        }

        const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(filePath);
        const newAvatarUrl = urlData?.publicUrl + `?t=${Date.now()}`;

        const { error: profileErr } = await supabase
            .from('profiles')
            .update({ avatar_url: newAvatarUrl, updated_at: new Date().toISOString() })
            .eq('id', user.id);

        if (profileErr) {
            setError(profileErr.message);
        } else {
            setAvatarUrl(newAvatarUrl);
            setSuccess('Profile photo updated!');
            await supabase.auth.updateUser({ data: { avatar_url: newAvatarUrl } });
        }
        setUploading(false);
    };

    const handleRemoveAvatar = async () => {
        setUploading(true);
        setError('');
        const { error: err } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', user.id);
        if (err) { setError(err.message); } else {
            setAvatarUrl('');
            setSuccess('Photo removed.');
            await supabase.auth.updateUser({ data: { avatar_url: null } });
        }
        setUploading(false);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setSuccess('');

        const { error: err } = await supabase
            .from('profiles')
            .update({
                full_name: fullName.trim(),
                phone: phone.trim() || null,
                bio: bio.trim() || null,
                updated_at: new Date().toISOString(),
            })
            .eq('id', user.id);

        if (err) {
            setError(err.message);
        } else {
            setSuccess('Profile updated successfully!');
            await supabase.auth.updateUser({
                data: { full_name: fullName.trim() },
            });
        }
        setSaving(false);
    };

    if (loading) return (
        <div className={styles.page}>
            <div className="container">
                <div className={styles.skeleton} />
            </div>
        </div>
    );

    return (
        <div className={styles.page}>
            <div className={styles.orb} />
            <div className="container">
                <div className={styles.header}>
                    <Link href="/dashboard" className={styles.back}>← Dashboard</Link>
                    <h1 className={styles.title}>Edit Profile</h1>
                    <p className={styles.subtitle}>Update your personal information</p>
                </div>

                <div className={styles.grid}>
                    {/* Avatar upload section */}
                    <div className={styles.avatarSection}>
                        <div className={`${styles.avatarCard} glass-card`}>
                            <div
                                className={styles.avatarPreview}
                                onClick={() => !uploading && fileInputRef.current?.click()}
                                title="Click to change photo"
                                style={{ cursor: uploading ? 'wait' : 'pointer' }}
                            >
                                {uploading ? (
                                    <div className={styles.uploadingSpinner}>
                                        <div className={styles.spinner} />
                                    </div>
                                ) : avatarUrl ? (
                                    <img src={avatarUrl} alt={fullName} className={styles.avatarImg} />
                                ) : (
                                    <div className={styles.avatarFallback}>
                                        {getInitials(fullName || 'User')}
                                    </div>
                                )}
                                {!uploading && (
                                    <div className={styles.avatarOverlay}>
                                        <span>📷</span>
                                        <span>{avatarUrl ? 'Change' : 'Add Photo'}</span>
                                    </div>
                                )}
                            </div>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/gif,image/webp"
                                onChange={handleAvatarUpload}
                                style={{ display: 'none' }}
                                id="avatar-upload"
                            />
                            <p className={styles.avatarHint}>Click avatar to upload photo<br />Max 5MB · JPG, PNG, GIF, WebP</p>
                            {avatarUrl && (
                                <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={handleRemoveAvatar}
                                    disabled={uploading}
                                    style={{ marginTop: '0.75rem', width: '100%' }}
                                >
                                    🗑 Remove Photo
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Form */}
                    <form onSubmit={handleSave} className={`${styles.formCard} glass-card`}>
                        {success && <div className={styles.successMsg}>{success}</div>}
                        {error && <div className={styles.errorMsg}>{error}</div>}

                        <div className="input-group">
                            <label htmlFor="fullName">Full Name</label>
                            <input
                                id="fullName"
                                className="input"
                                type="text"
                                placeholder="Your full name"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                required
                            />
                        </div>

                        <div className="input-group">
                            <label htmlFor="phone">Phone Number</label>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <input
                                    id="phone"
                                    className="input"
                                    type="tel"
                                    placeholder="+91 9876543210"
                                    value={phone}
                                    onChange={(e) => {
                                        setPhone(e.target.value);
                                        setPhoneVerified(false);
                                    }}
                                    style={{ flex: 1 }}
                                />
                                {phone && !phoneVerified && !otpSent && (
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={handleSendOtp}
                                        disabled={sendingOtp}
                                    >
                                        {sendingOtp ? 'Sending...' : 'Verify'}
                                    </button>
                                )}
                                {phoneVerified && (
                                    <div className={styles.verifiedBadge}>
                                        ✓ Verified
                                    </div>
                                )}
                            </div>
                        </div>

                        {otpSent && !phoneVerified && (
                            <div className="input-group" style={{ background: 'var(--bg-glass)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                                <label htmlFor="otpCode">Enter OTP</label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input
                                        id="otpCode"
                                        className="input"
                                        type="text"
                                        placeholder="123456"
                                        value={otpCode}
                                        onChange={(e) => setOtpCode(e.target.value)}
                                        style={{ flex: 1 }}
                                    />
                                    <button
                                        type="button"
                                        className="btn btn-primary"
                                        onClick={handleVerifyOtp}
                                        disabled={verifyingOtp}
                                    >
                                        {verifyingOtp ? 'Checking...' : 'Confirm'}
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="input-group">
                            <label htmlFor="bio">Bio</label>
                            <textarea
                                id="bio"
                                className="input"
                                style={{ minHeight: 100, resize: 'vertical' }}
                                placeholder="Tell others about yourself — what kind of traveller are you?"
                                value={bio}
                                onChange={(e) => setBio(e.target.value)}
                            />
                        </div>

                        {/* Email section with verification badge */}
                        <div className={styles.email}>
                            <span className={styles.emailLabel}>Email</span>
                            <div className={styles.emailRow}>
                                <span className={styles.emailValue}>{user?.email}</span>
                                {emailVerified ? (
                                    <span className={styles.emailVerified}>✓ Verified</span>
                                ) : (
                                    <span className={styles.emailUnverified}>⚠ Not Verified</span>
                                )}
                            </div>
                            <span className={styles.hint}>Email cannot be changed here</span>
                        </div>

                        <div className={styles.actions}>
                            <Link href="/dashboard" className="btn btn-secondary">Cancel</Link>
                            <button type="submit" className="btn btn-primary" disabled={saving}>
                                {saving ? 'Saving…' : '💾 Save Changes'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
