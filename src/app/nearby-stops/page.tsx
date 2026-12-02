"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search, Loader2, Bus, Compass, MapPin } from "lucide-react";
import { collection, getDocs, query, limit } from "firebase/firestore";
import { useFirestore } from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Provider = "BMTC" | "KSRTC" | "UNKNOWN";
interface BusStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  provider: Provider;
  distanceKm: number;
}

const DEFAULT_CENTER = { lat: 12.9716, lng: 77.5946 };
const EARTH_RADIUS_KM = 6371;

function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLng = (bLng - aLng) * rad;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, a)));
}

function validCoordinate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function providerFrom(data: Record<string, any>): Provider {
  const raw = [data.provider, data.operator, data.agency, data.transport, data.service, data.type]
    .filter(Boolean).join(" ").toUpperCase();
  if (raw.includes("KSRTC")) return "KSRTC";
  if (raw.includes("BMTC")) return "BMTC";
  return "UNKNOWN";
}

function stopFromDoc(doc: { id: string; data: () => Record<string, any> }, origin: {lat:number; lng:number}): BusStop | null {
  const data = doc.data();
  const coords = data.coordinates;
  const lat = validCoordinate(data.lat) ? data.lat
    : validCoordinate(data.latitude) ? data.latitude
    : Array.isArray(coords) && validCoordinate(coords[1]) ? coords[1]
    : validCoordinate(coords?.lat) ? coords.lat : NaN;
  const lon = validCoordinate(data.lon) ? data.lon
    : validCoordinate(data.lng) ? data.lng
    : validCoordinate(data.longitude) ? data.longitude
    : Array.isArray(coords) && validCoordinate(coords[0]) ? coords[0]
    : validCoordinate(coords?.lng) ? coords.lng
    : validCoordinate(coords?.lon) ? coords.lon : NaN;
  const name = String(data.name ?? data.stopName ?? data.stop_name ?? data.title ?? "").trim();
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { id: doc.id, name, lat, lon, provider: providerFrom(data), distanceKm: distanceKm(origin.lat, origin.lng, lat, lon) };
}

