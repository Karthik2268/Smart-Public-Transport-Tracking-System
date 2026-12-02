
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
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';

const formSchema = z.object({
  busNumber: z.string().min(1, { message: "Bus number is required." }),
});

export default function BusSearchPage() {
  const router = useRouter();
  const { t } = useI18n();
  const { toast } = useToast();
  const firestore = useFirestore();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      busNumber: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    try {
      const busNo = values.busNumber.trim().toUpperCase();
      
      // First try live buses
      const liveBusDocRef = doc(firestore, 'live_buses', busNo);
      const liveDocSnap = await getDoc(liveBusDocRef);

      if (liveDocSnap.exists()) {
        const liveBus = liveDocSnap.data();
        router.push(`/map?lat=${liveBus.lat}&lon=${liveBus.lng}&label=${encodeURIComponent(liveBus.number)}`);
        return;
      }

      // If not live, try static bus details
      const busesRef = collection(firestore, 'buses');
      const q = query(busesRef, where('number', '==', busNo));
      const busSnap = await getDocs(q);

      if (!busSnap.empty) {
        const bus = busSnap.docs[0].data();
        router.push(`/map?lat=${bus.lat}&lon=${bus.lng}&label=${encodeURIComponent(bus.number)}`);
      } else {
        toast({
          variant: "destructive",
          title: "Bus not found",
          description: `No bus found with number ${values.busNumber}.`,
        });
      }
    } catch (error) {
      console.error("Error searching for bus:", error);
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
            <CardTitle className="text-2xl font-headline">{t('Search by Bus No')}</CardTitle>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="busNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('Bus Number')}</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., KA-01-F-1234" {...field} value={field.value ?? ''} />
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
                  {t('Find Bus')}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
