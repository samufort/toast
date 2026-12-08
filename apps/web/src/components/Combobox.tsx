import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';

export type ComboOption<T extends string> = {
  value: T;
  label: string;
};

type ComboboxProps<T extends string> = {
  value: T | '';
  onChange: (value: T | '') => void;
  options: ComboOption<T>[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  emptyText?: string;
  /** Forwarded to the text input so a <Field> label can point at it. */
  id?: string;
};

export function Combobox<T extends string>({
  value,
  onChange,
  options,
  placeholder = 'Rechercher…',
  required,
  disabled,
  emptyText = 'Aucun résultat',
  id: inputId,
}: ComboboxProps<T>) {
  const id = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selected = options.find((o) => o.value === value);
  const [query, setQuery] = useState(selected?.label ?? '');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);

  useEffect(() => {
    if (!open) setQuery(selected?.label ?? '');
  }, [selected, open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery(selected?.label ?? '');
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open, selected]);

  const filtered = useMemo(() => {
    if (!query || query === selected?.label) return options;
    const q = query.toLowerCase().trim();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [query, options, selected]);

  useLayoutEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLLIElement>(
      '.combo__option.is-highlighted',
    );
    el?.scrollIntoView({ block: 'nearest' });
  }, [highlight, open]);

  const pick = (opt: ComboOption<T>) => {
    onChange(opt.value);
    setQuery(opt.label);
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlight((h) => Math.min(h + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Home') {
      if (open) {
        e.preventDefault();
        setHighlight(0);
      }
    } else if (e.key === 'End') {
      if (open) {
        e.preventDefault();
        setHighlight(filtered.length - 1);
      }
    } else if (e.key === 'Enter') {
      if (open && filtered[highlight]) {
        e.preventDefault();
        pick(filtered[highlight]);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        setQuery(selected?.label ?? '');
      }
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div className="combo" ref={wrapRef}>
      <input
        id={inputId}
        ref={inputRef}
        type="text"
        className="input combo__input"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        value={query}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        onChange={(e) => {
          const v = e.target.value;
          setQuery(v);
          setHighlight(0);
          setOpen(true);
          if (v === '') onChange('');
        }}
        onFocus={() => {
          setOpen(true);
          const idx = options.findIndex((o) => o.value === value);
          setHighlight(idx >= 0 ? idx : 0);
          // select all so first keystroke replaces current label
          requestAnimationFrame(() => inputRef.current?.select());
        }}
        onKeyDown={onKeyDown}
      />
      <span className="combo__chevron" aria-hidden>
        ▾
      </span>
      {open && (
        <ul
          id={`${id}-list`}
          className="combo__list"
          ref={listRef}
          role="listbox"
        >
          {filtered.length === 0 ? (
            <li className="combo__empty">{emptyText}</li>
          ) : (
            filtered.map((opt, i) => {
              const cls = [
                'combo__option',
                i === highlight ? 'is-highlighted' : '',
                opt.value === value ? 'is-selected' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={opt.value === value}
                  className={cls}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(opt)}
                  onMouseEnter={() => setHighlight(i)}
                >
                  {opt.label}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}

/** Lets <Field> wire its label to the inner input. */
Combobox.acceptsFieldId = true;
