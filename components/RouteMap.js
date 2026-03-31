'use client';
import { useEffect, useRef } from 'react';
import styles from './RouteMap.module.css';

export default function RouteMap({ fromCity, toCity, fromLat, fromLng, toLat, toLng }) {
    const mapRef = useRef(null);
    const mapInstance = useRef(null);

    // Use explicit lat/lng if provided, otherwise fallback to city data
    const fLat = fromLat || fromCity?.lat;
    const fLng = fromLng || fromCity?.lng;
    const tLat = toLat || toCity?.lat;
    const tLng = toLng || toCity?.lng;

    useEffect(() => {
        if ((!fLat || !fLng || !tLat || !tLng) || !mapRef.current) return;

        // Cleanup any existing map instance
        if (mapInstance.current) {
            mapInstance.current.remove();
            mapInstance.current = null;
        }
        if (mapRef.current._leaflet_id) {
            delete mapRef.current._leaflet_id;
        }

        let mounted = true;

        import('leaflet').then(async (LModule) => {
            if (!mounted || !mapRef.current) return;

            const L = LModule.default || LModule;

            const from = [fLat, fLng];
            const to = [tLat, tLng];

            const map = L.map(mapRef.current, {
                scrollWheelZoom: false,
                zoomControl: true,
                dragging: true,
            });

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap',
            }).addTo(map);

            // From marker (indigo)
            const fromIcon = L.divIcon({
                html: `<div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 0 12px rgba(99,102,241,0.6)"></div>`,
                className: styles.customIcon,
                iconSize: [22, 22],
                iconAnchor: [11, 11],
            });

            // To marker (pink)
            const toIcon = L.divIcon({
                html: `<div style="background:linear-gradient(135deg,#ec4899,#f97316);width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 0 12px rgba(236,72,153,0.6)"></div>`,
                className: styles.customIcon,
                iconSize: [22, 22],
                iconAnchor: [11, 11],
            });

            const fromLabel = fromCity?.name || 'Start';
            const toLabel = toCity?.name || 'End';

            L.marker(from, { icon: fromIcon })
                .bindPopup(`<strong>${fromLabel}</strong><br/>${fromCity?.state || ''}`)
                .addTo(map);

            L.marker(to, { icon: toIcon })
                .bindPopup(`<strong>${toLabel}</strong><br/>${toCity?.state || ''}`)
                .addTo(map);

            // ── Fetch actual road route from OSRM (free, no API key needed) ──
            try {
                const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${fLng},${fLat};${tLng},${tLat}?overview=full&geometries=geojson`;
                const res = await fetch(osrmUrl);
                const data = await res.json();

                if (data.routes && data.routes.length > 0 && mounted) {
                    const coords = data.routes[0].geometry.coordinates;
                    // OSRM returns [lng, lat], Leaflet needs [lat, lng]
                    const latLngs = coords.map(c => [c[1], c[0]]);

                    L.polyline(latLngs, {
                        color: '#6366f1',
                        weight: 4,
                        opacity: 0.85,
                        smoothFactor: 1,
                    }).addTo(map);

                    // Show distance and duration
                    const distKm = (data.routes[0].distance / 1000).toFixed(1);
                    const durMin = Math.round(data.routes[0].duration / 60);
                    const durH = Math.floor(durMin / 60);
                    const durM = durMin % 60;
                    const durStr = durH > 0 ? `${durH}h ${durM}m` : `${durM}m`;

                    // Add info control
                    const info = L.control({ position: 'bottomleft' });
                    info.onAdd = function () {
                        const div = L.DomUtil.create('div', styles.routeInfo);
                        div.innerHTML = `<span>🛣️ ${distKm} km</span><span>⏱ ${durStr}</span>`;
                        return div;
                    };
                    info.addTo(map);

                    // Fit map to the route
                    map.fitBounds(L.latLngBounds(latLngs), { padding: [40, 40] });
                } else {
                    // Fallback: straight dashed line
                    drawFallbackLine(L, map, from, to);
                    map.fitBounds(L.latLngBounds([from, to]), { padding: [50, 50] });
                }
            } catch (e) {
                // Fallback: straight dashed line if OSRM is unreachable
                drawFallbackLine(L, map, from, to);
                map.fitBounds(L.latLngBounds([from, to]), { padding: [50, 50] });
            }

            mapInstance.current = map;
        });

        return () => {
            mounted = false;
            if (mapInstance.current) {
                mapInstance.current.remove();
                mapInstance.current = null;
            }
            if (mapRef.current) {
                delete mapRef.current._leaflet_id;
            }
        };
    }, [fLat, fLng, tLat, tLng]);

    if (!fLat || !fLng || !tLat || !tLng) return null;

    const fromLabel = fromCity?.name || 'Start';
    const toLabel = toCity?.name || 'End';

    return (
        <div className={`${styles.mapCard} glass-card`}>
            <h3 className={styles.title}>Route Map</h3>
            <div className={styles.legend}>
                <span className={styles.legendFrom}>● {fromLabel}</span>
                <span className={styles.legendLine}>— — —</span>
                <span className={styles.legendTo}>● {toLabel}</span>
            </div>
            <div ref={mapRef} className={styles.map} />
        </div>
    );
}

function drawFallbackLine(L, map, from, to) {
    const midLat = (from[0] + to[0]) / 2;
    const midLng = (from[1] + to[1]) / 2;
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const curveLat = midLat + dy * 0.1;
    const curveLng = midLng - dx * 0.1;

    L.polyline(
        [from, [curveLat, curveLng], to],
        {
            color: '#6366f1',
            weight: 3,
            opacity: 0.8,
            dashArray: '8, 8',
            smoothFactor: 2,
        }
    ).addTo(map);
}
