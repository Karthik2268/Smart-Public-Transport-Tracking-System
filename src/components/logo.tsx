import { Bus } from 'lucide-react';

export function Logo({ className, title = "NavioBus" }: { className?: string, title?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
        <div className="bg-primary rounded-full p-2">
            <Bus className="h-6 w-6 text-primary-foreground" />
        </div>
      <h1 className="text-2xl font-bold font-headline text-foreground">{title}</h1>
    </div>
  );
}
