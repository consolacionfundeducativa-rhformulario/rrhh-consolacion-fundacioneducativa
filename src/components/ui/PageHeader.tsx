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

/** Cabecera común de cada sección: título, una línea de apoyo y acciones. */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, description, actions, className }) => (
  <header className={cx('mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between', className)}>
    <div className="min-w-0">
      <h1 className="text-2xl font-semibold tracking-tight text-balance text-neutral-900">{title}</h1>
      {description ? <p className="mt-1 max-w-3xl text-sm text-pretty text-neutral-600">{description}</p> : null}
    </div>
    {actions ? <div className="flex flex-wrap items-center gap-2 md:justify-end">{actions}</div> : null}
  </header>
);
