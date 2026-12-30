import React from 'react';
import { cx } from './cx';

interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: React.ReactNode }>;
  ariaLabel: string;
  size?: 'sm' | 'md';
}

/** Selector de vista (pestañas compactas). */
export function SegmentedControl<T extends string>({ value, onChange, options, ariaLabel, size = 'sm' }: SegmentedControlProps<T>) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="inline-flex rounded-lg bg-neutral-100 p-0.5">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(opt.value)}
            className={cx(
              'rounded-md font-medium whitespace-nowrap transition-colors',
              size === 'sm' ? 'px-2.5 py-1 text-xs sm:px-3' : 'px-3.5 py-1.5 text-sm',
              selected ? 'bg-white text-brand-800 shadow-xs ring-1 ring-brand-200' : 'text-neutral-600 hover:text-brand-800'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
