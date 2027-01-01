import type { ReactNode } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import type { ProfileForm } from './use-profile-form';

interface FormShellProps {
  form: Pick<
    ProfileForm,
    'formRef' | 'submit' | 'isSaving' | 'isSaved' | 'saveError'
  >;
  label: string;
  saveLabel: string;
  onCancel?: () => void;
  /** Says "Saved", for a form that stays open. */
  showsSaved?: boolean;
  className?: string;
  children: ReactNode;
}

/** A form with its save button and what went wrong while saving. */
export function FormShell({
  form,
  label,
  saveLabel,
  onCancel,
  showsSaved,
  className,
  children,
}: FormShellProps) {
  const { formRef, submit, isSaving, isSaved, saveError } = form;
  return (
    <form
      ref={formRef}
      aria-label={label}
      noValidate
      autoComplete="off"
      onSubmit={(e) => void submit(e)}
    >
      <fieldset
        disabled={isSaving}
        className={cn('flex min-w-0 flex-col gap-5', className)}
      >
        {children}
        {saveError && (
          <Alert variant="destructive">
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" data-touch disabled={isSaving}>
            {isSaving && <Spinner data-icon="inline-start" />}
            {isSaving ? 'Saving...' : saveLabel}
          </Button>
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              data-touch
              onClick={onCancel}
            >
              Cancel
            </Button>
          )}
          <span role="status" className="text-sm text-muted-foreground">
            {showsSaved && isSaved && 'Saved'}
          </span>
        </div>
      </fieldset>
    </form>
  );
}
