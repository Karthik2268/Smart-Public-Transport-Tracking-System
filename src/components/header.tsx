
"use client";

import { AppSidebar } from './sidebar';
import { useI18n } from '@/context/i18n';
import { UserNav } from './user-nav';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Siren } from 'lucide-react';
import { Button } from './ui/button';
import { usePathname } from 'next/navigation'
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
} from "@/components/ui/alert-dialog"
import { useToast } from '@/hooks/use-toast';

export function Header() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const isSubPage = !['/'].includes(pathname);
  const { toast } = useToast();
  
  const handleSos = () => {
    toast({
        variant: "destructive",
        title: "SOS Activated!",
        description: "In a real app, this would contact emergency services and/or your emergency contacts.",
    });
  }

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between bg-background px-4 sm:px-6">
      <div className="flex items-center gap-2">
        {isSubPage ? (
            <Button variant="ghost" size="icon" className="flex" onClick={() => router.back()}>
                <ArrowLeft className="h-6 w-6" />
            </Button>
        ) : <AppSidebar /> }
      </div>
      <div className="text-center">
        <h1 className="text-2xl font-bold text-primary font-headline">{t('NavioBus')}</h1>
        <p className="text-sm text-muted-foreground">{t('Find your bus')}</p>
      </div>
      <div className="flex items-center gap-2">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-500/10 hover:text-red-600">
                <Siren className="h-6 w-6" />
                <span className="sr-only">SOS</span>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure you want to activate SOS?</AlertDialogTitle>
              <AlertDialogDescription>
                This action will immediately alert emergency services with your current location. Only use this in a genuine emergency.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleSos} className="bg-destructive hover:bg-destructive/90">Activate</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <UserNav />
      </div>
    </header>
  );
}
