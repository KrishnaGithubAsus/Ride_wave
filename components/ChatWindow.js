'use client';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { getInitials, formatTime } from '@/lib/utils';
import styles from './ChatWindow.module.css';

export default function ChatWindow({ bookingId, currentUserId }) {
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const bottomRef = useRef(null);

    useEffect(() => {
        if (!bookingId) return;
        fetchMessages();

        // Subscribe to new messages in real time
        const channel = supabase
            .channel(`chat:${bookingId}`)
            .on(
                'postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'messages', filter: `booking_id=eq.${bookingId}` },
                (payload) => {
                    setMessages((prev) => [...prev, payload.new]);
                }
            )
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [bookingId]);

    // Auto-scroll to bottom on new message
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const fetchMessages = async () => {
        const { data } = await supabase
            .from('messages')
            .select('*, sender:profiles!messages_sender_id_fkey(full_name, avatar_url)')
            .eq('booking_id', bookingId)
            .order('created_at', { ascending: true });
        setMessages(data || []);
        setLoading(false);
        // Mark as read
        await supabase.from('messages').update({ is_read: true }).eq('booking_id', bookingId).neq('sender_id', currentUserId);
    };

    const sendMessage = async (e) => {
        e.preventDefault();
        if (!text.trim() || sending) return;
        setSending(true);
        // Optimistic UI
        const optimistic = { id: `opt-${Date.now()}`, booking_id: bookingId, sender_id: currentUserId, content: text.trim(), created_at: new Date().toISOString(), sender: null };
        setMessages((prev) => [...prev, optimistic]);
        setText('');
        await supabase.from('messages').insert({ booking_id: bookingId, sender_id: currentUserId, content: optimistic.content });
        setSending(false);
    };

    if (loading) return <div className={styles.loading}>Loading chat…</div>;

    return (
        <div className={styles.chat}>
            <div className={styles.messages}>
                {messages.length === 0 && (
                    <div className={styles.empty}>Start the conversation! Say hello 👋</div>
                )}
                {messages.map((msg) => {
                    const isMine = msg.sender_id === currentUserId;
                    const name = msg.sender?.full_name || 'User';
                    return (
                        <div key={msg.id} className={`${styles.msg} ${isMine ? styles.mine : styles.theirs}`}>
                            {!isMine && (
                                <div className="avatar" style={{ width: 28, height: 28, fontSize: '0.65rem' }}>
                                    {msg.sender?.avatar_url ? <img src={msg.sender.avatar_url} alt={name} /> : getInitials(name)}
                                </div>
                            )}
                            <div className={styles.bubble}>
                                {!isMine && <div className={styles.senderName}>{name}</div>}
                                <div className={styles.text}>{msg.content}</div>
                                <div className={styles.time}>{formatTime(msg.created_at)}</div>
                            </div>
                        </div>
                    );
                })}
                <div ref={bottomRef} />
            </div>
            <form onSubmit={sendMessage} className={styles.inputRow}>
                <input
                    className={`input ${styles.input}`}
                    type="text"
                    placeholder="Type a message…"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                />
                <button type="submit" className={`btn btn-primary ${styles.sendBtn}`} disabled={!text.trim() || sending}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                    </svg>
                </button>
            </form>
        </div>
    );
}
