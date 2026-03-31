'use client';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import RideCard from '@/components/RideCard';
import SearchForm from '@/components/SearchForm';
import styles from './search.module.css';

// Haversine distance in km between two lat/lng points
function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const PROXIMITY_KM = 50; // Show rides within 50km of searched location

function SearchContent() {
    const params = useSearchParams();
    const fromId = params.get('from');
    const toId = params.get('to');
    const fromName = params.get('fromName') || '';
    const toName = params.get('toName') || '';
    const fromLat = params.get('fromLat') ? parseFloat(params.get('fromLat')) : null;
    const fromLng = params.get('fromLng') ? parseFloat(params.get('fromLng')) : null;
    const toLat = params.get('toLat') ? parseFloat(params.get('toLat')) : null;
    const toLng = params.get('toLng') ? parseFloat(params.get('toLng')) : null;
    const date = params.get('date') || '';

    const [rides, setRides] = useState([]);
    const [loading, setLoading] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [sortBy, setSortBy] = useState('departure_time');
    const [maxPrice, setMaxPrice] = useState('');
    const [acOnly, setAcOnly] = useState(false);
    const [verifiedOnly, setVerifiedOnly] = useState(false);

    const hasParams = !!(fromId || toId || date || fromLat || toLat);

    useEffect(() => {
        if (hasParams) {
            fetchRides();
        } else {
            setRides([]);
            setHasSearched(false);
        }
    }, [fromId, toId, date, sortBy, maxPrice, acOnly, verifiedOnly, fromLat, fromLng, toLat, toLng]);

    const fetchRides = async () => {
        setLoading(true);
        setHasSearched(true);
        const now = new Date().toISOString();

        try {
            // Fetch ALL active future rides (we'll filter by proximity client-side)
            let query = supabase
                .from('rides')
                .select('*, driver:profiles!rides_driver_id_fkey(id, full_name, avatar_url, rating, is_verified), vehicle:vehicles(make, model, color, ac), from_city:cities!rides_from_city_id_fkey(id, name, state, lat, lng), to_city:cities!rides_to_city_id_fkey(id, name, state, lat, lng)')
                .eq('status', 'active')
                .gte('departure_time', now);

            if (date) {
                const startOfDay = new Date(date);
                startOfDay.setHours(0, 0, 0, 0);
                const endOfDay = new Date(date);
                endOfDay.setHours(23, 59, 59, 999);
                query = query.gte('departure_time', startOfDay.toISOString())
                    .lte('departure_time', endOfDay.toISOString());
            }
            if (maxPrice) query = query.lte('price', parseInt(maxPrice));

            const { data, error } = await query;
            if (error) throw error;

            let result = data || [];

            // ── PROXIMITY MATCHING ──
            // Tag each ride as 'exact' or 'nearby' based on distance
            result = result.map(r => {
                const rFromLat = r.from_lat || r.from_city?.lat;
                const rFromLng = r.from_lng || r.from_city?.lng;
                const rToLat = r.to_lat || r.to_city?.lat;
                const rToLng = r.to_lng || r.to_city?.lng;

                let fromMatch = 'none';
                let toMatch = 'none';
                let fromDist = Infinity;
                let toDist = Infinity;

                // Check FROM proximity
                if (fromId && r.from_city_id === fromId) {
                    fromMatch = 'exact';
                    fromDist = 0;
                } else if (fromLat && fromLng && rFromLat && rFromLng) {
                    fromDist = haversineKm(fromLat, fromLng, rFromLat, rFromLng);
                    if (fromDist <= PROXIMITY_KM) fromMatch = 'nearby';
                } else if (!fromId && !fromLat) {
                    fromMatch = 'any'; // no from filter
                }

                // Check TO proximity
                if (toId && r.to_city_id === toId) {
                    toMatch = 'exact';
                    toDist = 0;
                } else if (toLat && toLng && rToLat && rToLng) {
                    toDist = haversineKm(toLat, toLng, rToLat, rToLng);
                    if (toDist <= PROXIMITY_KM) toMatch = 'nearby';
                } else if (!toId && !toLat) {
                    toMatch = 'any'; // no to filter
                }

                const isExact = (fromMatch === 'exact' || fromMatch === 'any') && (toMatch === 'exact' || toMatch === 'any');
                const isNearby = !isExact && fromMatch !== 'none' && toMatch !== 'none';

                return { ...r, _fromMatch: fromMatch, _toMatch: toMatch, _fromDist: fromDist, _toDist: toDist, _isExact: isExact, _isNearby: isNearby };
            });

            // Filter: only keep exact and nearby matches
            result = result.filter(r => r._isExact || r._isNearby);

            // Client-side filtering
            if (acOnly) result = result.filter(r => r.vehicle?.ac);
            if (verifiedOnly) result = result.filter(r => r.driver?.is_verified);

            // Sort: exact matches first, then by selected sort
            result.sort((a, b) => {
                if (a._isExact && !b._isExact) return -1;
                if (!a._isExact && b._isExact) return 1;
                if (sortBy === 'price_asc') return a.price - b.price;
                if (sortBy === 'price_desc') return b.price - a.price;
                return new Date(a.departure_time) - new Date(b.departure_time);
            });

            setRides(result);
        } catch (e) {
            console.error('Fetch rides error:', e);
            setRides([]);
        }
        setLoading(false);
    };

    return (
        <div className={styles.layout}>
            {/* FILTER SIDEBAR */}
            <aside className={`${styles.sidebar} glass-card`}>
                <h3 className={styles.sidebarTitle}>Filters</h3>

                <div className={styles.filterGroup}>
                    <label className={styles.filterLabel}>Sort by</label>
                    <select
                        className="input"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                    >
                        <option value="departure_time">Earliest departure</option>
                        <option value="arrival_time">Earliest arrival</option>
                        <option value="duration">Fastest (shortest trip)</option>
                        <option value="price_asc">Cheapest first</option>
                        <option value="price_desc">Most expensive</option>
                    </select>
                </div>

                <div className={styles.filterGroup}>
                    <label className={styles.filterLabel}>Max price (₹)</label>
                    <input
                        className="input"
                        type="number"
                        placeholder="e.g. 500"
                        min={0}
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value)}
                    />
                </div>

                <div className={styles.filterGroup}>
                    <label className={styles.filterToggle}>
                        <input
                            type="checkbox"
                            checked={acOnly}
                            onChange={(e) => setAcOnly(e.target.checked)}
                        />
                        <span>AC only</span>
                    </label>
                    <label className={styles.filterToggle}>
                        <input
                            type="checkbox"
                            checked={verifiedOnly}
                            onChange={(e) => setVerifiedOnly(e.target.checked)}
                        />
                        <span>Verified driver</span>
                    </label>
                </div>
            </aside>

            {/* RESULTS */}
            <div className={styles.results}>
                {!hasSearched ? (
                    <div className={styles.empty}>
                        <div className={styles.emptyIcon}>🔍</div>
                        <h3>Search for rides</h3>
                        <p>Enter your departure and destination cities above to find available rides.</p>
                    </div>
                ) : (
                    <>
                        <div className={styles.resultsHeader}>
                            <h2 className={styles.resultsTitle}>
                                {fromName && toName
                                    ? `${fromName} → ${toName}`
                                    : 'Search Results'}
                            </h2>
                            {!loading && (
                                <span className={styles.resultsCount}>
                                    {rides.length} ride{rides.length !== 1 ? 's' : ''} found
                                </span>
                            )}
                        </div>

                        {loading ? (
                            <div className={styles.skeletons}>
                                {[1, 2, 3].map((i) => (
                                    <div key={i} className={`${styles.skeleton} skeleton`} />
                                ))}
                            </div>
                        ) : rides.length === 0 ? (
                            <div className={styles.empty}>
                                <div className={styles.emptyIcon}>🚗</div>
                                <h3>No rides found</h3>
                                <p>Try adjusting your filters or search for a different date.</p>
                            </div>
                        ) : (
                            <div className={styles.ridesList}>
                                {rides.map((ride) => (
                                    <RideCard key={ride.id} ride={ride} isNearby={ride._isNearby} />
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

export default function SearchPage() {
    return (
        <div className={styles.page}>
            <div className={styles.searchBarWrap}>
                <div className="container">
                    <SearchForm />
                </div>
            </div>
            <div className="container">
                <Suspense fallback={<div className="skeleton" style={{ height: 200 }} />}>
                    <SearchContent />
                </Suspense>
            </div>
        </div>
    );
}
