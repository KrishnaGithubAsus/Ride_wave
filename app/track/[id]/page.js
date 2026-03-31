'use client';
import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { calculateETA, haversineDistance, getInitials } from '@/lib/utils';
import styles from './track.module.css';

export default function TrackPage() {
    const { id: rideId } = useParams();
    const router = useRouter();
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markerRef = useRef(null);

    const [ride, setRide] = useState(null);
    const [user, setUser] = useState(null);
    const [lastLoc, setLastLoc] = useState(null);
    const [eta, setEta] = useState(null);
    const [isDriver, setIsDriver] = useState(false);
    const [tracking, setTracking] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const init = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { router.push('/auth/login'); return; }
            setUser(user);
            const { data: ride } = await supabase
                .from('rides')
                .select('*, from_city:cities!rides_from_city_id_fkey(name,lat,lng), to_city:cities!rides_to_city_id_fkey(name,lat,lng), driver:profiles!rides_driver_id_fkey(full_name, avatar_url)')
                .eq('id', rideId)
                .single();
            setRide(ride);
            setIsDriver(ride?.driver_id === user.id);
        };
        init();
    }, [rideId]);

    // Init Leaflet map
    useEffect(() => {
        if (!ride || !mapRef.current || mapInstanceRef.current) return;
        import('leaflet').then((L) => {
            const center = ride.from_city ? [ride.from_city.lat, ride.from_city.lng] : [20.5937, 78.9629];
            const map = L.map(mapRef.current).setView(center, 7);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors',
            }).addTo(map);
            mapInstanceRef.current = map;

            // Draw from/to markers
            if (ride.from_city) {
                L.circleMarker([ride.from_city.lat, ride.from_city.lng], { color: '#6366f1', radius: 8, fillOpacity: 1 })
                    .bindPopup(`<b>From:</b> ${ride.from_city.name}`)
                    .addTo(map);
            }
            if (ride.to_city) {
                L.circleMarker([ride.to_city.lat, ride.to_city.lng], { color: '#ec4899', radius: 8, fillOpacity: 1 })
                    .bindPopup(`<b>To:</b> ${ride.to_city.name}`)
                    .addTo(map);
            }
        });
    }, [ride]);

    // Subscribe to tracking updates (passenger view)
    useEffect(() => {
        if (!rideId || isDriver) return;
        const channel = supabase
            .channel(`track:${rideId}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'ride_tracking',
                filter: `ride_id=eq.${rideId}`,
            }, (payload) => {
                const { lat, lng } = payload.new;
                updateMapMarker(lat, lng);
                if (ride?.to_city) {
                    const dist = haversineDistance(lat, lng, ride.to_city.lat, ride.to_city.lng);
                    setEta(calculateETA(dist));
                    setLastLoc({ lat, lng });
                }
            })
            .subscribe();
        return () => supabase.removeChannel(channel);
    }, [rideId, isDriver, ride]);

    const updateMapMarker = (lat, lng) => {
        import('leaflet').then((L) => {
            const map = mapInstanceRef.current;
            if (!map) return;
            if (markerRef.current) {
                markerRef.current.setLatLng([lat, lng]);
            } else {
                const icon = L.divIcon({ html: '🚗', className: styles.carIcon, iconSize: [30, 30] });
                markerRef.current = L.marker([lat, lng], { icon }).addTo(map);
            }
            map.panTo([lat, lng]);
        });
    };

    // Driver: start broadcasting location
    const startTracking = () => {
        if (!navigator.geolocation) { setError('Geolocation not supported'); return; }
        setTracking(true);
        navigator.geolocation.watchPosition(
            async (pos) => {
                const { latitude: lat, longitude: lng, speed, heading } = pos.coords;
                await supabase.from('ride_tracking').insert({ ride_id: rideId, lat, lng, speed, heading });
                updateMapMarker(lat, lng);
                if (ride?.to_city) {
                    const dist = haversineDistance(lat, lng, ride.to_city.lat, ride.to_city.lng);
                    setEta(calculateETA(dist));
                    setLastLoc({ lat, lng });
                }
            },
            () => setError('Location permission denied'),
            { enableHighAccuracy: true, maximumAge: 5000 }
        );
    };

    return (
        <div className={styles.page}>
            <div className={styles.header}>
                <Link href="/dashboard" className={styles.back}>← Dashboard</Link>
                <div className={styles.rideInfo}>
                    {ride && (
                        <>
                            <div className={styles.driver}>
                                <div className="avatar" style={{ width: 32, height: 32, fontSize: '0.7rem' }}>
                                    {ride.driver?.avatar_url ? <img src={ride.driver.avatar_url} alt="" /> : getInitials(ride.driver?.full_name)}
                                </div>
                                <span>{ride.driver?.full_name}</span>
                            </div>
                            <div className={styles.route}>{ride.from_city?.name} → {ride.to_city?.name}</div>
                        </>
                    )}
                </div>
                {eta && <div className={styles.eta}>ETA: <strong>{eta}</strong></div>}
            </div>

            {error && <div className={styles.error}>{error}</div>}

            <div ref={mapRef} className={styles.map} />

            {isDriver && (
                <div className={styles.driverControls}>
                    {!tracking ? (
                        <button className="btn btn-primary" onClick={startTracking}>
                            📍 Start Broadcasting Location
                        </button>
                    ) : (
                        <div className={styles.trackingBadge}>
                            <span className={styles.trackingDot} />
                            Live broadcasting your location to passengers
                        </div>
                    )}
                </div>
            )}
            {!isDriver && (
                <div className={styles.passengerInfo}>
                    {lastLoc
                        ? <p>🚗 Driver is on the way! {eta && `Estimated arrival: ${eta}`}</p>
                        : <p className={styles.waiting}>Waiting for driver to share location…</p>
                    }
                </div>
            )}
        </div>
    );
}
