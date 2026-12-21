import * as SelectPrimitive from '@radix-ui/react-select';
import * as React from 'react';

import styles from './Select.module.scss';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Pick<
    React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>,
    | 'id'
    | 'aria-label'
    | 'aria-labelledby'
    | 'aria-describedby'
    | 'aria-invalid'
  > {
  name?: string;
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  options: SelectOption[];
  disabled?: boolean;
  invalid?: boolean;
  onValueChange?: (value: string) => void;
}

export const Select = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  SelectProps
>(
  (
    {
      value,
      name,
      defaultValue,
      placeholder = 'Select...',
      options,
      disabled = false,
      invalid = false,
      onValueChange,
      ...triggerProps
    },
    ref,
  ) => {
    return (
      <SelectPrimitive.Root
        name={name}
        disabled={disabled}
        value={value}
        defaultValue={defaultValue}
        onValueChange={onValueChange}
      >
        <SelectPrimitive.Trigger
          data-fg="select"
          ref={ref}
          className={[styles.trigger, invalid && styles.invalid]
            .filter(Boolean)
            .join(' ')}
          {...triggerProps}
          aria-invalid={invalid || triggerProps['aria-invalid']}
        >
          <SelectPrimitive.Value placeholder={placeholder} />

          <SelectPrimitive.Icon className={styles.icon}>▾</SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            data-fg="popup"
            className={styles.content}
            position="popper"
            collisionPadding={8}
          >
            <SelectPrimitive.Viewport
              data-fg="scroll"
              className={styles.viewport}
            >
              {options.map((option) => (
                <SelectPrimitive.Item
                  data-fg="item"
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={styles.item}
                >
                  <SelectPrimitive.ItemText>
                    {option.label}
                  </SelectPrimitive.ItemText>

                  <SelectPrimitive.ItemIndicator className={styles.indicator}>
                    ✓
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    );
  },
);

Select.displayName = 'Select';
