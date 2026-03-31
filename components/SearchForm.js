'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import LocationAutocomplete from './LocationAutocomplete';
import { supabase } from '@/lib/supabase';
import styles from './SearchForm.module.css';

export default function SearchForm({ inline = false }) {
    const router = useRouter();
    const [fromCity, setFromCity] = useState(null);
    const [toCity, setToCity] = useState(null);
    const [date, setDate] = useState('');
    const [seats, setSeats] = useState(1);

    const today = new Date().toISOString().split('T')[0];

    const handleSearch = async (e) => {
        e.preventDefault();
        const params = new URLSearchParams();

        // Resolve landmark city_hints to actual city IDs
        const resolveId = async (loc) => {
            if (!loc) return null;
            if (loc.id && !String(loc.id).startsWith('lm-')) return loc.id;
            // Landmark selected — resolve city_hint to DB city
            const hint = loc.city_hint || loc.name;
            const terms = [hint.split(',')[0].trim()];
            if (hint.includes('New Delhi')) terms.push('Delhi');
            if (hint.includes('Bengaluru')) terms.push('Bangalore');
            for (const term of terms) {
                const { data } = await supabase.from('cities').select('id').ilike('name', `%${term}%`).limit(1);
                if (data?.[0]?.id) return data[0].id;
            }
            return null;
        };

        const fromId = await resolveId(fromCity);
        const toId = await resolveId(toCity);

        if (fromId) { params.set('from', fromId); params.set('fromName', fromCity.name); }
        if (toId) { params.set('to', toId); params.set('toName', toCity.name); }
        // Pass lat/lng for proximity matching
        const fLat = fromCity?.lat || fromCity?.city_lat;
        const fLng = fromCity?.lng || fromCity?.city_lng;
        const tLat = toCity?.lat || toCity?.city_lat;
        const tLng = toCity?.lng || toCity?.city_lng;
        if (fLat) params.set('fromLat', fLat);
        if (fLng) params.set('fromLng', fLng);
        if (tLat) params.set('toLat', tLat);
        if (tLng) params.set('toLng', tLng);
        if (date) params.set('date', date);
        params.set('seats', seats);
        router.push(`/search?${params.toString()}`);
    };

    return (
        <form onSubmit={handleSearch} className={`${styles.form} ${inline ? styles.inline : ''}`}>
            <div className={styles.row}>
                <div className={styles.field}>
                    <label htmlFor="from" className={styles.label}>
                        <span className={styles.labelIcon}>📍</span> From
                    </label>
                    <LocationAutocomplete
                        id="from"
                        placeholder="City, landmark, college…"
                        value={fromCity}
                        onChange={setFromCity}
                    />
                </div>

                <button
                    type="button"
                    className={styles.swapBtn}
                    title="Swap cities"
                    onClick={() => {
                        const temp = fromCity;
                        setFromCity(toCity);
                        setToCity(temp);
                    }}
                >
                    ⇄
                </button>

                <div className={styles.field}>
                    <label htmlFor="to" className={styles.label}>
                        <span className={styles.labelIcon}>🏁</span> To
                    </label>
                    <LocationAutocomplete
                        id="to"
                        placeholder="City, landmark, college…"
                        value={toCity}
                        onChange={setToCity}
                    />
                </div>

                <div className={styles.field}>
                    <label htmlFor="date" className={styles.label}>
                        <span className={styles.labelIcon}>📅</span> Date
                    </label>
                    <input
                        id="date"
                        className="input"
                        type="date"
                        min={today}
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                    />
                </div>

                <div className={`${styles.field} ${styles.fieldSmall}`}>
                    <label htmlFor="seats" className={styles.label}>
                        <span className={styles.labelIcon}>👤</span> Seats
                    </label>
                    <select
                        id="seats"
                        className="input"
                        value={seats}
                        onChange={(e) => setSeats(Number(e.target.value))}
                    >
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                            <option key={n} value={n}>{n}</option>
                        ))}
                    </select>
                </div>

                <button type="submit" className={`btn btn-primary ${styles.searchBtn}`}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <circle cx="11" cy="11" r="8" />
                        <path d="M21 21l-4.35-4.35" />
                    </svg>
                    Search
                </button>
            </div>
        </form>
    );
}
