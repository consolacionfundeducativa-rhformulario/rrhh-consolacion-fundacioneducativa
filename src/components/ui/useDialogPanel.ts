import { useEffect, useRef } from 'react';

/**
 * Comportamiento común de las ventanas grandes hechas a mano (formulario, criba):
 * al abrir, el foco entra en el panel y, al cerrar, vuelve a donde estaba;
 * Escape cierra, salvo que haya otra ventana encima (`blocked`) o el foco esté fuera del panel.
 * En un buscador con texto, Escape primero lo vacía (lo hace el navegador).
 */
export function useDialogPanel(open: boolean, onEscape: () => void, blocked = false) {
  const panelRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ onEscape, blocked });
  stateRef.current = { onEscape, blocked };

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const state = stateRef.current;
      if (state.blocked) return;
      const panel = panelRef.current;
      const active = document.activeElement;
      if (panel && active && active !== document.body && !panel.contains(active)) return;
      if (active instanceof HTMLInputElement && active.type === 'search' && active.value) return;
      state.onEscape();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return panelRef;
}
