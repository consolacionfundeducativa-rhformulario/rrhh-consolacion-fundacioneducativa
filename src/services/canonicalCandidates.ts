/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Candidate, CandidateDetailed } from '../types';
import registryData from '../data/canonicalRegistry.json';
import { getEmptyCandidateDetails } from '../data/candidateDetailsMock';
import { isSupabaseConfigured, getSupabaseClient, batchUpsertCandidatesToSupabase } from './supabase';

/**
 * Heals broken Spanish accented characters and replacement symbols (Mojibake / \uFFFD).
 */
export function healBrokenSpanishText(str: string): string {
  if (!str) return '';
  return str
    .replace(/Mart[\uFFFD]nez/gi, 'Martínez')
    .replace(/Fern[\uFFFD]ndez/gi, 'Fernández')
    .replace(/Hern[\uFFFD]ndez/gi, 'Hernández')
    .replace(/Nicol[\uFFFD]s/gi, 'Nicolás')
    .replace(/Garc[\uFFFD]a/gi, 'García')
    .replace(/Gonz[\uFFFD]lez/gi, 'González')
    .replace(/Rodr[\uFFFD]guez/gi, 'Rodríguez')
    .replace(/S[\uFFFD]nchez/gi, 'Sánchez')
    .replace(/Jim[\uFFFD]nez/gi, 'Jiménez')
    .replace(/P[\uFFFD]rez/gi, 'Pérez')
    .replace(/G[\uFFFD]mez/gi, 'Gómez')
    .replace(/L[\uFFFD]pez/gi, 'López')
    .replace(/D[\uFFFD]az/gi, 'Díaz')
    .replace(/[\uFFFD]lvarez/gi, 'Álvarez')
    .replace(/Alv[\uFFFD]rez/gi, 'Álvarez')
    .replace(/Mu[\uFFFD]oz/gi, 'Muñoz')
    .replace(/Pe[\uFFFD]a/gi, 'Peña')
    .replace(/N[\uFFFD][\uFFFD]ez/gi, 'Núñez')
    .replace(/Nu[\uFFFD]ez/gi, 'Núñez')
    .replace(/Castell[\uFFFD]n/gi, 'Castellón')
    .replace(/Benicarl[\uFFFD]/gi, 'Benicarló')
    .replace(/Vinar[\uFFFD]s/gi, 'Vinaròs')
    .replace(/Vinar[\uFFFD]z/gi, 'Vinaròs')
    .replace(/Educaci[\uFFFD]n/gi, 'Educación')
    .replace(/Titulaci[\uFFFD]n/gi, 'Titulación')
    .replace(/Poblaci[\uFFFD]n/gi, 'Población')
    .replace(/Orientaci[\uFFFD]n/gi, 'Orientación')
    .replace(/Direcci[\uFFFD]n/gi, 'Dirección')
    .replace(/Valoraci[\uFFFD]n/gi, 'Valoración')
    .replace(/Psicolog[\uFFFD]a/gi, 'Psicología')
    .replace(/Pedagog[\uFFFD]a/gi, 'Pedagogía')
    .replace(/Filolog[\uFFFD]a/gi, 'Filología')
    .replace(/Ingl[\uFFFD]s/gi, 'Inglés')
    .replace(/Franc[\uFFFD]s/gi, 'Francés')
    .replace(/Catal[\uFFFD]n/gi, 'Catalán')
    .replace(/Pr[\uFFFD]cticas/gi, 'Prácticas')
    .replace(/Pu[\uFFFD]rtolas/gi, 'Puértolas')
    .replace(/\bS[\uFFFD]\b/g, 'Sí')
    .replace(/\b[\uFFFD]\b/g, 'Sí')
    .replace(/[\uFFFD]/g, '');
}

/**
 * Searches the canonical dataset by DNI or ref number.
 */
