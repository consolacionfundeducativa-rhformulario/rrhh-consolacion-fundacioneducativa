import React, { useRef } from 'react';
import {
  GraduationCap,
  Award,
  Globe,
  BookOpen,
  FileCheck,
  CheckCircle2,
  Upload,
  FileText,
  Eye,
  Download,
  Trash2,
  Check
} from 'lucide-react';
import { TitulacionInfo } from '../../types';

interface TabTitulacionProps {
  titulacion: TitulacionInfo;
  onChange: (updated: TitulacionInfo) => void;
}

export const TabTitulacion: React.FC<TabTitulacionProps> = ({ titulacion, onChange }) => {
  const languageLevels = ['Sin acreditar', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const regionalLevels = ['Sin acreditar', 'B1', 'B2', 'C1', 'C2'];

  const fileInputRef1 = useRef<HTMLInputElement>(null);
  const fileInputRef2 = useRef<HTMLInputElement>(null);
  const fileInputRefMaster = useRef<HTMLInputElement>(null);
  const fileInputRefDeca = useRef<HTMLInputElement>(null);
  const fileInputRefIngles = useRef<HTMLInputElement>(null);

  const handleFileUpload = (
    field: 'primera' | 'segunda' | 'master' | 'deca' | 'ingles',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const docObj = {
      estado: 'Subido' as const,
      archivo: file.name,
      tamano: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
      fechaEmision: new Date().toLocaleDateString('es-ES'),
    };

    if (field === 'primera') {
      onChange({
        ...titulacion,
        primeraTitulacion: {
          ...titulacion.primeraTitulacion,
          documentoAdjunto: docObj,
        },
      });
    } else if (field === 'segunda' && titulacion.segundaTitulacion) {
      onChange({
        ...titulacion,
        segundaTitulacion: {
          ...titulacion.segundaTitulacion,
          documentoAdjunto: docObj,
        },
      });
    } else if (field === 'master') {
      onChange({
        ...titulacion,
        master: {
          ...titulacion.master,
          documentoAdjunto: docObj,
        },
      });
    } else if (field === 'deca') {
      onChange({
        ...titulacion,
        master: {
          ...titulacion.master,
          decaDocumentoAdjunto: docObj,
        },
      });
    } else if (field === 'ingles') {
      onChange({
        ...titulacion,
        idiomas: {
          ...titulacion.idiomas,
          certificacionInglesDoc: docObj,
        },
      });
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-6 sm:p-8 space-y-8">
      {/* Header */}
      <div className="pb-5 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
              PESTAÑA 2 DE 5 · FORMACIÓN ACADÉMICA Y TÍTULOS
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-neutral-950 mt-1">
            Titulación Académica, Especialidades, Idiomas y Acreditaciones
          </h3>
          <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-0.5">
            Acreditación de habilitaciones docentes oficiales, máster universitario y justificantes de títulos escaneados.
          </p>
        </div>
      </div>

      {/* SECCIÓN 1: 1ª TITULACIÓN */}
      <div className="p-6 rounded-3xl bg-emerald-50/40 border-2 border-emerald-100 space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-emerald-200/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/20">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-base font-black text-emerald-950">
                1ª Titulación (Grado / Licenciatura Principal) *
              </h4>
              <p className="text-xs font-semibold text-emerald-800">
                Título habilitante que da acceso oficial al cuerpo docente.
              </p>
            </div>
          </div>

          <span className="text-xs font-black text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full border border-emerald-300">
            Acreditación Requerida
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-6">
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Estudios de Grado / Licenciatura *
            </label>
            <input
              type="text"
              value={titulacion.primeraTitulacion.estudios}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  primeraTitulacion: {
                    ...titulacion.primeraTitulacion,
                    estudios: e.target.value,
                  },
                })
              }
              placeholder="Ej. Grado en Educación Primaria / Licenciatura en Filología Hispánica"
              className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Universidad 1ª Titulación *
            </label>
            <input
              type="text"
              value={titulacion.primeraTitulacion.universidad}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  primeraTitulacion: {
                    ...titulacion.primeraTitulacion,
                    universidad: e.target.value,
                  },
                })
              }
              placeholder="Ej. Universidad Complutense de Madrid"
              className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Año Finalización *
            </label>
            <input
              type="number"
              min="1970"
              max="2030"
              value={titulacion.primeraTitulacion.anioFinalizacion}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  primeraTitulacion: {
                    ...titulacion.primeraTitulacion,
                    anioFinalizacion: e.target.value,
                  },
                })
              }
              placeholder="AAAA"
              className="w-full px-4 py-3 text-sm sm:text-base font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950"
            />
          </div>
        </div>

        {/* SUBIDA DE DOCUMENTO 1ª TITULACIÓN */}
        <div className="p-3.5 rounded-2xl bg-white border-2 border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-xs sm:text-sm text-neutral-950 block font-mono">
                {titulacion.primeraTitulacion.documentoAdjunto?.archivo || 'Titulo_Oficial_1ra_Titulacion.pdf'}
              </span>
              <span className="text-[11px] text-emerald-800 font-semibold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>Documento Oficial Acreditado · {titulacion.primeraTitulacion.documentoAdjunto?.tamano || '1.8 MB'}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef1}
              onChange={(e) => handleFileUpload('primera', e)}
              accept=".pdf,.doc,.docx,image/*"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => alert(`Previsualizando ${titulacion.primeraTitulacion.documentoAdjunto?.archivo || 'Título 1ª Titulación'}...`)}
              className="p-2 text-neutral-600 hover:text-emerald-700 rounded-xl hover:bg-neutral-100 border border-neutral-200 transition-colors cursor-pointer"
              title="Ver documento"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef1.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Subir / Reemplazar Título (PDF)</span>
            </button>
          </div>
        </div>
      </div>

      {/* SECCIÓN 2: 2ª TITULACIÓN (OPCIONAL) */}
      <div className="p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200 space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-neutral-300 text-neutral-800">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-base font-black text-neutral-900">
                2ª Titulación (Opcional / Doble Grado)
              </h4>
              <p className="text-xs font-semibold text-neutral-500">
                Segunda carrera, doble grado o licenciatura complementaria.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-6">
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Estudios de Grado / Licenciatura
            </label>
            <input
              type="text"
              value={titulacion.segundaTitulacion?.estudios || ''}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  segundaTitulacion: {
                    estudios: e.target.value,
                    universidad: titulacion.segundaTitulacion?.universidad || '',
                    anioFinalizacion: titulacion.segundaTitulacion?.anioFinalizacion || '',
                    documentoAdjunto: titulacion.segundaTitulacion?.documentoAdjunto,
                  },
                })
              }
              placeholder="Ej. Grado en Matemáticas, Grado en Pedagogía..."
              className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Universidad 2ª Titulación
            </label>
            <input
              type="text"
              value={titulacion.segundaTitulacion?.universidad || ''}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  segundaTitulacion: {
                    estudios: titulacion.segundaTitulacion?.estudios || '',
                    universidad: e.target.value,
                    anioFinalizacion: titulacion.segundaTitulacion?.anioFinalizacion || '',
                    documentoAdjunto: titulacion.segundaTitulacion?.documentoAdjunto,
                  },
                })
              }
              placeholder="Universidad"
              className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Año Finalización
            </label>
            <input
              type="number"
              min="1970"
              max="2030"
              value={titulacion.segundaTitulacion?.anioFinalizacion || ''}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  segundaTitulacion: {
                    estudios: titulacion.segundaTitulacion?.estudios || '',
                    universidad: titulacion.segundaTitulacion?.universidad || '',
                    anioFinalizacion: e.target.value,
                    documentoAdjunto: titulacion.segundaTitulacion?.documentoAdjunto,
                  },
                })
              }
              placeholder="AAAA"
              className="w-full px-4 py-3 text-sm sm:text-base font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
            />
          </div>
        </div>

        {/* SUBIDA DE DOCUMENTO 2ª TITULACIÓN */}
        <div className="p-3.5 rounded-2xl bg-white border-2 border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-xs sm:text-sm text-neutral-950 block font-mono">
                {titulacion.segundaTitulacion?.documentoAdjunto?.archivo || 'Titulo_Oficial_2da_Titulacion.pdf'}
              </span>
              <span className="text-[11px] text-neutral-500 font-semibold">
                Adjunto complementario de expediente · {titulacion.segundaTitulacion?.documentoAdjunto?.tamano || '1.4 MB'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef2}
              onChange={(e) => handleFileUpload('segunda', e)}
              accept=".pdf,.doc,.docx,image/*"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef2.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Subir Documento 2ª Titulación</span>
            </button>
          </div>
        </div>
      </div>

      {/* SECCIÓN 3: ESPECIALIDADES & MÁSTER & DECA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Especialidades Magisterio */}
        <div className="p-6 rounded-3xl bg-amber-50/40 border-2 border-amber-100">
          <div className="flex items-center gap-3 pb-4 mb-4 border-b border-amber-200/60">
            <Award className="w-5 h-5 text-amber-700" />
            <h4 className="text-base font-black text-amber-950">
              Especialidades Docentes (Magisterio)
            </h4>
          </div>

          <div className="space-y-3.5">
            <label
              className="flex items-start gap-3.5 p-4 rounded-2xl border-2 border-amber-200 bg-white hover:bg-amber-50/50 cursor-pointer transition-colors shadow-2xs"
              onClick={() =>
                onChange({
                  ...titulacion,
                  especialidades: {
                    ...titulacion.especialidades,
                    infantil: !titulacion.especialidades.infantil,
                  },
                })
              }
            >
              <input
                type="checkbox"
                checked={titulacion.especialidades.infantil}
                onChange={() => {}}
                className="mt-1 rounded border-neutral-300 text-blue-600 focus:ring-blue-500 w-5 h-5 cursor-pointer"
              />
              <div>
                <span className="text-sm font-black text-neutral-950 block">
                  Especialidad Maestro/a en Educación Infantil
                </span>
                <span className="text-xs text-neutral-600 font-medium">
                  Habilita para impartir docencia en 1º y 2º ciclo de Educación Infantil (0-6 años).
                </span>
              </div>
            </label>

            <label
              className="flex items-start gap-3.5 p-4 rounded-2xl border-2 border-amber-200 bg-white hover:bg-amber-50/50 cursor-pointer transition-colors shadow-2xs"
              onClick={() =>
                onChange({
                  ...titulacion,
                  especialidades: {
                    ...titulacion.especialidades,
                    primaria: !titulacion.especialidades.primaria,
                  },
                })
              }
            >
              <input
                type="checkbox"
                checked={titulacion.especialidades.primaria}
                onChange={() => {}}
                className="mt-1 rounded border-neutral-300 text-blue-600 focus:ring-blue-500 w-5 h-5 cursor-pointer"
              />
              <div>
                <span className="text-sm font-black text-neutral-950 block">
                  Especialidad Maestro/a en Educación Primaria
                </span>
                <span className="text-xs text-neutral-600 font-medium">
                  Habilita para tutorías y materias troncales en Educación Primaria (6-12 años).
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Máster y DECA con subida de documentos */}
        <div className="p-6 rounded-3xl bg-blue-50/40 border-2 border-blue-100 space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-blue-200/60">
            <BookOpen className="w-5 h-5 text-blue-700" />
            <h4 className="text-base font-black text-blue-950">
              Máster de Profesorado y DECA
            </h4>
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-1.5">
              Estudios de Máster (Formación del Profesorado / Ed.)
            </label>
            <input
              type="text"
              value={titulacion.master.estudios}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  master: { ...titulacion.master, estudios: e.target.value },
                })
              }
              placeholder="Máster Universitario de Profesorado de ESO y Bachillerato"
              className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-1.5">
                Universidad del Máster
              </label>
              <input
                type="text"
                value={titulacion.master.universidad}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    master: { ...titulacion.master, universidad: e.target.value },
                  })
                }
                placeholder="Universidad"
                className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-1.5">
                Año Máster
              </label>
              <input
                type="number"
                value={titulacion.master.anioFinalizacion}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    master: { ...titulacion.master, anioFinalizacion: e.target.value },
                  })
                }
                placeholder="AAAA"
                className="w-full px-4 py-3 text-sm sm:text-base font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
              />
            </div>
          </div>

          {/* Subir Documento Máster */}
          <div className="p-3 rounded-xl bg-white border border-blue-200 flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-bold text-neutral-800 truncate">
              {titulacion.master.documentoAdjunto?.archivo || 'Titulo_Master_Profesorado.pdf'}
            </span>
            <input
              type="file"
              ref={fileInputRefMaster}
              onChange={(e) => handleFileUpload('master', e)}
              accept=".pdf,image/*"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRefMaster.current?.click()}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Subir Título Máster</span>
            </button>
          </div>

          {/* DECA Selector & Subida Documento DECA */}
          <div className="pt-2">
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>DECA (Declaración Eclesiástica de Competencia Académica) *</span>
              <span className="text-xs text-amber-900 font-bold bg-amber-100 px-3 py-0.5 rounded-full border border-amber-300">
                Ideario Consolación
              </span>
            </label>
            <div className="flex gap-3 mb-2">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...titulacion,
                    master: { ...titulacion.master, deca: true },
                  })
                }
                className={`flex-1 py-2.5 px-3 rounded-xl border-2 text-xs font-black transition-all flex items-center justify-center gap-2 ${
                  titulacion.master.deca
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-md'
                    : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                <FileCheck className="w-4 h-4" />
                <span>Sí, acreditada en vigor</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...titulacion,
                    master: { ...titulacion.master, deca: false },
                  })
                }
                className={`flex-1 py-2.5 px-3 rounded-xl border-2 text-xs font-bold transition-all ${
                  !titulacion.master.deca
                    ? 'bg-neutral-800 text-white border-neutral-900 shadow-sm'
                    : 'bg-white text-neutral-500 border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                No disponible / En curso
              </button>
            </div>

            {titulacion.master.deca && (
              <div className="p-3 rounded-xl bg-white border border-amber-200 flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-neutral-800 truncate">
                  {titulacion.master.decaDocumentoAdjunto?.archivo || 'Certificado_Oficial_DECA.pdf'}
                </span>
                <input
                  type="file"
                  ref={fileInputRefDeca}
                  onChange={(e) => handleFileUpload('deca', e)}
                  accept=".pdf,image/*"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRefDeca.current?.click()}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 cursor-pointer shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Subir Doc DECA</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SUBSECCIÓN: IDIOMAS Y SUBIDA DE CERTIFICADOS */}
      <div className="p-6 rounded-3xl bg-teal-50/40 border-2 border-teal-100 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-teal-200/60">
          <div className="p-2.5 rounded-2xl bg-teal-600 text-white shadow-sm shadow-teal-600/20">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-base font-black text-teal-950">
              Subsección: Idiomas y Acreditaciones Lingüísticas
            </h4>
            <p className="text-xs font-semibold text-teal-800">
              Marco Común Europeo de Referencia (MCER) y capacitaciones bilingües oficiales.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Nivel Inglés */}
          <div>
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Nivel de Inglés (acreditado) *
            </label>
            <select
              value={titulacion.idiomas.ingles}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  idiomas: { ...titulacion.idiomas, ingles: e.target.value },
                })
              }
              className="w-full px-4 py-3 text-sm sm:text-base font-black rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-teal-600 bg-white text-neutral-950"
            >
              {languageLevels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          {/* Nivel Francés */}
          <div>
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Nivel de Francés (acreditado)
            </label>
            <select
              value={titulacion.idiomas.frances}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  idiomas: { ...titulacion.idiomas, frances: e.target.value },
                })
              }
              className="w-full px-4 py-3 text-sm sm:text-base font-black rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-teal-600 bg-white text-neutral-950"
            >
              {languageLevels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          {/* Nivel Catalán */}
          <div>
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Nivel de Catalán (acreditado)
            </label>
            <select
              value={titulacion.idiomas.catalan}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  idiomas: { ...titulacion.idiomas, catalan: e.target.value },
                })
              }
              className="w-full px-4 py-3 text-sm sm:text-base font-black rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-teal-600 bg-white text-neutral-950"
            >
              {regionalLevels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          {/* Nivel Valenciano */}
          <div>
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Nivel de Valenciano (acreditado)
            </label>
            <select
              value={titulacion.idiomas.valenciano}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  idiomas: { ...titulacion.idiomas, valenciano: e.target.value },
                })
              }
              className="w-full px-4 py-3 text-sm sm:text-base font-black rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-teal-600 bg-white text-neutral-950"
            >
              {regionalLevels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Certificación del Inglés & Subida de Certificado */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-3 border-t border-teal-200/60">
          <div className="md:col-span-7">
            <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
              Certificación del Inglés (Entidad que acredita el título) *
            </label>
            <input
              type="text"
              value={titulacion.idiomas.certificacionIngles}
              onChange={(e) =>
                onChange({
                  ...titulacion,
                  idiomas: { ...titulacion.idiomas, certificacionIngles: e.target.value },
                })
              }
              placeholder="Ej. Cambridge Assessment English (C1 Advanced), Trinity ISE III, EOI..."
              className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-teal-600 bg-white text-neutral-950"
            />
          </div>

          <div className="md:col-span-5 flex flex-col justify-end">
            <div className="p-3 rounded-2xl bg-white border-2 border-teal-200 flex items-center justify-between gap-2 shadow-2xs">
              <span className="font-mono text-xs font-bold text-neutral-800 truncate">
                {titulacion.idiomas.certificacionInglesDoc?.archivo || 'Certificado_Ingles_C1.pdf'}
              </span>
              <input
                type="file"
                ref={fileInputRefIngles}
                onChange={(e) => handleFileUpload('ingles', e)}
                accept=".pdf,image/*"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRefIngles.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Subir Doc Idioma</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
