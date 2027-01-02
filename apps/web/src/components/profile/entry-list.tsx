'use client';

import { useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { ProfileListSection } from '@easy-reachout-ai/shared';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  EllipsisIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { FieldError } from '@/components/ui/field';
import { confirmLeave } from '@/hooks/use-leave-warning';
import { getErrorMessage } from '@/lib/api-error';
import { deleteProfileEntry, moveProfileEntry } from '@/lib/profile-api';

const ADDING = 'new';

export interface EntryFormProps<T> {
  /** The entry to edit. Without it, the form adds a new one. */
  entry?: T;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}

interface EntryListProps<T extends { id: string }> {
  section: ProfileListSection;
  title: string;
  description?: string;
  addLabel: string;
  empty: { title: string; description: string };
  entries: T[];
  /** Why the list may be out of date. */
  error: string;
  nameOf: (entry: T) => string;
  /** What else happens when this entry is deleted. */
  deleteNote: string;
  /** Without it, the question has the entry's name. */
  deleteTitle?: (entry: T) => string;
  renderEntry: (entry: T, index: number) => ReactNode;
  /** Opens in the list. Without it, `path` has pages to add and edit. */
  renderForm?: (props: EntryFormProps<T>) => ReactNode;
  path?: string;
  refresh: () => Promise<void>;
}

/** One list section: its entries, with ways to add, edit, move and delete. */
export function EntryList<T extends { id: string }>({
  section,
  title,
  description,
  addLabel,
  empty,
  entries,
  error,
  nameOf,
  deleteNote,
  deleteTitle,
  renderEntry,
  renderForm,
  path,
  refresh,
}: EntryListProps<T>) {
  const root = useRef<HTMLDivElement>(null);
  /** The id of the entry being edited, or ADDING. */
  const [openId, setOpenId] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const [moveError, setMoveError] = useState('');
  const [deleting, setDeleting] = useState<T | null>(null);

  const open = (id: string) => {
    // Opening one closes the other, which may have unsaved changes.
    if (openId === null || confirmLeave()) setOpenId(id);
  };
  const close = () => {
    const id = openId;
    setOpenId(null);
    // The form is gone, so go back to the button that opened it.
    setTimeout(() => focusOn(`[data-opens="${id}"]`));
  };
  const focusOn = (selector: string) =>
    root.current?.querySelector<HTMLElement>(selector)?.focus();

  const move = async (id: string, position: number) => {
    if (isMoving) return;
    setIsMoving(true);
    setMoveError('');
    try {
      await moveProfileEntry(section, id, position);
      await refresh();
    } catch (err) {
      setMoveError(getErrorMessage(err));
    }
    setIsMoving(false);
  };

  const form = (entry?: T) => (
    <div className="rounded-xl border p-4">
      {renderForm?.({
        entry,
        onSaved: async () => {
          await refresh();
          close();
        },
        onCancel: close,
      })}
    </div>
  );

  const addContent = (
    <>
      <PlusIcon data-icon="inline-start" />
      {addLabel}
    </>
  );

  return (
    <div ref={root}>
      <Card role="region" aria-label={title}>
        <CardHeader>
          <CardTitle>
            <h2>{title}</h2>
          </CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
          <CardAction>
            {path ? (
              <Link
                href={`${path}/new`}
                data-touch
                data-opens={ADDING}
                className={buttonVariants({ size: 'sm' })}
              >
                {addContent}
              </Link>
            ) : (
              <Button
                size="sm"
                data-touch
                data-opens={ADDING}
                disabled={openId === ADDING}
                onClick={() => open(ADDING)}
              >
                {addContent}
              </Button>
            )}
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {(error || moveError) && (
            <Alert variant="destructive">
              <AlertDescription>{error || moveError}</AlertDescription>
            </Alert>
          )}
          {openId === ADDING && form()}
          {entries.length > 0 && (
            <ul className="-mb-4 divide-y border-t">
              {entries.map((entry, index) => {
                const { id } = entry;
                const name = nameOf(entry);
                const edit = {
                  'aria-label': `Edit ${name}`,
                  'data-touch': true,
                  'data-opens': id,
                };
                if (openId === id) {
                  return (
                    <li key={id} className="py-4">
                      {form(entry)}
                    </li>
                  );
                }
                return (
                  <li
                    key={id}
                    className="flex flex-wrap items-start gap-3 py-4"
                  >
                    <div className="min-w-0 flex-[1_1_10rem] wrap-anywhere">
                      {renderEntry(entry, index)}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {path ? (
                        <Link
                          href={`${path}/${id}/edit`}
                          className={buttonVariants({
                            variant: 'outline',
                            size: 'sm',
                          })}
                          {...edit}
                        >
                          Edit
                        </Link>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => open(id)}
                          {...edit}
                        >
                          Edit
                        </Button>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              data-touch
                              aria-label={`More for ${name}`}
                            />
                          }
                        >
                          <EllipsisIcon />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuGroup>
                            <DropdownMenuItem
                              disabled={isMoving || index === 0}
                              onClick={() => void move(id, index - 1)}
                            >
                              <ArrowUpIcon />
                              Move up
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={
                                isMoving || index === entries.length - 1
                              }
                              onClick={() => void move(id, index + 1)}
                            >
                              <ArrowDownIcon />
                              Move down
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeleting(entry)}
                            >
                              <Trash2Icon />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {!entries.length && openId !== ADDING && (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>{empty.title}</EmptyTitle>
                <EmptyDescription>{empty.description}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </CardContent>
        {deleting && (
          <DeleteDialog
            title={deleteTitle?.(deleting) ?? `Delete ${nameOf(deleting)}?`}
            note={deleteNote}
            onDelete={async () => {
              await deleteProfileEntry(section, deleting.id);
              await refresh();
            }}
            onClose={(isDeleted) => {
              setDeleting(null);
              // Its own button is gone, so the page would lose the focus.
              if (isDeleted) {
                setTimeout(() => focusOn(`[data-opens="${ADDING}"]`));
              }
            }}
          />
        )}
      </Card>
    </div>
  );
}

function DeleteDialog({
  title,
  note,
  onDelete,
  onClose,
}: {
  title: string;
  note: string;
  onDelete: () => Promise<void>;
  onClose: (isDeleted: boolean) => void;
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    setIsDeleting(true);
    setError('');
    try {
      await onDelete();
      onClose(true);
    } catch (err) {
      setError(getErrorMessage(err));
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog
      open
      onOpenChange={(isOpen) => !isOpen && !isDeleting && onClose(false)}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {note} {"You can't undo this."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FieldError>{error}</FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => void handleDelete()}
            disabled={isDeleting}
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
