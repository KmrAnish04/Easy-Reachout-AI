'use client';

import * as React from 'react';
import { Field as FieldPrimitive } from '@base-ui/react/field';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';

import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

function FieldSet({ className, ...props }: React.ComponentProps<'fieldset'>) {
  return (
    <fieldset
      data-slot="field-set"
      className={cn(
        'flex flex-col gap-6 has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3',
        className,
      )}
      {...props}
    />
  );
}

function FieldLegend({
  className,
  variant = 'legend',
  ...props
}: React.ComponentProps<'legend'> & { variant?: 'legend' | 'label' }) {
  return (
    <legend
      data-slot="field-legend"
      data-variant={variant}
      className={cn(
        'mb-3 font-medium data-[variant=label]:text-sm data-[variant=legend]:text-base',
        className,
      )}
      {...props}
    />
  );
}

function FieldGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="field-group"
      className={cn(
        'group/field-group @container/field-group flex w-full flex-col gap-7 data-[slot=checkbox-group]:gap-3 *:data-[slot=field-group]:gap-4',
        className,
      )}
      {...props}
    />
  );
}

const fieldVariants = cva(
  'group/field flex w-full gap-3 data-[invalid=true]:text-destructive',
  {
    variants: {
      orientation: {
        vertical: 'flex-col *:w-full [&>.sr-only]:w-auto',
        horizontal:
          'flex-row items-center has-[>[data-slot=field-content]]:items-start *:data-[slot=field-label]:flex-auto has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
        responsive:
          'flex-col *:w-full @md/field-group:flex-row @md/field-group:items-center @md/field-group:*:w-auto @md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:*:data-[slot=field-label]:flex-auto [&>.sr-only]:w-auto @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
      },
    },
    defaultVariants: {
      orientation: 'vertical',
    },
  },
);

/**
 * Whether a part sits inside a `FieldLabel`, as a choice card's `Field` does:
 * there the field is only layout, and a `group` role would keep the card's
 * text out of its control's name.
 */
const InsideLabelContext = React.createContext(false);

/** The controls a field describes: its own, not a nested field's. */
const CONTROLS =
  'input, textarea, select, [role="combobox"], [role="checkbox"], [role="radio"], [role="switch"], [role="slider"]';
/** The description ids a field added to a control's `aria-describedby`. */
const DESCRIBED = 'data-field-describedby';

/**
 * Names a field's own descriptions in its own controls' `aria-describedby`,
 * after the ids a control has of its own, and replaces only what it added
 * before. It writes only what changed, so observing its own writes settles.
 */
const linkDescriptions = (field: HTMLElement) => {
  const own = (element: Element) =>
    element.closest('[data-slot="field"]') === field;
  const ids = [...field.querySelectorAll('[data-slot="field-description"][id]')]
    .filter(own)
    .map((description) => description.id);
  for (const control of field.querySelectorAll<HTMLElement>(CONTROLS)) {
    if (!own(control)) {
      continue;
    }
    const added = control.getAttribute(DESCRIBED)?.split(' ') ?? [];
    const current = control.getAttribute('aria-describedby') ?? '';
    const kept = current.split(' ').filter((id) => id && !added.includes(id));
    const next = [...kept, ...ids.filter((id) => !kept.includes(id))].join(' ');
    if (next !== current) {
      if (next) {
        control.setAttribute('aria-describedby', next);
      } else {
        control.removeAttribute('aria-describedby');
      }
    }
    if (ids.length > 0) {
      control.setAttribute(DESCRIBED, ids.join(' '));
    } else {
      control.removeAttribute(DESCRIBED);
    }
  }
};

interface FieldProps
  extends React.ComponentProps<'div'>, VariantProps<typeof fieldVariants> {
  /**
   * Marks the field invalid, as a form library reports it: the field turns
   * destructive and its Base UI controls (Input, Select, Checkbox, Switch…)
   * get `aria-invalid`, with nothing to add on them.
   */
  invalid?: boolean;
}

