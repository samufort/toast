import {
  Children,
  cloneElement,
  isValidElement,
  useId,
  type ReactElement,
  type ReactNode,
} from 'react';

type FieldProps = {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
};

/** Elements that accept an `id` and should be wired to the label. */
const LABELLABLE = new Set(['input', 'textarea', 'select']);

function canReceiveId(el: ReactElement): boolean {
  if (typeof el.type === 'string') return LABELLABLE.has(el.type);
  // Our own form controls opt in with a static flag (survives minification).
  return (el.type as { acceptsFieldId?: boolean }).acceptsFieldId === true;
}

/**
 * Label + control + hint/error. When the child is a single form control, the
 * label is associated to it via `htmlFor`, so clicking the label focuses the
 * field and screen readers announce its name.
 */
export function Field({ label, required, hint, error, children }: FieldProps) {
  const autoId = useId();
  const hintId = `${autoId}-hint`;
  const errorId = `${autoId}-error`;

  let child: ReactNode = children;
  let controlId: string | undefined;
  const only = Children.count(children) === 1 ? Children.only(children) : null;
  if (
    only &&
    isValidElement<{ id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }>(only) &&
    canReceiveId(only)
  ) {
    controlId = only.props.id ?? autoId;
    const describedBy = [error ? errorId : hint ? hintId : null, only.props['aria-describedby']]
      .filter(Boolean)
      .join(' ');
    child = cloneElement(only, {
      id: controlId,
      ...(describedBy ? { 'aria-describedby': describedBy } : {}),
      ...(error ? { 'aria-invalid': true } : {}),
    });
  }

  return (
    <div className={`field ${error ? 'field--invalid' : ''}`}>
      <label
        className={`field__label ${required ? 'field__label--required' : ''}`}
        htmlFor={controlId}
      >
        {label}
      </label>
      {child}
      {hint && !error && (
        <span className="field__hint" id={hintId}>
          {hint}
        </span>
      )}
      {error && (
        <span className="field__error" id={errorId} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
