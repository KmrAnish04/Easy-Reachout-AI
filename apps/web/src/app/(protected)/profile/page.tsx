import type { Metadata } from 'next';
import { ProfileOverviewPanel } from '@/components/profile/profile-overview';

export const metadata: Metadata = { title: 'Profile | Easy Reachout AI' };

export default function ProfilePage() {
  return (
    <>
      <div>
        <h1 className="text-3xl font-bold">Profile</h1>
        <p className="text-muted-foreground">
          What you know, and what applications ask. Everything is optional.
        </p>
      </div>
      <ProfileOverviewPanel />
    </>
  );
}