export function findCanonicalCandidate(
  cand: Candidate,
  detailed?: CandidateDetailed
): { summary: Candidate; detailed: CandidateDetailed } | null {
  const dni = (detailed?.personal?.dni || cand.id || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  const byDniMap = (registryData as any).byDni || {};
  if (dni && byDniMap[dni]) {
    return byDniMap[dni];
  }

  // Also check DNI in cand.id (e.g. "cand-49763835t")
  const idMatch = (cand.id || '').match(/[0-9]{7,8}[A-Za-z]/);
  if (idMatch) {
    const extractedDni = idMatch[0].toUpperCase();
    if (byDniMap[extractedDni]) {
      return byDniMap[extractedDni];
    }
  }

  // Try ref number if available
  const refStr = detailed?.refId || '';
  const refMatch = refStr.match(/\d+/);
  const byRefMap = (registryData as any).byRef || {};
  if (refMatch && byRefMap[refMatch[0]]) {
    return byRefMap[refMatch[0]];
  }

  return null;
}

/**
 * Heals a candidate summary and detailed profile using canonical data.
 */
export function autoHealCandidate(
  cand: Candidate,
  detailed?: CandidateDetailed
): { healedSummary: Candidate; healedDetailed: CandidateDetailed } {
  const canonical = findCanonicalCandidate(cand, detailed);

  if (canonical) {
    const healedSummary: Candidate = {
      ...cand,
      name: canonical.summary.name,
      specialty: canonical.summary.specialty,
      department: canonical.summary.department,
      city: canonical.summary.city || canonical.detailed.personal.ciudad,
      province: canonical.summary.province || canonical.detailed.personal.provincia,
      education: canonical.summary.education,
      bilingualLevel: canonical.summary.bilingualLevel,
      tags: canonical.summary.tags || cand.tags,
    };

    const empty = getEmptyCandidateDetails(healedSummary);

    const healedDetailed: CandidateDetailed = {
      ...empty,
      ...(detailed || canonical.detailed),
      refId: canonical.detailed.refId || detailed?.refId || '',
      personal: {
        ...(detailed?.personal || canonical.detailed.personal),
        nombre: canonical.detailed.personal.nombre,
        apellidos: canonical.detailed.personal.apellidos,
        dni: canonical.detailed.personal.dni || detailed?.personal?.dni || '',
        ciudad: canonical.detailed.personal.ciudad,
        provincia: canonical.detailed.personal.provincia,
      },
      titulacion: {
        ...(detailed?.titulacion || canonical.detailed.titulacion),
        primeraTitulacion: canonical.detailed.titulacion.primeraTitulacion,
        master: {
          ...(detailed?.titulacion?.master || canonical.detailed.titulacion.master),
          deca: canonical.detailed.titulacion.master?.deca ?? detailed?.titulacion?.master?.deca ?? false,
        },
        idiomas: {
          ...(detailed?.titulacion?.idiomas || canonical.detailed.titulacion.idiomas),
          ingles: canonical.detailed.titulacion.idiomas?.ingles || detailed?.titulacion?.idiomas?.ingles || 'B2',
          valenciano: canonical.detailed.titulacion.idiomas?.valenciano || detailed?.titulacion?.idiomas?.valenciano || '',
        },
      },
      postulaA: {
        ...(detailed?.postulaA || canonical.detailed.postulaA),
        nivelesEducativos:
          canonical.detailed.postulaA.nivelesEducativos && canonical.detailed.postulaA.nivelesEducativos.length > 0
            ? canonical.detailed.postulaA.nivelesEducativos
            : (detailed?.postulaA?.nivelesEducativos || []),
        colegiosInteres:
          canonical.detailed.postulaA.colegiosInteres && canonical.detailed.postulaA.colegiosInteres.length > 0
            ? canonical.detailed.postulaA.colegiosInteres
            : (detailed?.postulaA?.colegiosInteres || []),
        vinculacionConsolacion:
          canonical.detailed.postulaA.vinculacionConsolacion ||
          detailed?.postulaA?.vinculacionConsolacion ||
          'Ninguna',
        practicasCurriculares:
          canonical.detailed.postulaA.practicasCurriculares ??
          detailed?.postulaA?.practicasCurriculares ??
          false,
        centroPracticas:
          canonical.detailed.postulaA.centroPracticas ||
          detailed?.postulaA?.centroPracticas ||
          '',
      },
    };

    return { healedSummary, healedDetailed };
  }

  // Fallback: heuristic text repair for corrupted strings
  const healedSummary: Candidate = {
    ...cand,
    name: healBrokenSpanishText(cand.name),
    specialty: healBrokenSpanishText(cand.specialty),
    department: healBrokenSpanishText(cand.department),
    city: cand.city ? healBrokenSpanishText(cand.city) : cand.city,
    province: cand.province ? healBrokenSpanishText(cand.province) : cand.province,
  };

  const empty = getEmptyCandidateDetails(healedSummary);
  const baseDetailed = detailed || empty;

  const healedDetailed: CandidateDetailed = {
    ...baseDetailed,
    personal: {
      ...baseDetailed.personal,
      nombre: healBrokenSpanishText(baseDetailed.personal?.nombre || ''),
      apellidos: healBrokenSpanishText(baseDetailed.personal?.apellidos || ''),
      ciudad: healBrokenSpanishText(baseDetailed.personal?.ciudad || ''),
      provincia: healBrokenSpanishText(baseDetailed.personal?.provincia || ''),
    },
    postulaA: {
      ...baseDetailed.postulaA,
      nivelesEducativos: (baseDetailed.postulaA?.nivelesEducativos || []).map(healBrokenSpanishText),
      colegiosInteres: (baseDetailed.postulaA?.colegiosInteres || []).map(healBrokenSpanishText),
      vinculacionConsolacion: healBrokenSpanishText(baseDetailed.postulaA?.vinculacionConsolacion || ''),
    },
  };

  return { healedSummary, healedDetailed };
}

/**
 * Returns all canonical candidates ready for database repair or batch import.
 */
export function getAllCanonicalCandidates(): Array<{
  summary: Candidate;
  detailed: CandidateDetailed;
}> {
  const byRefMap = (registryData as any).byRef || {};
  return Object.values(byRefMap);
}
