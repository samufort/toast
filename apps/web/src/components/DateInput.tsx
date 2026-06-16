import { forwardRef, type InputHTMLAttributes, type MouseEvent } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

export const DateInput = forwardRef<HTMLInputElement, Props>(function DateInput(
  props,
  ref,
) {
  const handleClick = (e: MouseEvent<HTMLInputElement>) => {
    props.onClick?.(e);
    if (e.defaultPrevented) return;
    const el = e.currentTarget;
    if (el.disabled || el.readOnly) return;
    try {
      el.showPicker?.();
    } catch {
      /* showPicker can throw if the input hasn't received user activation
         or the browser blocks it — fall back to default icon-click behavior */
    }
  };

  return (
    <input
      {...props}
      ref={ref}
      type="date"
      className={`input input--date ${props.className ?? ''}`.trim()}
      onClick={handleClick}
    />
  );
});
