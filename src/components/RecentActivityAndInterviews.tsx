import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Video,
  UserCheck,
  ChevronRight,
  ExternalLink,
  BookOpen,
  Star
} from 'lucide-react';
import { ThemeConfig, Candidate, InterviewEvent } from '../types';
import { sortCandidatesByRegistrationDateDesc } from '../utils/candidateDateSort';

interface RecentActivityAndInterviewsProps {
  theme: ThemeConfig;
  onOpenCandidateDetail: (candidate: Candidate) => void;
  onOpenCalendar: () => void;
  candidates?: Candidate[];
  interviews?: InterviewEvent[];
}

export const RecentActivityAndInterviews: React.FC<RecentActivityAndInterviewsProps> = ({
  theme,
  onOpenCandidateDetail,
  onOpenCalendar,
  candidates = [],
  interviews = [],
}) => {
  const [activeTab, setActiveTab] = useState<'entrevistas' | 'candidatos'>(
    interviews.length > 0 ? 'entrevistas' : 'candidatos'
  );
  const topRecentCandidates = React.useMemo(
    () => (activeTab === 'candidatos' ? sortCandidatesByRegistrationDateDesc(candidates).slice(0, 3) : []),
    [activeTab, candidates]
  );

  return (
    <div className="bg-gradient-to-br from-emerald-50/60 via-white to-teal-50/40 rounded-3xl p-6 sm:p-7 border border-emerald-200/80 shadow-xs mb-8">
      {/* Header with Tab switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-emerald-100/80">
        <div>
          <span className="text-xs font-black uppercase tracking-wider text-emerald-600 block">
            ACTIVIDAD DOCENTE Y AGENDA
          </span>
          <h3 className="text-lg sm:text-xl font-black text-neutral-900 mt-0.5">
            Próximas Entrevistas y Candidatos Destacados
          </h3>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center bg-neutral-100 p-1.5 rounded-2xl text-xs sm:text-sm font-bold">
            <button
              onClick={() => setActiveTab('entrevistas')}
              className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
                activeTab === 'entrevistas'
                  ? 'bg-brand-600 text-white shadow-sm font-extrabold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Entrevistas ({interviews.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('candidatos')}
              className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
                activeTab === 'candidatos'
                  ? 'bg-brand-600 text-white shadow-sm font-extrabold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>Candidatos ({candidates.length})</span>
            </button>
          </div>

          <button
            onClick={onOpenCalendar}
            className="text-xs sm:text-sm font-bold text-neutral-700 hover:text-neutral-950 p-2.5 rounded-xl hover:bg-neutral-50 border border-neutral-200 transition-colors"
            title="Abrir calendario completo"
          >
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tab 1: Entrevistas programadas */}
      {activeTab === 'entrevistas' && (
        <div className="mt-6">
          {interviews.length === 0 ? (
            <div className="p-8 text-center bg-neutral-50/70 border border-neutral-200/60 rounded-2xl">
              <Calendar className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-neutral-700">No hay entrevistas citadas para hoy</p>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                Puedes programar citas, tribunales y pruebas didácticas desde el Calendario institucional.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {interviews.map((interview) => {
                const isOnline = interview.type.includes('Google Meet');
                const isSimulation = interview.type.includes('Unidad Didáctica');
                const matchingCandidate = candidates.find(
                  (c) => c.name === interview.candidateName
                );

                return (
                  <div
                    key={interview.id}
                    className="bg-neutral-50/70 hover:bg-neutral-50 border-2 border-neutral-200/90 rounded-2xl p-5 flex flex-col justify-between transition-all hover:border-brand-400 hover:shadow-sm group"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-mono font-bold text-neutral-900 flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-brand-600" />
                          {interview.time}
                        </span>
                        <span
                          className={`text-xs font-black px-2.5 py-0.5 rounded-full ${
                            interview.status === 'en_curso'
                              ? 'bg-amber-100 text-amber-900 border border-amber-300 animate-pulse'
                              : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                          }`}
                        >
                          {interview.status === 'en_curso' ? 'En curso' : interview.date}
                        </span>
                      </div>

                      <h4 className="font-bold text-base text-neutral-950 mt-3 group-hover:text-brand-600 transition-colors">
                        {interview.candidateName}
                      </h4>
                      <p className="text-xs sm:text-sm text-neutral-600 font-medium truncate mt-1">
                        {interview.candidateSpecialty}
                      </p>

                      {/* Interview Type Badge */}
                      <div className="mt-3.5 flex items-start gap-2 text-xs text-neutral-700 bg-white p-2.5 rounded-xl border border-neutral-200">
                        {isOnline ? (
                          <Video className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                        ) : isSimulation ? (
                          <BookOpen className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        ) : (
                          <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        )}
                        <span className="leading-snug font-medium">{interview.type}</span>
                      </div>
                    </div>

                    <div className="mt-5 pt-3.5 border-t border-neutral-200 flex items-center justify-between">
                      <span className="text-xs text-neutral-500 font-medium truncate max-w-[140px]">
                        {interview.interviewers?.[0] || 'Comité de Selección'}
                      </span>
                      <button
                        onClick={() => {
                          if (matchingCandidate) {
                            onOpenCandidateDetail(matchingCandidate);
                          }
                        }}
                        className="text-xs sm:text-sm font-bold text-brand-600 hover:text-brand-800 flex items-center gap-1 group-hover:translate-x-1 transition-transform"
                      >
                        <span>Ficha</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Candidatos Recientes */}
      {activeTab === 'candidatos' && (
        <div className="mt-6">
          {candidates.length === 0 ? (
            <div className="p-8 text-center bg-neutral-50/70 border border-neutral-200/60 rounded-2xl">
              <UserCheck className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-neutral-700">Sin candidatos recientes</p>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                Las nuevas candidaturas recibidas mediante Google Forms o añadidas manualmente aparecerán destacadas aquí.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {topRecentCandidates.map((candidate) => (
                <div
                  key={candidate.id}
                  onClick={() => onOpenCandidateDetail(candidate)}
                  className="p-5 rounded-2xl border-2 border-neutral-200/90 hover:border-brand-400 bg-white hover:bg-neutral-50/70 transition-all cursor-pointer shadow-xs group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-base text-neutral-950 group-hover:text-brand-600 transition-colors">
                          {candidate.name}
                        </h4>
                        <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-0.5">
                          {candidate.specialty}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-1 rounded-xl text-xs font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        <span>{candidate.rating || 5.0}</span>
                      </div>
                    </div>

                    <div className="mt-3.5 text-xs sm:text-sm text-neutral-700 space-y-1.5">
                      <p className="truncate">
                        <strong className="font-bold text-neutral-900">Formación:</strong> {candidate.education}
                      </p>
                      {candidate.bilingualLevel && (
                        <p className="truncate text-brand-800 font-medium">
                          <strong className="font-bold text-neutral-900">Idiomas:</strong> {candidate.bilingualLevel}
                        </p>
                      )}
                      <p className="text-neutral-500 text-xs font-medium">
                        Experiencia: {candidate.experienceYears} años · Fuente: {candidate.source}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 pt-3.5 border-t border-neutral-100 flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-bold text-neutral-800 bg-neutral-100 px-3 py-1 rounded-lg">
                      {candidate.stageLabel}
                    </span>
                    <span className="text-brand-600 font-bold group-hover:underline flex items-center gap-1">
                      Ver expediente completo
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
