import React from 'react';
import { X } from 'lucide-react';
import { cx } from './cx';

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
} as const;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Ventanas abiertas, de abajo arriba: Escape solo cierra la de encima. */
const openStack: string[] = [];
let scrollLocks = 0;
let overflowBeforeLock = '';

function lockScroll() {
  if (scrollLocks === 0) {
    overflowBeforeLock = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  scrollLocks += 1;
}

function unlockScroll() {
  scrollLocks = Math.max(0, scrollLocks - 1);
  if (scrollLocks === 0) document.body.style.overflow = overflowBeforeLock;
}

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  /** Una frase bajo el título. */
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Botones al pie, alineados a la derecha. */
  footer?: React.ReactNode;
  size?: keyof typeof SIZES;
  role?: 'dialog' | 'alertdialog';
  /** Elemento que recibe el foco al abrir; si no, la propia ventana. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  hideCloseButton?: boolean;
  bodyClassName?: string;
}

/**
 * Marco de ventana común: título, cuerpo con scroll propio y pie de botones.
 * Se cierra con Escape, con la X o pulsando fuera; mantiene el foco dentro mientras
 * está abierta y lo devuelve al botón que la abrió. Se pinta en su sitio (sin portal)
 * para respetar el orden de las ventanas antiguas que se abran encima.
 */
export const Dialog: React.FC<DialogProps> = ({ open, ...rest }) => (open ? <DialogPanel {...rest} /> : null);

const DialogPanel: React.FC<Omit<DialogProps, 'open'>> = ({
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  role = 'dialog',
  initialFocusRef,
  hideCloseButton = false,
  bodyClassName,
}) => {
  const id = React.useId();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  const panelRef = React.useRef<HTMLDivElement>(null);
  const onCloseRef = React.useRef(onClose);
  const pressStartedOnBackdrop = React.useRef(false);

  React.useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  React.useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    openStack.push(id);
    lockScroll();
    (initialFocusRef?.current || panel)?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (!panel || openStack[openStack.length - 1] !== id) return;
      // Si el foco está en otra ventana abierta encima (de las antiguas), no es para esta.
      const active = document.activeElement;
      if (active && active !== document.body && !panel.contains(active)) return;

      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null
      );
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const index = openStack.lastIndexOf(id);
      if (index >= 0) openStack.splice(index, 1);
      unlockScroll();
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
    // Solo al abrir y al cerrar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    // m-0: se pinta en su sitio y un padre con space-y-* le daría margen, que recorta el fondo.
    <div className="fixed inset-0 z-50 m-0 flex items-center justify-center p-4">
      {/* Fondo aparte: así su fundido no apaga la ventana, que entra a su ritmo. */}
      <div
        className="absolute inset-0 bg-neutral-950/40 animate-fade-in"
        aria-hidden="true"
        onMouseDown={() => {
          pressStartedOnBackdrop.current = true;
        }}
        onClick={() => {
          if (pressStartedOnBackdrop.current) onClose();
          pressStartedOnBackdrop.current = false;
        }}
      />
      <div
        ref={panelRef}
        onMouseDown={() => {
          pressStartedOnBackdrop.current = false;
        }}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cx(
          'relative flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-xl outline-none animate-rise-in',
          SIZES[size]
        )}
      >
        <div
          className={cx(
            'flex items-start justify-between gap-4 px-5 py-4 sm:px-6',
            children ? 'border-b border-neutral-100' : ''
          )}
        >
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-balance text-neutral-900">
              {title}
            </h2>
            {description ? (
              <div id={descriptionId} className="mt-1 text-sm text-pretty text-neutral-600">
                {description}
              </div>
            ) : null}
          </div>
          {hideCloseButton ? null : (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="-mt-1 -mr-2 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          )}
        </div>
        {children ? (
          <div className={cx('min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6', bodyClassName)}>{children}</div>
        ) : null}
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-neutral-100 bg-neutral-50/60 px-5 py-3 sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
};
