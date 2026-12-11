import React from 'react';
import { cx } from './cx';

interface ToggleChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  pressed: boolean;
  icon?: React.ReactNode;
}

/** Opción que se activa o se quita con un toque (filtros de una lista). */
export const ToggleChip: React.FC<ToggleChipProps> = ({ pressed, icon, className, children, type = 'button', ...rest }) => (
  <button
    type={type}
    aria-pressed={pressed}
    className={cx(
      'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors [&_svg]:size-3.5 [&_svg]:shrink-0',
      pressed
        ? 'border-brand-500 bg-brand-50/60 text-brand-800'
        : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300 hover:text-neutral-900',
      className
    )}
    {...rest}
  >
    {icon}
    {children}
  </button>
);
