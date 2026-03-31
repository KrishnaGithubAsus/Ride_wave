'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import LocationAutocomplete from '@/components/LocationAutocomplete';
import DateTimePicker from '@/components/DateTimePicker';
import styles from './publish.module.css';

const STEPS = ['Route & Time', 'Preferences', 'Confirm'];

const SEAT_GUIDE = [
    { n: 1, label: '1 seat', note: '1 rear seat', icon: '🪑' },
    { n: 2, label: '2 seats', note: '2 rear seats', icon: '🪑🪑', recommended: true },
    { n: 3, label: '3 seats', note: '2 rear + 1 front side', icon: '🪑🪑🪑', recommended: true },
    { n: 4, label: '4 seats', note: 'Very cramped — not recommended', icon: '⚠️', warn: true },
    { n: 5, label: '5 seats', note: 'SUV / van only — not recommended', icon: '⚠️', warn: true },
    { n: 6, label: '6 seats', note: 'Large van only — not recommended', icon: '⚠️', warn: true },
];

function fmtDuration(ms) {
    if (!ms || ms <= 0) return null;
    const h = Math.floor(ms / 3600000);
    const m = Math.round((ms % 3600000) / 60000);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function PublishPage() {
    const router = useRouter();
    const [step, setStep] = useState(0);
    const [user, setUser] = useState(null);
    const [vehicles, setVehicles] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Form state
    const [fromCity, setFromCity] = useState(null);
    const [toCity, setToCity] = useState(null);
    const [departure, setDeparture] = useState('');
    const [arrival, setArrival] = useState('');
    const [seats, setSeats] = useState(2);
    const [price, setPrice] = useState('');
    const [vehicleId, setVehicleId] = useState('');
    const [description, setDescription] = useState('');
    const [prefs, setPrefs] = useState({ no_smoking: false, pets: false, music: false, luggage_small: false });

    // New vehicle form
    const [showVehicleForm, setShowVehicleForm] = useState(false);
    const [vMake, setVMake] = useState('');
    const [vModel, setVModel] = useState('');
    const [vYear, setVYear] = useState('');
    const [vColor, setVColor] = useState('');
    const [vPlate, setVPlate] = useState('');
    const [vAc, setVAc] = useState(true);

    const now = new Date();
    const minDate = now.toISOString();

    useEffect(() => {
        supabase.auth.getUser().then(async ({ data: { user } }) => {
            if (!user) { router.push('/auth/login'); return; }
            const { data: profile } = await supabase.from('profiles').select('is_verified').eq('id', user.id).single();
            if (!profile?.is_verified) { router.push('/dashboard/verify'); return; }
            setUser(user);
            fetchVehicles(user.id);
        });
    }, []);

    const fetchVehicles = async (uid) => {
        const { data } = await supabase.from('vehicles').select('*').eq('user_id', uid);
        setVehicles(data || []);
        if (data?.length) setVehicleId(data[0].id);
    };

    const addVehicle = async () => {
        if (!vMake || !vModel) { setError('Make and Model are required'); return; }
        if (!vPlate.trim()) { setError('Plate number is mandatory'); return; }
        setError('');
        const { data, error } = await supabase
            .from('vehicles')
            .insert({ user_id: user.id, make: vMake, model: vModel, year: vYear || null, color: vColor, plate_number: vPlate.trim().toUpperCase(), ac: vAc })
            .select()
            .single();
        if (error) { setError(error.message); return; }
        setVehicles(v => [...v, data]);
        setVehicleId(data.id);
        setShowVehicleForm(false);
        setVMake(''); setVModel(''); setVYear(''); setVColor(''); setVPlate(''); setVAc(true);
    };

    const handlePublish = async () => {
        if (!fromCity || !toCity) { setError('Please select both locations'); return; }
        if (fromCity.id && toCity.id && fromCity.id === toCity.id) { setError('Departure and destination must be different'); return; }
        if (!departure) { setError('Please set departure date & time'); return; }
        if (new Date(departure) <= new Date()) { setError('Departure must be in the future'); return; }
        if (!price || isNaN(price) || Number(price) < 50) { setError('Price must be at least ₹50'); return; }
        if (!vehicleId) { setError('Please add a vehicle first'); return; }

        // For landmark-only departures (no city_id), use city_hint to find DB city
        const resolveCity = async (loc) => {
            if (loc.id && !loc.id.startsWith('lm-')) return loc.id;
            const hint = loc.city_hint || loc.name;
            // Try multiple name variants to handle "New Delhi" vs "Delhi", etc.
            const terms = [hint.split(',')[0].trim()];
            if (hint.includes('New Delhi')) terms.push('Delhi');
            if (hint.includes('Bengaluru')) terms.push('Bangalore');
            if (hint.includes('Bangalore')) terms.push('Bengaluru');
            for (const term of terms) {
                const { data } = await supabase.from('cities').select('id').ilike('name', `%${term}%`).limit(1);
                if (data?.[0]?.id) return data[0].id;
            }
            return null;
        };

        setLoading(true);
        setError('');

        try {
            const fromId = await resolveCity(fromCity);
            const toId = await resolveCity(toCity);

            if (!fromId || !toId) {
                setError('Could not resolve city. Please pick a city from the dropdown (not just a landmark).');
                setLoading(false); return;
            }

            const { error: err } = await supabase.from('rides').insert({
                driver_id: user.id,
                vehicle_id: vehicleId,
                from_city_id: fromId,
                to_city_id: toId,
                from_address: fromCity.area ? `${fromCity.name}, ${fromCity.area}` : fromCity.name,
                to_address: toCity.area ? `${toCity.name}, ${toCity.area}` : toCity.name,
                from_lat: fromCity.lat || null,
                from_lng: fromCity.lng || null,
                to_lat: toCity.lat || null,
                to_lng: toCity.lng || null,
                departure_time: new Date(departure).toISOString(),
                arrival_time: arrival ? new Date(arrival).toISOString() : null,
                price: parseInt(price),
                seats_total: seats,
                seats_available: seats,
                preferences: prefs,
                description: description.trim(),
            });

            if (err) { setError(err.message); setLoading(false); return; }
            setLoading(false);
            router.push('/dashboard/my-rides');
        } catch (e) {
            setError('Something went wrong publishing your ride. Please try again.');
            setLoading(false);
        }
    };

    const validateStep0 = () => {
        if (!fromCity) { setError('Please select a departure location'); return false; }
        if (!toCity) { setError('Please select a destination'); return false; }
        if (!departure) { setError('Please select departure date & time'); return false; }
        if (arrival && new Date(arrival) <= new Date(departure)) {
            setError('Arrival time must be after departure time'); return false;
        }
        if (!price || Number(price) < 50) { setError('Price must be at least ₹50'); return false; }
        if (!vehicleId) { setError('Please add a vehicle with a plate number'); return false; }
        return true;
    };

    const selectedVehicle = vehicles.find(v => v.id === vehicleId);

    return (
        <div className={styles.page}>
            <div className={styles.orb} />
            <div className="container">
                <div className={styles.header}>
                    <h1 className={styles.title}>Publish a Ride</h1>
                    <p className={styles.subtitle}>Share your journey and split the cost</p>
                </div>

                {/* Steps indicator */}
                <div className={styles.steps}>
                    {STEPS.map((s, i) => (
                        <div key={i} className={`${styles.stepItem} ${i <= step ? styles.stepActive : ''}`}>
                            <div className={styles.stepNum}>{i + 1}</div>
                            <span>{s}</span>
                        </div>
                    ))}
                </div>

                <div className={styles.card}>
                    {error && <div className={styles.errorMsg}>{error}</div>}

                    {/* STEP 0: Route & Time */}
                    {step === 0 && (
                        <div className={styles.stepContent}>
                            {/* Location row */}
                            <div className={styles.row}>
                                <div className="input-group">
                                    <label htmlFor="from-loc">📍 Departure location</label>
                                    <LocationAutocomplete
                                        id="from-loc"
                                        value={fromCity}
                                        onChange={setFromCity}
                                        placeholder="City, landmark, college…"
                                    />
                                </div>
                                <div className="input-group">
                                    <label htmlFor="to-loc">🏁 Destination</label>
                                    <LocationAutocomplete
                                        id="to-loc"
                                        value={toCity}
                                        onChange={setToCity}
                                        placeholder="City, landmark, college…"
                                    />
                                </div>
                            </div>

                            {/* Date & Time */}
                            <div className={styles.row}>
                                <div className="input-group">
                                    <label>Departure date & time</label>
                                    <DateTimePicker
                                        value={departure}
                                        onChange={(val) => {
                                            setDeparture(val);
                                            // Reset arrival if it's before new departure
                                            if (arrival && new Date(arrival) <= new Date(val)) setArrival('');
                                        }}
                                        minDate={minDate}
                                    />
                                </div>
                                <div className="input-group">
                                    <label>Estimated arrival time <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>(optional)</span></label>
                                    <DateTimePicker
                                        value={arrival}
                                        onChange={setArrival}
                                        minDate={departure || minDate}
                                    />
                                    {departure && arrival && new Date(arrival) > new Date(departure) && (
                                        <span style={{ fontSize: '0.75rem', color: '#34d399', marginTop: '0.35rem', display: 'block' }}>
                                            ⏱ Journey: {fmtDuration(new Date(arrival) - new Date(departure))}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Price */}
                            <div className={styles.row}>
                                <div className="input-group">
                                    <label htmlFor="price">Price per seat (₹)</label>
                                    <input
                                        id="price"
                                        className="input"
                                        type="number"
                                        min={50}
                                        placeholder="e.g. 350"
                                        value={price}
                                        onChange={(e) => setPrice(e.target.value)}
                                    />
                                </div>
                            </div>

                            {/* Seats — 1-6, with 4+ not recommended */}
                            <div className={styles.seatSection}>
                                <label className={styles.seatLabel}>
                                    Available seats
                                    <span className={styles.seatInfo}>Please select honestly</span>
                                </label>
                                <div className={styles.seatCards}>
                                    {SEAT_GUIDE.map(s => (
                                        <button
                                            key={s.n}
                                            type="button"
                                            className={`${styles.seatCard} ${seats === s.n ? styles.seatCardActive : ''} ${s.warn ? styles.seatCardWarn : ''} ${s.recommended ? styles.seatCardGood : ''}`}
                                            onClick={() => setSeats(s.n)}
                                        >
                                            <span className={styles.seatIcon}>{s.icon}</span>
                                            <span className={styles.seatNum}>{s.label}</span>
                                            <span className={styles.seatNote}>{s.note}</span>
                                        </button>
                                    ))}
                                </div>
                                {seats <= 3 ? (
                                    <p className={styles.seatOk}>
                                        ✓ Good choice — comfortable for passengers.
                                    </p>
                                ) : (
                                    <p className={styles.seatWarning}>
                                        ⚠️ {seats} seats is not recommended for a standard car. This may result in lower ratings. Only select this for SUVs, vans, or larger vehicles.
                                    </p>
                                )}
                            </div>

                            {/* Vehicle */}
                            <div className="input-group">
                                <label>Vehicle <span style={{ color: '#ef4444', fontSize: '0.8rem' }}>*</span></label>
                                {vehicles.length > 0 ? (
                                    <select className="input" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                                        {vehicles.map(v => (
                                            <option key={v.id} value={v.id}>
                                                {v.year} {v.make} {v.model} {v.color ? `(${v.color})` : ''} — {v.plate_number || 'No plate'}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <p className={styles.noVehicle}>No vehicles added yet. Add one below.</p>
                                )}
                                {selectedVehicle && !selectedVehicle.plate_number && (
                                    <p className={styles.plateWarning}>⚠️ This vehicle has no plate number. Please add one.</p>
                                )}
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowVehicleForm(!showVehicleForm)} style={{ marginTop: 8 }}>
                                    {showVehicleForm ? '✕ Cancel' : '+ Add vehicle'}
                                </button>
                            </div>

                            {showVehicleForm && (
                                <div className={`${styles.vehicleForm} glass-card`}>
                                    <h4 style={{ marginBottom: '1rem', color: 'var(--text-primary)' }}>Add Vehicle</h4>
                                    <div className={styles.row}>
                                        <div className="input-group">
                                            <label>Make *</label>
                                            <input className="input" placeholder="e.g. Maruti" value={vMake} onChange={e => setVMake(e.target.value)} />
                                        </div>
                                        <div className="input-group">
                                            <label>Model *</label>
                                            <input className="input" placeholder="e.g. Swift" value={vModel} onChange={e => setVModel(e.target.value)} />
                                        </div>
                                        <div className="input-group">
                                            <label>Year</label>
                                            <input className="input" type="number" placeholder="2020" value={vYear} onChange={e => setVYear(e.target.value)} />
                                        </div>
                                    </div>
                                    <div className={styles.row}>
                                        <div className="input-group">
                                            <label>Color</label>
                                            <input className="input" placeholder="White" value={vColor} onChange={e => setVColor(e.target.value)} />
                                        </div>
                                        <div className="input-group">
                                            <label>Plate Number <span style={{ color: '#ef4444' }}>* required</span></label>
                                            <input
                                                className="input"
                                                placeholder="MH-01-AB-1234"
                                                value={vPlate}
                                                onChange={e => setVPlate(e.target.value)}
                                                required
                                                style={{ textTransform: 'uppercase' }}
                                            />
                                        </div>
                                        <div className="input-group" style={{ justifyContent: 'flex-end' }}>
                                            <label style={{ display: 'flex', gap: 8, cursor: 'pointer', marginTop: 'auto', paddingBottom: '0.75rem' }}>
                                                <input type="checkbox" checked={vAc} onChange={e => setVAc(e.target.checked)} style={{ accentColor: '#6366f1' }} />
                                                AC available
                                            </label>
                                        </div>
                                    </div>
                                    <button type="button" className="btn btn-primary btn-sm" onClick={addVehicle}>Save Vehicle</button>
                                </div>
                            )}

                            <button
                                className="btn btn-primary"
                                onClick={() => {
                                    if (validateStep0()) { setError(''); setStep(1); }
                                }}
                                style={{ marginTop: '1rem' }}
                            >
                                Next →
                            </button>
                        </div>
                    )}

                    {/* STEP 1: Preferences */}
                    {step === 1 && (
                        <div className={styles.stepContent}>
                            <h3 className={styles.prefTitle}>Ride Preferences</h3>
                            <div className={styles.prefGrid}>
                                {[
                                    { key: 'no_smoking', label: '🚭 No Smoking', desc: 'Your car is a non-smoking zone' },
                                    { key: 'pets', label: '🐾 Pets Allowed', desc: 'Passengers with pets are welcome' },
                                    { key: 'music', label: '🎵 Music Friendly', desc: 'Play music during the ride' },
                                    { key: 'luggage_small', label: '🎒 Small Luggage', desc: 'Carry-on bags only' },
                                ].map(({ key, label, desc }) => (
                                    <label key={key} className={`${styles.prefCard} glass-card ${prefs[key] ? styles.prefCardActive : ''}`}>
                                        <input type="checkbox" checked={prefs[key]} onChange={e => setPrefs(p => ({ ...p, [key]: e.target.checked }))} style={{ display: 'none' }} />
                                        <span className={styles.prefLabel}>{label}</span>
                                        <span className={styles.prefDesc}>{desc}</span>
                                        {prefs[key] && <span className={styles.prefCheck}>✓</span>}
                                    </label>
                                ))}
                            </div>
                            <div className="input-group" style={{ marginTop: '1.5rem' }}>
                                <label htmlFor="desc">Additional notes (optional)</label>
                                <textarea id="desc" className="input" style={{ minHeight: 80, resize: 'vertical' }} placeholder="e.g. I stop at Nashik for lunch..." value={description} onChange={e => setDescription(e.target.value)} />
                            </div>
                            <div className={styles.navBtns}>
                                <button className="btn btn-secondary" onClick={() => setStep(0)}>← Back</button>
                                <button className="btn btn-primary" onClick={() => { setError(''); setStep(2); }}>Next →</button>
                            </div>
                        </div>
                    )}

                    {/* STEP 2: Confirm */}
                    {step === 2 && (
                        <div className={styles.stepContent}>
                            <h3 className={styles.prefTitle}>Confirm Your Ride</h3>
                            <div className={`${styles.summary} glass-card`}>
                                <div className={styles.summaryRow}>
                                    <span>From</span>
                                    <strong>{fromCity?.name}{fromCity?.area ? `, ${fromCity.area}` : ''}</strong>
                                </div>
                                <div className={styles.summaryRow}>
                                    <span>To</span>
                                    <strong>{toCity?.name}{toCity?.area ? `, ${toCity.area}` : ''}</strong>
                                </div>
                                <div className={styles.summaryRow}>
                                    <span>Departure</span>
                                    <strong>{departure ? new Date(departure).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</strong>
                                </div>
                                {arrival && (
                                    <div className={styles.summaryRow}>
                                        <span>Arrival</span>
                                        <strong>{new Date(arrival).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</strong>
                                    </div>
                                )}
                                {departure && arrival && new Date(arrival) > new Date(departure) && (
                                    <div className={styles.summaryRow}>
                                        <span>Journey time</span>
                                        <strong style={{ color: '#34d399' }}>⏱ {fmtDuration(new Date(arrival) - new Date(departure))}</strong>
                                    </div>
                                )}
                                <div className={styles.summaryRow}>
                                    <span>Seats</span>
                                    <strong>{seats} passenger{seats > 1 ? 's' : ''}</strong>
                                </div>
                                <div className={styles.summaryRow}>
                                    <span>Price/seat</span>
                                    <strong>₹{price}</strong>
                                </div>
                                <div className={styles.summaryRow}>
                                    <span>Total potential</span>
                                    <strong>₹{parseInt(price) * seats}</strong>
                                </div>
                                {selectedVehicle && (
                                    <div className={styles.summaryRow}>
                                        <span>Vehicle</span>
                                        <strong>{selectedVehicle.make} {selectedVehicle.model} — {selectedVehicle.plate_number}</strong>
                                    </div>
                                )}
                            </div>
                            <div className={styles.navBtns}>
                                <button className="btn btn-secondary" onClick={() => setStep(1)}>← Back</button>
                                <button className="btn btn-primary" onClick={handlePublish} disabled={loading}>
                                    {loading ? 'Publishing…' : '🚀 Publish Ride'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
