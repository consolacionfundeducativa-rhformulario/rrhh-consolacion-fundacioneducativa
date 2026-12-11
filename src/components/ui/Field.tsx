import React from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { cx } from './cx';

const CONTROL =
  'h-9 w-full rounded-lg border bg-white text-sm shadow-xs transition-colors hover:border-neutral-300 focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-400';

/** Campo de formulario de una línea (texto, número, fecha o desplegable nativo). */
export const FIELD_CLASSES =
  'h-10 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-900 shadow-xs transition-colors placeholder:text-neutral-400 hover:border-neutral-300 focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-500';

/** Área de texto con el mismo aspecto que los campos de una línea. */
export const TEXTAREA_CLASSES =
  'w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 shadow-xs transition-colors placeholder:text-neutral-400 hover:border-neutral-300 focus:border-brand-500';

interface SearchFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Nombre accesible del buscador. */
  label: string;
}

/** Buscador de una lista: icono de lupa y la «x» nativa para vaciarlo. */
export const SearchField = React.forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { label, className, ...rest },
  ref
) {
  return (
    <div className={cx('relative min-w-0', className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400"
        aria-hidden="true"
      />
      <input
        ref={ref}
        type="search"
        aria-label={label}
        enterKeyHint="search"
        className={cx(CONTROL, 'border-neutral-200 pr-3 pl-9 text-neutral-900 placeholder:text-neutral-400')}
        {...rest}
      />
    </div>
  );
});

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  /** Nombre accesible del desplegable. */
  label: string;
  /** Marca el filtro como aplicado. */
  active?: boolean;
}

/** Desplegable nativo con el aspecto del sistema. */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, active = false, className, children, ...rest },
  ref
) {
  return (
    <div className={cx('relative min-w-0', className)}>
      <select
        ref={ref}
        aria-label={label}
        className={cx(
          CONTROL,
          'cursor-pointer appearance-none truncate pr-7 pl-3',
          active ? 'border-brand-300 bg-brand-50/50 text-neutral-900' : 'border-neutral-200 text-neutral-700'
        )}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2 text-neutral-400"
        aria-hidden="true"
      />
    </div>
  );
});

interface FormFieldProps {
  /** Debe coincidir con el `id` del campo (se le pone solo si no lo trae). */
  id: string;
  label: React.ReactNode;
  /** Texto de ayuda bajo el campo; se enlaza con él para los lectores de pantalla. */
  hint?: React.ReactNode;
  /** `attention`: la ayuda avisa de algo que revisar (ámbar). */
  hintTone?: 'muted' | 'attention';
  className?: string;
  children: React.ReactElement<{ id?: string; 'aria-describedby'?: string }>;
}

/** Etiqueta, campo y ayuda, siempre con la misma medida. */
export const FormField: React.FC<FormFieldProps> = ({ id, label, hint, hintTone = 'muted', className, children }) => {
  const hintId = hint ? `${id}-ayuda` : undefined;
  const field = React.cloneElement(children, {
    id: children.props.id || id,
    'aria-describedby': [children.props['aria-describedby'], hintId].filter(Boolean).join(' ') || undefined,
  });
  return (
    <div className={cx('min-w-0', className)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-neutral-800">
        {label}
      </label>
      {field}
      {hint ? (
        <p id={hintId} className={cx('mt-1.5 text-xs', hintTone === 'attention' ? 'text-amber-800' : 'text-neutral-500')}>
          {hint}
        </p>
      ) : null}
    </div>
  );
};

interface CheckboxFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'children'> {
  label: React.ReactNode;
  /** Aclaración bajo la etiqueta; se enlaza con la casilla para los lectores de pantalla. */
  hint?: React.ReactNode;
  onChange: (checked: boolean) => void;
}

/** Casilla con su etiqueta: toda la línea se puede pulsar. */
export const CheckboxField: React.FC<CheckboxFieldProps> = ({ label, hint, onChange, className, id, ...rest }) => {
  const autoId = React.useId();
  const inputId = id || autoId;
  const hintId = hint ? `${inputId}-ayuda` : undefined;
  return (
    <label
      htmlFor={inputId}
      className={cx(
        'flex items-start gap-2.5 text-sm text-neutral-800 select-none',
        rest.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
        className
      )}
    >
      <input
        {...rest}
        id={inputId}
        type="checkbox"
        aria-describedby={hintId}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 shrink-0 rounded accent-brand-600"
      />
      <span className="min-w-0">
        <span className="block">{label}</span>
        {hint ? (
          <span id={hintId} className="mt-0.5 block text-xs text-neutral-500">
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  );
};
