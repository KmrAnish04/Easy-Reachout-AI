'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BriefcaseIcon, PlusIcon, UserRoundIcon } from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';

const ADD_JOB = '/jobs/new';

const LINKS = [
  {
    href: '/jobs',
    label: 'Jobs',
    icon: BriefcaseIcon,
    // A job's own pages count as Jobs too.
    isCurrent: (path: string) =>
      path === '/jobs' || (path.startsWith('/jobs/') && path !== ADD_JOB),
  },
  {
    href: ADD_JOB,
    label: 'Add job',
    icon: PlusIcon,
    isCurrent: (path: string) => path === ADD_JOB,
  },
  {
    href: '/profile',
    label: 'Profile',
    icon: UserRoundIcon,
    isCurrent: (path: string) =>
      path === '/profile' || path.startsWith('/profile/'),
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar
      collapsible="icon"
      className="top-(--header-height) h-[calc(100svh-var(--header-height))]!"
    >
      <SidebarContent>
        <nav aria-label="Main">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {LINKS.map(({ href, label, icon: Icon, isCurrent }) => {
                  const current = isCurrent(pathname);
                  return (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton
                        render={<Link href={href} />}
                        isActive={current}
                        aria-current={current ? 'page' : undefined}
                        tooltip={label}
                        onClick={() => setOpenMobile(false)}
                      >
                        <Icon />
                        <span>{label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>
      </SidebarContent>
    </Sidebar>
  );
}
