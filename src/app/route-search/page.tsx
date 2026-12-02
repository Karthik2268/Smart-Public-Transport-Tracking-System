"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Header } from '@/components/header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2, Search } from 'lucide-react';
import { useI18n } from '@/context/i18n';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

const formSchema = z.object({
  routeNumber: z.string().min(1, { message: "Route number is required." }),
});

export default function RouteSearchPage() {
  const router = useRouter();
  const { t } = useI18n();
  const { toast } = useToast();
  const firestore = useFirestore();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      routeNumber: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    try {
      const normalizedRoute = values.routeNumber.trim().toUpperCase();
      
      // 1. Check 'routes' collection first (New Schema)
      const routesRef = collection(firestore, "routes");
      const rq = query(routesRef, where("route", "==", normalizedRoute));
      const routeSnap = await getDocs(rq);

      if (!routeSnap.empty) {
        const routeInfo = routeSnap.docs[0].data();
        router.push(`/bus-list?route=${encodeURIComponent(normalizedRoute)}&from=${encodeURIComponent(routeInfo.origin)}&to=${encodeURIComponent(routeInfo.destination || '')}`);
        return;
      }

      // 2. Check 'buses' collection (Old/Fallback Schema)
      const busesRef = collection(firestore, "buses");
      const q = query(busesRef, where("route_no", "==", normalizedRoute));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const firstBus = querySnapshot.docs[0].data();
        router.push(`/bus-list?route=${encodeURIComponent(normalizedRoute)}&from=${encodeURIComponent(firstBus.origin)}&to=${encodeURIComponent(firstBus.destination)}`);
        return;
      }

      toast({
        variant: "destructive",
        title: "Route not found",
        description: `No buses or routes found for number ${values.routeNumber}.`,
      });

    } catch (error) {
      console.error("Error searching for route:", error);
      toast({
        variant: "destructive",
        title: "Search Error",
        description: "An error occurred while searching. Please check your connection.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <Header />
      <main className="flex flex-1 items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-lg rounded-2xl">
          <CardHeader>
            <CardTitle className="text-2xl font-headline">{t('Search by Route')}</CardTitle>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="routeNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('Route Number')}</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., 358 or 94E" 
                          {...field} 
                          value={field.value ?? ''} 
                          onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" size="lg" className="w-full h-12 text-lg font-bold" disabled={isLoading}>
                  {isLoading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="mr-2 h-5 w-5" />
                  )}
                  {t('Find Route')}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
