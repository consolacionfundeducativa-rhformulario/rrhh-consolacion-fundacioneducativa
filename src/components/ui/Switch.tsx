import React from 'react';
import { cx } from './cx';

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

/** Interruptor con su texto: para una opción que se activa o se desactiva al momento. */
export const Switch: React.FC<SwitchProps> = ({ checked, onCheckedChange, label, description, icon, className }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onCheckedChange(!checked)}
    className={cx(
      'flex w-full cursor-pointer items-start justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-4 text-left transition-colors hover:border-neutral-300',
      className
    )}
  >
    <span className="flex min-w-0 items-start gap-3">
      {icon && (
        <span className="mt-0.5 shrink-0 text-neutral-500 [&_svg]:size-4" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="min-w-0">
        <span className="block text-sm font-medium text-neutral-900">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-neutral-500">{description}</span>}
      </span>
    </span>
    <span
      aria-hidden="true"
      className={cx(
        'relative mt-0.5 inline-flex h-5 w-9 shrink-0 rounded-full transition-colors',
        checked ? 'bg-brand-600' : 'bg-neutral-300'
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-xs transition-transform motion-reduce:transition-none',
          checked && 'translate-x-4'
        )}
      />
    </span>
  </button>
);
