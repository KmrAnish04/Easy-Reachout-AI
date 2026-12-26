'use client';

import { useCallback, useEffect, useState } from 'react';
import type { JobResponse } from '@easy-reachout-ai/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { getErrorMessage } from '@/lib/api-error';
import { getJob } from '@/lib/jobs-api';
import { JobForm } from './job-form';

export function EditJob({ id }: { id: string }) {
  const [job, setJob] = useState<JobResponse | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setJob(await getJob(id));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!job) return <Spinner className="mx-auto my-8" />;
  return <JobForm job={job} />;
}