function Field({
  className,
  invalid,
  orientation = 'vertical',
  ref,
  ...props
}: FieldProps) {
  const root = React.useRef<HTMLDivElement | null>(null);
  const insideLabel = React.useContext(InsideLabelContext);

  // Its controls name its descriptions in `aria-describedby`, and keep
  // naming them as controls, descriptions and their own ids change.
  React.useEffect(() => {
    const field = root.current;
    if (!field) {
      return;
    }
    linkDescriptions(field);
    const observer = new MutationObserver(() => linkDescriptions(field));
    observer.observe(field, {
      attributeFilter: ['aria-describedby', 'id'],
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  });

  const setRef = (node: HTMLDivElement | null) => {
    root.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref && typeof ref === 'object') {
      // React 18's types also allow string refs, which have no `current`.
      (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
    }
  };

  const fieldProps = {
    className: cn(fieldVariants({ orientation }), className),
    'data-orientation': orientation,
    'data-slot': 'field',
    ref: setRef,
    role: insideLabel ? undefined : 'group',
    ...props,
  };

  // Base UI's field carries the state to the controls inside; without
  // `invalid` there's nothing to carry, so a plain group.
  if (invalid === undefined) {
    return <div {...fieldProps} />;
  }
  return (
    <FieldPrimitive.Root
      {...fieldProps}
      data-invalid={invalid ? 'true' : undefined}
      invalid={invalid}
    />
  );
}

function FieldContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="field-content"
      className={cn(
        'group/field-content flex flex-1 flex-col gap-1 leading-snug',
        className,
      )}
      {...props}
    />
  );
}

function FieldLabel({
  className,
  ...props
}: React.ComponentProps<typeof Label>) {
  return (
    <InsideLabelContext.Provider value={true}>
      <Label
        data-slot="field-label"
        className={cn(
          'group/field-label peer/field-label flex w-fit gap-2 leading-snug group-data-[disabled=true]/field:opacity-50 has-data-checked:border-primary/30 has-data-checked:bg-primary/5 has-[>[data-slot=field]]:rounded-xl has-[>[data-slot=field]]:border has-[>[data-slot=field]]:not-has-[:disabled,[data-disabled]]:hover:bg-input/40 has-[>[data-slot=field]]:has-[:focus-visible]:border-ring has-[>[data-slot=field]]:has-[:focus-visible]:ring-[3px] has-[>[data-slot=field]]:has-[:focus-visible]:ring-ring/50 *:data-[slot=field]:p-4 dark:has-data-checked:border-primary/20 dark:has-data-checked:bg-primary/10',
          'has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col',
          className,
        )}
        {...props}
      />
    </InsideLabelContext.Provider>
  );
}

function FieldTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="field-label"
      className={cn(
        'flex w-fit items-center gap-2 text-sm font-medium group-data-[disabled=true]/field:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

function FieldDescription({ className, ...props }: React.ComponentProps<'p'>) {
  // The id its field names in the control's `aria-describedby`.
  const id = React.useId();

  return (
    <p
      data-slot="field-description"
      id={id}
      className={cn(
        'text-left text-sm leading-normal font-normal text-muted-foreground group-has-data-horizontal/field:text-balance [[data-variant=legend]+&]:-mt-1.5',
        'last:mt-0 nth-last-2:-mt-1',
        '[&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary',
        className,
      )}
      {...props}
    />
  );
}

function FieldSeparator({
  children,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  children?: React.ReactNode;
}) {
  return (
    <div
      data-slot="field-separator"
      data-content={!!children}
      className={cn(
        'relative -my-2 h-5 text-sm group-data-[variant=outline]/field-group:-mb-2',
        className,
      )}
      {...props}
    >
      <Separator className="absolute inset-0 top-1/2" />
      {children && (
        <span
          className="relative mx-auto block w-fit bg-background px-2 text-muted-foreground"
          data-slot="field-separator-content"
        >
          {children}
        </span>
      )}
    </div>
  );
}

function FieldError({
  className,
  children,
  errors,
  ...props
}: React.ComponentProps<'div'> & {
  errors?: Array<{ message?: string } | undefined>;
}) {
  const content = React.useMemo(() => {
    if (children) {
      return children;
    }

    if (!errors?.length) {
      return null;
    }

    const uniqueErrors = [
      ...new Map(errors.map((error) => [error?.message, error])).values(),
    ];

    if (uniqueErrors?.length == 1) {
      return uniqueErrors[0]?.message;
    }

    return (
      <ul className="ml-4 flex list-disc flex-col gap-1">
        {uniqueErrors.map(
          (error, index) =>
            error?.message && <li key={index}>{error.message}</li>,
        )}
      </ul>
    );
  }, [children, errors]);

  if (!content) {
    return null;
  }

  return (
    <div
      role="alert"
      data-slot="field-error"
      className={cn('text-sm font-normal text-destructive', className)}
      {...props}
    >
      {content}
    </div>
  );
}

export {
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldContent,
  FieldTitle,
};
