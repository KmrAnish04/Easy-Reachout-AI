import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

/** In place of something that isn't loaded: a spinner, or what went wrong. */
export function LoadState({
  error,
  onRetry,
}: {
  error: string;
  onRetry: () => void;
}) {
  if (!error) return <Spinner className="mx-auto my-8" />;
  return (
    <div className="flex flex-col items-start gap-3">
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
