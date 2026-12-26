'use client';

import * as React from 'react';
import { Field as FieldPrimitive } from '@base-ui/react/field';
import { cn } from 'cn';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    // Base UI's field control, drawn as a textarea: inside a `Field` it takes
    // the field's state (`aria-invalid` from its `invalid`), as Input does.
    <FieldPrimitive.Control
      data-slot="textarea"
      className={cn(
        'flex field-sizing-content min-h-16 w-full resize-none rounded-xl border border-input bg-input/30 px-3 py-3 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
        className,
      )}
      render={<textarea />}
      // The control's props are typed for an `<input>`; these are a
      // textarea's, which it passes on to the element it renders.
      {...(props as FieldPrimitive.Control.Props)}
    />
  );
}

export { Textarea };
