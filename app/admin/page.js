'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { formatDate, formatTime, formatPrice } from '@/lib/utils';
import { getInitials } from '@/lib/utils';
import LocationAutocomplete from '@/components/LocationAutocomplete';
import VerifiedBadge from '@/components/VerifiedBadge';
import styles from './admin.module.css';

export default function AdminPage() {
    const router = useRouter();
    const [adminUser, setAdminUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({ users: 0, rides: 0, bookings: 0, reviews: 0 });
    const [users, setUsers] = useState([]);
    const [rides, setRides] = useState([]);
    const [blockedList, setBlockedList] = useState([]);
    const [tab, setTab] = useState('users');

    // User detail panel
    const [selectedUser, setSelectedUser] = useState(null);
    const [userDetail, setUserDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [blockReason, setBlockReason] = useState('');
    const [blockMsg, setBlockMsg] = useState('');

    // Demo ride form state
    const [demoFrom, setDemoFrom] = useState(null);
    const [demoTo, setDemoTo] = useState(null);
    const [demoDate, setDemoDate] = useState('');
    const [demoTime, setDemoTime] = useState('08:00');
    const [demoPrice, setDemoPrice] = useState('500');
    const [demoSeats, setDemoSeats] = useState('4');
    const [demoDesc, setDemoDesc] = useState('');
    const [demoAc, setDemoAc] = useState(true);
    const [demoSaving, setDemoSaving] = useState(false);
    const [demoSuccess, setDemoSuccess] = useState('');
    const [demoError, setDemoError] = useState('');

    useEffect(() => {
        const init = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { router.push('/auth/login'); return; }

            const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
            if (!profile || profile.role !== 'admin') { router.push('/'); return; }

            setAdminUser(user);
            const tmrw = new Date();
            tmrw.setDate(tmrw.getDate() + 1);
            setDemoDate(tmrw.toISOString().split('T')[0]);

            await Promise.all([fetchStats(), fetchUsers(), fetchRides(), fetchBlocked()]);
            setLoading(false);
        };
        init();
    }, []);

    const fetchStats = async () => {
        const [u, r, b, rev] = await Promise.all([
            supabase.from('profiles').select('*', { count: 'exact', head: true }),
            supabase.from('rides').select('*', { count: 'exact', head: true }),
            supabase.from('bookings').select('*', { count: 'exact', head: true }),
            supabase.from('reviews').select('*', { count: 'exact', head: true }),
        ]);
        if (u.error) console.error('stats users error:', u.error);
        setStats({ users: u.count ?? 0, rides: r.count ?? 0, bookings: b.count ?? 0, reviews: rev.count ?? 0 });
    };

    const fetchUsers = async () => {
        // Fetch profiles
        const { data: profiles, error: profilesError } = await supabase
            .from('profiles')
            .select('id, full_name, phone, bio, avatar_url, rating, total_trips, role, is_verified, verification_status, created_at')
            .order('created_at', { ascending: false })
            .limit(50);

        if (profilesError) {
            console.error('fetchUsers profiles error:', profilesError);
        }

        // Fetch emails via RPC (reads auth.users — security definer function)
        const { data: emails, error: emailsError } = await supabase.rpc('get_user_emails');
        if (emailsError) console.error('get_user_emails RPC error:', emailsError);

        const emailMap = {};
        (emails || []).forEach(e => { emailMap[e.id] = e; });

        const merged = (profiles || []).map(p => ({
            ...p,
            email: emailMap[p.id]?.email || null,
            email_confirmed_at: emailMap[p.id]?.email_confirmed_at || null,
        }));
        setUsers(merged);
    };

    const fetchRides = async () => {
        const { data } = await supabase
            .from('rides')
            .select('id, departure_time, price, seats_total, seats_available, status, description, from_city:cities!rides_from_city_id_fkey(name), to_city:cities!rides_to_city_id_fkey(name), driver:profiles!rides_driver_id_fkey(id, full_name)')
            .order('created_at', { ascending: false })
            .limit(50);
        setRides(data || []);
    };

    const fetchBlocked = async () => {
        const { data } = await supabase
            .from('blocked_users')
            .select('*')
            .order('created_at', { ascending: false });
        setBlockedList(data || []);
    };

    const openUserDetail = async (user) => {
        setSelectedUser(user);
        setDetailLoading(true);
        setBlockMsg('');

        const [{ data: reviews }, { data: rides }] = await Promise.all([
            supabase.from('reviews')
                .select('*, reviewer:profiles!reviews_reviewer_id_fkey(full_name)')
                .eq('reviewee_id', user.id)
                .order('created_at', { ascending: false }),
            supabase.from('rides')
                .select('id, departure_time, price, status, from_city:cities!rides_from_city_id_fkey(name), to_city:cities!rides_to_city_id_fkey(name)')
                .eq('driver_id', user.id)
                .order('departure_time', { ascending: false })
                .limit(10),
        ]);

        // Check if already blocked
        const { data: blocked } = await supabase
            .from('blocked_users')
            .select('id')
            .or(`blocked_email.eq.${user.email},blocked_phone.eq.${user.phone}`)
            .limit(1);

        setUserDetail({ reviews: reviews || [], rides: rides || [], isBlocked: (blocked || []).length > 0 });
        setDetailLoading(false);
    };

    const closePanel = () => {
        setSelectedUser(null);
        setUserDetail(null);
        setBlockReason('');
        setBlockMsg('');
    };

    const toggleVerify = async (userId, current) => {
        const newStatus = !current ? 'approved' : 'none';
        await supabase.from('profiles').update({ is_verified: !current, verification_status: newStatus }).eq('id', userId);
        setUsers(users.map(u => u.id === userId ? { ...u, is_verified: !current, verification_status: newStatus } : u));
    };

    const cancelRide = async (rideId) => {
        if (!confirm('Cancel this ride?')) return;
        await supabase.from('rides').update({ status: 'cancelled' }).eq('id', rideId);
        setRides(rides.map(r => r.id === rideId ? { ...r, status: 'cancelled' } : r));
    };

    const blockUser = async (type) => {
        if (!selectedUser) return;
        const value = type === 'email' ? selectedUser.email : selectedUser.phone;
        if (!value) { setBlockMsg(`This user has no ${type} to block.`); return; }

        const payload = {
            reason: blockReason.trim() || 'Blocked by admin',
            blocked_by: adminUser.id,
        };
        if (type === 'email') payload.blocked_email = value;
        else payload.blocked_phone = value;

        const { error } = await supabase.from('blocked_users').insert(payload);
        if (error) { setBlockMsg(`Failed: ${error.message}`); return; }

        setBlockMsg(`✅ ${type === 'email' ? 'Email' : 'Phone'} blocked successfully.`);
        setUserDetail(d => ({ ...d, isBlocked: true }));
        fetchBlocked();
    };

    const unblockUser = async (id) => {
        await supabase.from('blocked_users').delete().eq('id', id);
        fetchBlocked();
    };

    const unblockUserFromPanel = async (type) => {
        if (!selectedUser) return;
        const col = type === 'email' ? 'blocked_email' : 'blocked_phone';
        const val = type === 'email' ? selectedUser.email : selectedUser.phone;
        if (!val) return;
        const { error } = await supabase.from('blocked_users').delete().eq(col, val);
        if (error) { setBlockMsg(`Failed: ${error.message}`); return; }
        setBlockMsg(`✅ ${type === 'email' ? 'Email' : 'Phone'} unblocked successfully.`);
        setUserDetail(d => ({ ...d, isBlocked: false }));
        fetchBlocked();
    };

    const createDemoRide = async (e) => {
        e.preventDefault();
        if (!demoFrom || !demoTo) { setDemoError('Please select both cities'); return; }
        if (demoFrom.id === demoTo.id) { setDemoError('Departure and destination must be different'); return; }
        setDemoSaving(true);
        setDemoError('');
        setDemoSuccess('');

        let vehicleId = null;
        const { data: vehicles } = await supabase.from('vehicles').select('id').eq('user_id', adminUser.id).limit(1);

        if (vehicles && vehicles.length > 0) {
            vehicleId = vehicles[0].id;
        } else {
            const { data: newVehicle } = await supabase
                .from('vehicles')
                .insert({ user_id: adminUser.id, make: 'Demo', model: 'Vehicle', year: 2024, color: 'White', plate_number: 'DEMO-0000', ac: demoAc })
                .select('id').single();
            vehicleId = newVehicle?.id;
        }

        const departureTime = new Date(`${demoDate}T${demoTime}:00`).toISOString();
        const seatsNum = parseInt(demoSeats) || 4;

        const { data: newRide, error: err } = await supabase
            .from('rides')
            .insert({
                driver_id: adminUser.id,
                vehicle_id: vehicleId,
                from_city_id: demoFrom.id,
                to_city_id: demoTo.id,
                departure_time: departureTime,
                price: parseInt(demoPrice) || 500,
                seats_total: seatsNum,
                seats_available: seatsNum,
                description: demoDesc.trim() || `Demo ride from ${demoFrom.name} to ${demoTo.name}`,
                status: 'active',
                preferences: { no_smoking: true, music: true, pets: false },
            })
            .select('id').single();

        if (err) {
            setDemoError(err.message);
        } else {
            setDemoSuccess(`✅ Demo ride created! ID: ${newRide.id.slice(0, 8)}…`);
            fetchStats();
            fetchRides();
            setDemoFrom(null);
            setDemoTo(null);
            setDemoDesc('');
        }
        setDemoSaving(false);
    };

    const getRatingDisplay = (rating) => {
        if (rating == null) return 'New';
        return Number(rating).toFixed(1);
    };

    if (loading) return <div className={styles.loading}>Loading admin panel…</div>;

    const statCards = [
        { icon: '👥', label: 'Total Users', value: stats.users },
        { icon: '🚗', label: 'Total Rides', value: stats.rides },
        { icon: '🎫', label: 'Total Bookings', value: stats.bookings },
        { icon: '⭐', label: 'Total Reviews', value: stats.reviews },
    ];

    return (
        <div className={styles.page}>
            <div className="container">
                <div className={styles.header}>
                    <div>
                        <h1 className={styles.title}>Admin Panel</h1>
                        <p className={styles.subtitle}>Manage users, rides, and platform health</p>
                    </div>
                </div>

                {/* Stats */}
                <div className={styles.statsGrid}>
                    {statCards.map(s => (
                        <div key={s.label} className={`${styles.statCard} glass-card`}>
                            <span className={styles.statIcon}>{s.icon}</span>
                            <div className={styles.statValue}>{s.value.toLocaleString()}</div>
                            <div className={styles.statLabel}>{s.label}</div>
                        </div>
                    ))}
                </div>

                {/* Tabs */}
                <div className={styles.tabs}>
                    <button className={`${styles.tab} ${tab === 'users' ? styles.tabActive : ''}`} onClick={() => setTab('users')}>👥 Users</button>
                    <button className={`${styles.tab} ${tab === 'rides' ? styles.tabActive : ''}`} onClick={() => setTab('rides')}>🚗 Rides</button>
                    <button className={`${styles.tab} ${tab === 'blocked' ? styles.tabActive : ''}`} onClick={() => setTab('blocked')}>🚫 Blocked ({blockedList.length})</button>
                    <button className={`${styles.tab} ${tab === 'demo' ? styles.tabActive : ''}`} onClick={() => setTab('demo')}>➕ Add Demo Ride</button>
                </div>

                {/* Users Table */}
                {tab === 'users' && (
                    <div className={`${styles.tableWrap} glass-card`}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Email</th>
                                    <th>Phone</th>
                                    <th>Rating</th>
                                    <th>Trips</th>
                                    <th>Role</th>
                                    <th>Verified</th>
                                    <th>Joined</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map(u => {
                                    const isBlocked = blockedList.some(b => b.blocked_email === u.email || b.blocked_phone === u.phone);
                                    return (
                                        <tr key={u.id} className={isBlocked ? styles.blockedRow : ''}>
                                            <td>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <Link href={`/profile/${u.id}`} className={styles.nameLink}>
                                                        {u.full_name || '—'}
                                                    </Link>
                                                    {isBlocked && <span title="Blocked" style={{ fontSize: '1rem' }}>🚫</span>}
                                                </div>
                                            </td>
                                            <td className={styles.emailCell}>
                                                {u.email || '—'}
                                                {u.email_confirmed_at && <span className={styles.emailVerifiedBadge}>✓</span>}
                                            </td>
                                            <td>{u.phone || '—'}</td>
                                            <td>⭐ {getRatingDisplay(u.rating)}</td>
                                            <td>{u.total_trips || 0}</td>
                                            <td>
                                                <span className={`badge badge-${u.role === 'admin' ? 'warning' : 'primary'}`}>{u.role}</span>
                                            </td>
                                            <td>
                                                <VerifiedBadge isVerified={u.is_verified} status={u.verification_status} />
                                                {!u.is_verified && <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>Not Verified</span>}
                                            </td>
                                            <td style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                                                {formatDate(u.created_at)}
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                                    <button
                                                        className="btn btn-sm btn-secondary"
                                                        onClick={() => openUserDetail(u)}
                                                    >
                                                        👁 View
                                                    </button>
                                                    <button
                                                        className={`btn btn-sm ${u.is_verified ? 'btn-danger' : 'btn-success'}`}
                                                        onClick={() => toggleVerify(u.id, u.is_verified)}
                                                    >
                                                        {u.is_verified ? 'Unverify' : 'Verify'}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Rides Table */}
                {tab === 'rides' && (
                    <div className={`${styles.tableWrap} glass-card`}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>Route</th>
                                    <th>Driver</th>
                                    <th>Departure</th>
                                    <th>Price</th>
                                    <th>Seats</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rides.map(r => (
                                    <tr key={r.id}>
                                        <td>
                                            <Link href={`/ride/${r.id}`} className={styles.nameLink}>
                                                {r.from_city?.name} → {r.to_city?.name}
                                            </Link>
                                        </td>
                                        <td>
                                            {r.driver?.id
                                                ? <button className={styles.linkBtn} onClick={() => openUserDetail({ id: r.driver.id, full_name: r.driver.full_name })}>{r.driver.full_name || '—'}</button>
                                                : '—'
                                            }
                                        </td>
                                        <td style={{ fontSize: '0.75rem' }}>
                                            {formatDate(r.departure_time)}<br />
                                            <span style={{ color: 'var(--text-tertiary)' }}>{formatTime(r.departure_time)}</span>
                                        </td>
                                        <td>{formatPrice(r.price)}</td>
                                        <td>{r.seats_available}/{r.seats_total}</td>
                                        <td>
                                            <span className={`badge badge-${r.status === 'active' ? 'success' : r.status === 'cancelled' ? 'danger' : 'warning'}`}>
                                                {r.status}
                                            </span>
                                        </td>
                                        <td>
                                            {r.status === 'active' && (
                                                <button className="btn btn-danger btn-sm" onClick={() => cancelRide(r.id)}>Cancel</button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Blocked Users */}
                {tab === 'blocked' && (
                    <div className={`${styles.tableWrap} glass-card`}>
                        {blockedList.length === 0 ? (
                            <div className={styles.emptyState}>No blocked emails or phone numbers yet.</div>
                        ) : (
                            <table className={styles.table}>
                                <thead>
                                    <tr>
                                        <th>Blocked Email</th>
                                        <th>Blocked Phone</th>
                                        <th>Reason</th>
                                        <th>Date</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {blockedList.map(b => (
                                        <tr key={b.id}>
                                            <td>{b.blocked_email || '—'}</td>
                                            <td>{b.blocked_phone || '—'}</td>
                                            <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{b.reason || '—'}</td>
                                            <td style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>{formatDate(b.created_at)}</td>
                                            <td>
                                                <button className="btn btn-success btn-sm" onClick={() => unblockUser(b.id)}>✓ Unblock</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                )}

                {/* Add Demo Ride */}
                {tab === 'demo' && (
                    <div className={`${styles.demoForm} glass-card`}>
                        <h3 className={styles.demoTitle}>Create a Demo Ride</h3>
                        <p className={styles.demoSubtitle}>This will create an active ride as you (the admin) as the driver</p>

                        <form onSubmit={createDemoRide} className={styles.demoGrid}>
                            {demoSuccess && <div className={styles.demoSuccess}>{demoSuccess}</div>}
                            {demoError && <div className={styles.demoError}>{demoError}</div>}

                            <div className="input-group">
                                <label>Departure City</label>
                                <LocationAutocomplete value={demoFrom} onChange={setDemoFrom} placeholder="From location…" id="demo-from" />
                            </div>
                            <div className="input-group">
                                <label>Destination City</label>
                                <LocationAutocomplete value={demoTo} onChange={setDemoTo} placeholder="To location…" id="demo-to" />
                            </div>
                            <div className="input-group">
                                <label htmlFor="demo-date">Date</label>
                                <input id="demo-date" className="input" type="date" value={demoDate} onChange={(e) => setDemoDate(e.target.value)} required />
                            </div>
                            <div className="input-group">
                                <label htmlFor="demo-time">Time</label>
                                <input id="demo-time" className="input" type="time" value={demoTime} onChange={(e) => setDemoTime(e.target.value)} required />
                            </div>
                            <div className="input-group">
                                <label htmlFor="demo-price">Price per seat (₹)</label>
                                <input id="demo-price" className="input" type="number" min="50" max="10000" value={demoPrice} onChange={(e) => setDemoPrice(e.target.value)} required />
                            </div>
                            <div className="input-group">
                                <label htmlFor="demo-seats">Total Seats</label>
                                <input id="demo-seats" className="input" type="number" min="1" max="8" value={demoSeats} onChange={(e) => setDemoSeats(e.target.value)} required />
                            </div>
                            <div className="input-group" style={{ gridColumn: '1 / -1' }}>
                                <label htmlFor="demo-desc">Description (optional)</label>
                                <textarea id="demo-desc" className="input" style={{ minHeight: 60, resize: 'vertical' }} placeholder="Any notes about this demo ride…" value={demoDesc} onChange={(e) => setDemoDesc(e.target.value)} />
                            </div>
                            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '1rem', alignItems: 'center' }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                                    <input type="checkbox" checked={demoAc} onChange={(e) => setDemoAc(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#6366f1' }} />
                                    AC Vehicle
                                </label>
                            </div>
                            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                                <button type="submit" className="btn btn-primary" disabled={demoSaving}>
                                    {demoSaving ? 'Creating…' : '🚗 Create Demo Ride'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>

            {/* User Detail Side Panel */}
            {selectedUser && (
                <div className={styles.panelOverlay} onClick={closePanel}>
                    <div className={styles.panel} onClick={(e) => e.stopPropagation()}>
                        <button className={styles.panelClose} onClick={closePanel}>✕</button>
                        <div className={styles.panelHeader}>
                            <div className="avatar avatar-lg">
                                {selectedUser.avatar_url
                                    ? <img src={selectedUser.avatar_url} alt={selectedUser.full_name} />
                                    : getInitials(selectedUser.full_name || 'User')}
                            </div>
                            <div>
                                <h2 className={styles.panelName}>{selectedUser.full_name || 'Unknown User'}</h2>
                                <div className={styles.panelRole}>
                                    <span className={`badge badge-${selectedUser.role === 'admin' ? 'warning' : 'primary'}`}>{selectedUser.role || 'user'}</span>
                                    {selectedUser.is_verified && <VerifiedBadge isVerified={true} status="approved" />}
                                </div>
                            </div>
                        </div>

                        {/* User contact info */}
                        <div className={styles.panelInfoGrid}>
                            <div className={styles.panelInfoItem}>
                                <span className={styles.panelInfoLabel}>📧 Email</span>
                                <span className={styles.panelInfoValue}>
                                    {selectedUser.email || '—'}
                                    {selectedUser.email_confirmed_at && <span className={styles.emailVerifiedBadge} style={{ marginLeft: '0.5rem' }}>✓ Verified</span>}
                                </span>
                            </div>
                            <div className={styles.panelInfoItem}>
                                <span className={styles.panelInfoLabel}>📞 Phone</span>
                                <span className={styles.panelInfoValue}>{selectedUser.phone || '—'}</span>
                            </div>
                            <div className={styles.panelInfoItem}>
                                <span className={styles.panelInfoLabel}>⭐ Rating</span>
                                <span className={styles.panelInfoValue}>{getRatingDisplay(selectedUser.rating)}</span>
                            </div>
                            <div className={styles.panelInfoItem}>
                                <span className={styles.panelInfoLabel}>🚗 Trips</span>
                                <span className={styles.panelInfoValue}>{selectedUser.total_trips || 0}</span>
                            </div>
                            {selectedUser.bio && (
                                <div className={styles.panelInfoItem} style={{ gridColumn: '1 / -1' }}>
                                    <span className={styles.panelInfoLabel}>Bio</span>
                                    <span className={styles.panelInfoValue} style={{ fontStyle: 'italic', color: 'var(--text-secondary)' }}>{selectedUser.bio}</span>
                                </div>
                            )}
                        </div>

                        {detailLoading ? (
                            <div className={styles.panelLoading}>Loading details…</div>
                        ) : userDetail && (
                            <>
                                {/* Reviews */}
                                <div className={styles.panelSection}>
                                    <h3 className={styles.panelSectionTitle}>Reviews ({userDetail.reviews.length})</h3>
                                    {userDetail.reviews.length === 0 ? (
                                        <p className={styles.panelEmpty}>No reviews yet.</p>
                                    ) : (
                                        <div className={styles.panelReviews}>
                                            {userDetail.reviews.map(r => (
                                                <div key={r.id} className={styles.panelReviewCard}>
                                                    <div className={styles.panelReviewMeta}>
                                                        <span className={styles.panelReviewAuthor}>{r.reviewer?.full_name || 'Anonymous'}</span>
                                                        <span style={{ color: '#f59e0b' }}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
                                                        <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>{formatDate(r.created_at)}</span>
                                                    </div>
                                                    {r.comment && <p className={styles.panelReviewComment}>{r.comment}</p>}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Rides */}
                                <div className={styles.panelSection}>
                                    <h3 className={styles.panelSectionTitle}>Recent Rides as Driver ({userDetail.rides.length})</h3>
                                    {userDetail.rides.length === 0 ? (
                                        <p className={styles.panelEmpty}>No rides yet.</p>
                                    ) : (
                                        <div className={styles.panelRides}>
                                            {userDetail.rides.map(r => (
                                                <div key={r.id} className={styles.panelRideRow}>
                                                    <Link href={`/ride/${r.id}`} className={styles.nameLink}>
                                                        {r.from_city?.name} → {r.to_city?.name}
                                                    </Link>
                                                    <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>{formatDate(r.departure_time)}</span>
                                                    <span className={`badge badge-${r.status === 'active' ? 'success' : r.status === 'cancelled' ? 'danger' : 'warning'}`}>{r.status}</span>
                                                    <span style={{ fontSize: '0.8rem' }}>{formatPrice(r.price)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Block / Unblock actions */}
                                <div className={styles.panelSection}>
                                    <h3 className={styles.panelSectionTitle}>
                                        {userDetail.isBlocked ? '🔓 Unblock User' : '🚫 Block User'}
                                    </h3>
                                    {userDetail.isBlocked ? (
                                        <>
                                            <div className={styles.blockedNote}>This user is currently blocked (email or phone).</div>
                                            {blockMsg && <div className={blockMsg.startsWith('✅') ? styles.panelSuccess : styles.panelError}>{blockMsg}</div>}
                                            <div className={styles.blockBtns}>
                                                {selectedUser.email && (
                                                    <button className="btn btn-success btn-sm" onClick={() => unblockUserFromPanel('email')}>
                                                        ✓ Unblock Email
                                                    </button>
                                                )}
                                                {selectedUser.phone && (
                                                    <button className="btn btn-success btn-sm" onClick={() => unblockUserFromPanel('phone')}>
                                                        ✓ Unblock Phone
                                                    </button>
                                                )}
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div className="input-group" style={{ marginBottom: '0.75rem' }}>
                                                <label>Reason (optional)</label>
                                                <input
                                                    className="input"
                                                    placeholder="e.g. Spam, Harassment…"
                                                    value={blockReason}
                                                    onChange={(e) => setBlockReason(e.target.value)}
                                                />
                                            </div>
                                            {blockMsg && <div className={blockMsg.startsWith('✅') ? styles.panelSuccess : styles.panelError}>{blockMsg}</div>}
                                            <div className={styles.blockBtns}>
                                                {selectedUser.email && (
                                                    <button className="btn btn-danger btn-sm" onClick={() => blockUser('email')}>
                                                        🚫 Block Email
                                                    </button>
                                                )}
                                                {selectedUser.phone && (
                                                    <button className="btn btn-danger btn-sm" onClick={() => blockUser('phone')}>
                                                        🚫 Block Phone
                                                    </button>
                                                )}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
