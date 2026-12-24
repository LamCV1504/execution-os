import { Label } from '@radix-ui/react-label';
import * as React from 'react';

import { FormErrors } from '../Form';
import styles from './Field.module.scss';

export interface FieldProps extends React.HTMLAttributes<HTMLDivElement> {
  name?: string;
  controlId?: string;
  label?: string;
  description?: string;
  error?: string;
}

export const Field = React.forwardRef<HTMLDivElement, FieldProps>(
  (
    {
      name,
      controlId,
      label,
      description,
      error,
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const control =
      React.isValidElement<React.AriaAttributes & { id?: string }>(children) &&
      children.type !== React.Fragment
        ? children
        : null;
    const resolvedControlId =
      controlId ?? control?.props.id ?? name ?? generatedId;
    const errors = React.useContext(FormErrors);
    error ??= errors[resolvedControlId];
    const descriptionId = description
      ? generatedId + '-description'
      : undefined;
    const errorId = error ? generatedId + '-error' : undefined;
    const describedBy = [
      control?.props['aria-describedby'],
      descriptionId,
      errorId,
    ]
      .filter(Boolean)
      .join(' ');

    const classes = [styles.field, className].filter(Boolean).join(' ');

    return (
      <div ref={ref} className={classes} {...props}>
        {label && resolvedControlId && (
          <Label className={styles.label} htmlFor={resolvedControlId}>
            {label}
          </Label>
        )}

        {description && (
          <div id={descriptionId} className={styles.description}>
            {description}
          </div>
        )}

        {control
          ? React.cloneElement(control, {
              id: resolvedControlId,
              'aria-describedby': describedBy || undefined,
              'aria-invalid': error ? true : control.props['aria-invalid'],
            })
          : children}

        {error && (
          <div id={errorId} className={styles.error} role="alert">
            {error}
          </div>
        )}
      </div>
    );
  },
);

Field.displayName = 'Field';