export default function NearbyStopsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const firestore = useFirestore();
  const mapElement = useRef<HTMLDivElement | null>(null);
  const leafletMap = useRef<any>(null);
  const markerLayer = useRef<any>(null);
  const radiusLayer = useRef<any>(null);
  const [location, setLocation] = useState<{lat:number; lng:number} | null>(null);
  const [stops, setStops] = useState<BusStop[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [locationError, setLocationError] = useState("");
  const [activeFilter, setActiveFilter] = useState<"ALL" | "BMTC" | "KSRTC">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [radiusKm, setRadiusKm] = useState(2.5);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError("This browser does not support location. You can still browse stops around Bengaluru.");
      setLocation(DEFAULT_CENTER);
      return;
    }
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      p => setLocation({ lat: p.coords.latitude, lng: p.coords.longitude }),
      err => {
        setLocation(DEFAULT_CENTER);
        setLocationError(err.code === 1
          ? "Location permission was denied. Showing stops around central Bengaluru instead."
          : "Your location could not be detected. Showing stops around central Bengaluru instead.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => { requestLocation(); }, [requestLocation]);

  useEffect(() => {
    if (!firestore || !location) return;
    let cancelled = false;
    setIsLoading(true);
    (async () => {
      try {
        // Fetch a larger set than the old 100-document query. For very large datasets,
        // use pagination or a geospatial index rather than downloading every stop.
        const snap = await getDocs(query(collection(firestore, "bus_stops"), limit(5000)));
        const parsed = snap.docs
          .map(d => stopFromDoc(d as any, location))
          .filter((s): s is BusStop => Boolean(s))
          .sort((a, b) => a.distanceKm - b.distanceKm);
        if (!cancelled) setStops(parsed);
      } catch (e) {
        console.error("Failed to load bus_stops from Firestore", e);
        if (!cancelled) toast({ variant: "destructive", title: "Could not load bus stops", description: "Check the Firestore connection and bus_stops collection." });
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [firestore, location, toast]);

  const visibleStops = useMemo(() => stops.filter(s => {
    const matchesName = s.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
    const matchesProvider = activeFilter === "ALL" || s.provider === activeFilter || s.provider === "UNKNOWN";
    return matchesName && matchesProvider && s.distanceKm <= radiusKm;
  }), [stops, searchQuery, activeFilter, radiusKm]);

  useEffect(() => {
    let disposed = false;
    let map: any;
    (async () => {
      if (!mapElement.current) return;
      const L = await import("leaflet");
      if (disposed || !mapElement.current) return;
      // Load Leaflet CSS without requiring a global CSS import in this page.
      if (!document.querySelector('link[data-naviobus-leaflet="true"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.dataset.naviobusLeaflet = "true";
        document.head.appendChild(link);
      }
      map = L.map(mapElement.current, { zoomControl: true }).setView(
        [location?.lat ?? DEFAULT_CENTER.lat, location?.lng ?? DEFAULT_CENTER.lng], 14
      );
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);
      leafletMap.current = map;
      markerLayer.current = L.layerGroup().addTo(map);
      if (location) {
        radiusLayer.current = L.circle([location.lat, location.lng], {
          radius: radiusKm * 1000, color: "#16a34a", weight: 2, fillColor: "#22c55e", fillOpacity: 0.1
        }).addTo(map);
        L.circleMarker([location.lat, location.lng], {
          radius: 8, color: "#ffffff", weight: 3, fillColor: "#2563eb", fillOpacity: 1
        }).bindPopup("Your location").addTo(map);
      }
    })().catch(err => console.error("Map initialization failed", err));
    return () => {
      disposed = true;
      if (map) map.remove();
      leafletMap.current = null;
      markerLayer.current = null;
      radiusLayer.current = null;
    };
  // Initialize once; location/radius/markers are updated in the effect below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = leafletMap.current;
    const layer = markerLayer.current;
    if (!map || !layer) return;
    import("leaflet").then(L => {
      layer.clearLayers();
      visibleStops.forEach(stop => {
        const marker = L.circleMarker([stop.lat, stop.lon], {
          radius: selectedStopId === stop.id ? 9 : 6,
          color: "#ffffff", weight: 2,
          fillColor: stop.provider === "KSRTC" ? "#7c3aed" : "#15803d",
          fillOpacity: 1
        });
        marker.bindPopup(`<strong>${stop.name.replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]!) )}</strong><br/>${stop.distanceKm.toFixed(2)} km away`);
        marker.on("click", () => setSelectedStopId(stop.id));
        marker.addTo(layer);
      });
      if (radiusLayer.current && location) radiusLayer.current.setLatLng([location.lat, location.lng]).setRadius(radiusKm * 1000);
    });
  }, [visibleStops, location, radiusKm, selectedStopId]);

  const recenter = () => {
    requestLocation();
    if (location && leafletMap.current) leafletMap.current.setView([location.lat, location.lng], 15);
  };

  return (
    <div className="relative flex h-screen w-full flex-col overflow-hidden bg-background">
      <header className="z-20 flex h-16 shrink-0 items-center justify-between bg-[#C62828] px-4 shadow-lg">
        <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={() => router.back()}><ArrowLeft className="h-6 w-6" /></Button>
        <h1 className="text-lg font-bold text-white">Nearby Stops</h1>
        <Button variant="secondary" size="icon" className="h-10 w-10 rounded-full bg-[#FFD700] font-bold text-black hover:bg-[#FFC400]" onClick={() => toast({ title: "Emergency", description: "If you need immediate help, contact local emergency services directly." })}>SOS</Button>
      </header>

      <div className="relative min-h-0 flex-1">
        <div ref={mapElement} className="absolute inset-0 z-0" aria-label="Map showing real bus stop coordinates" />
        <div className="absolute left-3 right-3 top-3 z-[500] mx-auto max-w-lg">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search real bus stops..." className="h-11 bg-white pl-9 shadow-lg" />
          </div>
        </div>
        {locationError && <div className="absolute left-3 right-3 top-16 z-[500] rounded-lg bg-white/95 p-3 text-sm shadow">{locationError}</div>}
        <Button variant="secondary" size="icon" className="absolute right-4 top-1/2 z-[500] h-11 w-11 rounded-full bg-white shadow-lg" onClick={recenter} aria-label="Find my location"><Compass className="h-5 w-5" /></Button>
        <div className="absolute bottom-4 left-3 right-3 z-[500] mx-auto max-w-xl rounded-2xl border bg-white/95 p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="font-semibold text-slate-900"><MapPin className="mr-1 inline h-4 w-4" />Nearby bus stops <span className="text-sm font-normal text-slate-500">({visibleStops.length})</span></div>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {(["ALL", "BMTC", "KSRTC"] as const).map(mode => <Button key={mode} size="sm" variant={activeFilter === mode ? "default" : "outline"} className={cn(activeFilter === mode && "bg-[#C62828] hover:bg-[#a61e1e]")} onClick={() => setActiveFilter(mode)}>{mode === "ALL" ? "All stops" : mode}</Button>)}
          </div>
          <div className="mb-2 flex items-center gap-3 text-xs text-slate-600">
            <span className="shrink-0">Radius: {radiusKm} km</span>
            <input aria-label="Search radius in kilometers" type="range" min="0.5" max="10" step="0.5" value={radiusKm} onChange={e => setRadiusKm(Number(e.target.value))} className="w-full" />
          </div>
          <div className="max-h-36 space-y-1 overflow-y-auto">
            {visibleStops.slice(0, 12).map(stop => <button key={stop.id} onClick={() => { setSelectedStopId(stop.id); leafletMap.current?.setView([stop.lat, stop.lon], 17); }} className={cn("flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-100", selectedStopId === stop.id && "bg-green-50")}>
              <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-900">{stop.name}</span><span className="text-xs text-slate-500">{stop.provider === "UNKNOWN" ? "Bus stop" : stop.provider}</span></span>
              <span className="shrink-0 text-xs font-semibold text-slate-700">{stop.distanceKm.toFixed(2)} km</span>
            </button>)}
            {!isLoading && visibleStops.length === 0 && <p className="px-2 py-3 text-sm text-slate-600">No stops found in this radius. Increase the radius or check the Firestore bus_stops data.</p>}
          </div>
          <div className="mt-2 flex items-center gap-1 text-[10px] text-slate-500"><Bus className="h-3 w-3" /> Markers use latitude/longitude from Firestore, not fixed screen positions.</div>
        </div>
      </div>
    </div>
  );
}
