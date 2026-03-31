'use client';
import { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { supabase } from '@/lib/supabase';
import styles from './NotificationBell.module.css';

// ── Toast Context ──────────────────────────────────────────────
const ToastContext = createContext(null);
export function useToast() { return useContext(ToastContext); }

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const addToast = useCallback((msg, type = 'info') => {
        const id = Date.now();
        setToasts(prev => [...prev, { id, msg, type }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
    }, []);

    return (
        <ToastContext.Provider value={addToast}>
            {children}
            <div className={styles.toastContainer}>
                {toasts.map(t => (
                    <div key={t.id} className={`${styles.toast} ${styles[`toast_${t.type}`]}`}>
                        {t.msg}
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}

// ── Notification Bell ──────────────────────────────────────────
export default function NotificationBell({ userId }) {
    const [notifs, setNotifs] = useState([]);
    const [open, setOpen] = useState(false);
    const addToast = useToast();

    const fetchNotifs = useCallback(async () => {
        if (!userId) return;
        const { data } = await supabase
            .from('notifications')
            .select('id, title, body, type, is_read, created_at')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(20);
        setNotifs(data || []);
    }, [userId]);

    useEffect(() => {
        fetchNotifs();

        // Realtime subscription — show toast when new notification arrives
        const channel = supabase
            .channel(`notifs-${userId}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'notifications',
                filter: `user_id=eq.${userId}`,
            }, (payload) => {
                const n = payload.new;
                setNotifs(prev => [n, ...prev]);
                if (addToast) addToast(`${n.title}: ${n.body}`, n.type?.includes('accepted') ? 'success' : n.type?.includes('rejected') ? 'error' : 'info');
            })
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [userId, fetchNotifs, addToast]);

    const markAllRead = async () => {
        await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
        setNotifs(prev => prev.map(n => ({ ...n, is_read: true })));
    };

    const unread = notifs.filter(n => !n.is_read).length;

    const typeIcon = (type) => {
        const icons = {
            booking_request: '📨',
            booking_accepted: '✅',
            booking_rejected: '🚫',
            booking_cancelled: '❌',
            booking_expired: '⌛',
        };
        return icons[type] || '🔔';
    };

    return (
        <div className={styles.wrap}>
            <button className={styles.bell} onClick={() => { setOpen(o => !o); if (!open) markAllRead(); }} aria-label="Notifications">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 01-3.46 0" />
                </svg>
                {unread > 0 && <span className={styles.badge}>{unread > 9 ? '9+' : unread}</span>}
            </button>

            {open && (
                <div className={styles.dropdown}>
                    <div className={styles.dropdownHeader}>
                        <span>Notifications</span>
                        {unread > 0 && <button className={styles.markRead} onClick={markAllRead}>Mark all read</button>}
                    </div>
                    {notifs.length === 0 ? (
                        <div className={styles.empty}>No notifications yet</div>
                    ) : (
                        <div className={styles.list}>
                            {notifs.map(n => (
                                <div key={n.id} className={`${styles.item} ${!n.is_read ? styles.unread : ''}`}>
                                    <span className={styles.itemIcon}>{typeIcon(n.type)}</span>
                                    <div className={styles.itemBody}>
                                        <div className={styles.itemTitle}>{n.title}</div>
                                        {n.body && <div className={styles.itemText}>{n.body}</div>}
                                        <div className={styles.itemTime}>
                                            {new Date(n.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
