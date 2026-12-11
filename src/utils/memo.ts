/**
 * Memoriza una función pura de texto a texto para entradas cortas: nombres, ciudades, centros,
 * colegios de interés. En la criba se repiten miles de veces los mismos textos, y normalizarlos
 * cada vez era buena parte del tiempo de abrir una vacante.
 *
 * Los textos largos (un CV entero) no se guardan: se calculan sin más. La memoria tiene un tope
 * de entradas y se vacía al llenarse, así que no crece sin límite.
 */
export function memoizeShortText(
  fn: (text: string) => string,
  maxLength = 256,
  maxEntries = 20000
): (text: string) => string {
  const cache = new Map<string, string>();
  return (text: string): string => {
    if (text.length > maxLength) return fn(text);
    const hit = cache.get(text);
    if (hit !== undefined) return hit;
    const result = fn(text);
    if (cache.size >= maxEntries) cache.clear();
    cache.set(text, result);
    return result;
  };
}
