// Componentes base que usa la carga inicial (panel y barra lateral).
// Los de ventanas, menús y campos se importan por su ruta (p. ej. '../ui/Dialog') para que
// viajen solo con las pantallas que los usan y no engorden la primera carga.
export { Button, buttonClasses } from './Button';
export type { ButtonVariant, ButtonSize } from './Button';
export { PageHeader } from './PageHeader';
export { Section } from './Section';
export { StatCard } from './StatCard';
export type { StatTone } from './StatCard';
export { SegmentedControl } from './SegmentedControl';
export { cx } from './cx';
