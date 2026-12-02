
"use client";

import { HomePage } from '@/components/home-page';
import { Header } from '@/components/header';
import { useI18n } from '@/context/i18n';


export default function Home() {

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <Header />
      <main className="flex-1 items-start gap-4 p-4 sm:px-6 sm:py-0 md:gap-8">
        <HomePage />
      </main>
    </div>
  );
}
