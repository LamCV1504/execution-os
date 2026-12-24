import {
  createContext,
  useState,
  type FormHTMLAttributes,
  type ReactNode,
} from 'react';

export const FormErrors = createContext<Record<string, string>>({});
type Check = (
  input: HTMLInputElement,
  form: HTMLFormElement,
) => string | undefined;

function message(input: HTMLInputElement) {
  const { value, validity, type } = input;
  if (validity.badInput)
    return type === 'number'
      ? 'Enter a valid number.'
      : 'Enter a complete date or time.';
  if (input.required && (!value.trim() || validity.valueMissing))
    return 'This field is required.';
  if (!value) return;
  if (validity.typeMismatch)
    return type === 'email'
      ? 'Enter a valid email address.'
      : 'Enter a valid value.';
  if (validity.rangeUnderflow)
    return 'Enter a value of ' + input.min + ' or more.';
  if (validity.rangeOverflow)
    return 'Enter a value of ' + input.max + ' or less.';
  if (validity.stepMismatch)
    return input.step && input.step !== '1'
      ? 'Use increments of ' + input.step + '.'
      : 'Enter a whole number.';
  if (validity.patternMismatch) return 'Check the format of this field.';
  if (validity.tooLong)
    return 'Use at most ' + input.maxLength + ' characters.';
  if (validity.tooShort)
    return 'Use at least ' + input.minLength + ' characters.';
  return undefined;
}

export function Form({
  check,
  onSubmit,
  children,
  ...props
}: FormHTMLAttributes<HTMLFormElement> & { check?: Check }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  function validate(
    form: HTMLFormElement,
    blurred?: EventTarget,
    submit = false,
  ) {
    const next: Record<string, string> = {};
    let first: HTMLInputElement | undefined;
    for (const input of form.elements) {
      if (!(input instanceof HTMLInputElement) || !input.willValidate) continue;
      if (!submit && input !== blurred && !errors[input.id]) continue;
      const error = message(input) ?? check?.(input, form);
      if (error) {
        next[input.id] = error;
        first ??= input;
      }
    }
    if (submit) first?.focus();
    setErrors(next);
    return !first;
  }
  return (
    <FormErrors.Provider value={errors}>
      <form
        {...props}
        noValidate
        onBlur={(e) => {
          if (e.target instanceof HTMLInputElement)
            validate(e.currentTarget, e.target);
        }}
        onInput={(e) => validate(e.currentTarget)}
        onReset={() => setErrors({})}
        onSubmit={(e) => {
          e.preventDefault();
          if (validate(e.currentTarget, undefined, true)) onSubmit?.(e);
        }}
      >
        {children}
      </form>
    </FormErrors.Provider>
  );
}
export function FormActions({ children }: { children: ReactNode }) {
  return <div data-form-actions="">{children}</div>;
}
