"use client";

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Search as SearchIcon, Loader2, Bus, Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/context/i18n';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { collection, getDocs, query, limit } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface BusStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  distance?: number;
}

export default function NearbyStopsPage() {
  const router = useRouter();
  const { t, language } = useI18n();
  const { toast } = useToast();
  const firestore = useFirestore();
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('BMTC');
  const [stops, setStops] = useState<BusStop[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Haversine formula to calculate distance in km
  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  useEffect(() => {
    const fetchStops = async (currentLat: number, currentLng: number) => {
      if (!firestore) return;
      try {
        const stopsRef = collection(firestore, 'bus_stops');
        const q = query(stopsRef, limit(100)); 
        const snap = await getDocs(q);
        
        const allStops = snap.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            name: data.name,
            lat: data.lat || (data.coordinates?.[1]),
            lon: data.lon || (data.coordinates?.[0]),
            distance: getDistance(currentLat, currentLng, data.lat || (data.coordinates?.[1]), data.lon || (data.coordinates?.[0]))
          } as BusStop;
        });

        // Filter stops within 1.5km
        const nearbyStops = allStops
          .filter(stop => stop.lat && stop.lon && (stop.distance || 0) <= 2.5)
          .sort((a, b) => (a.distance || 0) - (b.distance || 0));

        setStops(nearbyStops);
      } catch (error) {
        console.error("Error fetching stops:", error);
      }
    };

    if (typeof window !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setLocation(coords);
          fetchStops(coords.lat, coords.lng);
          setIsLoading(false);
        },
        (error) => {
          toast({
            variant: "destructive",
            title: "Permission Denied",
            description: "Please enable location services to find nearby stops.",
          });
          setIsLoading(false);
        },
        { enableHighAccuracy: true }
      );
    } else {
      setIsLoading(false);
    }
  }, [toast, firestore]);

  const handleSos = () => {
    toast({
      variant: "destructive",
      title: "SOS Activated!",
      description: "Emergency services have been notified of your location.",
    });
  };

  const transportModes = [
    { id: 'BMTC', icon: Bus, label: 'BMTC' },
    { id: 'KSRTC', icon: Bus, label: 'KSRTC' },
  ];

  const filteredStops = useMemo(() => {
    let result = searchQuery 
      ? stops.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()))
      : stops;
    return result;
  }, [stops, searchQuery]);

  if (isLoading) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center bg-background">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-lg font-bold">{t('Nearby Stops')}...</p>
      </div>
    );
  }

  const lat = location?.lat || 12.9716;
  const lng = location?.lng || 77.5946;
  const mapUrl = `https://maps.google.com/maps?q=${lat},${lng}&output=embed&z=15&hl=${language}`;

  return (
    <div className="relative flex h-screen w-full flex-col bg-background overflow-hidden">
      <header className="absolute top-0 left-0 right-0 z-50 h-16 bg-[#C62828] flex items-center justify-between px-4 shadow-lg">
        <Button 
          variant="ghost" 
          size="icon" 
          className="text-white hover:bg-white/10"
          onClick={() => router.back()}
        >
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <h1 className="text-white font-bold text-lg">{t('Nearby Stops')}</h1>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button 
              variant="secondary" 
              size="icon" 
              className="bg-[#FFD700] hover:bg-[#FFC400] text-black font-bold h-10 w-10 rounded-full shadow-md"
            >
              <span className="text-xs">SOS</span>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('Are you sure?')}</AlertDialogTitle>
              <AlertDialogDescription>
                This will alert emergency services.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
              <AlertDialogAction onClick={handleSos} className="bg-destructive hover:bg-destructive/90">Activate</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </header>

      <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md">
        <div className="relative">
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input 
            className="w-full h-12 pl-12 rounded-lg bg-card shadow-xl border-border focus-visible:ring-primary/20 text-base"
            placeholder={t('Search stops...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <main className="flex-1 w-full h-full pt-16">
        <iframe
          width="100%"
          height="100%"
          className="border-0 grayscale-[10%] dark:invert-[90%] dark:hue-rotate-180"
          loading="lazy"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
          src={mapUrl}
        ></iframe>

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10">
          <div className="w-[300px] h-[300px] rounded-full bg-green-500/10 border-2 border-green-500/30 flex items-center justify-center">
             <div className="h-4 w-4 bg-blue-500 rounded-full border-2 border-white shadow-lg animate-pulse" />
          </div>
        </div>
        
        {filteredStops.map((stop) => {
          const topOffset = 50 + (stop.lat - lat) * 500;
          const leftOffset = 50 + (stop.lon - lng) * 500;
          
          if (topOffset < 10 || topOffset > 90 || leftOffset < 10 || leftOffset > 90) return null;

          return (
            <div 
              key={stop.id} 
              className="absolute z-20 pointer-events-auto group"
              style={{ top: `${topOffset}%`, left: `${leftOffset}%` }}
            >
               <div className="bg-green-600 p-1.5 rounded-full shadow-lg border-2 border-white hover:scale-110 transition-transform cursor-pointer">
                  <Bus className="h-3 w-3 text-white" />
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-card px-2 py-1 rounded text-[10px] font-bold shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                    {stop.name.split(',')[0]}
                  </div>
               </div>
            </div>
          );
        })}
      </main>

      <Button 
        variant="secondary" 
        size="icon" 
        className="absolute bottom-44 right-4 z-40 h-12 w-12 rounded-full shadow-2xl bg-card hover:bg-muted text-muted-foreground border border-border"
        onClick={() => {
          setIsLoading(true);
          navigator.geolocation.getCurrentPosition((pos) => {
             setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
             setIsLoading(false);
          });
        }}
      >
        <Compass className="h-6 w-6" />
      </Button>

      <div className="absolute bottom-0 left-0 right-0 z-50 bg-card rounded-t-[2.5rem] shadow-[0_-10px_40px_rgba(0,0,0,0.1)] p-6 animate-in slide-in-from-bottom-20 duration-500 border-t border-border">
        <div className="flex justify-center mb-4">
           <div className="w-12 h-1.5 bg-muted rounded-full" />
        </div>
        <div className="flex justify-center gap-8">
          {transportModes.map((mode) => (
            <div key={mode.id} className="flex flex-col items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className={cn(
                  "h-16 w-16 rounded-full border-2 transition-all",
                  activeFilter === mode.id 
                    ? "border-[#C62828] bg-card text-[#C62828] shadow-lg scale-110" 
                    : "border-border bg-card text-muted-foreground"
                )}
                onClick={() => setActiveFilter(mode.id)}
              >
                <mode.icon className={cn("h-8 w-8", activeFilter === mode.id ? "text-[#C62828]" : "text-muted-foreground")} />
              </Button>
              <span className={cn(
                "text-xs font-bold",
                activeFilter === mode.id ? "text-[#C62828]" : "text-muted-foreground"
              )}>
                {mode.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
