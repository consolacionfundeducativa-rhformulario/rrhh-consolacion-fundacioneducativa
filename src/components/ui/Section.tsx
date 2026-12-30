import React from 'react';
import { cx } from './cx';

interface SectionProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

/** Bloque de contenido: borde fino, fondo blanco, título discreto. */
export const Section: React.FC<SectionProps> = ({
  title,
  description,
  actions,
  footer,
  className,
  bodyClassName,
  children,
}) => (
  <section className={cx('flex flex-col rounded-2xl border border-neutral-200 bg-white shadow-xs', className)}>
    {title || actions ? (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-t-2xl border-b border-brand-100 bg-brand-50/70 px-5 py-3.5 sm:px-6">
        <div className="min-w-0">
          {title ? <h2 className="text-base font-semibold text-brand-950">{title}</h2> : null}
          {description ? <p className="mt-0.5 text-sm text-neutral-500">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    ) : null}
    <div className={cx('flex-1 px-5 py-5 sm:px-6', bodyClassName)}>{children}</div>
    {footer ? (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 px-5 py-3 text-sm sm:px-6">
        {footer}
      </div>
    ) : null}
  </section>
);
