import React from 'react';
import { cx } from './cx';

export type StatusTone = 'success' | 'brand' | 'warning' | 'danger' | 'neutral' | 'muted';

const DOT: Record<StatusTone, string> = {
  success: 'bg-emerald-500',
  brand: 'bg-brand-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  neutral: 'bg-neutral-400',
  muted: 'bg-neutral-300',
};

interface StatusLabelProps {
  tone?: StatusTone;
  children: React.ReactNode;
  className?: string;
}

/** Estado como texto con un punto de color: sin píldora ni borde. */
export const StatusLabel: React.FC<StatusLabelProps> = ({ tone = 'neutral', children, className }) => (
  <span className={cx('inline-flex min-w-0 items-center gap-2 text-sm text-neutral-800', className)}>
    <span className={cx('size-2 shrink-0 rounded-full', DOT[tone])} aria-hidden="true" />
    <span className="truncate">{children}</span>
  </span>
);
