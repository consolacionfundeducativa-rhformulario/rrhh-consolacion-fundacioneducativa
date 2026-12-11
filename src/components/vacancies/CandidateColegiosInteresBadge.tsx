import React, { useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { SchoolRecord } from '../../data/settingsMock';
import { resolveZonaIdsFromStrings } from '../../data/reportsMock';
import { normalizeSchoolZone, schoolZoneToZonaId } from '../../utils/fundacionStorage';
import {
  CandidateVacancyEvaluation,
  matchesTargetSchoolDirectly,
  resolveSchoolsFromInterestText,
} from '../../utils/vacancyMatching';

interface CandidateColegiosInteresBadgeProps {
  evaluation: CandidateVacancyEvaluation;
  targetSchool?: SchoolRecord;
  vacancyCode?: string;
  vacancyName?: string;
  compact?: boolean;
}

export const CandidateColegiosInteresBadge: React.FC<CandidateColegiosInteresBadgeProps> = ({
  evaluation,
  targetSchool,
  vacancyCode,
  vacancyName,
  compact = false,
}) => {
  const triggerRef = useRef<HTMLDivElement>(null);
  const [popoverCoords, setPopoverCoords] = useState<{
    top: number;
    left: number;
    openUpwards: boolean;
  } | null>(null);

  const postulaA = evaluation.detailed?.postulaA;
  const colegiosInteres =
    evaluation.candidateInterestSchools.length > 0
      ? evaluation.candidateInterestSchools
      : postulaA?.colegiosInteres || [];
  const nivelesEducativos = postulaA?.nivelesEducativos || [];
  const vacanteEspecifica = (postulaA?.vacanteEspecifica || '').trim();
  const vinculacion = (postulaA?.vinculacionConsolacion || '').trim();

  const updatePopoverPosition = () => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const estimatedWidth = 340;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpwards = spaceBelow < 240 && rect.top > 220;

    const clampedLeft = Math.min(
      Math.max(12, rect.left),
      Math.max(12, window.innerWidth - estimatedWidth - 16)
    );

    setPopoverCoords({
      top: openUpwards ? rect.top - 6 : rect.bottom + 6,
      left: clampedLeft,
      openUpwards,
    });
  };

  const handleMouseLeave = () => {
    setPopoverCoords(null);
  };

  const formatShortSchool = (colText: string) =>
    colText.replace(/^Colegio\s+(Ntra\.?\s*Sra\.?\s*de\s+la\s+)?Consolaci[oó]n\s*/i, '').replace(/^\(|\)$/g, '').trim() ||
    colText;

  const isExactSchool = (colText: string) =>
    Boolean(
      (targetSchool || vacancyCode || vacancyName) &&
        matchesTargetSchoolDirectly(colText, targetSchool, vacancyCode, vacancyName)
    );

  /** El colegio de la vacante, en verde; los de su zona, en oscuro; el resto, apagados. */
  const getSchoolTextClass = (colText: string) => {
    if (isExactSchool(colText)) {
      return 'font-medium text-emerald-700';
    }
    const matchedSchools = resolveSchoolsFromInterestText(colText);
    const schoolZonaIds = matchedSchools
      .map((s) => schoolZoneToZonaId(normalizeSchoolZone(s.zona, s.codigo, s.ciudad)))
      .filter((z): z is string => Boolean(z));
    const zones = schoolZonaIds.length > 0 ? schoolZonaIds : resolveZonaIdsFromStrings([colText], '');
    const inVacancyZone =
      evaluation.vacancyZonaIds.length > 0 &&
      zones.some((z) => evaluation.vacancyZonaIds.includes(z));
    if (inVacancyZone) {
      return 'text-neutral-800';
    }
    return 'text-neutral-500';
  };

  const maxInline = compact ? 2 : 3;

  const zoneStatusLabel =
    evaluation.zoneStatus === 'exact_school'
      ? 'El colegio de la vacante'
      : evaluation.zoneStatus === 'zone_match'
      ? 'Un colegio de la misma zona'
      : evaluation.zoneStatus === 'network_wide'
      ? 'Cualquier colegio de la red'
      : evaluation.zoneStatus === 'residence_match'
      ? 'Vive en la zona'
      : 'Otra zona';

  const details = [
    evaluation.candidateDeclaredZonas.length > 0 ? ['Zonas', evaluation.candidateDeclaredZonas.join(', ')] : null,
    nivelesEducativos.length > 0 ? ['Etapas', nivelesEducativos.join(', ')] : null,
    vacanteEspecifica ? ['Puesto', vacanteEspecifica] : null,
    vinculacion && vinculacion !== 'Sin vinculación previa' ? ['Vinculación', vinculacion] : null,
    evaluation.candidateResidence ? ['Localidad', evaluation.candidateResidence] : null,
  ].filter((row): row is [string, string] => row !== null);

  return (
    <div
      ref={triggerRef}
      onMouseEnter={updatePopoverPosition}
      onMouseLeave={handleMouseLeave}
      onFocus={updatePopoverPosition}
      onBlur={handleMouseLeave}
      tabIndex={0}
      className="inline-flex max-w-full flex-wrap items-center gap-x-1 gap-y-0.5 text-xs text-neutral-500 cursor-default"
    >
      <MapPin className="size-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
      <span className="shrink-0">Le interesan:</span>

      {colegiosInteres.length > 0 ? (
        <>
          {colegiosInteres.slice(0, maxInline).map((col, idx, shown) => (
            <span key={`${col}-${idx}`} className={`max-w-[200px] truncate ${getSchoolTextClass(col)}`}>
              {formatShortSchool(col)}
              {idx < shown.length - 1 || colegiosInteres.length > maxInline ? ',' : ''}
            </span>
          ))}
          {colegiosInteres.length > maxInline && <span>y {colegiosInteres.length - maxInline} más</span>}
        </>
      ) : (
        <span>
          {evaluation.candidateResidence
            ? `ningún colegio marcado (vive en ${evaluation.candidateResidence})`
            : 'ningún colegio marcado en el CV'}
        </span>
      )}

      {/* Detalle al pasar el ratón o al llegar con el teclado */}
      {popoverCoords && (
        <div
          style={{
            position: 'fixed',
            left: `${popoverCoords.left}px`,
            top: `${popoverCoords.top}px`,
            transform: popoverCoords.openUpwards ? 'translateY(-100%)' : undefined,
          }}
          className="pointer-events-none z-[120] w-[340px] max-w-[calc(100vw-24px)] space-y-3 rounded-xl border border-neutral-200 bg-white p-4 text-left text-neutral-800 shadow-lg"
        >
          <div className="border-b border-neutral-100 pb-2">
            <p className="truncate text-sm font-medium text-neutral-900">{evaluation.candidate.name}</p>
            <p className={`text-xs ${evaluation.passesZona ? 'text-emerald-700' : 'text-rose-700'}`}>
              {zoneStatusLabel}
            </p>
          </div>

          {colegiosInteres.length > 0 ? (
            <ul className="space-y-0.5 text-xs">
              {colegiosInteres.map((col, i) => {
                const isExact = isExactSchool(col);
                return (
                  <li key={`${col}-pop-${i}`} className={isExact ? 'font-medium text-emerald-700' : 'text-neutral-700'}>
                    {isExact ? '✓ ' : ''}
                    {col}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-xs text-neutral-500">No ha marcado colegios de interés.</p>
          )}

          {details.length > 0 && (
            <dl className="space-y-0.5 border-t border-neutral-100 pt-2 text-xs text-neutral-600">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="inline font-medium text-neutral-800">{label}: </dt>
                  <dd className="inline">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </div>
  );
};
