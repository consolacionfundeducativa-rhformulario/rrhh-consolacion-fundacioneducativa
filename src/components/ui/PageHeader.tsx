import React from 'react';
import { cx } from './cx';

interface PageHeaderProps {
  title: React.ReactNode;
  /** Una sola frase de apoyo, si hace falta. */
  description?: React.ReactNode;
  /** Botones a la derecha: como mucho uno principal. */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Cabecera común de cada sección: título, una línea de apoyo y acciones, sobre una franja suave
 * del color del tema para que destaque del contenido.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, description, actions, className }) => (
  <header
    className={cx(
      'mb-6 flex flex-col gap-4 rounded-2xl border border-brand-200/70 bg-brand-100/70 px-5 py-4 shadow-xs sm:px-6 md:flex-row md:items-center md:justify-between',
      className
    )}
  >
    <div className="min-w-0">
      <h1 className="text-2xl font-semibold tracking-tight text-balance text-brand-950">{title}</h1>
      {description ? <p className="mt-1 max-w-3xl text-sm text-pretty text-brand-900/70">{description}</p> : null}
    </div>
    {actions ? <div className="flex flex-wrap items-center gap-2 md:justify-end">{actions}</div> : null}
  </header>
);
