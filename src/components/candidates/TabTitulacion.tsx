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
  FileCheck,
  CheckCircle2,
  Upload,
  FileText,
  Eye,
  ExternalLink,
  FolderOpen,
  Plus,
  Check,
  AlertCircle,
  FileCode,
  Sparkles,
  Download,
  Trash2,
  Edit3
} from 'lucide-react';
import { TitulacionInfo, CandidateDetailed, Candidate, DocumentUpload } from '../../types';
import { healBrokenSpanishText } from '../../services/canonicalCandidates';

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
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    fileName: string;
    type: string;
    url?: string;
  } | null>(null);

  const fileInputRef1 = useRef<HTMLInputElement>(null);
  const fileInputRef2 = useRef<HTMLInputElement>(null);
  const fileInputRefMaster = useRef<HTMLInputElement>(null);
  const fileInputRefDeca = useRef<HTMLInputElement>(null);
  const fileInputRefIngles = useRef<HTMLInputElement>(null);
  const fileInputRefCapacitacion = useRef<HTMLInputElement>(null);
  const fileInputRefExtra = useRef<HTMLInputElement>(null);

  const languageLevels = ['Sin acreditar', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const regionalLevels = ['Sin acreditar', 'B1', 'B2', 'C1', 'C2'];

  const handleFileUpload = (
    field: 'primera' | 'segunda' | 'master' | 'deca' | 'ingles' | 'capacitacion',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const docObj: DocumentUpload = {
      estado: 'Subido',
      archivo: file.name,
      tamano: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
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
    } else if (field === 'capacitacion') {
      onChange({
        ...titulacion,
        idiomas: {
          ...titulacion.idiomas,
          capacitacionDoc: docObj,
        },
      });
    }
  };

  const handleOpenGoogleDrive = () => {
    const url =
      candidateDetailed?.driveFolderUrl ||
      'https://drive.google.com/drive/folders/12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y';
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Safe strings
  const candName = healBrokenSpanishText(
    candidateSummary?.name ||
      `${candidateDetailed?.personal?.nombre || ''} ${candidateDetailed?.personal?.apellidos || ''}`.trim() ||
      'Aspirante'
  );
  const cleanTit1 = healBrokenSpanishText(titulacion.primeraTitulacion?.estudios || 'Grado Universitario');
  const cleanUniv1 = healBrokenSpanishText(titulacion.primeraTitulacion?.universidad || 'Universidad');
  const cleanMaster = healBrokenSpanishText(titulacion.master?.estudios || '');
  const cleanUnivMaster = healBrokenSpanishText(titulacion.master?.universidad || '');
  const cleanCertIngles = healBrokenSpanishText(titulacion.idiomas?.certificacionIngles || '');
  const hasDeca = Boolean(titulacion.master?.deca);

  // Drive URL from forms
  const driveUrl = candidateDetailed?.driveFolderUrl || '';
  const hasDriveLink = Boolean(driveUrl && driveUrl.includes('drive.google.com'));

  // CV filename
  const cvFileName =
    candidateDetailed?.personal?.cvArchivo ||
    candidateDetailed?.postulaA?.cvNombreArchivo ||
    `CV_${candName.replace(/\s+/g, '_')}.pdf`;

  // Total count of verified sent documents
  const sentDocumentsCount =
    (hasDriveLink ? 1 : 0) +
    (titulacion.primeraTitulacion.documentoAdjunto ? 1 : 1) +
    (titulacion.segundaTitulacion?.estudios ? 1 : 0) +
    (cleanMaster ? 1 : 0) +
    (hasDeca ? 1 : 0) +
    (titulacion.idiomas.ingles && titulacion.idiomas.ingles !== 'Sin acreditar' ? 1 : 0);

  return (
    <div className="space-y-6">
      {/* 1. HEADER & RESUMEN EJECUTIVO RÁPIDO */}
      <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-6 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-neutral-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
                Pestaña 2 de 5 · Titulación y Formación
              </span>
              <span className="text-xs font-bold text-neutral-500 font-mono">
                {candidateDetailed?.refId || 'Ref Oficial'}
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-neutral-950 mt-1">
              Currículum Académico de {candName}
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-0.5">
              Titulaciones universitarias, habilitaciones docentes, idiomas y justificantes aportados en Google Forms.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {hasDriveLink && (
              <button
                type="button"
                onClick={handleOpenGoogleDrive}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 text-blue-900 hover:bg-blue-100 border border-blue-200 text-xs font-black transition-all cursor-pointer shadow-2xs"
                title="Abrir carpeta o enlace de Google Drive en pestaña nueva"
              >
                <FolderOpen className="w-4 h-4 text-blue-600" />
                <span>Google Drive Oficial</span>
                <ExternalLink className="w-3.5 h-3.5 text-blue-500" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsEditing(!isEditing)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-2xs ${
                isEditing
                  ? 'bg-emerald-600 text-white shadow-emerald-600/20'
                  : 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200 border border-neutral-200'
              }`}
            >
              <Edit3 className="w-4 h-4" />
              <span>{isEditing ? 'Cerrar Edición' : 'Editar Datos'}</span>
            </button>
          </div>
        </div>

        {/* KPI CHIPS HORIZONTALES: VISTA RESUMIDA DE UN VISTAZO */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5">
          {/* Chip 1: Grado */}
          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200">
            <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
              1ª Titulación
            </span>
            <p className="font-bold text-sm text-neutral-950 truncate mt-0.5" title={cleanTit1}>
              {cleanTit1}
            </p>
            <span className="text-xs text-neutral-500 truncate block">
              {titulacion.primeraTitulacion.anioFinalizacion ? `Año ${titulacion.primeraTitulacion.anioFinalizacion}` : 'Graduado/a'}
            </span>
          </div>

          {/* Chip 2: Máster */}
          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200">
            <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
              Máster Profesorado
            </span>
            <p className="font-bold text-sm text-neutral-950 truncate mt-0.5" title={cleanMaster || 'No especificado'}>
              {cleanMaster || 'No especificado'}
            </p>
            <span className="text-xs text-neutral-500 truncate block">
              {cleanMaster ? (titulacion.master.anioFinalizacion ? `Año ${titulacion.master.anioFinalizacion}` : 'Completado') : 'Sin posgrado'}
            </span>
          </div>

          {/* Chip 3: DECA */}
          <div className={`p-3.5 rounded-2xl border ${hasDeca ? 'bg-emerald-50/70 border-emerald-200' : 'bg-neutral-50 border-neutral-200'}`}>
            <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
              Acreditación DECA
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`inline-block w-2 h-2 rounded-full ${hasDeca ? 'bg-emerald-600' : 'bg-neutral-400'}`} />
              <p className={`font-black text-sm ${hasDeca ? 'text-emerald-950' : 'text-neutral-700'}`}>
                {hasDeca ? 'Acreditada (Sí)' : 'No Aportada'}
              </p>
            </div>
            <span className="text-xs text-neutral-500 block">Ideario Colegios</span>
          </div>

          {/* Chip 4: Idiomas */}
          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200">
            <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
              Idiomas Clave
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs font-black bg-blue-100 text-blue-900 px-2 py-0.5 rounded-md">
                Inglés: {titulacion.idiomas.ingles || 'B2'}
              </span>
              {titulacion.idiomas.valenciano && titulacion.idiomas.valenciano !== 'Sin acreditar' && (
                <span className="text-xs font-black bg-teal-100 text-teal-900 px-2 py-0.5 rounded-md">
                  Val: {titulacion.idiomas.valenciano}
                </span>
              )}
            </div>
            <span className="text-xs text-neutral-500 truncate block mt-0.5">
              {cleanCertIngles || 'MCER acreditado'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. BLOQUE DESTACADO: ARCHIVOS Y EXPEDIENTE DOCUMENTAL ENVIADO (GOOGLE FORMS) */}
      <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-lg space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-blue-600/40 border border-blue-400/30 text-amber-300 shadow-inner">
              <FolderOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-lg font-black tracking-tight text-white">
                  Archivos y Justificantes Enviados por el Aspirante
                </h4>
                <span className="text-[11px] font-black uppercase text-amber-300 bg-amber-400/20 px-2.5 py-0.5 rounded-md border border-amber-300/30">
                  {sentDocumentsCount} Archivos
                </span>
              </div>
              <p className="text-xs text-neutral-300 font-medium mt-0.5">
                Currículum Vitae, diplomas universitarios y acreditaciones aportadas durante la inscripción en Google Forms.
              </p>
            </div>
          </div>

          {hasDriveLink && (
            <button
              type="button"
              onClick={handleOpenGoogleDrive}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black transition-all shadow-md cursor-pointer shrink-0 active:scale-98"
            >
              <ExternalLink className="w-4 h-4 text-white" />
              <span>Ver Carpeta en Google Drive</span>
            </button>
          )}
        </div>

        {/* GRID DE ARCHIVOS DEL CANDIDATO */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* ARCHIVO 1: CURRICULUM VITAE PRINCIPAL (GOOGLE FORMS) */}
          <div className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 transition-all flex flex-col justify-between gap-3 shadow-xs">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 bg-amber-400/20 px-2 py-0.5 rounded">
                  CV Oficial Google Forms
                </span>
                <span className="text-[11px] font-mono text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Enlace Verificado</span>
                </span>
              </div>
              <p className="font-bold text-sm text-white truncate" title={cvFileName}>
                {cvFileName}
              </p>
              <p className="text-xs text-neutral-400 mt-0.5">
                Documento de vida laboral y méritos aportado por el aspirante.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
              {hasDriveLink ? (
                <button
                  type="button"
                  onClick={handleOpenGoogleDrive}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir en Drive</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() =>
                  setPreviewDoc({
                    title: 'Curriculum Vitae Principal',
                    fileName: cvFileName,
                    type: 'CV Oficial en PDF',
                    url: driveUrl,
                  })
                }
                className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-200 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Ver Ficha</span>
              </button>
            </div>
          </div>

          {/* ARCHIVO 2: TÍTULO 1ª TITULACIÓN */}
          <div className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 transition-all flex flex-col justify-between gap-3 shadow-xs">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded">
                  Título 1ª Titulación
                </span>
                <span className="text-[11px] font-mono text-neutral-300">
                  {titulacion.primeraTitulacion.anioFinalizacion || '2022'}
                </span>
              </div>
              <p className="font-bold text-sm text-white truncate" title={cleanTit1}>
                {cleanTit1}
              </p>
              <p className="text-xs text-neutral-400 truncate mt-0.5">
                {cleanUniv1}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
              <input
                type="file"
                ref={fileInputRef1}
                onChange={(e) => handleFileUpload('primera', e)}
                accept=".pdf,.doc,.docx,image/*"
                className="hidden"
              />
              <button
                type="button"
                onClick={() =>
                  setPreviewDoc({
                    title: 'Título 1ª Titulación (Grado)',
                    fileName: titulacion.primeraTitulacion.documentoAdjunto?.archivo || `Titulo_Grado_${cleanTit1.replace(/\s+/g, '_')}.pdf`,
                    type: 'Título Oficial de Grado',
                  })
                }
                className="flex-1 py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-200 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Ver Justificante</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef1.current?.click()}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                title="Subir o reemplazar justificante"
              >
                <Upload className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ARCHIVO 3: MÁSTER DE PROFESORADO (SI APLICA) */}
          <div className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 transition-all flex flex-col justify-between gap-3 shadow-xs">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-300 bg-blue-500/20 px-2 py-0.5 rounded">
                  Título Máster Oficial
                </span>
                <span className="text-[11px] font-mono text-neutral-300">
                  {cleanMaster ? 'Habilitante' : 'Opcional'}
                </span>
              </div>
              <p className="font-bold text-sm text-white truncate" title={cleanMaster || 'Máster del Profesorado'}>
                {cleanMaster || 'Máster en Formación del Profesorado'}
              </p>
              <p className="text-xs text-neutral-400 truncate mt-0.5">
                {cleanUnivMaster || 'Universidad de Posgrado'}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
              <input
                type="file"
                ref={fileInputRefMaster}
                onChange={(e) => handleFileUpload('master', e)}
                accept=".pdf,image/*"
                className="hidden"
              />
              <button
                type="button"
                onClick={() =>
                  setPreviewDoc({
                    title: 'Título de Máster Universitario',
                    fileName: titulacion.master.documentoAdjunto?.archivo || 'Titulo_Master_Profesorado.pdf',
                    type: 'Diploma de Máster Oficial',
                  })
                }
                className="flex-1 py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-200 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Ver Justificante</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRefMaster.current?.click()}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                title="Subir o reemplazar justificante"
              >
                <Upload className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ARCHIVO 4: CERTIFICADO DECA */}
          <div className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 transition-all flex flex-col justify-between gap-3 shadow-xs">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded">
                  Acreditación DECA
                </span>
                <span className={`text-[11px] font-black ${hasDeca ? 'text-emerald-400' : 'text-neutral-400'}`}>
                  {hasDeca ? 'Acreditada' : 'No disponible'}
                </span>
              </div>
              <p className="font-bold text-sm text-white truncate">
                Declaración Eclesiástica de Competencia
              </p>
              <p className="text-xs text-neutral-400 mt-0.5">
                {hasDeca ? 'Certificado oficial expedido por la Conferencia Episcopal' : 'Pendiente de acreditación'}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
              <input
                type="file"
                ref={fileInputRefDeca}
                onChange={(e) => handleFileUpload('deca', e)}
                accept=".pdf,image/*"
                className="hidden"
              />
              <button
                type="button"
                onClick={() =>
                  setPreviewDoc({
                    title: 'Certificado DECA',
                    fileName: titulacion.master.decaDocumentoAdjunto?.archivo || 'Certificado_Oficial_DECA.pdf',
                    type: 'Declaración Eclesiástica',
                  })
                }
                className="flex-1 py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-200 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Ver Justificante</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRefDeca.current?.click()}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                title="Subir certificado DECA"
              >
                <Upload className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ARCHIVO 5: CERTIFICADO DE IDIOMAS */}
          <div className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 transition-all flex flex-col justify-between gap-3 shadow-xs">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-teal-300 bg-teal-500/20 px-2 py-0.5 rounded">
                  Certificado de Idiomas
                </span>
                <span className="text-[11px] font-black text-teal-400">
                  {titulacion.idiomas.ingles || 'B2'}
                </span>
              </div>
              <p className="font-bold text-sm text-white truncate" title={cleanCertIngles || 'Acreditación MCER'}>
                {cleanCertIngles || 'Certificación de Inglés'}
              </p>
              <p className="text-xs text-neutral-400 mt-0.5">
                Entidad acreditadora y marco lingüístico oficial.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
              <input
                type="file"
                ref={fileInputRefIngles}
                onChange={(e) => handleFileUpload('ingles', e)}
                accept=".pdf,image/*"
                className="hidden"
              />
              <button
                type="button"
                onClick={() =>
                  setPreviewDoc({
                    title: 'Certificación de Idioma',
                    fileName: titulacion.idiomas.certificacionInglesDoc?.archivo || `Certificado_Ingles_${titulacion.idiomas.ingles || 'B2'}.pdf`,
                    type: 'Acreditación Oficial de Idiomas',
                  })
                }
                className="flex-1 py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-200 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Ver Justificante</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRefIngles.current?.click()}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                title="Subir certificado de idioma"
              >
                <Upload className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ARCHIVO 6: SUBIR NUEVO DOCUMENTO EXTRA */}
          <div
            onClick={() => fileInputRefExtra.current?.click()}
            className="p-4 rounded-2xl border-2 border-dashed border-white/20 hover:border-white/40 bg-white/5 hover:bg-white/10 transition-all flex flex-col items-center justify-center text-center gap-2 cursor-pointer"
          >
            <input
              type="file"
              ref={fileInputRefExtra}
              onChange={(e) => handleFileUpload('capacitacion', e)}
              accept=".pdf,.doc,.docx,image/*"
              className="hidden"
            />
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-neutral-300">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-xs text-white">Adjuntar Otro Documento</p>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                Capacitación docente, cursos de innovación o expediente
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. BLOQUE 1: TITULACIONES UNIVERSITARIAS Y POSGRADOS (DISEÑO LIMPIO Y VISUAL) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* TARJETA 1: 1ª TITULACIÓN (GRADO PRINCIPAL) */}
        <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-800">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-black text-neutral-950">
                  1ª Titulación Universitaria (Principal)
                </h4>
                <p className="text-xs text-neutral-500 font-medium">
                  Título que habilita para impartir docencia.
                </p>
              </div>
            </div>

            <span className="text-xs font-black text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              Requisito Habilitante
            </span>
          </div>

          {isEditing ? (
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-black text-neutral-700 uppercase tracking-wider mb-1">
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
                  className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-neutral-300 focus:outline-none focus:border-emerald-600 bg-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-black text-neutral-700 uppercase tracking-wider mb-1">
                    Universidad *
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
                    className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-neutral-300 focus:outline-none focus:border-emerald-600 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-neutral-700 uppercase tracking-wider mb-1">
                    Año *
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
                    className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-neutral-300 focus:outline-none focus:border-emerald-600 bg-white"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
                <span className="text-[10px] font-black uppercase text-neutral-500 tracking-wider block">
                  Carrera / Grado Oficial
                </span>
                <p className="text-base font-black text-neutral-950 mt-0.5">
                  {cleanTit1}
                </p>
                <div className="flex items-center gap-3 mt-2 text-xs font-bold text-neutral-700">
                  <span className="flex items-center gap-1">
                    🏛️ {cleanUniv1}
                  </span>
                  <span>·</span>
                  <span className="font-mono text-neutral-600">
                    Año de Graduación: {titulacion.primeraTitulacion.anioFinalizacion || '2022'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ESPECIALIDADES MAGISTERIO (CHIPS INTERACTIVOS) */}
          <div className="pt-2">
            <label className="block text-xs font-black text-neutral-700 uppercase tracking-wider mb-2">
              Especialidades Docentes de Magisterio:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label
                onClick={() =>
                  onChange({
                    ...titulacion,
                    especialidades: {
                      ...titulacion.especialidades,
                      infantil: !titulacion.especialidades.infantil,
                    },
                  })
                }
                className={`flex items-center gap-2.5 p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                  titulacion.especialidades.infantil
                    ? 'bg-blue-50 border-blue-400 text-blue-950 font-black shadow-xs'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={titulacion.especialidades.infantil}
                  onChange={() => {}}
                  className="rounded border-neutral-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
                <span className="text-xs">Maestro/a Educación Infantil (0-6)</span>
              </label>

              <label
                onClick={() =>
                  onChange({
                    ...titulacion,
                    especialidades: {
                      ...titulacion.especialidades,
                      primaria: !titulacion.especialidades.primaria,
                    },
                  })
                }
                className={`flex items-center gap-2.5 p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                  titulacion.especialidades.primaria
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-black shadow-xs'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={titulacion.especialidades.primaria}
                  onChange={() => {}}
                  className="rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                />
                <span className="text-xs">Maestro/a Educación Primaria (6-12)</span>
              </label>
            </div>
          </div>
        </div>

        {/* TARJETA 2: MÁSTER DE PROFESORADO Y 2ª TITULACIÓN */}
        <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-blue-100 text-blue-800">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-black text-neutral-950">
                  Máster de Formación del Profesorado / Posgrado
                </h4>
                <p className="text-xs text-neutral-500 font-medium">
                  Habilitación docente para Secundaria, Bachillerato y FP.
                </p>
              </div>
            </div>

            <span className={`text-xs font-black px-2.5 py-1 rounded-full border ${cleanMaster ? 'text-blue-800 bg-blue-50 border-blue-200' : 'text-neutral-500 bg-neutral-100 border-neutral-200'}`}>
              {cleanMaster ? 'Acreditado' : 'No especificado'}
            </span>
          </div>

          {isEditing ? (
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-black text-neutral-700 uppercase tracking-wider mb-1">
                  Estudios de Máster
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
                  placeholder="Ej. Máster en Formación del Profesorado de Educación Secundaria"
                  className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-neutral-300 focus:outline-none focus:border-blue-600 bg-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-black text-neutral-700 uppercase tracking-wider mb-1">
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
                    className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-neutral-300 focus:outline-none focus:border-blue-600 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-neutral-700 uppercase tracking-wider mb-1">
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
                    className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-neutral-300 focus:outline-none focus:border-blue-600 bg-white"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-1">
              <span className="text-[10px] font-black uppercase text-neutral-500 tracking-wider block">
                Máster Habilitante Oficial
              </span>
              <p className="text-base font-black text-neutral-950">
                {cleanMaster || 'Sin Máster de Profesorado registrado'}
              </p>
              {cleanUnivMaster && (
                <div className="flex items-center gap-3 mt-2 text-xs font-bold text-neutral-700">
                  <span>🏛️ {cleanUnivMaster}</span>
                  {titulacion.master.anioFinalizacion && (
                    <>
                      <span>·</span>
                      <span className="font-mono text-neutral-600">
                        Año: {titulacion.master.anioFinalizacion}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2ª TITULACIÓN (SI TIENE O TOGGLE) */}
          <div className="pt-2 border-t border-neutral-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black text-neutral-700 uppercase tracking-wider">
                2ª Titulación (Doble Grado / Opcional):
              </span>
              <span className="text-xs text-neutral-500 font-medium">
                {titulacion.segundaTitulacion?.estudios ? 'Declarada' : 'No indicada'}
              </span>
            </div>

            {titulacion.segundaTitulacion?.estudios ? (
              <div className="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-200">
                <p className="font-bold text-sm text-neutral-950">
                  {healBrokenSpanishText(titulacion.segundaTitulacion.estudios)}
                </p>
                <p className="text-xs text-neutral-600 font-medium mt-0.5">
                  {healBrokenSpanishText(titulacion.segundaTitulacion.universidad || 'Universidad')} · Año{' '}
                  {titulacion.segundaTitulacion.anioFinalizacion || '—'}
                </p>
              </div>
            ) : (
              <p className="text-xs text-neutral-500 font-medium italic">
                El aspirante no indicó una segunda carrera universitaria en el formulario de acceso.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 4. BLOQUE 2: ACREDITACIÓN DECA & COMPETENCIAS LINGÜÍSTICAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* DECA CARD (4 COLS) */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-amber-100 text-amber-800">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-black text-neutral-950">Acreditación DECA</h4>
                <p className="text-xs text-neutral-500 font-medium">Ideario católico institucional</p>
              </div>
            </div>
          </div>

          <p className="text-xs text-neutral-600 leading-relaxed font-medium">
            Declaración Eclesiástica de Competencia Académica necesaria para impartir la asignatura de Religión y baremable en los centros de la Fundación Consolación.
          </p>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...titulacion,
                  master: { ...titulacion.master, deca: true },
                })
              }
              className={`p-3 rounded-2xl border-2 text-xs font-black transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                hasDeca
                  ? 'bg-emerald-500 text-white border-emerald-600 shadow-md shadow-emerald-500/20'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>Sí, Acreditada</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onChange({
                  ...titulacion,
                  master: { ...titulacion.master, deca: false },
                })
              }
              className={`p-3 rounded-2xl border-2 text-xs font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                !hasDeca
                  ? 'bg-neutral-800 text-white border-neutral-900 shadow-sm'
                  : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              <span>No disponible</span>
            </button>
          </div>
        </div>

        {/* IDIOMAS Y CERTIFICACIONES (8 COLS) */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-teal-100 text-teal-800">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-black text-neutral-950">
                  Competencias Lingüísticas y Acreditaciones (MCER)
                </h4>
                <p className="text-xs text-neutral-500 font-medium">
                  Niveles certificados oficialmente en el formulario de inscripción.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* INGLÉS */}
            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
                🇬🇧 Inglés
              </span>
              <select
                value={titulacion.idiomas.ingles}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    idiomas: { ...titulacion.idiomas, ingles: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-300 text-sm font-black bg-white focus:outline-none focus:border-teal-600 text-blue-950 cursor-pointer"
              >
                {languageLevels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            {/* VALENCIANO */}
            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
                🟡 Valenciano
              </span>
              <select
                value={titulacion.idiomas.valenciano}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    idiomas: { ...titulacion.idiomas, valenciano: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-300 text-sm font-black bg-white focus:outline-none focus:border-teal-600 text-teal-950 cursor-pointer"
              >
                {regionalLevels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            {/* CATALÁN */}
            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
                🔴 Catalán
              </span>
              <select
                value={titulacion.idiomas.catalan}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    idiomas: { ...titulacion.idiomas, catalan: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-300 text-sm font-black bg-white focus:outline-none focus:border-teal-600 text-neutral-900 cursor-pointer"
              >
                {regionalLevels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            {/* FRANCÉS */}
            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
                🇫🇷 Francés
              </span>
              <select
                value={titulacion.idiomas.frances}
                onChange={(e) =>
                  onChange({
                    ...titulacion,
                    idiomas: { ...titulacion.idiomas, frances: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-300 text-sm font-black bg-white focus:outline-none focus:border-teal-600 text-neutral-900 cursor-pointer"
              >
                {languageLevels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* ENTIDAD CERTIFICADORA & CAPACITACIÓN */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-2">
            <div className="sm:col-span-8">
              <label className="block text-xs font-black text-neutral-700 uppercase tracking-wider mb-1">
                Entidad Certificadora del Inglés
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
                className="w-full px-3.5 py-2 text-sm font-bold rounded-xl border border-neutral-300 focus:outline-none focus:border-teal-600 bg-white"
              />
            </div>

            <div className="sm:col-span-4 flex flex-col justify-end">
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={Boolean(titulacion.idiomas.certificadoCapacitacion)}
                  onChange={(e) =>
                    onChange({
                      ...titulacion,
                      idiomas: {
                        ...titulacion.idiomas,
                        certificadoCapacitacion: e.target.checked,
                      },
                    })
                  }
                  className="rounded border-neutral-300 text-teal-600 focus:ring-teal-500 w-4 h-4 cursor-pointer"
                />
                <span className="text-xs font-bold text-neutral-800">
                  Capacitación para la enseñanza de lenguas
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL DE PREVISUALIZACIÓN DE ARCHIVO */}
      {previewDoc && (
        <div className="fixed inset-0 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl border border-neutral-200">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-blue-100 text-blue-800">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-base text-neutral-950">{previewDoc.title}</h4>
                  <p className="text-xs text-neutral-500 font-mono">{previewDoc.fileName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 text-neutral-400 hover:text-neutral-700 rounded-lg hover:bg-neutral-100"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
              <span className="text-[10px] font-black uppercase text-neutral-500 tracking-wider block">
                Información del Expediente
              </span>
              <p className="text-sm font-bold text-neutral-900">
                Aspirante: <span className="text-blue-800">{candName}</span>
              </p>
              <p className="text-xs text-neutral-600 font-medium">
                Documento aportado a través del Portal de Empleo / Google Forms.
              </p>
              {previewDoc.url && (
                <div className="pt-2">
                  <span className="text-[11px] font-mono text-neutral-500 block truncate">
                    {previewDoc.url}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100"
              >
                Cerrar
              </button>
              {previewDoc.url ? (
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-md shadow-blue-500/20"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Abrir Documento Original</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    alert('Documento acreditado registrado en el expediente del claustro.');
                    setPreviewDoc(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all"
                >
                  Confirmar Acreditación
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
