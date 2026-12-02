"use client";

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Loader2, ArrowLeft } from 'lucide-react';
import { useI18n } from '@/context/i18n';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

type RoutePoint = { name?: string; lat: number; lng: number };

declare global {
  interface Window { L?: any; }
}

function loadLeaflet(): Promise<any> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('Map can only load in a browser'));
    if (window.L) return resolve(window.L);
    const cssId = 'navio-leaflet-css';
    if (!document.getElementById(cssId)) {
      const link = document.createElement('link');
      link.id = cssId;
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-navio-leaflet="true"]');
    if (existing) {
      existing.addEventListener('load', () => window.L ? resolve(window.L) : reject(new Error('Leaflet failed to load')),{ once: true });
      existing.addEventListener('error', () => reject(new Error('Leaflet script failed to load')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.dataset.navioLeaflet = 'true';
    script.onload = () => window.L ? resolve(window.L) : reject(new Error('Leaflet failed to initialize'));
    script.onerror = () => reject(new Error('Could not load map library'));
    document.head.appendChild(script);
  });
}

function MapView() {
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const label = searchParams.get('label') || searchParams.get('route') || '';
  const rawStops = searchParams.get('stops');
  const mapElement = useRef<HTMLDivElement>(null);
  const [mapError, setMapError] = useState('');
  const [routeReady, setRouteReady] = useState(false);

  useEffect(() => {
    let map: any;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    const routeStops: RoutePoint[] = (() => {
      if (!rawStops) return [];
      try {
        const parsed = JSON.parse(rawStops);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((p: any) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
          .map((p: any) => ({ name: p.name, lat: Number(p.lat), lng: Number(p.lng) }))
          .filter((p: RoutePoint) => Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180);
      } catch { return []; }
    })();

    const start = async () => {
      try {
        const L = await loadLeaflet();
        if (cancelled || !mapElement.current) return;
        map = L.map(mapElement.current, { zoomControl: false, preferCanvas: true });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);
        L.control.zoom({ position: 'topright' }).addTo(map);

        if (routeStops.length >= 2) {
          const latlngs = routeStops.map(p => [p.lat, p.lng]);
          const routeLine = L.polyline(latlngs, { color: '#2563eb', weight: 5, opacity: 0.88, lineCap: 'round', lineJoin: 'round' }).addTo(map);
          map.fitBounds(routeLine.getBounds(), { padding: [55, 55], maxZoom: 14 });
          const first = routeStops[0];
          const last = routeStops[routeStops.length - 1];
          L.circleMarker([first.lat, first.lng], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#16a34a', fillOpacity: 1 }).addTo(map).bindTooltip(from || first.name || 'Start');
          L.circleMarker([last.lat, last.lng], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#dc2626', fillOpacity: 1 }).addTo(map).bindTooltip(to || last.name || 'Destination');

          // Place the bus on the selected route and move it at a deliberately slow, steady pace.
          // This is simulated motion along the route's own stop coordinates, not a live GPS feed.
          const safeLabel = String(label || 'BUS').replace(/[<>\"'&]/g, '');
          // A proper compact bus pictogram, rather than an emoji, keeps the marker crisp at map scale.
          const busSvg = `<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true"><rect x="7" y="4" width="26" height="29" rx="6" fill="#ffffff"/><rect x="10" y="8" width="20" height="10" rx="2" fill="#60a5fa"/><path d="M10 21h20v7H10z" fill="#dbeafe"/><rect x="12" y="22" width="5" height="4" rx="1" fill="#2563eb"/><rect x="23" y="22" width="5" height="4" rx="1" fill="#2563eb"/><circle cx="13" cy="33" r="3" fill="#1e293b"/><circle cx="27" cy="33" r="3" fill="#1e293b"/></svg>`;
          const busIcon = L.divIcon({
            className: 'navio-bus-marker-wrap',
            html: `<div class="navio-bus-marker"><span class="navio-bus-pictogram">${busSvg}</span><span class="navio-bus-number">${safeLabel}</span><span class="navio-bus-dot"></span></div>`,
            iconSize: [126, 46],
            iconAnchor: [63, 23]
          });
          const segmentLengths: number[] = [];
          let total = 0;
          for (let i = 0; i < routeStops.length - 1; i++) {
            const distance = map.distance(latlngs[i], latlngs[i + 1]);
            segmentLengths.push(Math.max(distance, 10));
            total += Math.max(distance, 10);
          }
          // Start partway through this searched journey, moving only forward toward its destination.
          // The start point is selected per tracking session, not taken from an unrelated route.
          let progress = total * (0.18 + Math.random() * 0.38);
          const locateAlongRoute = (distanceAlong: number) => {
            let remaining = distanceAlong;
            let segment = 0;
            while (segment < segmentLengths.length - 1 && remaining > segmentLengths[segment]) {
              remaining -= segmentLengths[segment];
              segment++;
            }
            const a = routeStops[segment];
            const b = routeStops[segment + 1];
            const ratio = Math.min(1, remaining / segmentLengths[segment]);
            return [a.lat + (b.lat - a.lat) * ratio, a.lng + (b.lng - a.lng) * ratio];
          };
          const busMarker = L.marker(locateAlongRoute(progress), { icon: busIcon, zIndexOffset: 1000 }).addTo(map);
          // Slow city-bus-like simulated movement: about 6.5 km/h along the stop-to-stop geometry.
          const metresPerSecond = 1.8;
          timer = setInterval(() => {
            if (!map || routeStops.length < 2) return;
            progress = Math.min(total, progress + metresPerSecond);
            busMarker.setLatLng(locateAlongRoute(progress));
            if (progress >= total && timer) {
              clearInterval(timer);
              timer = undefined;
            }
          }, 1000);
          setRouteReady(true);
        } else {
          // If the selected route has no usable stop coordinates, show a useful Bengaluru map rather than inventing a path.
          map.setView([12.9716, 77.5946], 11);
          setMapError('This route has no usable stop coordinates, so route-following movement cannot be shown for it yet.');
        }
      } catch (error) {
        console.error('Map initialization failed:', error);
        if (!cancelled) setMapError('The map could not load. Check your internet connection and reload.');
      }
    };
    start();
    return () => { cancelled = true; if (timer) clearInterval(timer); if (map) map.remove(); };
  }, [rawStops, from, to, label]);

  return (
    <div className="w-full h-full relative bg-[#e9eef2]">
      <div ref={mapElement} className="absolute inset-0 z-0" aria-label="Selected bus route map" />
      {mapError && <div className="absolute top-24 left-1/2 z-30 -translate-x-1/2 rounded-xl bg-white/95 px-4 py-3 text-sm text-slate-700 shadow-lg max-w-lg text-center">{mapError}</div>}
      <div className="absolute bottom-7 left-1/2 -translate-x-1/2 z-20 w-[92%] max-w-xl">
        <Card className="rounded-[2rem] border-white/70 bg-white/95 shadow-[0_18px_55px_rgba(15,23,42,0.25)] backdrop-blur-xl">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-3xl">🚌</div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <Badge className="border-0 bg-blue-600 text-white">{label || 'BUS'}</Badge>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Route tracking</span>
                </div>
                <h3 className="truncate text-base font-bold text-slate-900 sm:text-lg">{from || 'Route start'} <span className="text-blue-600">→</span> {to || 'Route destination'}</h3>
                <div className="mt-1 flex items-center gap-2 text-xs font-medium text-slate-600">
                  <span className={`h-2 w-2 rounded-full ${routeReady ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  {routeReady ? 'Bus moving slowly along this route' : 'Loading selected route'}
                </div>
                <p className="mt-1 text-[10px] text-slate-400">Simulated movement along route stop coordinates · not a live GPS feed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      <style jsx global>{`
        .navio-bus-marker-wrap { background: transparent !important; border: 0 !important; }
        .navio-bus-marker { display:flex; align-items:center; gap:6px; white-space:nowrap; border:2px solid #fff; border-radius:999px; padding:5px 10px 5px 6px; background:#2563eb; color:#fff; box-shadow:0 5px 18px rgba(15,23,42,.3); font:700 11px/1 system-ui,sans-serif; }
        .navio-bus-pictogram { display:flex; align-items:center; justify-content:center; flex:none; width:30px; height:30px; }
        .navio-bus-pictogram svg { display:block; } 
        .navio-bus-number { max-width:70px; overflow:hidden; text-overflow:ellipsis; }
        .navio-bus-dot { width:7px; height:7px; flex:none; border-radius:50%; background:#86efac; }
        @media (prefers-reduced-motion: reduce) { .navio-bus-marker { transition:none !important; } }
      `}</style>
    </div>
  );
}

export default function MapPage() {
  const router = useRouter();
  return (
    <div className="relative flex h-screen w-full flex-col overflow-hidden bg-background">
      <div className="absolute left-5 top-5 z-50">
        <Button variant="secondary" size="icon" className="h-12 w-12 rounded-full border border-white/80 bg-white/90 shadow-xl backdrop-blur hover:bg-white" onClick={() => router.back()}>
          <ArrowLeft className="h-6 w-6 text-blue-600" />
        </Button>
      </div>
      <main className="h-full w-full flex-1">
        <Suspense fallback={<div className="flex h-full items-center justify-center bg-background"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>}>
          <MapView />
        </Suspense>
      </main>
    </div>
  );
}
