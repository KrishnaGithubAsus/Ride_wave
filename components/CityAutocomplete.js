'use client';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { debounce } from '@/lib/utils';
import styles from './CityAutocomplete.module.css';

export default function CityAutocomplete({ value, onChange, placeholder = 'Enter city', id }) {
    const [query, setQuery] = useState(value?.name || '');
    const [results, setResults] = useState([]);
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const cache = useRef(new Map());
    const wrapRef = useRef(null);

    const searchCities = debounce(async (q) => {
        if (!q.trim() || q.length < 2) {
            setResults([]);
            return;
        }
        const key = q.toLowerCase();
        if (cache.current.has(key)) {
            setResults(cache.current.get(key));
            return;
        }
        setLoading(true);
        const { data } = await supabase
            .from('cities')
            .select('id, name, state, lat, lng')
            .ilike('name', `${q}%`)
            .limit(8);
        const cities = data || [];
        cache.current.set(key, cities);
        setResults(cities);
        setLoading(false);
    }, 300);

    useEffect(() => {
        searchCities(query);
    }, [query]);

    // Close on outside click
    useEffect(() => {
        const handler = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleSelect = (city) => {
        setQuery(city.name);
        onChange(city);
        setOpen(false);
        setResults([]);
    };

    return (
        <div className={styles.wrap} ref={wrapRef}>
            <input
                id={id}
                className={`input ${styles.input}`}
                type="text"
                placeholder={placeholder}
                value={query}
                autoComplete="off"
                onChange={(e) => {
                    setQuery(e.target.value);
                    setOpen(true);
                    if (!e.target.value) onChange(null);
                }}
                onFocus={() => query.length >= 2 && setOpen(true)}
            />
            {loading && <div className={styles.spinner} />}
            {open && results.length > 0 && (
                <div className={styles.dropdown}>
                    {results.map((city) => (
                        <button
                            key={city.id}
                            type="button"
                            className={styles.item}
                            onClick={() => handleSelect(city)}
                        >
                            <span className={styles.cityName}>{city.name}</span>
                            <span className={styles.cityState}>{city.state}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
