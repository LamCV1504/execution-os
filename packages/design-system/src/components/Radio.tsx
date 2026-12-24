import type { ComponentPropsWithRef } from 'react';

export function Radio(props: Omit<ComponentPropsWithRef<'input'>, 'type'>) {
  return <input {...props} type="radio" data-fg="radio" />;
}
