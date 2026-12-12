/**
 * Notas para los datos de la ficha que están en un campo que no les toca.
 *
 * Buena parte de las fichas se importaron con columnas corridas: la segunda titulación trae el año
 * de la primera, el «máster» una mención de Magisterio, la vacante la lista de colegios y el centro
 * de prácticas la respuesta Sí o No, el inglés la respuesta a DECA y el francés el nivel de inglés
 * (auditoría, § 7; `utils/importedFields.ts`). La ficha enseña el dato tal cual y, debajo,
 * una nota corta. No se corrige solo: lo decide quien revisa la ficha. Cuando el dato está bien, la
 * nota no sale.
 */

import { hasShiftedLanguages, isMagisterioMention } from '../../utils/importedFields';

const YEAR_RE = /^(19|20)\d{2}$/;

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Niveles del Marco común europeo. */
export const LANGUAGE_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

export interface SelectOption {
  value: string;
  label: string;
}

/** Valor del desplegable de idioma: un nivel en mayúsculas o lo guardado tal cual. */
export function languageSelectValue(stored?: string): string {
  const value = (stored || '').trim();
  const upper = value.toUpperCase();
  return (LANGUAGE_LEVELS as readonly string[]).includes(upper) ? upper : value;
}

/** Cómo se lee un idioma guardado: «B2», «Sí, sin nivel», «No» o el texto tal cual. */
export function languageValueLabel(stored?: string): string {
  const value = languageSelectValue(stored);
  if (/^s[ií]$/i.test(value)) return 'Sí, sin nivel';
  if (/^no$/i.test(value)) return 'No';
  return value;
}

/** Opciones del desplegable de idioma; si lo guardado no es un nivel, también aparece. */
export function languageOptions(stored?: string): SelectOption[] {
  const value = languageSelectValue(stored);
  const options: SelectOption[] = [
    { value: '', label: 'Sin indicar' },
    ...LANGUAGE_LEVELS.map((level) => ({ value: level, label: level })),
  ];
  if (value && !(LANGUAGE_LEVELS as readonly string[]).includes(value)) {
    options.splice(1, 0, { value, label: languageValueLabel(value) });
  }
  return options;
}

/** Año que no es un año («UMU» en el año de la titulación). */
export function yearHint(value?: string): string | undefined {
  const year = (value || '').trim();
  return year && !YEAR_RE.test(year) ? 'No parece un año.' : undefined;
}

/** Estudios de la segunda titulación que son un año. */
export function secondDegreeHint(studies?: string, firstDegreeYear?: string): string | undefined {
  const value = (studies || '').trim();
  if (!YEAR_RE.test(value)) return undefined;
  return value === (firstDegreeYear || '').trim()
    ? 'Es el año de la primera titulación, no unos estudios.'
    : 'Es un año, no unos estudios.';
}

/** «Máster» que es una mención de Magisterio («Pedagogía Terapéutica»). */
export function masterHint(studies?: string): string | undefined {
  return isMagisterioMention(studies) ? 'Parece una mención de Magisterio, no un máster.' : undefined;
}

type LanguageBoxes = { ingles?: string; frances?: string; catalan?: string; valenciano?: string };

/** Nota bajo cada idioma de una ficha con los idiomas corridos una casilla (ver `hasShiftedLanguages`). */
export function languageHint(key: keyof LanguageBoxes, idiomas: LanguageBoxes = {}): string | undefined {
  if (!hasShiftedLanguages(idiomas.ingles)) return undefined;
  if (key === 'ingles') return 'Parece la respuesta a DECA: los idiomas de esta ficha se importaron corridos.';
  if (key === 'frances' && (idiomas.frances || '').trim()) return 'Parece el nivel de inglés. La criba lo cuenta como inglés.';
  if (key === 'valenciano' && !(idiomas.valenciano || '').trim() && !(idiomas.catalan || '').trim()) {
    return 'Puede faltar por la importación. La criba no descarta por valenciano.';
  }
  return undefined;
}

/** La misma advertencia, en una frase, para el bloque de idiomas de la ficha impresa. */
export function languagesNote(idiomas: LanguageBoxes = {}): string | undefined {
  return hasShiftedLanguages(idiomas.ingles)
    ? 'Importados corridos: el «Sí» o «No» del inglés parece la respuesta a DECA, y el francés, el nivel de inglés.'
    : undefined;
}

/** Centro de prácticas que es la respuesta a si las hizo. */
export function practicasCentreHint(centre?: string): string | undefined {
  return /^(s[ií]|no)$/i.test((centre || '').trim())
    ? 'Parece la respuesta a si hizo prácticas, no un centro.'
    : undefined;
}

/** Las localidades tal como las ofrece el formulario, y sus otras grafías. */
const SCHOOL_PLACES = new Set(
  [
    'Alcora',
    "L'Alcora",
    'Benicarló',
    'Burriana',
    'Castellón',
    'Castellón de la Plana',
    'Nules',
    'Onda',
    'Vila-real',
    'Villarreal',
    'Vinaroz',
    'Vinaròs',
    'Caravaca',
    'Caravaca de la Cruz',
    'Espinardo',
    'Murcia',
    'Madrid',
    'Chamartín',
    'Quintanar de la Orden',
    'Villacañas',
    'Zaragoza',
    'Ciudadela',
    'Ciutadella',
    'Reus',
    'Tortosa',
  ].map(normalize)
);

/** Vacante que es la lista de colegios («Caravaca, Espinardo»). */
export function vacancyHint(vacancy?: string): string | undefined {
  const parts = (vacancy || '')
    .split(',')
    .map((part) => normalize(part))
    .filter(Boolean);
  return parts.length > 0 && parts.every((part) => SCHOOL_PLACES.has(part))
    ? 'Parece la lista de colegios que eligió, no una vacante.'
    : undefined;
}
