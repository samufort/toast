import {
  forwardRef,
  type FocusEvent,
  type InputHTMLAttributes,
  type MouseEvent,
} from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

// showPicker() can throw if the input hasn't received user activation or the
// browser blocks it (also on disabled/readonly) — fall back to default
// icon-click behavior in that case.
function openPicker(el: HTMLInputElement) {
  if (el.disabled || el.readOnly) return;
  try {
    el.showPicker?.();
  } catch {
    /* no-op */
  }
}

export const DateInput = forwardRef<HTMLInputElement, Props>(function DateInput(
  props,
  ref,
) {
  const handleClick = (e: MouseEvent<HTMLInputElement>) => {
    props.onClick?.(e);
    if (e.defaultPrevented) return;
    openPicker(e.currentTarget);
  };

  // Open on focus only when the field is empty, so tabbing into a blank date
  // pops the calendar (Tab provides the user activation showPicker requires)
  // while passing through a filled field stays quiet.
  const handleFocus = (e: FocusEvent<HTMLInputElement>) => {
    props.onFocus?.(e);
    if (e.defaultPrevented) return;
    if (e.currentTarget.value !== '') return;
    openPicker(e.currentTarget);
  };

  return (
    <input
      {...props}
      ref={ref}
      type="date"
      className={`input input--date ${props.className ?? ''}`.trim()}
      onClick={handleClick}
      onFocus={handleFocus}
    />
  );
});

/** Lets <Field> wire its label to the input. */
(DateInput as unknown as { acceptsFieldId: boolean }).acceptsFieldId = true;
