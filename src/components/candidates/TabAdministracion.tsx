import React, { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  CheckCircle,
  Clock,
  AlertTriangle,
  FolderSync,
  CreditCard,
  Building,
  ShieldCheck,
  Eye,
  Trash2,
  Calendar,
  ExternalLink
} from 'lucide-react';
import { AdministracionInfo, DocumentUpload } from '../../types';
import {
  getConfiguredDriveRootFolderId,
  resolveCandidateSurnameFolderName,
  syncCandidateFolderAndFilesToDrive
} from '../../services/googleDrive';
import { extractTextFromFile } from '../../utils/documentTextExtractor';

interface TabAdministracionProps {
  administracion: AdministracionInfo;
  candidateApellidos?: string;
  candidateName?: string;
  driveFolderUrl?: string;
  onDriveFolderLinked?: (folderUrl: string) => void;
  onChange: (updated: AdministracionInfo) => void;
}

export const TabAdministracion: React.FC<TabAdministracionProps> = ({
  administracion,
  candidateApellidos,
  candidateName,
  driveFolderUrl,
  onDriveFolderLinked,
  onChange,
}) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string | null>(null);
  const [previewDocName, setPreviewDocName] = useState<string | null>(null);
  const [showDriveConfirmModal, setShowDriveConfirmModal] = useState(false);

  const fileRefIrpf = useRef<HTMLInputElement>(null);
  const fileRefDni = useRef<HTMLInputElement>(null);
  const fileRefDelitos = useRef<HTMLInputElement>(null);
  const fileRefIban = useRef<HTMLInputElement>(null);
  const fileRefSs = useRef<HTMLInputElement>(null);
  const fileRefNif = useRef<HTMLInputElement>(null);

  const latestAdminRef = useRef(administracion);
  latestAdminRef.current = administracion;

  const handleRealUpload = async (
    field:
      | 'formRetencionesIrpf'
      | 'dniEscaneado'
      | 'certificadoDelitosSexuales'
      | 'certificadoBancario'
      | 'seguridadSocialAdjunto'
      | 'nifAdjunto',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const current = (latestAdminRef.current[field] || {}) as DocumentUpload;
    const baseDoc: DocumentUpload = {
      ...current,
      estado: 'Subido',
      archivo: file.name,
      tamano: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
      fechaEmision: new Date().toISOString().split('T')[0],
    };

    onChange({
      ...latestAdminRef.current,
      [field]: baseDoc,
    });

    const extracted = await extractTextFromFile(file);
    if (extracted) {
      const freshCurrent = (latestAdminRef.current[field] || baseDoc) as DocumentUpload;
      onChange({
        ...latestAdminRef.current,
        [field]: {
          ...freshCurrent,
          ...baseDoc,
          textoExtraido: extracted,
        },
      });
    }
  };

  const surnameFolderName = resolveCandidateSurnameFolderName(
    { name: candidateName || '' },
    { personal: { apellidos: candidateApellidos || '' } as any }
  );

  const buildDocsToUpload = () => {
    const docsToUpload: { name: string; content?: string }[] = [];
    if (administracion.formRetencionesIrpf.archivo) {
      docsToUpload.push({ name: administracion.formRetencionesIrpf.archivo });
    }
    if (administracion.dniEscaneado.archivo) {
      docsToUpload.push({ name: administracion.dniEscaneado.archivo });
    }
    if (administracion.certificadoDelitosSexuales.archivo) {
      docsToUpload.push({ name: administracion.certificadoDelitosSexuales.archivo });
    }
    if (administracion.certificadoBancario.archivo) {
      docsToUpload.push({ name: administracion.certificadoBancario.archivo });
    }
    if (administracion.seguridadSocialAdjunto.archivo) {
      docsToUpload.push({ name: administracion.seguridadSocialAdjunto.archivo });
    }
    if (administracion.nifAdjunto.archivo) {
      docsToUpload.push({ name: administracion.nifAdjunto.archivo });
    }

    if (docsToUpload.length === 0) {
      docsToUpload.push({
        name: `Expediente_Administrativo_${surnameFolderName.replace(/\s+/g, '_')}.txt`,
        content: `Expediente de ${candidateName || surnameFolderName}\nApellidos: ${surnameFolderName}\nNIF/NIE: ${administracion.nif || '—'}\nNAF: ${administracion.numSeguridadSocial || '—'}\nIBAN: ${administracion.iban || '—'}`,
      });
    }
    return docsToUpload;
  };

  const handleSyncDrive = async () => {
    setShowDriveConfirmModal(false);
    setIsSyncing(true);
    try {
      const docsToUpload = buildDocsToUpload();
      const res = await syncCandidateFolderAndFilesToDrive(
        surnameFolderName,
        docsToUpload,
        undefined,
        getConfiguredDriveRootFolderId()
      );

      setIsSyncing(false);
      const now = new Date();
      const timeStr = `Hoy, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      onChange({
        ...administracion,
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: timeStr,
      });
      if (onDriveFolderLinked && res.folderUrl) {
        onDriveFolderLinked(res.folderUrl);
      }

      setSyncSuccessMessage(
        `Carpeta "${surnameFolderName}" y ${res.uploadedFiles.length} archivo(s) sincronizados en Google Drive.`
      );
      setTimeout(() => setSyncSuccessMessage(null), 5000);
    } catch (err: any) {
      setIsSyncing(false);
      setSyncSuccessMessage(
        err?.message || 'No se pudo completar la sincronización con Google Drive.'
      );
      setTimeout(() => setSyncSuccessMessage(null), 5000);
    }
  };

  const getStatusIndicator = (estado: DocumentUpload['estado']) => {
    switch (estado) {
      case 'Válido':
      case 'Subido':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span>{estado}</span>
          </span>
        );
      case 'Pendiente':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Pendiente</span>
          </span>
        );
      case 'Caducado':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            <span>Caducado (&gt;3 meses)</span>
          </span>
        );
      default:
        return null;
    }
  };

  const docCards = [
    {
      field: 'certificadoDelitosSexuales' as const,
      title: 'Certificado de Delitos Sexuales',
      desc: 'Obligatorio para el contacto con menores (Ley Orgánica 8/2021).',
      doc: administracion.certificadoDelitosSexuales,
      icon: ShieldCheck,
      iconTone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      buttonText: 'Subir certificado negativo',
      ref: fileRefDelitos,
      hasDate: true,
    },
    {
      field: 'dniEscaneado' as const,
      title: 'DNI / NIE escaneado',
      desc: 'Copia legible por ambas caras para el alta contractual.',
      doc: administracion.dniEscaneado,
      icon: CreditCard,
      iconTone: 'bg-brand-50 text-brand-700 border-brand-200',
      buttonText: 'Subir copia DNI / NIE',
      ref: fileRefDni,
      hasDate: false,
    },
    {
      field: 'formRetencionesIrpf' as const,
      title: 'Modelo 145 (IRPF)',
      desc: 'Comunicación de situación personal para el cálculo de retenciones.',
      doc: administracion.formRetencionesIrpf,
      icon: FileText,
      iconTone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      buttonText: 'Subir Modelo 145',
      ref: fileRefIrpf,
      hasDate: false,
    },
    {
      field: 'certificadoBancario' as const,
      title: 'Certificado de titularidad bancaria',
      desc: 'Justificante del IBAN para la domiciliación de nómina.',
      doc: administracion.certificadoBancario,
      icon: Building,
      iconTone: 'bg-amber-50 text-amber-700 border-amber-200',
      buttonText: 'Subir certificado bancario',
      ref: fileRefIban,
      hasDate: false,
    },
    {
      field: 'seguridadSocialAdjunto' as const,
      title: 'Resolución Seguridad Social (NAF)',
      desc: 'Documento de afiliación emitido por la Tesorería General.',
      doc: administracion.seguridadSocialAdjunto,
      icon: FileText,
      iconTone: 'bg-teal-50 text-teal-700 border-teal-200',
      buttonText: 'Subir resolución TGSS',
      ref: fileRefSs,
      hasDate: false,
    },
    {
      field: 'nifAdjunto' as const,
      title: 'Tarjeta de identificación fiscal (NIF)',
      desc: 'Documento fiscal de respaldo del trabajador.',
      doc: administracion.nifAdjunto,
      icon: CreditCard,
      iconTone: 'bg-purple-50 text-purple-700 border-purple-200',
      buttonText: 'Subir tarjeta NIF',
      ref: fileRefNif,
      hasDate: false,
    },
  ];

  const uploadedCount = docCards.filter(
    (d) => d.doc.estado === 'Subido' || d.doc.estado === 'Válido'
  ).length;

  return (
    <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-6 sm:p-8 space-y-8">
      {/* Hidden real file inputs */}
      <input
        type="file"
        ref={fileRefDelitos}
        onChange={(e) => handleRealUpload('certificadoDelitosSexuales', e)}
        accept=".pdf,.doc,.docx,.txt,image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={fileRefDni}
        onChange={(e) => handleRealUpload('dniEscaneado', e)}
        accept=".pdf,.doc,.docx,.txt,image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={fileRefIrpf}
        onChange={(e) => handleRealUpload('formRetencionesIrpf', e)}
        accept=".pdf,.doc,.docx,.txt,image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={fileRefIban}
        onChange={(e) => handleRealUpload('certificadoBancario', e)}
        accept=".pdf,.doc,.docx,.txt,image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={fileRefSs}
        onChange={(e) => handleRealUpload('seguridadSocialAdjunto', e)}
        accept=".pdf,.doc,.docx,.txt,image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={fileRefNif}
        onChange={(e) => handleRealUpload('nifAdjunto', e)}
        accept=".pdf,.doc,.docx,.txt,image/*"
        className="hidden"
      />

      {/* Cabecera */}
      <div className="pb-5 border-b border-neutral-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-teal-700">
            Paso 4 de 5 · Documentación y Google Drive
          </span>
          <div className="flex items-center gap-3 flex-wrap mt-0.5">
            <h3 className="text-xl font-bold text-neutral-950">
              Administración y contratación
            </h3>
            <span className="text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-lg tabular-nums">
              {uploadedCount} de {docCards.length} documentos aportados
            </span>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
            Datos fiscales, cuenta bancaria y justificantes contractuales vinculados a Drive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="text-right hidden sm:block">
            <span className="text-xs text-neutral-400 block">Última sincronización</span>
            <span className="text-xs font-mono font-semibold text-neutral-700">
              {administracion.ultimaSincronizacionDrive || 'Pendiente'}
            </span>
          </div>

          {driveFolderUrl && (
            <a
              href={driveFolderUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir carpeta</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => setShowDriveConfirmModal(true)}
            disabled={isSyncing}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isSyncing
                ? 'bg-neutral-200 text-neutral-500 cursor-wait'
                : 'bg-teal-600 hover:bg-teal-700 text-white shadow-2xs'
            }`}
          >
            <FolderSync className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>
              {isSyncing ? 'Sincronizando...' : 'Sincronizar con Google Drive'}
            </span>
          </button>
        </div>
      </div>

      {syncSuccessMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs sm:text-sm text-emerald-900 font-semibold">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{syncSuccessMessage}</span>
        </div>
      )}

      {/* 1. DATOS CLAVE DE ALTA (NIF, NAF, IBAN) */}
      <div className="pb-6 border-b border-neutral-100 space-y-3">
        <h4 className="text-sm font-bold text-neutral-950">
          Datos identificativos para contratación
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              NIF / NIE
            </label>
            <input
              type="text"
              value={administracion.nif}
              onChange={(e) => onChange({ ...administracion, nif: e.target.value })}
              placeholder="Ej. 50892341K"
              className="w-full px-3.5 py-2 text-sm font-mono font-semibold rounded-xl border border-neutral-300 focus:outline-none focus:border-teal-600 bg-white text-neutral-950"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Nº Seguridad Social (NAF)
            </label>
            <input
              type="text"
              value={administracion.numSeguridadSocial}
              onChange={(e) =>
                onChange({ ...administracion, numSeguridadSocial: e.target.value })
              }
              placeholder="Ej. 28 12345678 90"
              className="w-full px-3.5 py-2 text-sm font-mono font-semibold rounded-xl border border-neutral-300 focus:outline-none focus:border-teal-600 bg-white text-neutral-950"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Cuenta bancaria (IBAN)
            </label>
            <input
              type="text"
              value={administracion.iban}
              onChange={(e) => onChange({ ...administracion, iban: e.target.value })}
              placeholder="ES00 0000 0000 0000 0000 0000"
              className="w-full px-3.5 py-2 text-sm font-mono font-semibold rounded-xl border border-neutral-300 focus:outline-none focus:border-teal-600 bg-white text-neutral-950"
            />
          </div>
        </div>
      </div>

      {/* 2. DOCUMENTACIÓN CONTRACTUAL */}
      <div className="space-y-4">
        <div>
          <h4 className="text-sm font-bold text-neutral-950">
            Documentación obligatoria del expediente
          </h4>
          <p className="text-xs text-neutral-500">
            Adjunta o revisa los archivos necesarios antes de formalizar el contrato.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {docCards.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.field}
                className="p-4 rounded-xl bg-neutral-50/70 border border-neutral-200 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${item.iconTone}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <h5 className="text-sm font-bold text-neutral-950 truncate">
                        {item.title}
                      </h5>
                    </div>
                    <div className="shrink-0">{getStatusIndicator(item.doc.estado)}</div>
                  </div>

                  <p className="text-xs text-neutral-600">{item.desc}</p>

                  {item.hasDate && (
                    <div className="flex items-center gap-2 pt-1 text-xs">
                      <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                      <span className="text-neutral-600 font-medium">Fecha emisión:</span>
                      <input
                        type="date"
                        value={administracion.certificadoDelitosSexuales.fechaEmision || ''}
                        onChange={(e) =>
                          onChange({
                            ...administracion,
                            certificadoDelitosSexuales: {
                              ...administracion.certificadoDelitosSexuales,
                              fechaEmision: e.target.value,
                            },
                          })
                        }
                        className="text-xs font-mono font-semibold rounded-lg px-2 py-1 border border-neutral-300 bg-white"
                      />
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-neutral-200/70">
                  {item.doc.archivo ? (
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="truncate font-mono text-xs font-semibold text-neutral-800"
                        title={item.doc.archivo}
                      >
                        {item.doc.archivo}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewDocName(item.doc.archivo!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-brand-50 border border-neutral-200 text-brand-700 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...administracion,
                              [item.field]: {
                                ...item.doc,
                                estado: 'Pendiente',
                                archivo: undefined,
                              },
                            })
                          }
                          className="p-1.5 text-neutral-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Quitar archivo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => item.ref.current?.click()}
                      className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-dashed border-neutral-300 hover:border-teal-500 bg-white text-xs font-semibold text-neutral-800 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-teal-600" />
                      <span>{item.buttonText}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal / Visor de Documento */}
      {previewDocName && (
        <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <span className="font-bold text-sm text-neutral-950 flex items-center gap-2 truncate">
                <FileText className="w-4 h-4 text-teal-600 shrink-0" />
                <span className="truncate">{previewDocName}</span>
              </span>
              <button
                type="button"
                onClick={() => setPreviewDocName(null)}
                className="text-neutral-400 hover:text-neutral-800 text-xs font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
            <div className="p-6 bg-neutral-50 rounded-xl text-center text-xs text-neutral-600 space-y-2 border border-neutral-200">
              <FileText className="w-10 h-10 text-teal-600 mx-auto" />
              <p className="font-bold text-sm text-neutral-950">
                Documento registrado en el expediente
              </p>
              <p>
                Archivo preparado para su archivo en la carpeta del aspirante en Google Drive.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewDocName(null)}
                className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación Explícita para Sincronizar en Google Drive */}
      {showDriveConfirmModal && (
        <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-neutral-200 space-y-4">
            <div className="space-y-1.5 pb-3 border-b border-neutral-100">
              <h4 className="text-sm sm:text-base font-bold text-neutral-950 flex items-center gap-2">
                <FolderSync className="w-4 h-4 text-teal-600" />
                <span>Confirmar sincronización en Google Drive</span>
              </h4>
              <p className="text-xs text-neutral-600">
                Se creará o actualizará la carpeta con los apellidos del candidato: <strong className="font-mono">{surnameFolderName}</strong>.
              </p>
            </div>

            <div className="text-xs text-neutral-700 space-y-1.5">
              <span className="font-semibold block">Documentos incluidos:</span>
              <ul className="list-disc pl-5 space-y-0.5 font-mono text-[11px]">
                {buildDocsToUpload().map((d, i) => (
                  <li key={i}>{d.name}</li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setShowDriveConfirmModal(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSyncDrive}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
              >
                Confirmar y Subir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
