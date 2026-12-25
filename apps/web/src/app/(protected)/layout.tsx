import { AppNav } from '@/components/AppNav';
import { ProtectedRoute } from '@/components/ProtectedRoute';

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute>
      <AppNav />
      {children}
    </ProtectedRoute>
  );
}
