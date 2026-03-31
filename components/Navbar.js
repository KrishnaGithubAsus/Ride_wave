'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getInitials } from '@/lib/utils';
import NotificationBell from './NotificationBell';
import styles from './Navbar.module.css';

export default function Navbar() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [pendingRequests, setPendingRequests] = useState(0);

    const loadUserData = async (uid) => {
        const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', uid)
            .single();
        // Only admin if role is explicitly 'admin'
        setIsAdmin(profile?.role === 'admin');

        // Count pending booking requests for this user's rides
        const { data: myRides } = await supabase
            .from('rides')
            .select('id')
            .eq('driver_id', uid)
            .eq('status', 'active');
        if (myRides && myRides.length > 0) {
            const rideIds = myRides.map(r => r.id);
            const { count } = await supabase
                .from('bookings')
                .select('id', { count: 'exact', head: true })
                .in('ride_id', rideIds)
                .eq('status', 'pending');
            setPendingRequests(count || 0);
        } else {
            setPendingRequests(0);
        }
    };

    useEffect(() => {
        let realtimeChannel = null;

        const getUser = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            setUser(user);
            if (user) {
                await loadUserData(user.id);

                // Real-time: refresh pending count when bookings or notifications change
                realtimeChannel = supabase
                    .channel('navbar-realtime')
                    .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, () => {
                        loadUserData(user.id);
                    })
                    .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
                        loadUserData(user.id);
                    })
                    .subscribe();
            }
        };
        getUser();

        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
            const u = session?.user || null;
            setUser(u);
            if (u) {
                await loadUserData(u.id);
            } else {
                setIsAdmin(false);
                setPendingRequests(0);
            }
        });

        const handleScroll = () => setScrolled(window.scrollY > 20);
        window.addEventListener('scroll', handleScroll);

        return () => {
            subscription.unsubscribe();
            window.removeEventListener('scroll', handleScroll);
            if (realtimeChannel) supabase.removeChannel(realtimeChannel);
        };
    }, []);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        setUser(null);
        setIsAdmin(false);
        setPendingRequests(0);
        setMenuOpen(false);
        router.push('/');
    };

    return (
        <nav className={`${styles.navbar} ${scrolled ? styles.scrolled : ''}`}>
            <div className={styles.inner}>
                <Link href="/" className={styles.logo}>
                    <div className={styles.logoIcon}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                            <path d="M12 2L2 7L12 12L22 7L12 2Z" fill="url(#grad1)" />
                            <path d="M2 17L12 22L22 17" stroke="url(#grad2)" strokeWidth="2" strokeLinecap="round" />
                            <path d="M2 12L12 17L22 12" stroke="url(#grad2)" strokeWidth="2" strokeLinecap="round" />
                            <defs>
                                <linearGradient id="grad1" x1="2" y1="2" x2="22" y2="12">
                                    <stop stopColor="#6366f1" />
                                    <stop offset="1" stopColor="#a855f7" />
                                </linearGradient>
                                <linearGradient id="grad2" x1="2" y1="12" x2="22" y2="22">
                                    <stop stopColor="#6366f1" />
                                    <stop offset="1" stopColor="#a855f7" />
                                </linearGradient>
                            </defs>
                        </svg>
                    </div>
                    <span>RideWave</span>
                </Link>

                <div className={styles.navLinks}>
                    <Link href="/search" className={styles.navLink}>Find a Ride</Link>
                    <Link href="/publish" className={styles.navLink}>Offer a Ride</Link>
                </div>

                <div className={styles.navActions}>
                    {user ? (
                        <div className={styles.userMenu} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            {/* Notification Bell */}
                            <NotificationBell userId={user.id} />

                            <button className={styles.userBtn} onClick={() => setMenuOpen(!menuOpen)}>
                                <div className="avatar">
                                    {user.user_metadata?.avatar_url ? (
                                        <img src={user.user_metadata.avatar_url} alt="Avatar" />
                                    ) : (
                                        getInitials(user.user_metadata?.full_name || user.email)
                                    )}
                                </div>
                                <span className={styles.userName}>{user.user_metadata?.full_name || 'Profile'}</span>
                                <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" className={menuOpen ? styles.chevronUp : ''}>
                                    <path d="M2.5 4.5L6 8L9.5 4.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                                </svg>
                            </button>

                            {menuOpen && (
                                <div className={styles.dropdown}>
                                    <Link href="/dashboard" className={styles.dropdownItem} onClick={() => setMenuOpen(false)}>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 21V9" /></svg>
                                        Dashboard
                                    </Link>
                                    <Link href="/dashboard/profile" className={styles.dropdownItem} onClick={() => setMenuOpen(false)}>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                                        Edit Profile
                                    </Link>
                                    <Link href="/dashboard/my-rides" className={styles.dropdownItem} onClick={() => setMenuOpen(false)}>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
                                        My Rides
                                    </Link>
                                    <Link href="/dashboard/booking-requests" className={styles.dropdownItem} onClick={() => setMenuOpen(false)} style={{ position: 'relative' }}>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.68A2 2 0 012 .84h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 8.64a16 16 0 006.29 6.29l1.42-1.42a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z" /></svg>
                                        Booking Requests
                                        {pendingRequests > 0 && (
                                            <span style={{ position: 'absolute', top: '50%', right: '1rem', transform: 'translateY(-50%)', background: 'linear-gradient(135deg,#f59e0b,#ef4444)', color: 'white', fontSize: '0.65rem', fontWeight: 700, padding: '0.1rem 0.4rem', borderRadius: '999px', minWidth: '18px', textAlign: 'center' }}>
                                                {pendingRequests}
                                            </span>
                                        )}
                                    </Link>
                                    <Link href="/dashboard/my-bookings" className={styles.dropdownItem} onClick={() => setMenuOpen(false)}>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" /></svg>
                                        My Bookings
                                    </Link>
                                    {/* Admin panel — ONLY visible when role === 'admin' */}
                                    {isAdmin && (
                                        <Link href="/admin" className={styles.dropdownItem} onClick={() => setMenuOpen(false)}>
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>
                                            Admin Panel
                                        </Link>
                                    )}
                                    <div className={styles.dropdownDivider} />
                                    <button className={styles.dropdownItem} onClick={handleLogout}>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" /></svg>
                                        Sign Out
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className={styles.authBtns}>
                            <Link href="/auth/login" className="btn btn-ghost">Log In</Link>
                            <Link href="/auth/register" className="btn btn-primary">Sign Up</Link>
                        </div>
                    )}
                </div>

                <button className={styles.mobileToggle} onClick={() => setMenuOpen(!menuOpen)}>
                    <span className={`${styles.hamburger} ${menuOpen ? styles.open : ''}`} />
                </button>
            </div>

            {menuOpen && (
                <div className={styles.mobileMenu}>
                    <Link href="/search" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Find a Ride</Link>
                    <Link href="/publish" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Offer a Ride</Link>
                    {user ? (
                        <>
                            <Link href="/dashboard" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Dashboard</Link>
                            <Link href="/dashboard/booking-requests" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Booking Requests {pendingRequests > 0 && `(${pendingRequests})`}</Link>
                            <Link href="/dashboard/my-bookings" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>My Bookings</Link>
                            {isAdmin && <Link href="/admin" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Admin Panel</Link>}
                            <button className={styles.mobileLink} onClick={handleLogout}>Sign Out</button>
                        </>
                    ) : (
                        <>
                            <Link href="/auth/login" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Log In</Link>
                            <Link href="/auth/register" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Sign Up</Link>
                        </>
                    )}
                </div>
            )}
        </nav>
    );
}
