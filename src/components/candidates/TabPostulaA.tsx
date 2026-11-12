import React, { useState } from 'react';
import {
  Briefcase,
  School,
  FileText,
  UploadCloud,
  CheckCircle,
  Eye,
  Trash2,
  ExternalLink,
  Sparkles
} from 'lucide-react';
import { PostulaAInfo } from '../../types';
import { COLEGIOS_CONSOLACION } from '../../data/candidateDetailsMock';
import { MOCK_VACANCIES } from '../../data/mockData';

interface TabPostulaAProps {
  postulaA: PostulaAInfo;
  onChange: (updated: PostulaAInfo) => void;
}

export const TabPostulaA: React.FC<TabPostulaAProps> = ({ postulaA, onChange }) => {
  const [showCvPreview, setShowCvPreview] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const nivelesOptions = [
    { id: 'Infantil', label: 'Educación Infantil (0-6 años)' },
    { id: 'Primaria', label: 'Educación Primaria (6-12 años)' },
    { id: 'Secundaria', label: 'Educación Secundaria Obligatoria (ESO)' },
    { id: 'Bachillerato', label: 'Bachillerato' },
    { id: 'FP', label: 'Formación Profesional (Ciclos Formativos)' },
  ];

  const vinculacionOptions = [
    'Sin vinculación previa',
    'Antiguo/a alumno/a de la congregación',
    'Familiar de personal docente o no docente',
    'Realización de prácticas curriculares o extracurriculares',
    'Voluntariado con la ONG Delwende / Consolación',
    'Colaborador/a pastoral o parroquial',
    'Otro vínculo afectivo o institucional',
  ];

  const fuentesOptions = [
    'Web oficial Colegios Consolación',
    'Portal de Empleo Claustro',
    'LinkedIn Educa / Redes Sociales',
    'Recomendación de miembro del claustro / equipo directivo',
    'Colegio Oficial de Doctores y Licenciados / Magisterio',
    'Bolsa de empleo Máster Profesorado',
    'Prensa o medios especializados',
    'Otro',
  ];

  const matchSchool = (schoolName: string, item: string) => {
    const normS = schoolName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const normI = item.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    if (normS === normI) return true;
    if (normI.length >= 4 && normS.includes(normI)) return true;
    if (normS.length >= 4 && normI.includes(normS)) return true;
    if ((normI.includes('vinaroz') || normI.includes('vinaros')) && (normS.includes('vinaros') || normS.includes('vinaroz'))) return true;
    if ((normI.includes('vilareal') || normI.includes('villarreal')) && (normS.includes('vilareal') || normS.includes('villarreal'))) return true;
    if ((normI.includes('ciudadela') || normI.includes('ciutadella')) && (normS.includes('ciutadella') || normS.includes('ciudadela'))) return true;
    if (normI.includes('alcora') && normS.includes('alcora')) return true;
    return false;
  };

  const handleToggleNivel = (nivelId: string) => {
    const isCurrentlyChecked = postulaA.nivelesEducativos.some((item) => {
      const itemNorm = item.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const optNorm = nivelId.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return itemNorm === optNorm || itemNorm.includes(optNorm) || optNorm.includes(itemNorm);
    });

    const updated = isCurrentlyChecked
      ? postulaA.nivelesEducativos.filter((item) => {
          const itemNorm = item.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const optNorm = nivelId.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          return itemNorm !== optNorm && !itemNorm.includes(optNorm) && !optNorm.includes(itemNorm);
        })
      : [...postulaA.nivelesEducativos, nivelId];

    onChange({ ...postulaA, nivelesEducativos: updated });
  };

  const handleToggleColegio = (col: string) => {
    const isCurrentlyChecked = postulaA.colegiosInteres.some((item) => matchSchool(col, item));
    const updated = isCurrentlyChecked
      ? postulaA.colegiosInteres.filter((item) => !matchSchool(col, item))
      : [...postulaA.colegiosInteres, col];
    onChange({ ...postulaA, colegiosInteres: updated });
  };

  const handleDropFile = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      onChange({
        ...postulaA,
        cvNombreArchivo: file.name,
        cvTamano: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      });
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-6 sm:p-8 space-y-8">
      {/* Header */}
      <div className="pb-5 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-md border border-amber-200">
              PESTAÑA 3 DE 5 · DISPONIBILIDAD Y PLAZAS
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-neutral-950 mt-1">
            Preferencia de Postulación y Disponibilidad
          </h3>
          <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-0.5">
            Interés pedagógico, vinculación con el centro y documento curricular adjunto.
          </p>
        </div>
      </div>

      {/* BLOQUE 1: PRÁCTICAS & VINCULACIÓN CONSOLACIÓN */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 rounded-3xl bg-amber-50/40 border-2 border-amber-100">
        {/* Prácticas Curriculares (Radio Sí / No) */}
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2.5">
            ¿Has realizado prácticas curriculares en alguno de nuestros centros? *
          </label>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-3 p-4 rounded-2xl border-2 border-amber-200 bg-white hover:bg-amber-50 cursor-pointer flex-1 transition-all shadow-2xs">
              <input
                type="radio"
                name="practicas"
                checked={postulaA.practicasCurriculares === true}
                onChange={() => onChange({ ...postulaA, practicasCurriculares: true })}
                className="w-5 h-5 text-amber-600 focus:ring-amber-500"
              />
              <span className="text-sm font-black text-neutral-950">Sí, he realizado prácticas</span>
            </label>

            <label className="flex items-center gap-3 p-4 rounded-2xl border-2 border-amber-200 bg-white hover:bg-amber-50 cursor-pointer flex-1 transition-all shadow-2xs">
              <input
                type="radio"
                name="practicas"
                checked={postulaA.practicasCurriculares === false}
                onChange={() =>
                  onChange({
                    ...postulaA,
                    practicasCurriculares: false,
                    centroPracticas: '',
                  })
                }
                className="w-5 h-5 text-amber-600 focus:ring-amber-500"
              />
              <span className="text-sm font-black text-neutral-950">No</span>
            </label>
          </div>

          {/* Campo texto condicional si marca Sí */}
          {postulaA.practicasCurriculares && (
            <div className="mt-4 p-4 rounded-2xl bg-amber-100/60 border-2 border-amber-300 animate-in fade-in slide-in-from-top-1">
              <label className="block text-xs sm:text-sm font-black text-amber-950 uppercase tracking-wider mb-1.5">
                Indique el centro de prácticas y curso escolar *
              </label>
              <input
                type="text"
                value={postulaA.centroPracticas || ''}
                onChange={(e) => onChange({ ...postulaA, centroPracticas: e.target.value })}
                placeholder="Ej. Colegio Consolación Castellón (Curso 2024/25, Tutor: D. Roberto)"
                className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-xl border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-neutral-950"
              />
            </div>
          )}
        </div>

        {/* Vinculación con la familia Consolación */}
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2.5">
            Vinculación con la familia Consolación *
          </label>
          <select
            value={postulaA.vinculacionConsolacion}
            onChange={(e) => onChange({ ...postulaA, vinculacionConsolacion: e.target.value })}
            className="w-full px-4 py-3.5 text-sm sm:text-base font-bold rounded-2xl border-2 border-amber-200 focus:outline-none focus:border-amber-600 bg-white text-neutral-950"
          >
            {vinculacionOptions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <p className="text-xs text-neutral-600 font-medium mt-2">
            Criterio valorable en la baremación de arraigo con el proyecto institucional.
          </p>
        </div>
      </div>

      {/* BLOQUE 2: ETAPAS EDUCATIVAS Y COLEGIOS DE INTERÉS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Etapas / Niveles Educativos */}
        <div className="p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200">
          <label className="block text-xs sm:text-sm font-black text-neutral-900 uppercase tracking-wider mb-3.5 flex items-center justify-between">
            <span>Etapa / Niveles educativos a los que opta *</span>
            <span className="text-xs text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded">Selección múltiple</span>
          </label>

          <div className="space-y-2.5">
            {nivelesOptions.map((n) => {
              const optNorm = n.id.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
              const isChecked = postulaA.nivelesEducativos.some((item) => {
                const itemNorm = item.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                return itemNorm === optNorm || itemNorm.includes(optNorm) || optNorm.includes(itemNorm);
              });

              return (
                <div
                  key={n.id}
                  onClick={() => handleToggleNivel(n.id)}
                  className={`flex items-center gap-3.5 p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                    isChecked
                      ? 'bg-blue-50 border-blue-400 text-blue-950 font-black shadow-xs'
                      : 'bg-white border-neutral-200 text-neutral-800 hover:bg-neutral-100/70 font-semibold'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      e.stopPropagation();
                      handleToggleNivel(n.id);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="rounded border-neutral-300 text-blue-600 focus:ring-blue-500 w-5 h-5 cursor-pointer"
                  />
                  <span className="text-sm select-none">{n.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Colegios de interés / Zonas */}
        <div className="p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200 space-y-3">
          <label className="block text-xs sm:text-sm font-black text-neutral-900 uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>Colegio(s) de interés / ZONAS *</span>
            <span className="text-xs text-emerald-700 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
              {postulaA.colegiosInteres.length} centros / zonas indicadas
            </span>
          </label>

          <p className="text-xs text-neutral-500 font-medium">
            Centros oficiales de la Fundación y localidades de preferencia geográfica seleccionadas por el candidato:
          </p>

          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {COLEGIOS_CONSOLACION.map((col) => {
              const isChecked = postulaA.colegiosInteres.some((item) => matchSchool(col, item));

              return (
                <div
                  key={col}
                  onClick={() => handleToggleColegio(col)}
                  className={`flex items-center gap-3 p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                    isChecked
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-black shadow-xs'
                      : 'bg-white border-neutral-200 text-neutral-800 hover:bg-neutral-100/70 font-semibold'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      e.stopPropagation();
                      handleToggleColegio(col);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500 w-5 h-5 cursor-pointer"
                  />
                  <span className="text-xs sm:text-sm leading-snug select-none">{col}</span>
                </div>
              );
            })}
          </div>

          {/* Localidades / Zonas adicionales indicadas por el candidato */}
          {(() => {
            const customList = postulaA.colegiosInteres.filter((item) => {
              return !COLEGIOS_CONSOLACION.some((col) => matchSchool(col, item));
            });

            if (customList.length === 0) return null;

            return (
              <div className="pt-3 border-t border-neutral-200">
                <span className="text-[11px] font-black uppercase text-emerald-900 tracking-wider block mb-2">
                  Localidades / Zonas adicionales indicadas ({customList.length}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {customList.map((loc) => (
                    <span
                      key={loc}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-100 text-emerald-950 font-bold text-xs border border-emerald-300 shadow-2xs"
                    >
                      <span>{loc}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleColegio(loc);
                        }}
                        className="text-emerald-700 hover:text-rose-600 font-bold cursor-pointer text-sm"
                        title="Eliminar esta zona"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* BLOQUE 3: VACANTE ESPECÍFICA & CÓMO CONOCIÓ LA OFERTA */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200">
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
            Nombre de la vacante específica a la que aplica
          </label>
          <select
            value={postulaA.vacanteEspecifica}
            onChange={(e) => onChange({ ...postulaA, vacanteEspecifica: e.target.value })}
            className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-600 bg-white text-neutral-950"
          >
            <option value="">Candidatura espontánea / Bolsa general</option>
            {MOCK_VACANCIES.map((v) => (
              <option key={v.id} value={v.title}>
                {v.title} ({v.department})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
            ¿Cómo has conocido la oferta? *
          </label>
          <select
            value={postulaA.comoConocioOferta}
            onChange={(e) => onChange({ ...postulaA, comoConocioOferta: e.target.value })}
            className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-600 bg-white text-neutral-950"
          >
            {fuentesOptions.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* BLOQUE 4: SUBIR / VER MI CV */}
      <div className="p-6 rounded-3xl bg-blue-50/40 border-2 border-blue-200">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-blue-200">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-blue-700" />
            <h4 className="text-base font-black text-blue-950">
              Curriculum Vitae Adjunto (PDF)
            </h4>
          </div>
          {postulaA.cvNombreArchivo && (
            <span className="text-xs sm:text-sm font-mono text-emerald-800 bg-emerald-100 px-3 py-1 rounded-xl border border-emerald-300 font-black flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              CV Cargado ({postulaA.cvTamano || '1.4 MB'})
            </span>
          )}
        </div>

        {postulaA.cvNombreArchivo ? (
          <div className="bg-white rounded-2xl p-5 border-2 border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center font-mono font-black text-sm shrink-0 border border-rose-200">
                PDF
              </div>
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-bold text-neutral-950 truncate">
                  {postulaA.cvNombreArchivo}
                </p>
                <p className="text-xs text-neutral-500 font-medium">
                  {postulaA.cvTamano || '1.4 MB'} · Formato oficial normalizado
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowCvPreview(!showCvPreview)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-blue-200 hover:bg-blue-50 text-blue-700 text-xs sm:text-sm font-black transition-colors"
              >
                <Eye className="w-4 h-4" />
                <span>{showCvPreview ? 'Ocultar Visor' : 'Ver CV en Pantalla'}</span>
              </button>

              <button
                type="button"
                onClick={() => onChange({ ...postulaA, cvNombreArchivo: undefined })}
                className="p-2.5 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors"
                title="Eliminar y reemplazar CV"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        ) : (
          /* Drag & Drop Area */
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDropFile}
            className={`border-3 border-dashed rounded-3xl p-10 text-center transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-100/50'
                : 'border-neutral-300 hover:border-blue-400 bg-white'
            }`}
          >
            <UploadCloud className="w-10 h-10 text-blue-500 mx-auto mb-3" />
            <p className="text-sm sm:text-base font-bold text-neutral-900">
              Arrastra y suelta tu Curriculum Vitae en PDF aquí
            </p>
            <p className="text-xs text-neutral-500 font-medium mt-1">
              o haz clic para explorar archivos (PDF, DOCX hasta 10MB)
            </p>
            <button
              type="button"
              onClick={() => {
                onChange({
                  ...postulaA,
                  cvNombreArchivo: 'CV_Elena_Ramos_2026.pdf',
                  cvTamano: '1.4 MB',
                });
              }}
              className="mt-5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors shadow-sm"
            >
              Seleccionar archivo PDF
            </button>
          </div>
        )}

        {/* Visor simulado de CV en PDF */}
        {showCvPreview && postulaA.cvNombreArchivo && (
          <div className="mt-5 p-6 rounded-2xl bg-neutral-900 text-white animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-700 text-xs sm:text-sm">
              <span className="font-mono text-amber-300 font-bold flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Visor de CV · {postulaA.cvNombreArchivo}
              </span>
              <button
                onClick={() => setShowCvPreview(false)}
                className="text-neutral-400 hover:text-white font-bold"
              >
                Cerrar Visor
              </button>
            </div>
            <div className="p-6 my-4 bg-white text-neutral-950 rounded-xl shadow-inner max-h-80 overflow-y-auto text-xs sm:text-sm space-y-4 font-sans">
              <div className="border-b pb-3">
                <h5 className="font-black text-lg text-neutral-950">CURRICULUM VITAE DOCENTE</h5>
                <p className="text-xs text-neutral-500">Expediente oficial presentado a la orden Colegios Consolación</p>
              </div>
              <div>
                <p className="font-bold text-neutral-900">1. Resumen Profesional:</p>
                <p className="text-neutral-700 leading-relaxed text-xs sm:text-sm">
                  Docente con vocación formativa y amplia experiencia en metodologías activas y trabajo cooperativo. Especialista en didáctica competencial, atención a la diversidad e integración de tecnologías de la información en el aula.
                </p>
              </div>
              <div>
                <p className="font-bold text-neutral-900">2. Acreditaciones Oficiales:</p>
                <p className="text-neutral-700 text-xs sm:text-sm">
                  • Máster Universitario de Profesorado · Especialidad Acreditada<br />
                  • Declaración Eclesiástica de Competencia Académica (DECA) en vigor<br />
                  • Certificado C1 Cambridge Assessment English
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BLOQUE 5: COMENTARIOS DEL CANDIDATO */}
      <div className="p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200 space-y-4">
        <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider">
          Comentarios / Notas adicionales del candidato
        </label>
        <textarea
          rows={4}
          placeholder="Escribe aquí los comentarios recibidos del formulario..."
          value={postulaA.comentarios || ''}
          onChange={(e) => onChange({ ...postulaA, comentarios: e.target.value })}
          className="w-full px-4 py-3 text-sm font-medium rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-600 bg-white text-neutral-950"
        />
      </div>
    </div>
  );
};
