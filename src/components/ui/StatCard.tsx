import React from 'react';
import { ChevronRight } from 'lucide-react';
import { cx } from './cx';

export type StatTone = 'default' | 'success' | 'warning' | 'danger';

const VALUE_TONE: Record<StatTone, string> = {
  default: 'text-neutral-900',
  success: 'text-emerald-700',
  warning: 'text-amber-700',
  danger: 'text-rose-700',
};

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  /** Contexto breve bajo la cifra. */
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  /** Color solo cuando la cifra significa algo (aviso, error, éxito). */
  tone?: StatTone;
  onClick?: () => void;
  /** Texto accesible de la acción, p. ej. "Ver candidatos". */
  actionLabel?: string;
}

/** Cifra clave del panel. Si recibe onClick, toda la tarjeta es un botón. */
export const StatCard: React.FC<StatCardProps> = ({ label, value, hint, icon, tone = 'default', onClick, actionLabel }) => {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2 text-sm text-neutral-600">
        <span className="truncate">{label}</span>
        <span className="shrink-0 text-neutral-400 [&_svg]:size-4">
          {onClick ? <ChevronRight className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" /> : icon}
        </span>
      </div>
      <div className={cx('mt-2 text-3xl font-semibold tracking-tight tabular-nums', VALUE_TONE[tone])}>{value}</div>
      {hint ? <div className="mt-1 text-xs text-pretty text-neutral-500">{hint}</div> : null}
    </>
  );
  const base = 'group flex min-w-0 flex-col rounded-xl border border-neutral-200 bg-white p-4 text-left shadow-xs sm:p-5';
  if (!onClick) return <div className={base}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={actionLabel ? `${label}: ${actionLabel}` : undefined}
      className={cx(base, 'transition-colors hover:border-neutral-300 hover:bg-neutral-50/60')}
    >
      {body}
    </button>
  );
};
