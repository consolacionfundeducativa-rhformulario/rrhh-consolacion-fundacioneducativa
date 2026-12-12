/**
 * Presentación de textos escritos a mano (puestos, asignaturas, titulaciones).
 * Solo cambia cómo se ven en pantalla: el dato guardado no se toca.
 */

/** Siglas que se mantienen en mayúsculas al pasar un texto a tipo oración. */
const SIGLAS = new Set([
  'AICLE', 'AL', 'AMPA', 'ATE', 'BACH', 'C1', 'C2', 'B1', 'B2', 'CFGM', 'CFGS', 'CLIL', 'CV', 'DECA',
  'EF', 'EI', 'EP', 'ESO', 'FP', 'INF', 'NEE', 'ACNEE', 'PAS', 'PRIM', 'PT', 'RRHH', 'SEC', 'TDAH',
  'TEA', 'TEL', 'TIC', 'TIS',
]);

/**
 * Un texto tecleado entero en mayúsculas («ACOLLIDA PRIMARIA») o entero en minúsculas
 * («maestro frances») se muestra en tipo oración, respetando las siglas conocidas.
 * Si ya mezcla mayúsculas y minúsculas, se deja como está: alguien lo escribió con cuidado.
 */
export function displayCase(text?: string | null): string {
  const raw = (text || '').trim().replace(/\s+/g, ' ');
  if (!raw) return '';
  const hasLower = /\p{Ll}/u.test(raw);
  const hasUpper = /\p{Lu}/u.test(raw);
  if (hasLower && hasUpper) return raw;

  const words = raw
    .toLocaleLowerCase('es')
    .split(' ')
    .map((word) => {
      const bare = word.replace(/[^\p{L}\d]/gu, '').toLocaleUpperCase('es');
      return SIGLAS.has(bare) ? word.toLocaleUpperCase('es') : word;
    });
  return words
    .join(' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_match, before: string, letter: string) => before + letter.toLocaleUpperCase('es'));
}

const PARTICULAS_NOMBRE = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'i', 'e', 'da', 'do', 'dos', 'van', 'von']);

/**
 * Nombres de persona o de lugar tecleados enteros en mayúsculas («CASTELLÓN DE LA PLANA»,
 * «VILA-REAL») se muestran con mayúscula inicial y las partículas en minúscula
 * («Castellón de la Plana», «Vila-Real»). Si ya mezcla mayúsculas y minúsculas, se deja.
 */
export function displayProperName(text?: string | null): string {
  const raw = (text || '').trim().replace(/\s+/g, ' ');
  if (!raw || /\p{Ll}/u.test(raw) || !/\p{Lu}/u.test(raw)) return raw;
  return raw
    .toLocaleLowerCase('es')
    .split(' ')
    .map((word, index) =>
      index > 0 && PARTICULAS_NOMBRE.has(word)
        ? word
        : word.replace(/(^|[-'’])(\p{Ll})/gu, (_match, before: string, letter: string) => before + letter.toLocaleUpperCase('es'))
    )
    .join(' ');
}

const VALORES_DE_RELLENO = new Set([
  '-', '—', 'n/a', 'na', 'no aplica', 'no procede', 'no requiere', 'ninguna', 'ninguno', 'otra', 'otro',
  'otra / no aplica', 'otra/no aplica', 'sin especificar',
]);

/** «NO PROCEDE», «Otra / No Aplica»…: el campo se rellenó por obligación y no dice nada. */
export function isPlaceholderValue(text?: string | null): boolean {
  const norm = (text || '').trim().toLocaleLowerCase('es').replace(/\s+/g, ' ');
  return !norm || VALORES_DE_RELLENO.has(norm);
}

/** Une una lista en castellano: «a», «a y b», «a, b y c». */
export function joinEs(items: string[]): string {
  const list = items.filter(Boolean);
  if (list.length <= 1) return list[0] || '';
  return `${list.slice(0, -1).join(', ')} y ${list[list.length - 1]}`;
}

/** «1 año», «3 años». */
export function yearsLabel(years: number): string {
  return years === 1 ? '1 año' : `${years} años`;
}

/** La experiencia tal como consta: «3 años de experiencia», o «Experiencia sin indicar» si no hay ninguna anotada. */
export function experienceLabel(years: number): string {
  return years > 0 ? `${yearsLabel(years)} de experiencia` : 'Experiencia sin indicar';
}
