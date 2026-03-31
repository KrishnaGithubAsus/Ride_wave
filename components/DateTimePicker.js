'use client';
import { useState, useEffect, useRef } from 'react';
import styles from './DateTimePicker.module.css';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

function pad(n) { return String(n).padStart(2, '0'); }

export default function DateTimePicker({ value, onChange, minDate }) {
    // value: ISO string or ''
    const now = new Date();
    const min = minDate ? new Date(minDate) : now;

    const parsed = value ? new Date(value) : null;

    const [viewYear, setViewYear] = useState(parsed?.getFullYear() ?? now.getFullYear());
    const [viewMonth, setViewMonth] = useState(parsed?.getMonth() ?? now.getMonth());
    const [selectedDay, setSelectedDay] = useState(parsed?.getDate() ?? null);
    const [hour12, setHour12] = useState(parsed ? ((parsed.getHours() % 12) || 12) : 8);
    const [minute, setMinute] = useState(parsed?.getMinutes() ?? 0);
    const [ampm, setAmpm] = useState(parsed ? (parsed.getHours() >= 12 ? 'PM' : 'AM') : 'AM');

    const [open, setOpen] = useState(false);
    const wrapRef = useRef(null);

    // Close on outside click
    useEffect(() => {
        const handler = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // Build ISO string and call onChange whenever selection changes
    const emit = (y, mo, d, h12, mi, ap) => {
        if (!d) return;
        const hour24 = ap === 'AM' ? (h12 === 12 ? 0 : h12) : (h12 === 12 ? 12 : h12 + 12);
        const dt = new Date(y, mo, d, hour24, mi, 0);
        onChange(dt.toISOString());
    };

    const selectDay = (d) => {
        setSelectedDay(d);
        emit(viewYear, viewMonth, d, hour12, minute, ampm);
    };

    const changeHour = (dir) => {
        const next = ((hour12 - 1 + dir + 12) % 12) + 1;
        setHour12(next);
        emit(viewYear, viewMonth, selectedDay, next, minute, ampm);
    };

    const changeMinute = (dir) => {
        const next = (minute + dir * 5 + 60) % 60;
        setMinute(next);
        emit(viewYear, viewMonth, selectedDay, hour12, next, ampm);
    };

    const toggleAmPm = () => {
        const next = ampm === 'AM' ? 'PM' : 'AM';
        setAmpm(next);
        emit(viewYear, viewMonth, selectedDay, hour12, minute, next);
    };

    const prevMonth = () => {
        if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
        else setViewMonth(m => m - 1);
        setSelectedDay(null);
    };

    const nextMonth = () => {
        if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
        else setViewMonth(m => m + 1);
        setSelectedDay(null);
    };

    const isDisabled = (d) => {
        const dt = new Date(viewYear, viewMonth, d);
        dt.setHours(0, 0, 0, 0);
        const m = new Date(min);
        m.setHours(0, 0, 0, 0);
        return dt < m;
    };

    const isToday = (d) => {
        return viewYear === now.getFullYear() && viewMonth === now.getMonth() && d === now.getDate();
    };

    const displayValue = () => {
        if (!selectedDay) return '';
        return `${MONTHS[viewMonth]} ${selectedDay}, ${viewYear} — ${pad(hour12)}:${pad(minute)} ${ampm}`;
    };

    const firstDow = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = getDaysInMonth(viewYear, viewMonth);

    return (
        <div className={styles.wrap} ref={wrapRef}>
            <div
                className={`input ${styles.display} ${!selectedDay ? styles.placeholder : ''}`}
                onClick={() => setOpen(o => !o)}
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setOpen(o => !o)}
                role="button"
                aria-haspopup="true"
                aria-expanded={open}
            >
                <span className={styles.calIcon}>📅</span>
                <span>{displayValue() || 'Select date & time'}</span>
                <span className={styles.chevron}>{open ? '▲' : '▼'}</span>
            </div>

            {open && (
                <div
                    className={styles.picker}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Calendar */}
                    <div className={styles.calendar}>
                        <div className={styles.calNav}>
                            <button type="button" className={styles.navBtn} onClick={prevMonth}>‹</button>
                            <span className={styles.monthLabel}>{MONTHS[viewMonth]} {viewYear}</span>
                            <button type="button" className={styles.navBtn} onClick={nextMonth}>›</button>
                        </div>

                        <div className={styles.dayHeaders}>
                            {DAYS.map(d => <span key={d}>{d}</span>)}
                        </div>

                        <div className={styles.dayGrid}>
                            {/* Empty cells for first day offset */}
                            {Array.from({ length: firstDow }).map((_, i) => (
                                <span key={`e-${i}`} />
                            ))}
                            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(d => (
                                <button
                                    key={d}
                                    type="button"
                                    className={`
                                        ${styles.day}
                                        ${isDisabled(d) ? styles.dayDisabled : ''}
                                        ${selectedDay === d ? styles.daySelected : ''}
                                        ${isToday(d) && selectedDay !== d ? styles.dayToday : ''}
                                    `}
                                    disabled={isDisabled(d)}
                                    onClick={() => selectDay(d)}
                                >
                                    {d}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Time scroller */}
                    <div className={styles.timePicker}>
                        <span className={styles.timeLabel}>Time</span>
                        <div className={styles.timeRow}>
                            {/* Hour */}
                            <div className={styles.scroller}>
                                <button type="button" className={styles.scrollBtn} onClick={() => changeHour(1)}>▲</button>
                                <span className={styles.scrollVal}>{pad(hour12)}</span>
                                <button type="button" className={styles.scrollBtn} onClick={() => changeHour(-1)}>▼</button>
                            </div>
                            <span className={styles.colon}>:</span>
                            {/* Minute */}
                            <div className={styles.scroller}>
                                <button type="button" className={styles.scrollBtn} onClick={() => changeMinute(1)}>▲</button>
                                <span className={styles.scrollVal}>{pad(minute)}</span>
                                <button type="button" className={styles.scrollBtn} onClick={() => changeMinute(-1)}>▼</button>
                            </div>
                            {/* AM/PM segment */}
                            <div className={styles.ampmGroup}>
                                <button
                                    type="button"
                                    className={`${styles.ampmBtn} ${ampm === 'AM' ? styles.ampmActive : ''}`}
                                    onClick={() => { setAmpm('AM'); emit(viewYear, viewMonth, selectedDay, hour12, minute, 'AM'); }}
                                >
                                    AM
                                </button>
                                <button
                                    type="button"
                                    className={`${styles.ampmBtn} ${ampm === 'PM' ? styles.ampmActive : ''}`}
                                    onClick={() => { setAmpm('PM'); emit(viewYear, viewMonth, selectedDay, hour12, minute, 'PM'); }}
                                >
                                    PM
                                </button>
                            </div>
                        </div>
                        {selectedDay && (
                            <button
                                type="button"
                                className={styles.confirmBtn}
                                onClick={() => { emit(viewYear, viewMonth, selectedDay, hour12, minute, ampm); setOpen(false); }}
                            >
                                ✓ Done
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
