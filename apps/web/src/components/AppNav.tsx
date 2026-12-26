'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/jobs', label: 'Jobs' },
  { href: '/settings/ai', label: 'AI settings' },
];

export function AppNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="border-b">
      <div className="container mx-auto flex gap-4 px-4">
        {LINKS.map(({ href, label }) => {
          const isCurrent = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={isCurrent ? 'page' : undefined}
              className={cn(
                'border-b-2 border-transparent py-3 text-sm font-medium text-muted-foreground hover:text-foreground',
                isCurrent && 'border-primary text-foreground',
              )}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
