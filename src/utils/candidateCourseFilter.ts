import { ArchiveRecordCandidate, Candidate, CandidateDetailed } from '../types';

export const DEFAULT_ACTIVE_ACADEMIC_YEAR = '2026/27';

export function normalizeAcademicYearLabel(course?: string): string {
  const raw = (course || '').trim();
  if (!raw) return '';
  const m = raw.match(/(\d{4})\s*[/\-]\s*(\d{2,4})/);
  if (m) {
    return `${m[1]}/${m[2].slice(-2)}`;
  }
  return raw;
}

export function buildArchivedByCandidateIdMap(
  archivedCandidates: ArchiveRecordCandidate[] = []
): Map<string, ArchiveRecordCandidate[]> {
  const map = new Map<string, ArchiveRecordCandidate[]>();
  if (!archivedCandidates || archivedCandidates.length === 0) return map;
  for (const arch of archivedCandidates) {
    if (!arch?.candidateId) continue;
    const list = map.get(arch.candidateId);
    if (list) {
      list.push(arch);
    } else {
      map.set(arch.candidateId, [arch]);
    }
  }
  return map;
}

/**
 * Determines whether a candidate should appear in active listings (Candidatos,
 * Listados e Informes, Criba de Vacantes, Comparador y Panel) for `currentCourse`.
 *
 * - Archived candidates (non-bolsa motives) never appear in active course lists.
 * - Candidates included in Bolsa de Reserva / curso sucesivo disappear from the
 *   current course (`sourceCourse`) and only appear if their assigned `cursoEscolar`
 *   matches a different selected course (e.g. '2027/28').
 * - Legacy/imported candidates without an explicit `cursoEscolar` belong to
 *   DEFAULT_ACTIVE_ACADEMIC_YEAR ('2026/27').
 */
export function isCandidateVisibleInCourse(
  candidate: Candidate,
  detailed: CandidateDetailed | undefined,
  currentCourse: string = DEFAULT_ACTIVE_ACADEMIC_YEAR,
  archivedCandidates: ArchiveRecordCandidate[] = [],
  archivedMap?: Map<string, ArchiveRecordCandidate[]>
): boolean {
  const activeYear =
    normalizeAcademicYearLabel(currentCourse) || DEFAULT_ACTIVE_ACADEMIC_YEAR;
  let candCourse = normalizeAcademicYearLabel(
    candidate.cursoEscolar || detailed?.cursoEscolar
  );

  const matchingArchives = archivedMap
    ? archivedMap.get(candidate.id)
    : archivedCandidates.length > 0
    ? archivedCandidates.filter((arch) => arch.candidateId === candidate.id)
    : undefined;

  if (matchingArchives && matchingArchives.length > 0) {
    for (const arch of matchingArchives) {
      if (arch.motivoArchivo !== 'bolsa_reserva') {
        return false;
      }
      if (!candCourse) {
        candCourse = normalizeAcademicYearLabel(
          arch.originalCandidate?.cursoEscolar || arch.originalDetailed?.cursoEscolar
        );
      }
      const archSourceCourse = normalizeAcademicYearLabel(arch.cursoEscolar);
      if (!candCourse) {
        return false;
      }
      if (archSourceCourse === activeYear && candCourse === activeYear) {
        return false;
      }
    }
  }

  if (candCourse) {
    return candCourse === activeYear;
  }

  return activeYear === DEFAULT_ACTIVE_ACADEMIC_YEAR;
}
