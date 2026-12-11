import React, { useState, useRef } from 'react';
import {
  Briefcase,
  School,
  FileText,
  UploadCloud,
  CheckCircle,
  Eye,
  Trash2,
  Check,
  Search,
  X
} from 'lucide-react';
import { PostulaAInfo, VacancyItem } from '../../types';
import { COLEGIOS_CONSOLACION } from '../../data/candidateDetailsMock';
import { isVacancyActive } from '../../utils/vacancyStatus';
import { extractTextFromFile } from '../../utils/documentTextExtractor';

interface TabPostulaAProps {
  postulaA: PostulaAInfo;
  onChange: (updated: PostulaAInfo) => void;
  /** Vacantes para «Vacante específica a la que aplica». */
  vacancies?: VacancyItem[];
}

export const TabPostulaA: React.FC<TabPostulaAProps> = ({ postulaA, onChange, vacancies = [] }) => {
  const [showCvPreview, setShowCvPreview] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [schoolSearch, setSchoolSearch] = useState('');
  const cvFileRef = useRef<HTMLInputElement>(null);
  const latestPostulaRef = useRef(postulaA);
  latestPostulaRef.current = postulaA;

  // Vacantes activas y, si la ficha ya guarda otra (de un curso anterior o del formulario), también
  // esa: antes la lista estaba vacía y el desplegable mostraba «Candidatura espontánea» aunque la
  // ficha dijera otra cosa.
  const vacancyOptions = React.useMemo(() => {
    const labels = vacancies
      .filter(isVacancyActive)
      .map((v) => [v.puestoVacante, v.nombreColegio].filter(Boolean).join(', '))
      .filter(Boolean);
    const current = (postulaA.vacanteEspecifica || '').trim();
    if (current && !labels.includes(current)) labels.unshift(current);
    return Array.from(new Set(labels));
  }, [vacancies, postulaA.vacanteEspecifica]);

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
    const normS = schoolName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
    const normI = item
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
    if (normS === normI) return true;
    if (normI.length >= 4 && normS.includes(normI)) return true;
    if (normS.length >= 4 && normI.includes(normS)) return true;
    if (
      (normI.includes('vinaroz') || normI.includes('vinaros')) &&
      (normS.includes('vinaros') || normS.includes('vinaroz'))
    )
      return true;
    if (
      (normI.includes('vilareal') || normI.includes('villarreal')) &&
      (normS.includes('vilareal') || normS.includes('villarreal'))
    )
      return true;
    if (
      (normI.includes('ciudadela') || normI.includes('ciutadella')) &&
      (normS.includes('ciutadella') || normS.includes('ciudadela'))
    )
      return true;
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
          return (
            itemNorm !== optNorm && !itemNorm.includes(optNorm) && !optNorm.includes(itemNorm)
          );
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

  const processCvFile = async (file: File) => {
    const baseUpdated: PostulaAInfo = {
      ...latestPostulaRef.current,
      cvNombreArchivo: file.name,
      cvTamano: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
    };
    onChange(baseUpdated);

    const extracted = await extractTextFromFile(file);
    if (extracted) {
      onChange({
        ...latestPostulaRef.current,
        cvNombreArchivo: file.name,
        cvTamano: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        cvTextoExtraido: extracted,
      });
    }
  };

  const handleDropFile = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      void processCvFile(e.dataTransfer.files[0]);
    }
  };

  const handleSelectCvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processCvFile(file);
  };

  const filteredSchools = COLEGIOS_CONSOLACION.filter((col) => {
    if (!schoolSearch.trim()) return true;
    const q = schoolSearch.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return col.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q);
  });

  const customSchools = postulaA.colegiosInteres.filter(
    (item) => !COLEGIOS_CONSOLACION.some((col) => matchSchool(col, item))
  );

  return (
    <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-6 sm:p-8 space-y-8">
      {/* Cabecera */}
      <div className="pb-5 border-b border-neutral-100">
        <span className="text-xs font-semibold text-amber-700">
          Paso 3 de 5 · Disponibilidad, etapas y colegios de interés
        </span>
        <h3 className="text-xl font-bold text-neutral-950 mt-0.5">
          Preferencia de postulación y centros
        </h3>
        <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
          Etapas educativas, colegios elegidos, vinculación previa y currículum adjunto.
        </p>
      </div>

      {/* 1. ETAPAS EDUCATIVAS Y COLEGIOS DE INTERÉS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pb-6 border-b border-neutral-100">
        {/* Etapas Educativas */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-brand-50 border border-brand-200 flex items-center justify-center text-brand-700 shrink-0">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-neutral-950">
                  Etapas educativas a las que opta
                </h4>
                <p className="text-xs text-neutral-500">Selección múltiple</p>
              </div>
            </div>
            <span className="text-xs font-semibold text-brand-700 tabular-nums">
              {postulaA.nivelesEducativos.length} seleccionadas
            </span>
          </div>

          <div className="space-y-2">
            {nivelesOptions.map((n) => {
              const optNorm = n.id.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
              const isChecked = postulaA.nivelesEducativos.some((item) => {
                const itemNorm = item.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                return (
                  itemNorm === optNorm || itemNorm.includes(optNorm) || optNorm.includes(itemNorm)
                );
              });

              return (
                <button
                  type="button"
                  key={n.id}
                  onClick={() => handleToggleNivel(n.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition cursor-pointer ${
                    isChecked
                      ? 'bg-brand-50 border-brand-400 text-brand-950 font-semibold'
                      : 'bg-neutral-50/70 border-neutral-200 text-neutral-800 hover:bg-neutral-100 font-medium'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                      isChecked
                        ? 'bg-brand-600 border-brand-600 text-white'
                        : 'border-neutral-300 bg-white'
                    }`}
                  >
                    {isChecked && <Check className="w-3 h-3" />}
                  </span>
                  <span className="text-sm">{n.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Colegios de interés */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                <School className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-neutral-950">
                  Colegios de interés y zonas
                </h4>
                <p className="text-xs text-neutral-500">Centros elegidos por el aspirante</p>
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-700 tabular-nums">
              {postulaA.colegiosInteres.length} centros
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={schoolSearch}
              onChange={(e) => setSchoolSearch(e.target.value)}
              placeholder="Buscar colegio o localidad..."
              className="w-full pl-9 pr-8 py-2 text-xs font-medium rounded-xl border border-neutral-200 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-emerald-600"
            />
            {schoolSearch && (
              <button
                type="button"
                onClick={() => setSchoolSearch('')}
                className="absolute right-2.5 top-2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {filteredSchools.map((col) => {
              const isChecked = postulaA.colegiosInteres.some((item) => matchSchool(col, item));
              return (
                <button
                  type="button"
                  key={col}
                  onClick={() => handleToggleColegio(col)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                    isChecked
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold'
                      : 'bg-neutral-50/70 border-neutral-200 text-neutral-800 hover:bg-neutral-100 font-medium'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                      isChecked
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-neutral-300 bg-white'
                    }`}
                  >
                    {isChecked && <Check className="w-3 h-3" />}
                  </span>
                  <span className="text-xs sm:text-sm leading-snug">{col}</span>
                </button>
              );
            })}
          </div>

          {customSchools.length > 0 && (
            <div className="pt-2 border-t border-neutral-100 space-y-1.5">
              <span className="text-xs font-semibold text-neutral-600 block">
                Otras localidades indicadas ({customSchools.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {customSchools.map((loc) => (
                  <button
                    type="button"
                    key={loc}
                    onClick={() => handleToggleColegio(loc)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-medium border border-emerald-200 cursor-pointer"
                    title="Quitar localidad"
                  >
                    <span>{loc}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. PRÁCTICAS, VINCULACIÓN Y VACANTE */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-6 border-b border-neutral-100">
        {/* Prácticas curriculares */}
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-neutral-700">
            ¿Ha realizado prácticas curriculares en alguno de nuestros centros?
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onChange({ ...postulaA, practicasCurriculares: true })}
              className={`py-2.5 px-4 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                postulaA.practicasCurriculares === true
                  ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                  : 'bg-neutral-50 text-neutral-800 border-neutral-200 hover:bg-neutral-100'
              }`}
            >
              Sí, realizó prácticas
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...postulaA,
                  practicasCurriculares: false,
                  centroPracticas: '',
                })
              }
              className={`py-2.5 px-4 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                postulaA.practicasCurriculares === false
                  ? 'bg-neutral-800 text-white border-neutral-800 shadow-2xs'
                  : 'bg-neutral-50 text-neutral-800 border-neutral-200 hover:bg-neutral-100'
              }`}
            >
              No
            </button>
          </div>

          {postulaA.practicasCurriculares && (
            <div className="pt-1">
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Centro de prácticas y curso escolar
              </label>
              <input
                type="text"
                value={postulaA.centroPracticas || ''}
                onChange={(e) => onChange({ ...postulaA, centroPracticas: e.target.value })}
                placeholder="Ej. Colegio Consolación Castellón (Curso 2024/25)"
                className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-amber-300 focus:outline-none focus:border-amber-600 bg-amber-50/40 text-neutral-950"
              />
            </div>
          )}
        </div>

        {/* Vinculación Consolación */}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-2">
            Vinculación con la familia Consolación
          </label>
          <select
            value={postulaA.vinculacionConsolacion}
            onChange={(e) => onChange({ ...postulaA, vinculacionConsolacion: e.target.value })}
            className="w-full px-3.5 py-2.5 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-amber-600 bg-white text-neutral-950 cursor-pointer"
          >
            {vinculacionOptions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <p className="text-xs text-neutral-500 mt-1.5">
            Criterio valorable en el arraigo con el proyecto educativo.
          </p>
        </div>

        {/* Vacante específica */}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-2">
            Vacante específica a la que aplica
          </label>
          <select
            value={postulaA.vacanteEspecifica}
            onChange={(e) => onChange({ ...postulaA, vacanteEspecifica: e.target.value })}
            className="w-full px-3.5 py-2.5 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-amber-600 bg-white text-neutral-950 cursor-pointer"
          >
            <option value="">Candidatura espontánea / Bolsa general</option>
            {vacancyOptions.map((label) => (
              <option key={label} value={label}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Cómo conoció la oferta */}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-2">
            ¿Cómo conoció la oferta?
          </label>
          <select
            value={postulaA.comoConocioOferta}
            onChange={(e) => onChange({ ...postulaA, comoConocioOferta: e.target.value })}
            className="w-full px-3.5 py-2.5 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-amber-600 bg-white text-neutral-950 cursor-pointer"
          >
            {fuentesOptions.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. CURRÍCULUM VITAE Y COMENTARIOS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* CV adjunto (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-neutral-950 flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-600" />
              <span>Currículum Vitae adjunto</span>
            </h4>
            {postulaA.cvNombreArchivo && (
              <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Disponible ({postulaA.cvTamano || 'PDF'})</span>
              </span>
            )}
          </div>

          <input
            type="file"
            ref={cvFileRef}
            onChange={handleSelectCvFile}
            accept=".pdf,.doc,.docx,.odt,.txt,.rtf"
            className="hidden"
          />

          {postulaA.cvNombreArchivo ? (
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                  PDF
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-950 truncate">
                    {postulaA.cvNombreArchivo}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {postulaA.cvTamano || '1.4 MB'} · Archivo del aspirante
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowCvPreview(!showCvPreview)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-brand-50 border border-neutral-200 text-brand-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{showCvPreview ? 'Ocultar resumen' : 'Ver resumen'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...postulaA, cvNombreArchivo: undefined })}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  title="Quitar CV"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDropFile}
              className={`border-2 border-dashed rounded-2xl p-6 text-center transition-colors ${
                isDragging
                  ? 'border-brand-500 bg-brand-50'
                  : 'border-neutral-300 hover:border-brand-400 bg-neutral-50/50'
              }`}
            >
              <UploadCloud className="w-8 h-8 text-brand-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-neutral-900">
                Arrastra un archivo PDF aquí o selecciónalo
              </p>
              <p className="text-xs text-neutral-500 mt-0.5">PDF o DOCX hasta 10 MB</p>
              <button
                type="button"
                onClick={() => cvFileRef.current?.click()}
                className="mt-3 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Seleccionar archivo
              </button>
            </div>
          )}

          {showCvPreview && postulaA.cvNombreArchivo && (
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-700 space-y-2">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
                <span className="font-semibold text-neutral-950">
                  Resumen del archivo · {postulaA.cvNombreArchivo}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCvPreview(false)}
                  className="text-neutral-500 hover:text-neutral-900 font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
              <p>
                Expediente curricular vinculado a la candidatura en Colegios Consolación. Para visualizar el PDF completo original utiliza el enlace de Google Drive en la cabecera.
              </p>
            </div>
          )}
        </div>

        {/* Comentarios (5 cols) */}
        <div className="lg:col-span-5 space-y-2">
          <label className="block text-sm font-bold text-neutral-950">
            Comentarios o notas adicionales
          </label>
          <textarea
            rows={5}
            placeholder="Añade notas o comentarios recibidos en el formulario..."
            value={postulaA.comentarios || ''}
            onChange={(e) => onChange({ ...postulaA, comentarios: e.target.value })}
            className="w-full px-3.5 py-2.5 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-amber-600 bg-white text-neutral-950"
          />
        </div>
      </div>
    </div>
  );
};
