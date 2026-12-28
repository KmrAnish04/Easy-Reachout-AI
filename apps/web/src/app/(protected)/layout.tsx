import { AppShell } from '@/components/layout/app-shell';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { SaveTimezone } from '@/components/save-timezone';

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute>
      <SaveTimezone />
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  );
}
