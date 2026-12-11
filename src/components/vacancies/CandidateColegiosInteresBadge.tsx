import React, { useRef, useState } from 'react';
import { MapPin, Building, GraduationCap } from 'lucide-react';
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

  const getSchoolChipClass = (colText: string) => {
    const isExactMatch =
      (targetSchool || vacancyCode || vacancyName) &&
      matchesTargetSchoolDirectly(colText, targetSchool, vacancyCode, vacancyName);
    if (isExactMatch) {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold';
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
      return 'bg-brand-50 text-brand-800 border-brand-200 font-medium';
    }
    return 'bg-neutral-50 text-neutral-700 border-neutral-200 font-normal';
  };

  const maxInline = compact ? 2 : 3;

  return (
    <div
      ref={triggerRef}
      onMouseEnter={updatePopoverPosition}
      onMouseLeave={handleMouseLeave}
      onFocus={updatePopoverPosition}
      onBlur={handleMouseLeave}
      tabIndex={0}
      className="inline-flex flex-wrap items-center gap-1.5 text-xs text-neutral-700 max-w-full cursor-default"
    >
      <span
        className={`inline-flex items-center gap-1 font-semibold shrink-0 ${
          evaluation.passesZona ? 'text-brand-700' : 'text-rose-700'
        }`}
      >
        <MapPin className="w-3.5 h-3.5 shrink-0" />
        <span>Colegios de interés:</span>
      </span>

      {colegiosInteres.length > 0 ? (
        <>
          {colegiosInteres.slice(0, maxInline).map((col, idx) => (
            <span
              key={`${col}-${idx}`}
              className={`text-[11px] px-2 py-0.5 rounded-lg border truncate max-w-[200px] ${getSchoolChipClass(
                col
              )}`}
            >
              {formatShortSchool(col)}
            </span>
          ))}
          {colegiosInteres.length > maxInline && (
            <span className="text-[11px] font-medium text-brand-700 hover:underline">
              +{colegiosInteres.length - maxInline} más
            </span>
          )}
        </>
      ) : (
        <span className="text-[11px] text-neutral-500">
          {evaluation.candidateResidence
            ? `Sin colegios marcados (Reside en ${evaluation.candidateResidence})`
            : 'Sin colegios marcados en el CV'}
        </span>
      )}

      {/* Tarjeta flotante limpia y clara al pasar el ratón por encima */}
      {popoverCoords && (
        <div
          style={{
            position: 'fixed',
            left: `${popoverCoords.left}px`,
            top: `${popoverCoords.top}px`,
            transform: popoverCoords.openUpwards ? 'translateY(-100%)' : undefined,
          }}
          className="z-[120] w-[340px] max-w-[calc(100vw-24px)] pointer-events-none bg-white text-neutral-800 rounded-2xl shadow-xl border border-neutral-200 p-4 space-y-2.5 text-left"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-100">
            <div className="flex items-center gap-2 min-w-0">
              <Building className="w-4 h-4 text-brand-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-brand-700 uppercase tracking-wide">
                  Colegios de interés
                </p>
                <p className="text-xs font-bold text-neutral-900 truncate">
                  {evaluation.candidate.name}
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                evaluation.zoneStatus === 'exact_school'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : evaluation.zoneStatus === 'zone_match'
                  ? 'bg-brand-50 text-brand-700 border border-brand-200'
                  : evaluation.zoneStatus === 'network_wide'
                  ? 'bg-sky-50 text-sky-700 border border-sky-200'
                  : evaluation.passesZona
                  ? 'bg-neutral-100 text-neutral-700 border border-neutral-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {evaluation.zoneStatus === 'exact_school'
                ? 'Colegio exacto'
                : evaluation.zoneStatus === 'zone_match'
                ? 'Misma zona'
                : evaluation.zoneStatus === 'network_wide'
                ? 'Toda la red'
                : evaluation.zoneStatus === 'residence_match'
                ? 'Reside en zona'
                : 'Otra zona'}
            </span>
          </div>

          {colegiosInteres.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {colegiosInteres.map((col, i) => {
                const isExact =
                  (targetSchool || vacancyCode || vacancyName) &&
                  matchesTargetSchoolDirectly(col, targetSchool, vacancyCode, vacancyName);
                return (
                  <span
                    key={`${col}-pop-${i}`}
                    className={`text-[11px] px-2 py-0.5 rounded-lg border ${
                      isExact
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                    }`}
                  >
                    {isExact ? '✓ ' : ''}
                    {col}
                  </span>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-neutral-500">
              No ha seleccionado centros específicos en Colegios de interés.
            </p>
          )}

          <div className="pt-2 border-t border-neutral-100 space-y-1 text-[11px] text-neutral-600">
            {evaluation.candidateDeclaredZonas.length > 0 && (
              <p>
                <span className="font-semibold text-neutral-800">Zonas: </span>
                {evaluation.candidateDeclaredZonas.join(', ')}
              </p>
            )}
            {nivelesEducativos.length > 0 && (
              <p className="flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                <span>
                  <strong className="text-neutral-800">Etapas:</strong> {nivelesEducativos.join(', ')}
                </span>
              </p>
            )}
            {vacanteEspecifica && (
              <p>
                <span className="font-semibold text-neutral-800">Puesto: </span>
                {vacanteEspecifica}
              </p>
            )}
            {vinculacion && vinculacion !== 'Sin vinculación previa' && (
              <p>
                <span className="font-semibold text-neutral-800">Vinculación: </span>
                {vinculacion}
              </p>
            )}
            {evaluation.candidateResidence && (
              <p>
                <span className="font-semibold text-neutral-800">Localidad: </span>
                {evaluation.candidateResidence}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
