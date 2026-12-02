
"use client"

import { useEffect, useState } from 'react';
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useForm } from "react-hook-form"
import { useRouter } from 'next/navigation';
import { collection, query, getDocs, orderBy, startAt, endAt, limit } from 'firebase/firestore';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';

import { Mic, Search, MapPin, Hash, Send, Loader2, Map, Navigation, History, Trash2 } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormMessage, FormLabel } from './ui/form';
import { useI18n } from '@/context/i18n';
import { useFirestore } from '@/firebase';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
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

type SearchHistoryItem = {
  from: string;
  to: string;
};

const journeyFormSchema = z.object({
  from: z.string().min(1, { message: "Starting point is required." }),
  to: z.string().min(1, { message: "Destination is required." }),
})

const toTitleCase = (str: string) => {
  if (!str) return "";
  return str.replace(/\w\S*/g, (txt) => {
    return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
  });
};

export function HomePage() {
  const [isJourneyLoading, setIsJourneyLoading] = useState(false);
  const [fromSuggestions, setFromSuggestions] = useState<string[]>([]);
  const [toSuggestions, setToSuggestions] = useState<string[]>([]);
  const [isFromFocused, setIsFromFocused] = useState(false);
  const [isToFocused, setIsToFocused] = useState(false);
  const [isRecording, setIsRecording] = useState<false | 'from' | 'to'>(false);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  
  const { t } = useI18n();
  const router = useRouter();
  const firestore = useFirestore();
  const { toast } = useToast();

  const journeyForm = useForm<z.infer<typeof journeyFormSchema>>({
    resolver: zodResolver(journeyFormSchema),
    defaultValues: { from: "", to: "" },
  });

  const fromValue = journeyForm.watch('from');
  const toValue = journeyForm.watch('to');

  useEffect(() => {
    if (!fromValue || fromValue.length < 1 || !firestore) {
      setFromSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const q = query(
          collection(firestore, 'bus_stop_names'),
          orderBy('name_lower'),
          startAt(fromValue.toLowerCase()),
          endAt(fromValue.toLowerCase() + '\uf8ff'),
          limit(20)
        );
        const snap = await getDocs(q);
        const uniqueSuggestions = Array.from(new Set(snap.docs.map(d => d.data().name))).slice(0, 10);
        setFromSuggestions(uniqueSuggestions);
      } catch (err) {
        console.error("Error fetching from suggestions:", err);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [fromValue, firestore]);

  useEffect(() => {
    if (!toValue || toValue.length < 1 || !firestore) {
      setToSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const q = query(
          collection(firestore, 'bus_stop_names'),
          orderBy('name_lower'),
          startAt(toValue.toLowerCase()),
          endAt(toValue.toLowerCase() + '\uf8ff'),
          limit(20)
        );
        const snap = await getDocs(q);
        const uniqueSuggestions = Array.from(new Set(snap.docs.map(d => d.data().name))).slice(0, 10);
        setToSuggestions(uniqueSuggestions);
      } catch (err) {
        console.error("Error fetching to suggestions:", err);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [toValue, firestore]);

  useEffect(() => {
    const stored = localStorage.getItem('busSearchHistory');
    if (stored) setSearchHistory(JSON.parse(stored));
  }, []);

  async function onJourneySubmit(values: z.infer<typeof journeyFormSchema>) {
    setIsJourneyLoading(true);
    const updated = [values, ...searchHistory.filter(h => h.from !== values.from || h.to !== values.to)].slice(0, 5);
    setSearchHistory(updated);
    localStorage.setItem('busSearchHistory', JSON.stringify(updated));
    router.push(`/bus-list?from=${encodeURIComponent(values.from)}&to=${encodeURIComponent(values.to)}`);
  }

  const handleVoiceSearch = (field: 'from' | 'to') => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitRecognition;
    if (!SpeechRecognition) return;
    const rec = new SpeechRecognition();
    setIsRecording(field);
    rec.onresult = (e: any) => {
        const transcript = e.results[0][0].transcript;
        journeyForm.setValue(field, toTitleCase(transcript));
    };
    rec.onend = () => setIsRecording(false);
    rec.start();
  };

  const useCurrentLocation = (field: 'from' | 'to') => {
    if (!navigator.geolocation) {
      toast({ variant: "destructive", title: "Geolocation not supported" });
      return;
    }
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      journeyForm.setValue(field, `${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      toast({ title: "Location Updated", description: `Using coordinates: ${lat.toFixed(4)}, ${lng.toFixed(4)}` });
    });
  };

  const handleClearHistory = () => {
    setSearchHistory([]);
    localStorage.removeItem('busSearchHistory');
    toast({
      title: t('History Cleared'),
      description: t('Your recent search history has been deleted.'),
    });
  };

  return (
    <div className="p-4 md:p-6 space-y-8 max-w-2xl mx-auto">
      <Card className="w-full shadow-xl rounded-3xl border-primary/10 overflow-visible bg-card">
        <CardHeader>
          <CardTitle className="text-2xl font-headline text-primary text-center">{t('Plan Your Journey')}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-visible">
          <Form {...journeyForm}>
            <form onSubmit={journeyForm.handleSubmit(onJourneySubmit)} className="space-y-6">
              <FormField
                control={journeyForm.control}
                name="from"
                render={({ field }) => (
                  <div className="relative overflow-visible">
                    <FormItem>
                      <FormLabel className="text-sm font-semibold text-muted-foreground ml-1">{t('From')}</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-green-500 z-10" />
                          <Input
                            placeholder={t('Origin')}
                            className="pl-12 h-14 rounded-2xl bg-muted/30 border-2 focus-visible:ring-primary/20 text-lg"
                            {...field}
                            value={field.value || ''}
                            onChange={(e) => {
                              const val = toTitleCase(e.target.value);
                              field.onChange(val);
                            }}
                            onFocus={() => setIsFromFocused(true)}
                            onBlur={() => setTimeout(() => setIsFromFocused(false), 200)}
                            autoComplete="off"
                          />
                          <Mic 
                            onClick={() => handleVoiceSearch('from')}
                            className={cn("absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 cursor-pointer text-muted-foreground z-10", isRecording === 'from' && "text-red-500 animate-pulse")} 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                    
                    {isFromFocused && (
                      <div className="absolute left-0 right-0 z-[100] mt-2">
                        <Card className="shadow-2xl border-primary/20 bg-card/95 backdrop-blur-sm overflow-hidden rounded-2xl border-2">
                          <ScrollArea className="max-h-[320px]">
                            {field.value === "" ? (
                              <div className="py-2">
                                <div 
                                  className="p-4 hover:bg-primary/10 cursor-pointer flex items-center gap-3 border-b border-muted"
                                  onMouseDown={() => useCurrentLocation('from')}
                                >
                                  <Navigation className="h-5 w-5 text-primary" />
                                  <span className="font-semibold text-primary">Your Location</span>
                                </div>
                                <div 
                                  className="p-4 hover:bg-primary/10 cursor-pointer flex items-center gap-3"
                                  onMouseDown={() => router.push('/nearby-stops')}
                                >
                                  <Map className="h-5 w-5 text-green-600" />
                                  <span className="font-semibold text-green-600">Select from Map</span>
                                </div>
                              </div>
                            ) : (
                              fromSuggestions.map((s, i) => (
                                <div 
                                  key={`${s}-${i}`} 
                                  className="p-4 hover:bg-primary/10 cursor-pointer text-base font-medium transition-colors border-b last:border-0 flex items-center gap-3"
                                  onMouseDown={() => {
                                    journeyForm.setValue('from', s);
                                    setIsFromFocused(false);
                                  }}
                                >
                                  <MapPin className="h-4 w-4 text-muted-foreground/50" />
                                  <span className="truncate">{s}</span>
                                </div>
                              ))
                            )}
                          </ScrollArea>
                        </Card>
                      </div>
                    )}
                  </div>
                )}
              />

              <FormField
                control={journeyForm.control}
                name="to"
                render={({ field }) => (
                  <div className="relative overflow-visible">
                    <FormItem>
                      <FormLabel className="text-sm font-semibold text-muted-foreground ml-1">{t('To')}</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-red-500 z-10" />
                          <Input
                            placeholder={t('Destination')}
                            className="pl-12 h-14 rounded-2xl bg-muted/30 border-2 focus-visible:ring-primary/20 text-lg"
                            {...field}
                            value={field.value || ''}
                            onChange={(e) => {
                              const val = toTitleCase(e.target.value);
                              field.onChange(val);
                            }}
                            onFocus={() => setIsToFocused(true)}
                            onBlur={() => setTimeout(() => setIsToFocused(false), 200)}
                            autoComplete="off"
                          />
                          <Mic 
                            onClick={() => handleVoiceSearch('to')}
                            className={cn("absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 cursor-pointer text-muted-foreground z-10", isRecording === 'to' && "text-red-500 animate-pulse")} 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>

                    {isToFocused && (
                      <div className="absolute left-0 right-0 z-[100] mt-2">
                        <Card className="shadow-2xl border-primary/20 bg-card/95 backdrop-blur-sm overflow-hidden rounded-2xl border-2">
                          <ScrollArea className="max-h-[320px]">
                            {field.value === "" ? (
                              <div className="py-2">
                                <div 
                                  className="p-4 hover:bg-primary/10 cursor-pointer flex items-center gap-3 border-b border-muted"
                                  onMouseDown={() => useCurrentLocation('to')}
                                >
                                  <Navigation className="h-5 w-5 text-primary" />
                                  <span className="font-semibold text-primary">Your Location</span>
                                </div>
                                <div 
                                  className="p-4 hover:bg-primary/10 cursor-pointer flex items-center gap-3"
                                  onMouseDown={() => router.push('/nearby-stops')}
                                >
                                  <Map className="h-5 w-5 text-green-600" />
                                  <span className="font-semibold text-green-600">Select from Map</span>
                                </div>
                              </div>
                            ) : (
                              toSuggestions.map((s, i) => (
                                <div 
                                  key={`${s}-${i}`} 
                                  className="p-4 hover:bg-primary/10 cursor-pointer text-base font-medium transition-colors border-b last:border-0 flex items-center gap-3"
                                  onMouseDown={() => {
                                    journeyForm.setValue('to', s);
                                    setIsToFocused(false);
                                  }}
                                >
                                  <MapPin className="h-4 w-4 text-muted-foreground/50" />
                                  <span className="truncate">{s}</span>
                                </div>
                              ))
                            )}
                          </ScrollArea>
                        </Card>
                      </div>
                    )}
                  </div>
                )}
              />

              <Button type="submit" size="lg" className="w-full h-14 text-xl font-bold rounded-2xl shadow-lg hover:shadow-xl transition-all bg-primary hover:bg-primary/90 mt-4" disabled={isJourneyLoading}>
                {isJourneyLoading ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : <Search className="mr-2 h-6 w-6" />}
                {t('Find Buses')}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
      
      <div className="space-y-4">
        <h2 className="text-2xl font-headline font-bold text-primary pl-1">{t('Quick Search')}</h2>
        <div className="grid gap-4">
          <Button onClick={() => router.push('/bus-search')} variant="outline" className="w-full h-20 justify-start text-left rounded-2xl border-2 border-primary/10 shadow-sm hover:border-primary/40 transition-all bg-card">
            <div className="bg-primary text-white rounded-xl p-3 mr-4"><Hash className="h-6 w-6" /></div>
            <span className="text-lg font-bold">{t('Search by Bus No')}</span>
          </Button>
          <Button onClick={() => router.push('/route-search')} variant="outline" className="w-full h-20 justify-start text-left rounded-2xl border-2 border-amber-500/10 shadow-sm hover:border-amber-500/40 transition-all bg-card">
            <div className="bg-amber-500 text-white rounded-xl p-3 mr-4"><Send className="h-6 w-6" /></div>
            <span className="text-lg font-bold">{t('Search by Route')}</span>
          </Button>
          <Button onClick={() => router.push('/nearby-stops')} variant="outline" className="w-full h-20 justify-start text-left rounded-2xl border-2 border-green-500/10 shadow-sm hover:border-green-500/40 transition-all bg-card">
            <div className="bg-green-500 text-white rounded-xl p-3 mr-4"><Map className="h-6 w-6" /></div>
            <span className="text-lg font-bold">{t('Search Nearby Stops')}</span>
          </Button>
        </div>
      </div>

      {searchHistory.length > 0 && (
        <div className="space-y-4 pt-4 pb-12">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xl font-headline font-bold text-primary">{t('Recent Searches')}</h2>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {t('Clear')}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="bg-card">
                <AlertDialogHeader>
                  <AlertDialogTitle>{t('Are you sure?')}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t('This will permanently delete your recent search history. This action cannot be undone.')}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
                  <AlertDialogAction onClick={handleClearHistory} className="bg-destructive hover:bg-destructive/90">
                    {t('Clear')}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
          <div className="grid gap-3">
            {searchHistory.map((item, idx) => (
              <Button
                key={idx}
                variant="outline"
                className="w-full h-auto p-4 justify-start text-left rounded-2xl border-primary/10 hover:border-primary/30 shadow-sm transition-all bg-card/50"
                onClick={() => {
                  journeyForm.setValue('from', item.from);
                  journeyForm.setValue('to', item.to);
                  onJourneySubmit(item);
                }}
              >
                <History className="h-5 w-5 mr-4 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <span className="font-semibold truncate">{item.from}</span>
                    <span className="text-primary text-xs">→</span>
                    <span className="font-semibold truncate">{item.to}</span>
                  </div>
                </div>
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
