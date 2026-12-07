import React from 'react';
import { Sparkles, Briefcase, ChevronRight } from 'lucide-react';
import { Candidate, CandidateDetailed, VacancyItem, ThemeConfig } from '../../types';
import { evaluateCandidateForVacancy } from '../../utils/vacancyMatching';
import { getSchoolsSettings } from '../../utils/fundacionStorage';

interface OpenVacancyMatchBannerProps {
  vacancies: VacancyItem[];
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  onOpenVacancyCandidates: (vacancy: VacancyItem) => void;
  theme: ThemeConfig;
}

export const OpenVacancyMatchBanner: React.FC<OpenVacancyMatchBannerProps> = ({
  vacancies = [],
  candidates = [],
  candidateDetailedMap = {},
  onOpenVacancyCandidates,
}) => {
  const openVacancies = vacancies.filter(
    (v) => !['Cerrada', 'Descartada', 'Incorporación'].includes(v.estadoProceso)
  );

  if (openVacancies.length === 0 || candidates.length === 0) return null;

  const schools = getSchoolsSettings();
  const matches: Array<{ vacancy: VacancyItem; topCandidateName: string; matchCount: number }> = [];

  for (const vac of openVacancies) {
    let matchCount = 0;
    let topName = '';
    for (const cand of candidates) {
      const detailed = candidateDetailedMap[cand.id];
      const ev = evaluateCandidateForVacancy(cand, detailed, vac, schools);
      if (ev.afinidad >= 70 || ev.passesAllCriba) {
        matchCount += 1;
        if (!topName) topName = cand.name;
      }
    }
    if (matchCount > 0) {
      matches.push({
        vacancy: vac,
        topCandidateName: topName,
        matchCount,
      });
    }
  }

  if (matches.length === 0) return null;
  const featured = matches.slice(0, 2);

  return (
    <div className="mb-6 p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white shadow-xl border border-purple-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-in fade-in duration-300">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center shrink-0 font-black shadow-md mt-0.5">
          <Sparkles className="w-5 h-5 fill-neutral-950" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
              Candidatos Coincidentes (Opción 1 Activa)
            </span>
          </div>
          <h4 className="text-base sm:text-lg font-black mt-1 text-white">
            Hay nuevos currículums que cumplen con tus vacantes abiertas
          </h4>
          <p className="text-xs sm:text-sm text-purple-200 mt-0.5">
            El sistema ha detectado perfiles idénticos o afines listos para incorporarse a las ternas de selección.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap shrink-0">
        {featured.map((item) => (
          <button
            key={item.vacancy.id}
            type="button"
            onClick={() => onOpenVacancyCandidates(item.vacancy)}
            className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs sm:text-sm font-bold transition-all cursor-pointer backdrop-blur-md"
          >
            <Briefcase className="w-4 h-4 text-amber-300" />
            <div className="text-left">
              <p className="font-black text-white truncate max-w-[180px]">{item.vacancy.puestoVacante}</p>
              <p className="text-[11px] text-amber-200 font-semibold">
                {item.matchCount} {item.matchCount === 1 ? 'candidato apto' : 'candidatos aptos'}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-white/70 ml-1" />
          </button>
        ))}
      </div>
    </div>
  );
};
