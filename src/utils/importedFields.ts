/**
 * Datos de la importación antigua que quedaron en una casilla que no es la suya.
 *
 * En unas 3.100 fichas, importadas de un CSV anterior al formulario actual, cada dato de Titulación
 * quedó en la casilla de la derecha de la suya (auditoría, § 7): la segunda titulación trae el año
 * de la primera, el máster la mención de Magisterio, el inglés la respuesta a DECA y el francés el
 * nivel de inglés. La ficha enseña cada dato tal cual con una nota; la criba lo lee donde está de
 * verdad. No se corrige solo: la reparación de los datos la decide el equipo.
 */

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const MENCIONES = new Set([
  'pedagogia terapeutica',
  'audicion y lenguaje',
  'educacion fisica',
  'educacion especial',
  'ingles',
  'frances',
  'musica',
  'religion',
  'lengua extranjera ingles',
  'lengua extranjera frances',
]);

/** «Máster» que en realidad es una mención de Magisterio («Pedagogía Terapéutica», «Inglés»). */
export function isMagisterioMention(studies?: string): boolean {
  return MENCIONES.has(normalize(studies || ''));
}

/** Mención de Magisterio en inglés, en el campo del máster o como etiqueta («Esp. Inglés»). */
export function isEnglishMention(text?: string): boolean {
  const value = normalize(text || '').replace(/^esp /, '');
  return value === 'ingles' || value === 'lengua extranjera ingles';
}

/**
 * Idiomas corridos una casilla: «Inglés» trae un «Sí» o «No» (parece la respuesta a DECA) y el
 * nivel de inglés está en «Francés». En estas fichas no consta el francés y el valenciano muchas
 * veces no llegó a importarse.
 */
export function hasShiftedLanguages(ingles?: string): boolean {
  return /^(s[ií]|no)$/i.test((ingles || '').trim());
}
