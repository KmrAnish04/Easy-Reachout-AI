'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  SIDEBAR_COOKIE_NAME,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppSidebar } from './app-sidebar';
import { UserMenu } from './user-menu';

/**
 * Read in the browser, not on the server: the shell only appears after the
 * sign-in check, so there is no server HTML for it to disagree with.
 */
function wasSidebarOpen() {
  return (
    typeof document === 'undefined' ||
    !document.cookie.split('; ').includes(`${SIDEBAR_COOKIE_NAME}=false`)
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [defaultOpen] = useState(wasSidebarOpen);

  return (
    <TooltipProvider>
      <SidebarProvider
        defaultOpen={defaultOpen}
        className="flex-col [--header-height:--spacing(14)]"
      >
        <header className="sticky top-0 z-20 flex h-(--header-height) shrink-0 items-center gap-2 border-b bg-background px-2">
          <SidebarTrigger />
          <Link href="/jobs" className="font-semibold">
            EasyReachOutAI
          </Link>
          <div className="ml-auto">
            <UserMenu />
          </div>
        </header>
        <div className="flex flex-1">
          <AppSidebar />
          <SidebarInset className="min-w-0">{children}</SidebarInset>
        </div>
      </SidebarProvider>
    </TooltipProvider>
  );
}
