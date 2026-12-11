/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import {
  GraduationCap,
  Award,
  Globe,
  BookOpen,
  CheckCircle2,
  Upload,
  FileText,
  Eye,
  ExternalLink,
  FolderOpen,
  Plus,
  Check,
  Edit3,
  Save
} from 'lucide-react';
import { TitulacionInfo, CandidateDetailed, Candidate, DocumentUpload } from '../../types';
import { healBrokenSpanishText } from '../../services/canonicalCandidates';
import { extractTextFromFile } from '../../utils/documentTextExtractor';

interface TabTitulacionProps {
  titulacion: TitulacionInfo;
  onChange: (updated: TitulacionInfo) => void;
  candidateDetailed?: CandidateDetailed;
  candidateSummary?: Candidate;
  onSave?: () => void;
}

export const TabTitulacion: React.FC<TabTitulacionProps> = ({
  titulacion,
  onChange,
  candidateDetailed,
  candidateSummary,
  onSave,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmedNotice, setConfirmedNotice] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    fileName: string;
    type: string;
    url?: string;
  } | null>(null);

  const fileInputRef1 = useRef<HTMLInputElement>(null);
  const fileInputRefMaster = useRef<HTMLInputElement>(null);
  const fileInputRefDeca = useRef<HTMLInputElement>(null);
  const fileInputRefIngles = useRef<HTMLInputElement>(null);
  const fileInputRefExtra = useRef<HTMLInputElement>(null);

  const languageLevels = ['Sin acreditar', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const regionalLevels = ['Sin acreditar', 'B1', 'B2', 'C1', 'C2'];

  const latestTitulacionRef = useRef(titulacion);
  latestTitulacionRef.current = titulacion;

  const applyDocToTitulacion = (
    base: TitulacionInfo,
    field: 'primera' | 'segunda' | 'master' | 'deca' | 'ingles' | 'capacitacion',
    docObj: DocumentUpload
  ): TitulacionInfo => {
    if (field === 'primera') {
      return {
        ...base,
        primeraTitulacion: { ...base.primeraTitulacion, documentoAdjunto: docObj },
      };
    }
    if (field === 'segunda' && base.segundaTitulacion) {
      return {
        ...base,
        segundaTitulacion: { ...base.segundaTitulacion, documentoAdjunto: docObj },
      };
    }
    if (field === 'master') {
      return {
        ...base,
        master: { ...base.master, documentoAdjunto: docObj },
      };
    }
    if (field === 'deca') {
      return {
        ...base,
        master: { ...base.master, decaDocumentoAdjunto: docObj },
      };
    }
    if (field === 'ingles') {
      return {
        ...base,
        idiomas: { ...base.idiomas, certificacionInglesDoc: docObj },
      };
    }
    if (field === 'capacitacion') {
      return {
        ...base,
        idiomas: { ...base.idiomas, capacitacionDoc: docObj },
      };
    }
    return base;
  };

  const handleFileUpload = async (
    field: 'primera' | 'segunda' | 'master' | 'deca' | 'ingles' | 'capacitacion',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const baseDoc: DocumentUpload = {
      estado: 'Subido',
      archivo: file.name,
      tamano: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      fechaEmision: new Date().toLocaleDateString('es-ES'),
    };

    onChange(applyDocToTitulacion(latestTitulacionRef.current, field, baseDoc));

    const extracted = await extractTextFromFile(file);
    if (extracted) {
      onChange(
        applyDocToTitulacion(latestTitulacionRef.current, field, {
          ...baseDoc,
          textoExtraido: extracted,
        })
      );
      setConfirmedNotice(
        `Documento "${file.name}" indexado para búsqueda por palabras (${extracted.length.toLocaleString('es-ES')} caracteres).`
      );
      setTimeout(() => setConfirmedNotice(null), 4500);
    }
  };

  const handleOpenGoogleDrive = () => {
    const url =
      candidateDetailed?.driveFolderUrl ||
      'https://drive.google.com/drive/folders/12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y';
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const candName = healBrokenSpanishText(
    candidateSummary?.name ||
      `${candidateDetailed?.personal?.nombre || ''} ${candidateDetailed?.personal?.apellidos || ''}`.trim() ||
      'Aspirante'
  );
  const cleanTit1 = healBrokenSpanishText(
    titulacion.primeraTitulacion?.estudios || 'Grado Universitario'
  );
  const cleanUniv1 = healBrokenSpanishText(
    titulacion.primeraTitulacion?.universidad || 'Universidad no especificada'
  );
  const cleanTit2 = healBrokenSpanishText(titulacion.segundaTitulacion?.estudios || '');
  const cleanUniv2 = healBrokenSpanishText(titulacion.segundaTitulacion?.universidad || '');
  const cleanMaster = healBrokenSpanishText(titulacion.master?.estudios || '');
  const cleanUnivMaster = healBrokenSpanishText(titulacion.master?.universidad || '');
  const cleanCertIngles = healBrokenSpanishText(titulacion.idiomas?.certificacionIngles || '');
  const hasDeca = Boolean(titulacion.master?.deca);

  const driveUrl = candidateDetailed?.driveFolderUrl || '';
  const hasDriveLink = Boolean(driveUrl && driveUrl.includes('drive.google.com'));

  const cvFileName =
    candidateDetailed?.personal?.cvArchivo ||
    candidateDetailed?.postulaA?.cvNombreArchivo ||
    `CV_${candName.replace(/\s+/g, '_')}.pdf`;

  const documentsList = [
    {
      key: 'cv',
      badge: 'Currículum Vitae',
      badgeColor: 'text-brand-700 bg-brand-50 border-brand-200',
      title: cvFileName,
      subtitle: 'Documento principal aportado en la inscripción',
      status: hasDriveLink ? 'Enlazado en Drive' : 'Registrado',
      onView: () =>
        setPreviewDoc({
          title: 'Currículum Vitae Principal',
          fileName: cvFileName,
          type: 'CV Oficial en PDF',
          url: driveUrl || undefined,
        }),
      onUpload: undefined as (() => void) | undefined,
    },
    {
      key: 'primera',
      badge: '1ª Titulación',
      badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      title: titulacion.primeraTitulacion.documentoAdjunto?.archivo || cleanTit1,
      subtitle: `${cleanUniv1}${titulacion.primeraTitulacion.anioFinalizacion ? ` · ${titulacion.primeraTitulacion.anioFinalizacion}` : ''}`,
      status: titulacion.primeraTitulacion.documentoAdjunto ? 'Subido' : 'Declarado',
      onView: () =>
        setPreviewDoc({
          title: 'Título 1ª Titulación',
          fileName:
            titulacion.primeraTitulacion.documentoAdjunto?.archivo ||
            `Titulo_${cleanTit1.replace(/\s+/g, '_')}.pdf`,
          type: 'Título Oficial Universitario',
        }),
      onUpload: () => fileInputRef1.current?.click(),
    },
    {
      key: 'master',
      badge: 'Máster Profesorado',
      badgeColor: 'text-indigo-700 bg-indigo-50 border-indigo-200',
      title:
        titulacion.master.documentoAdjunto?.archivo ||
        cleanMaster ||
        'Sin máster registrado',
      subtitle: cleanUnivMaster || 'Habilitación Secundaria, Bachillerato y FP',
      status: titulacion.master.documentoAdjunto
        ? 'Subido'
        : cleanMaster
          ? 'Declarado'
          : 'No aportado',
      onView: () =>
        setPreviewDoc({
          title: 'Título de Máster Universitario',
          fileName:
            titulacion.master.documentoAdjunto?.archivo || 'Titulo_Master_Profesorado.pdf',
          type: 'Diploma de Máster Oficial',
        }),
      onUpload: () => fileInputRefMaster.current?.click(),
    },
    {
      key: 'deca',
      badge: 'Certificado DECA',
      badgeColor: 'text-amber-800 bg-amber-50 border-amber-200',
      title:
        titulacion.master.decaDocumentoAdjunto?.archivo ||
        (hasDeca ? 'Certificado DECA acreditado' : 'Sin acreditación DECA'),
      subtitle: hasDeca
        ? 'Declaración Eclesiástica de Competencia Académica'
        : 'Opcional según etapa y asignatura',
      status: titulacion.master.decaDocumentoAdjunto
        ? 'Subido'
        : hasDeca
          ? 'Acreditada'
          : 'No aportada',
      onView: () =>
        setPreviewDoc({
          title: 'Certificado DECA',
          fileName:
            titulacion.master.decaDocumentoAdjunto?.archivo ||
            'Certificado_Oficial_DECA.pdf',
          type: 'Declaración Eclesiástica',
        }),
      onUpload: () => fileInputRefDeca.current?.click(),
    },
    {
      key: 'ingles',
      badge: `Idiomas (${titulacion.idiomas.ingles || 'Sin acreditar'})`,
      badgeColor: 'text-teal-700 bg-teal-50 border-teal-200',
      title:
        titulacion.idiomas.certificacionInglesDoc?.archivo ||
        cleanCertIngles ||
        `Acreditación de Inglés (${titulacion.idiomas.ingles || 'Pendiente'})`,
      subtitle: 'Certificado oficial MCER',
      status: titulacion.idiomas.certificacionInglesDoc
        ? 'Subido'
        : titulacion.idiomas.ingles && titulacion.idiomas.ingles !== 'Sin acreditar'
          ? 'Declarado'
          : 'Pendiente',
      onView: () =>
        setPreviewDoc({
          title: 'Certificación de Idioma',
          fileName:
            titulacion.idiomas.certificacionInglesDoc?.archivo ||
            `Certificado_Ingles_${titulacion.idiomas.ingles || 'B2'}.pdf`,
          type: 'Acreditación Oficial de Idiomas',
        }),
      onUpload: () => fileInputRefIngles.current?.click(),
    },
  ];

  return (
    <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-6 sm:p-8 space-y-8">
      {/* Hidden file inputs */}
      <input
        type="file"
        ref={fileInputRef1}
        onChange={(e) => handleFileUpload('primera', e)}
        accept=".pdf,.doc,.docx,image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={fileInputRefMaster}
        onChange={(e) => handleFileUpload('master', e)}
        accept=".pdf,image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={fileInputRefDeca}
        onChange={(e) => handleFileUpload('deca', e)}
        accept=".pdf,image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={fileInputRefIngles}
        onChange={(e) => handleFileUpload('ingles', e)}
        accept=".pdf,image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={fileInputRefExtra}
        onChange={(e) => handleFileUpload('capacitacion', e)}
        accept=".pdf,.doc,.docx,image/*"
        className="hidden"
      />

      {/* 1. CABECERA LIMPIA */}
      <div className="pb-5 border-b border-neutral-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-emerald-700">
            Paso 2 de 5 · Titulación, formación e idiomas
          </span>
          <h3 className="text-xl font-bold text-neutral-950 mt-0.5">
            Currículum académico de {candName}
          </h3>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
            Vista clara de estudios, especialidades, idiomas, DECA y documentos enviados en el formulario.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasDriveLink && (
            <button
              type="button"
              onClick={handleOpenGoogleDrive}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FolderOpen className="w-4 h-4 text-sky-600" />
              <span>Abrir carpeta Drive</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}

          {isEditing && onSave && (
            <button
              type="button"
              onClick={() => {
                onSave();
                setIsEditing(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>Guardar cambios</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsEditing(!isEditing)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
              isEditing
                ? 'bg-neutral-900 text-white border-neutral-900'
                : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-800 border-neutral-200'
            }`}
          >
            <Edit3 className="w-4 h-4" />
            <span>{isEditing ? 'Finalizar edición' : 'Editar titulación'}</span>
          </button>
        </div>
      </div>

      {/* 2. RESUMEN DE UN VISTAZO (4 DATOS CLAVE) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-6 border-b border-neutral-100">
        <div className="p-4 rounded-xl bg-neutral-50/80 border border-neutral-200/80">
          <span className="text-xs font-medium text-neutral-500 block">1ª Titulación</span>
          <p className="font-semibold text-sm text-neutral-950 truncate mt-1" title={cleanTit1}>
            {cleanTit1}
          </p>
          <span className="text-xs text-neutral-500 tabular-nums mt-0.5 block">
            {titulacion.primeraTitulacion.anioFinalizacion
              ? `Año ${titulacion.primeraTitulacion.anioFinalizacion}`
              : 'Titulación principal'}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-neutral-50/80 border border-neutral-200/80">
          <span className="text-xs font-medium text-neutral-500 block">Máster / Posgrado</span>
          <p
            className="font-semibold text-sm text-neutral-950 truncate mt-1"
            title={cleanMaster || 'No especificado'}
          >
            {cleanMaster || 'No especificado'}
          </p>
          <span className="text-xs text-neutral-500 tabular-nums mt-0.5 block">
            {cleanMaster
              ? titulacion.master.anioFinalizacion
                ? `Año ${titulacion.master.anioFinalizacion}`
                : 'Registrado'
              : 'Sin posgrado indicado'}
          </span>
        </div>

        <div
          className={`p-4 rounded-xl border ${
            hasDeca
              ? 'bg-emerald-50/60 border-emerald-200'
              : 'bg-neutral-50/80 border-neutral-200/80'
          }`}
        >
          <span className="text-xs font-medium text-neutral-500 block">Acreditación DECA</span>
          <p
            className={`font-semibold text-sm mt-1 ${
              hasDeca ? 'text-emerald-900' : 'text-neutral-700'
            }`}
          >
            {hasDeca ? 'Sí, acreditada' : 'No aportada'}
          </p>
          <span className="text-xs text-neutral-500 mt-0.5 block">
            Enseñanza de Religión
          </span>
        </div>

        <div className="p-4 rounded-xl bg-neutral-50/80 border border-neutral-200/80">
          <span className="text-xs font-medium text-neutral-500 block">Idiomas acreditados</span>
          <p className="font-semibold text-sm text-neutral-950 mt-1">
            Inglés: {titulacion.idiomas.ingles || 'Sin acreditar'}
            {titulacion.idiomas.valenciano &&
            titulacion.idiomas.valenciano !== 'Sin acreditar'
              ? ` · Val: ${titulacion.idiomas.valenciano}`
              : ''}
          </p>
          <span className="text-xs text-neutral-500 truncate mt-0.5 block">
            {cleanCertIngles || 'Marco común europeo (MCER)'}
          </span>
        </div>
      </div>

      {/* 3. FORMACIÓN ACADÉMICA (2 COLUMNAS LIMPIAS) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pb-6 border-b border-neutral-100">
        {/* Columna izquierda: 1ª Titulación y Especialidades Magisterio */}
        <div className="space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-base font-bold text-neutral-950">
                1ª Titulación universitaria
              </h4>
              <p className="text-xs text-neutral-500">
                Estudios principales que habilitan para la docencia.
              </p>
            </div>
          </div>

          {isEditing ? (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Estudios de Grado / Licenciatura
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
                  className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-emerald-600 bg-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Universidad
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
                    className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-emerald-600 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Año
                  </label>
                  <input
                    type="number"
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
                    className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-emerald-600 bg-white tabular-nums"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
              <p className="text-sm font-bold text-neutral-950">{cleanTit1}</p>
              <p className="text-xs text-neutral-600">
                {cleanUniv1}
                {titulacion.primeraTitulacion.anioFinalizacion
                  ? ` · Finalización ${titulacion.primeraTitulacion.anioFinalizacion}`
                  : ''}
              </p>
            </div>
          )}

          {/* Especialidades Magisterio */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-neutral-700 block">
              Especialidades de Magisterio
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...titulacion,
                    especialidades: {
                      ...titulacion.especialidades,
                      infantil: !titulacion.especialidades.infantil,
                    },
                  })
                }
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                  titulacion.especialidades.infantil
                    ? 'bg-brand-50 border-brand-400 text-brand-900'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                    titulacion.especialidades.infantil
                      ? 'bg-brand-600 border-brand-600 text-white'
                      : 'border-neutral-300 bg-white'
                  }`}
                >
                  {titulacion.especialidades.infantil && <Check className="w-3 h-3" />}
                </span>
                <span>Educación Infantil (0-6)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...titulacion,
                    especialidades: {
                      ...titulacion.especialidades,
                      primaria: !titulacion.especialidades.primaria,
                    },
                  })
                }
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                  titulacion.especialidades.primaria
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                    titulacion.especialidades.primaria
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-neutral-300 bg-white'
                  }`}
                >
                  {titulacion.especialidades.primaria && <Check className="w-3 h-3" />}
                </span>
                <span>Educación Primaria (6-12)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Columna derecha: Máster y 2ª Titulación */}
        <div className="space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 border border-brand-200 flex items-center justify-center text-brand-700 shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-base font-bold text-neutral-950">
                Máster de Profesorado y 2ª titulación
              </h4>
              <p className="text-xs text-neutral-500">
                Habilitación para Secundaria, Bachillerato, FP o doble titulación.
              </p>
            </div>
          </div>

          {isEditing ? (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Estudios de Máster / Posgrado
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
                  placeholder="Ej. Máster en Formación del Profesorado"
                  className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-brand-600 bg-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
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
                    className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-brand-600 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Año
                  </label>
                  <input
                    type="number"
                    value={titulacion.master.anioFinalizacion}
                    onChange={(e) =>
                      onChange({
                        ...titulacion,
                        master: {
                          ...titulacion.master,
                          anioFinalizacion: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-brand-600 bg-white tabular-nums"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-100">
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  2ª Titulación universitaria (opcional)
                </label>
                <input
                  type="text"
                  value={titulacion.segundaTitulacion?.estudios || ''}
                  onChange={(e) =>
                    onChange({
                      ...titulacion,
                      segundaTitulacion: {
                        universidad: titulacion.segundaTitulacion?.universidad || '',
                        anioFinalizacion:
                          titulacion.segundaTitulacion?.anioFinalizacion || '',
                        ...titulacion.segundaTitulacion,
                        estudios: e.target.value,
                      },
                    })
                  }
                  placeholder="Indica segunda carrera si aplica..."
                  className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-brand-600 bg-white"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
                <span className="text-xs font-medium text-neutral-500 block">
                  Máster oficial
                </span>
                <p className="text-sm font-bold text-neutral-950">
                  {cleanMaster || 'Sin máster de profesorado registrado'}
                </p>
                {(cleanUnivMaster || titulacion.master.anioFinalizacion) && (
                  <p className="text-xs text-neutral-600">
                    {cleanUnivMaster || 'Universidad'}
                    {titulacion.master.anioFinalizacion
                      ? ` · Año ${titulacion.master.anioFinalizacion}`
                      : ''}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
                <span className="text-xs font-medium text-neutral-500 block">
                  2ª Titulación (opcional)
                </span>
                {cleanTit2 ? (
                  <>
                    <p className="text-sm font-bold text-neutral-950">{cleanTit2}</p>
                    <p className="text-xs text-neutral-600">
                      {cleanUniv2 || 'Universidad'}
                      {titulacion.segundaTitulacion?.anioFinalizacion
                        ? ` · Año ${titulacion.segundaTitulacion.anioFinalizacion}`
                        : ''}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-neutral-500">
                    No indicó una segunda titulación universitaria.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. ACREDITACIÓN DECA E IDIOMAS (MCER) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-6 border-b border-neutral-100">
        {/* DECA (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-base font-bold text-neutral-950">Acreditación DECA</h4>
              <p className="text-xs text-neutral-500">Habilitación para Religión Católica.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...titulacion,
                  master: { ...titulacion.master, deca: true },
                })
              }
              className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                hasDeca
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>Sí, acreditada</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onChange({
                  ...titulacion,
                  master: { ...titulacion.master, deca: false },
                })
              }
              className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all inline-flex items-center justify-center cursor-pointer ${
                !hasDeca
                  ? 'bg-neutral-800 text-white border-neutral-800 shadow-2xs'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              <span>No aportada</span>
            </button>
          </div>
        </div>

        {/* IDIOMAS (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-base font-bold text-neutral-950">
                Idiomas acreditados (MCER)
              </h4>
              <p className="text-xs text-neutral-500">
                Niveles certificados oficialmente en el currículum del aspirante.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Inglés
              </label>
              <select
                value={titulacion.idiomas.ingles}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    idiomas: { ...titulacion.idiomas, ingles: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-semibold bg-white focus:outline-none focus:border-teal-600 text-neutral-900 cursor-pointer"
              >
                {languageLevels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Valenciano
              </label>
              <select
                value={titulacion.idiomas.valenciano}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    idiomas: { ...titulacion.idiomas, valenciano: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-semibold bg-white focus:outline-none focus:border-teal-600 text-neutral-900 cursor-pointer"
              >
                {regionalLevels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Catalán
              </label>
              <select
                value={titulacion.idiomas.catalan}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    idiomas: { ...titulacion.idiomas, catalan: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-semibold bg-white focus:outline-none focus:border-teal-600 text-neutral-900 cursor-pointer"
              >
                {regionalLevels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Francés
              </label>
              <select
                value={titulacion.idiomas.frances}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    idiomas: { ...titulacion.idiomas, frances: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-semibold bg-white focus:outline-none focus:border-teal-600 text-neutral-900 cursor-pointer"
              >
                {languageLevels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-7">
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Entidad certificadora de inglés
              </label>
              <input
                type="text"
                value={titulacion.idiomas.certificacionIngles}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    idiomas: {
                      ...titulacion.idiomas,
                      certificacionIngles: e.target.value,
                    },
                  })
                }
                placeholder="Ej. Cambridge C1, Trinity, Escuela Oficial de Idiomas..."
                className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-teal-600 bg-white"
              />
            </div>

            <div className="sm:col-span-5">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...titulacion,
                    idiomas: {
                      ...titulacion.idiomas,
                      certificadoCapacitacion: !titulacion.idiomas.certificadoCapacitacion,
                    },
                  })
                }
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  titulacion.idiomas.certificadoCapacitacion
                    ? 'bg-teal-50 border-teal-400 text-teal-900'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                    titulacion.idiomas.certificadoCapacitacion
                      ? 'bg-teal-600 border-teal-600 text-white'
                      : 'border-neutral-300 bg-white'
                  }`}
                >
                  {titulacion.idiomas.certificadoCapacitacion && (
                    <Check className="w-3 h-3" />
                  )}
                </span>
                <span>Capacitación para enseñanza en lenguas</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 5. ARCHIVOS Y DOCUMENTACIÓN ENVIADA (GOOGLE FORMS) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-base font-bold text-neutral-950">
              Archivos y justificantes enviados por el candidato
            </h4>
            <p className="text-xs text-neutral-500">
              Currículum Vitae y acreditaciones académicas recibidas desde Google Forms o subidas manualmente.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fileInputRefExtra.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Adjuntar documento extra</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {documentsList.map((doc) => (
            <div
              key={doc.key}
              className="p-4 rounded-xl bg-neutral-50/70 border border-neutral-200 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${doc.badgeColor}`}
                  >
                    {doc.badge}
                  </span>
                  <span className="text-xs font-medium text-neutral-500 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{doc.status}</span>
                  </span>
                </div>
                <p className="font-semibold text-sm text-neutral-950 truncate" title={doc.title}>
                  {doc.title}
                </p>
                <p className="text-xs text-neutral-500 truncate mt-0.5">{doc.subtitle}</p>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-neutral-200/70">
                <button
                  type="button"
                  onClick={doc.onView}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-xs font-semibold text-neutral-800 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-brand-600" />
                  <span>Ver ficha</span>
                </button>

                {doc.onUpload && (
                  <button
                    type="button"
                    onClick={doc.onUpload}
                    className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-600 hover:text-neutral-900 transition-colors cursor-pointer"
                    title="Subir o reemplazar archivo"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {titulacion.idiomas.capacitacionDoc?.archivo && (
          <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-teal-900">
              Documento adicional adjunto: {titulacion.idiomas.capacitacionDoc.archivo}
            </span>
            <span className="text-teal-700 font-medium">
              {titulacion.idiomas.capacitacionDoc.fechaEmision}
            </span>
          </div>
        )}

        {confirmedNotice && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
            {confirmedNotice}
          </div>
        )}
      </div>

      {/* MODAL DE PREVISUALIZACIÓN DE ARCHIVO */}
      {previewDoc && (
        <div className="fixed inset-0 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-neutral-200">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-xl bg-brand-50 text-brand-700 shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-base text-neutral-950 truncate">
                    {previewDoc.title}
                  </h4>
                  <p className="text-xs text-neutral-500 font-mono truncate">
                    {previewDoc.fileName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-2 py-1 text-neutral-400 hover:text-neutral-700 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1.5">
              <span className="text-xs font-semibold text-neutral-500 block">
                Información del expediente
              </span>
              <p className="text-sm font-bold text-neutral-900">
                Aspirante: <span className="text-brand-700">{candName}</span>
              </p>
              <p className="text-xs text-neutral-600">
                Tipo: {previewDoc.type}
              </p>
              {previewDoc.url && (
                <p className="text-xs font-mono text-neutral-500 truncate pt-1">
                  {previewDoc.url}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                Cerrar
              </button>
              {previewDoc.url ? (
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Abrir en Google Drive</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedNotice(
                      `Acreditación verificada para "${previewDoc.fileName}".`
                    );
                    setTimeout(() => setConfirmedNotice(null), 4000);
                    setPreviewDoc(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Confirmar acreditación
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
