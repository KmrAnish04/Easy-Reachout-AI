'use client';

import { useAuth } from '@/contexts/AuthContext';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function JobsPage() {
  const { user, logout, isLoading } = useAuth();

  return (
    <div className="container mx-auto p-4 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Jobs Dashboard</h1>
          <p className="text-muted-foreground">Welcome, {user?.email}</p>
        </div>
        <Button
          onClick={() => void logout()}
          disabled={isLoading}
          variant="outline"
        >
          {isLoading ? 'Logging out...' : 'Logout'}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your Jobs</CardTitle>
          <CardDescription>
            Manage your job applications and outreach campaigns
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            No jobs yet. Start by adding your first job application!
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quick Stats</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Applications</p>
            <p className="text-2xl font-bold">0</p>
          </div>
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Responses</p>
            <p className="text-2xl font-bold">0</p>
          </div>
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Interviews</p>
            <p className="text-2xl font-bold">0</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
