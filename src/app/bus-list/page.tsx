'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { collection, getDocs, DocumentData } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { Header } from '@/components/header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Loader2, Bus, Clock, AlertTriangle, MapPin, Navigation, Info, Route as RouteIcon, Calendar, Gauge } from 'lucide-react';
import { useI18n } from '@/context/i18n';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';

interface BusData extends DocumentData {
  id: string;
  route_no?: string;      // from 'buses' collection
  route?: string;         // from 'routes' collection
  origin: string;
  destination: string;
  departure_from_origin?: string; // 'buses' - comma separated
  first_departure?: string;       // 'routes'
  last_departure?: string;        // 'routes'
  distance?: string;              // 'buses'
  time?: string;                  // 'buses' (duration)
  trips?: number;                 // 'routes'
  speed?: number;                 // 'routes'
  map_json_content?: string;      // 'buses' - JSON string of stops
}

function BusList() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const firestore = useFirestore();
  const [buses, setBuses] = useState<BusData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { t } = useI18n();

  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const routeNo = searchParams.get('route');

  useEffect(() => {
    const fetchBuses = async () => {
      if (!firestore) return;
      setIsLoading(true);

      try {
        const busesRef = collection(firestore, 'buses');
        const routesRef = collection(firestore, 'routes');
        
        const [busesSnap, routesSnap] = await Promise.all([
          getDocs(busesRef),
          getDocs(routesRef)
        ]);
        
        const allData: BusData[] = [
          ...busesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as BusData)),
          ...routesSnap.docs.map(doc => {
            const data = doc.data();
            return { 
              id: doc.id, 
              ...data,
              route_no: data.route || data.route_no // Normalize route number field
            } as BusData;
          })
        ];

        const matchingBuses = allData.filter(bus => {
          const targetRouteNo = routeNo?.toUpperCase().trim();
          const busRouteNo = (bus.route_no || bus.route || '').toUpperCase().trim();

          // 1. If searching by Route Number specifically
          if (targetRouteNo) {
            return busRouteNo === targetRouteNo;
          }

          // 2. Journey Search (From/To)
          if (!from || !to) return false;
          
          const targetFrom = from.toLowerCase().trim();
          const targetTo = to.toLowerCase().trim();

          const originMatch = bus.origin?.toLowerCase().includes(targetFrom) || bus.destination?.toLowerCase().includes(targetFrom);
          const destMatch = bus.origin?.toLowerCase().includes(targetTo) || bus.destination?.toLowerCase().includes(targetTo);

          // Direct match on origin/destination fields
          if (originMatch && destMatch) return true;

          // Check intermediate stops in map_json_content
          if (bus.map_json_content) {
            try {
              const stops = JSON.parse(bus.map_json_content);
              const stopNames = stops.map((s: any) => s.busstop.toLowerCase());
              const hasFrom = stopNames.some((name: string) => name.includes(targetFrom));
              const hasTo = stopNames.some((name: string) => name.includes(targetTo));
              return hasFrom && hasTo;
            } catch (e) {
              return false;
            }
          }

          return false;
        });

        // Deduplicate by route number to avoid showing the same physical route twice
        const uniqueBuses = Array.from(new Map(matchingBuses.map(item => [item.route_no || item.route, item])).values());
        setBuses(uniqueBuses);
      } catch (error) {
        console.error("Error fetching buses:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchBuses();
  }, [from, to, routeNo, firestore]);

  const handleTrackLive = (bus: BusData) => {
    const routeId = bus.route_no || bus.route || '';
    let stopsParam = '';
    // Use the stop coordinates belonging to the selected route, never a generic/random path.
    if (bus.map_json_content) {
      try {
        const rawStops = JSON.parse(bus.map_json_content);
        const points = rawStops.map((stop: any) => {
          const coords = stop.latlons || stop.latlon || stop.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) return null;
          const lat = Number(coords[0]);
          const lng = Number(coords[1]);
          if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
          return { name: String(stop.busstop || stop.name || ''), lat, lng };
        }).filter(Boolean);
        if (points.length >= 2) {
          const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
          const start = points.findIndex((point: any) => normalize(point.name).includes(normalize(from || bus.origin || '')));
          const end = points.findIndex((point: any) => normalize(point.name).includes(normalize(to || bus.destination || '')));
          const journeyPoints = start >= 0 && end > start ? points.slice(start, end + 1) : points;
          stopsParam = `&stops=${encodeURIComponent(JSON.stringify(journeyPoints))}`;
        }
      } catch (error) {
        console.warn('Could not parse route stop coordinates; opening map without route geometry.', error);
      }
    }
    router.push(`/map?from=${encodeURIComponent(from || bus.origin || '')}&to=${encodeURIComponent(to || bus.destination || '')}&label=${encodeURIComponent(routeId)}${stopsParam}`);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center text-center p-12 min-h-[50vh]">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-lg font-semibold">{t('Finding best routes for you...')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto w-full pb-8">
      <div className="px-2 mt-4">
        <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {routeNo ? `${t('Route')}: ${routeNo}` : `${t('Showing results for')}:`} 
            </p>
            <Badge variant="secondary" className="font-bold">{buses.length} {t('Buses Found')}</Badge>
        </div>
        {!routeNo && (
          <div className="flex items-center gap-2 mt-1">
               <span className="font-bold text-foreground text-lg">{from}</span> 
               <span className="text-primary">→</span> 
               <span className="font-bold text-foreground text-lg">{to}</span>
          </div>
        )}
      </div>
      
      {buses.length > 0 ? (
        buses.map(bus => {
          const routeDisplay = bus.route_no || bus.route || '---';
          const timings = bus.departure_from_origin 
            ? bus.departure_from_origin.split(',').map(s => s.trim()) 
            : [];

          return (
            <Card key={bus.id} className="shadow-lg border-primary/10 hover:border-primary/20 transition-all overflow-hidden bg-card rounded-2xl">
              <CardHeader className="pb-3 bg-primary/5">
                <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge className="bg-primary text-white h-8 px-3 text-lg font-bold">
                          {routeDisplay}
                        </Badge>
                        <CardTitle className="text-xl font-headline text-primary">
                          {bus.origin}
                        </CardTitle>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                         <MapPin className="h-4 w-4 text-destructive" />
                         <span className="font-medium">{t('To')}: {bus.destination}</span>
                      </div>
                    </div>
                    {bus.distance && (
                      <Badge variant="outline" className="border-primary/30 text-primary">
                        {bus.distance}
                      </Badge>
                    )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                 <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                    {bus.time && (
                      <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-amber-500" />
                          <span className="font-medium">{bus.time}</span>
                      </div>
                    )}
                    {bus.trips && (
                      <div className="flex items-center gap-2">
                          <Bus className="h-4 w-4 text-blue-500" />
                          <span className="font-medium">{bus.trips} {t('Daily Trips')}</span>
                      </div>
                    )}
                    {bus.speed && (
                      <div className="flex items-center gap-2">
                          <Gauge className="h-4 w-4 text-green-500" />
                          <span className="font-medium">{Math.round(bus.speed)} km/h</span>
                      </div>
                    )}
                 </div>

                 <Separator />

                 <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                          <Calendar className="h-4 w-4 text-primary" />
                          <span>{t('Schedule')}</span>
                        </div>
                    </div>
                    
                    {(bus.first_departure || bus.last_departure) && (
                      <div className="flex gap-4 text-xs font-bold text-muted-foreground">
                        {bus.first_departure && (
                          <div className="bg-muted px-2 py-1 rounded">
                            {t('First')}: <span className="text-foreground">{bus.first_departure}</span>
                          </div>
                        )}
                        {bus.last_departure && (
                          <div className="bg-muted px-2 py-1 rounded">
                            {t('Last')}: <span className="text-foreground">{bus.last_departure}</span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {timings.length > 0 ? (
                          timings.map((time, index) => (
                              <Badge key={index} variant="secondary" className="font-mono text-xs px-2 py-1 bg-secondary/50">
                                {time}
                              </Badge>
                          ))
                      ) : !bus.first_departure && (
                          <p className="text-xs text-muted-foreground italic">{t('Timings not available.')}</p>
                      )}
                    </div>
                 </div>
                 
                 <div className="grid grid-cols-2 gap-3 pt-2">
                    <Button 
                      onClick={() => handleTrackLive(bus)}
                      className="w-full h-12 bg-primary hover:bg-primary/90 font-bold rounded-xl shadow-md"
                    >
                      <Navigation className="mr-2 h-5 w-5" />
                      {t('Track Live')}
                    </Button>
                    <Button 
                      variant="outline"
                      className="w-full h-12 font-bold rounded-xl border-primary/20 text-primary hover:bg-primary/5"
                    >
                      <Info className="mr-2 h-5 w-5" />
                      {t('Stops')}
                    </Button>
                 </div>
              </CardContent>
            </Card>
          );
        })
      ) : (
        <Card className="text-center p-12 border-dashed border-2 bg-muted/20 rounded-3xl">
           <div className="flex justify-center mb-6">
                <div className="bg-destructive/10 p-6 rounded-full">
                  <AlertTriangle className="h-16 w-16 text-destructive" />
                </div>
            </div>
          <CardTitle className="text-2xl font-headline mb-3">{t('No route found.')}</CardTitle>
          <CardDescription className="text-lg max-w-sm mx-auto">
            {routeNo 
              ? `${t('We couldn\'t find any active buses for route')} ${routeNo}.`
              : `${t('We couldn\'t find any buses between')} ${from} ${t('and')} ${to}.`
            }
          </CardDescription>
          <Button variant="default" size="lg" className="mt-8 px-10 rounded-xl" onClick={() => router.push('/')}>
            {t('Change Search')}
          </Button>
        </Card>
      )}
    </div>
  );
}


export default function BusListPage() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <Header />
      <main className="flex-1 items-start gap-4 p-4 sm:px-6 sm:py-0 md:gap-8">
        <Suspense fallback={
          <div className="flex flex-col items-center justify-center text-center p-12 w-full min-h-[50vh]">
            <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
          </div>
        }>
          <BusList />
        </Suspense>
      </main>
    </div>
  );
}
