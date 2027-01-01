import { ProfileFrame } from '@/components/profile/profile-frame';

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ProfileFrame>{children}</ProfileFrame>;
}
