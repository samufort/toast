import type { ReactNode } from 'react';

type FieldProps = {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
};

export function Field({ label, required, hint, error, children }: FieldProps) {
  return (
    <div className="field">
      <label className={`field__label ${required ? 'field__label--required' : ''}`}>
        {label}
      </label>
      {children}
      {hint && !error && <span className="field__hint">{hint}</span>}
      {error && <span className="field__error">{error}</span>}
    </div>
  );
}
