import React from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, MoreHorizontal } from 'lucide-react';
import { buttonClasses } from './Button';
import { cx } from './cx';

export interface ActionMenuItem {
  label: string;
  onSelect: () => void;
  icon?: React.ReactNode;
  /** "danger" para borrar: va el último y en rojo. */
  tone?: 'default' | 'danger';
  disabled?: boolean;
  /** Para elegir una opción entre varias (un estado): marca la elegida. */
  checked?: boolean;
}

interface ActionMenuProps {
  items: ActionMenuItem[];
  /** Texto accesible del botón, p. ej. «Más acciones: Maestro de infantil». */
  label: string;
  /** Texto del botón, p. ej. «Más». Sin él, el botón es «⋯» (acciones de una fila). */
  buttonText?: string;
  /** Algo delante del texto del botón, p. ej. el punto de color de un estado. */
  buttonIcon?: React.ReactNode;
  className?: string;
}

const MENU_WIDTH = 224;
const ITEM_HEIGHT = 36;
const ITEM_SELECTOR = '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled])';

type MenuPosition = { left: number; top?: number; bottom?: number };

/**
 * Botón «⋯» con las acciones secundarias de una fila. El menú se pinta en el body para que
 * no lo recorte el scroll de la tabla; se abre hacia arriba si abajo no cabe. Teclado:
 * flechas, Inicio, Fin y Escape.
 */
export const ActionMenu: React.FC<ActionMenuProps> = ({ items, label, buttonText, buttonIcon, className }) => {
  const [open, setOpen] = React.useState(false);
  const [position, setPosition] = React.useState<MenuPosition | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const menuId = React.useId();

  const close = React.useCallback((restoreFocus: boolean) => {
    setOpen(false);
    setPosition(null);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  React.useLayoutEffect(() => {
    if (!open) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estimatedHeight = items.length * ITEM_HEIGHT + 10;
    const spaceBelow = window.innerHeight - rect.bottom;
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    if (spaceBelow < estimatedHeight + 8 && rect.top > spaceBelow) {
      setPosition({ left, bottom: window.innerHeight - rect.top + 4 });
    } else {
      setPosition({ left, top: rect.bottom + 4 });
    }
  }, [open, items.length]);

  React.useEffect(() => {
    if (!open || !position) return;
    const menu = menuRef.current;
    (menu?.querySelector<HTMLButtonElement>('[aria-checked="true"]:not([disabled])') ||
      menu?.querySelector<HTMLButtonElement>(ITEM_SELECTOR))?.focus();
  }, [open, position]);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close(true);
      }
    };
    const onViewportChange = () => close(false);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open, close]);

  const onMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const enabled = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(ITEM_SELECTOR) || []
    );
    if (enabled.length === 0) return;
    const index = enabled.indexOf(document.activeElement as HTMLButtonElement);
    const focusAt = (i: number) => enabled[(i + enabled.length) % enabled.length]?.focus();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusAt(index + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusAt(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusAt(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusAt(enabled.length - 1);
    } else if (event.key === 'Tab') {
      close(false);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        title={buttonText ? undefined : 'Más acciones'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => {
          event.stopPropagation();
          if (open) close(false);
          else setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={
          buttonText
            ? buttonClasses('secondary', 'md', cx(open && 'bg-neutral-50', className))
            : cx(
                'inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900',
                open && 'bg-neutral-100 text-neutral-900',
                className
              )
        }
      >
        {buttonText ? (
          <>
            {buttonIcon}
            {buttonText}
            <ChevronDown aria-hidden="true" />
          </>
        ) : (
          <MoreHorizontal className="size-4" aria-hidden="true" />
        )}
      </button>
      {open && position
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label={label}
              onKeyDown={onMenuKeyDown}
              onClick={(event) => event.stopPropagation()}
              style={{ left: position.left, top: position.top, bottom: position.bottom, width: MENU_WIDTH }}
              className={cx(
                'fixed z-[70] rounded-xl border border-neutral-200 bg-white p-1 shadow-lg animate-pop-in',
                position.bottom !== undefined ? 'origin-bottom-right' : 'origin-top-right'
              )}
            >
              {items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
                  aria-checked={item.checked === undefined ? undefined : item.checked}
                  disabled={item.disabled}
                  onClick={(event) => {
                    event.stopPropagation();
                    close(true);
                    item.onSelect();
                  }}
                  className={cx(
                    'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors outline-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
                    item.tone === 'danger'
                      ? 'text-rose-700 hover:bg-rose-50 focus-visible:bg-rose-50'
                      : 'text-neutral-800 hover:bg-neutral-100 focus-visible:bg-neutral-100'
                  )}
                >
                  {item.icon ? (
                    <span className={item.tone === 'danger' ? 'text-rose-600' : 'text-neutral-500'} aria-hidden="true">
                      {item.icon}
                    </span>
                  ) : null}
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.checked ? <Check className="text-brand-600" aria-hidden="true" /> : null}
                </button>
              ))}
            </div>,
            document.body
          )
        : null}
    </>
  );
};
