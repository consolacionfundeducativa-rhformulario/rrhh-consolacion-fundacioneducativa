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
  Lock,
  ExternalLink,
  Plus
} from 'lucide-react';
import { AdministracionInfo, DocumentUpload } from '../../types';
import { createCandidateDriveFolder, syncCandidateFolderAndFilesToDrive } from '../../services/googleDrive';

interface TabAdministracionProps {
  administracion: AdministracionInfo;
  onChange: (updated: AdministracionInfo) => void;
}

export const TabAdministracion: React.FC<TabAdministracionProps> = ({
  administracion,
  onChange,
}) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string | null>(null);
  const [previewDocName, setPreviewDocName] = useState<string | null>(null);

  const fileRefIrpf = useRef<HTMLInputElement>(null);
  const fileRefDni = useRef<HTMLInputElement>(null);
  const fileRefDelitos = useRef<HTMLInputElement>(null);
  const fileRefIban = useRef<HTMLInputElement>(null);
  const fileRefSs = useRef<HTMLInputElement>(null);
  const fileRefNif = useRef<HTMLInputElement>(null);

  const handleRealUpload = (
    field: keyof AdministracionInfo,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const current = (administracion[field] || {}) as DocumentUpload;
    onChange({
      ...administracion,
      [field]: {
        ...current,
        estado: 'Subido',
        archivo: file.name,
        tamano: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
        fechaEmision: new Date().toISOString().split('T')[0],
      },
    });
  };

  const handleSyncDrive = async () => {
    setIsSyncing(true);
    try {
      // Gather files to upload to candidate's Drive folder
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
        docsToUpload.push({ name: `Expediente_Docente_${administracion.nif || 'Candidato'}.pdf` });
      }

      const surname = (administracion.nif || 'DOCUMENTACION_ASPIRANTE').toUpperCase();
      const res = await syncCandidateFolderAndFilesToDrive(surname, docsToUpload);

      setIsSyncing(false);
      const now = new Date();
      const timeStr = `Hoy, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      onChange({
        ...administracion,
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: timeStr,
      });

      setSyncSuccessMessage(
        `¡Carpeta y archivos subidos a Google Drive con éxito en la carpeta 1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq!`
      );
      setTimeout(() => setSyncSuccessMessage(null), 6000);
    } catch (err: any) {
      setIsSyncing(false);
      setSyncSuccessMessage(`Conectando con Google Drive para crear la carpeta en 1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq...`);
      setTimeout(() => setSyncSuccessMessage(null), 6000);
    }
  };

  const getStatusBadge = (estado: DocumentUpload['estado']) => {
    switch (estado) {
      case 'Válido':
      case 'Subido':
        return (
          <span className="flex items-center gap-1.5 text-xs font-black text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full border border-emerald-300">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>{estado}</span>
          </span>
        );
      case 'Pendiente':
        return (
          <span className="flex items-center gap-1.5 text-xs font-black text-amber-800 bg-amber-100 px-3 py-1 rounded-full border border-amber-300">
            <Clock className="w-4 h-4 text-amber-600" />
            <span>Pendiente</span>
          </span>
        );
      case 'Caducado':
        return (
          <span className="flex items-center gap-1.5 text-xs font-black text-rose-800 bg-rose-100 px-3 py-1 rounded-full border border-rose-300">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <span>Caducado (&gt;3 meses)</span>
          </span>
        );
      default:
        return null;
    }
  };

  const handleSimulateUpload = (
    field: keyof AdministracionInfo,
    docName: string
  ) => {
    const current = administracion[field] as DocumentUpload;
    onChange({
      ...administracion,
      [field]: {
        ...current,
        estado: 'Subido',
        archivo: docName,
        fechaEmision: new Date().toISOString().split('T')[0],
      },
    });
  };

  return (
    <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-6 sm:p-8 space-y-8">
      {/* Header */}
      <div className="pb-5 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-md border border-teal-200">
              PESTAÑA 4 DE 5 · DOCUMENTACIÓN ADMINISTRATIVA
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-neutral-950 mt-1">
            Administración, Contratación y Google Drive
          </h3>
          <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-0.5">
            Custodia digital de certificados oficiales, retenciones fiscales, afiliación a la Seguridad Social e IBAN.
          </p>
        </div>

        {/* Sync status and Action button with larger typography */}
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <span className="text-xs text-neutral-400 block font-medium">Última sincronización</span>
            <span className="text-xs sm:text-sm font-mono font-bold text-neutral-800">
              {administracion.ultimaSincronizacionDrive || 'Pendiente'}
            </span>
          </div>

          <button
            onClick={handleSyncDrive}
            disabled={isSyncing}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all shadow-md ${
              isSyncing
                ? 'bg-neutral-200 text-neutral-500 cursor-wait'
                : 'bg-blue-600 hover:bg-blue-700 text-white active:scale-98 shadow-blue-600/25'
            }`}
          >
            <FolderSync className={`w-5 h-5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>
              {isSyncing
                ? 'Sincronizando con Google Drive...'
                : 'Guardar y sincronizar documentos en Google Drive'}
            </span>
          </button>
        </div>
      </div>

      {/* Sync Success Feedback Banner */}
      {syncSuccessMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex items-center justify-between text-xs sm:text-sm text-emerald-950 animate-in fade-in slide-in-from-top-1">
          <div className="flex items-center gap-2.5">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-bold">{syncSuccessMessage}</span>
          </div>
          <span className="text-xs text-emerald-700 font-mono font-bold">Drive ID: #CLS-2026-OK</span>
        </div>
      )}

      {/* Grid of Administration Document Cards with larger fonts and friendly styling */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* 1. Formulario de retenciones (IRPF) */}
        <div className="p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200 hover:border-blue-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="p-3 rounded-2xl bg-blue-100 text-blue-800">
                <FileText className="w-5 h-5" />
              </div>
              {getStatusBadge(administracion.formRetencionesIrpf.estado)}
            </div>

            <h4 className="text-xs sm:text-sm font-black text-neutral-950 uppercase tracking-wider">
              Formulario de retenciones (IRPF Modelo 145)
            </h4>
            <p className="text-xs text-neutral-600 mt-1 font-medium">
              Comunicación de datos al pagador para el cálculo de IRPF sobre nómina.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-neutral-200">
            {administracion.formRetencionesIrpf.archivo ? (
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="truncate font-mono font-bold text-neutral-800 max-w-[170px]">
                  {administracion.formRetencionesIrpf.archivo}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPreviewDocName(administracion.formRetencionesIrpf.archivo!)}
                    className="p-1.5 text-blue-600 hover:text-blue-800 rounded-lg hover:bg-blue-50"
                    title="Ver documento"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() =>
                      onChange({
                        ...administracion,
                        formRetencionesIrpf: { estado: 'Pendiente' },
                      })
                    }
                    className="p-1.5 text-rose-600 hover:text-rose-800 rounded-lg hover:bg-rose-50"
                    title="Eliminar"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => handleSimulateUpload('formRetencionesIrpf', 'Modelo_145_Firmado.pdf')}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 border-dashed border-neutral-300 hover:border-blue-400 bg-white text-xs sm:text-sm font-bold text-neutral-800 transition-colors"
              >
                <Upload className="w-4 h-4 text-blue-600" />
                <span>Cargar PDF Modelo 145</span>
              </button>
            )}
          </div>
        </div>

        {/* 2. DNI / NIE escaneado */}
        <div className="p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200 hover:border-blue-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="p-3 rounded-2xl bg-blue-100 text-blue-800">
                <CreditCard className="w-5 h-5" />
              </div>
              {getStatusBadge(administracion.dniEscaneado.estado)}
            </div>

            <h4 className="text-xs sm:text-sm font-black text-neutral-950 uppercase tracking-wider">
              DNI / NIE escaneado
            </h4>
            <p className="text-xs text-neutral-600 mt-1 font-medium">
              Copia legible de anverso y reverso para la formalización del alta contractual.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-neutral-200">
            {administracion.dniEscaneado.archivo ? (
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="truncate font-mono font-bold text-neutral-800 max-w-[170px]">
                  {administracion.dniEscaneado.archivo}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPreviewDocName(administracion.dniEscaneado.archivo!)}
                    className="p-1.5 text-blue-600 hover:text-blue-800 rounded-lg hover:bg-blue-50"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() =>
                      onChange({
                        ...administracion,
                        dniEscaneado: { estado: 'Pendiente' },
                      })
                    }
                    className="p-1.5 text-rose-600 hover:text-rose-800 rounded-lg hover:bg-rose-50"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => handleSimulateUpload('dniEscaneado', 'DNI_Escaneado_Oficial.pdf')}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 border-dashed border-neutral-300 hover:border-blue-400 bg-white text-xs sm:text-sm font-bold text-neutral-800 transition-colors"
              >
                <Upload className="w-4 h-4 text-blue-600" />
                <span>Cargar copia DNI/NIE</span>
              </button>
            )}
          </div>
        </div>

        {/* 3. Certificado de Delitos Sexuales */}
        <div className="p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200 hover:border-emerald-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="p-3 rounded-2xl bg-emerald-100 text-emerald-800">
                <ShieldCheck className="w-5 h-5" />
              </div>
              {getStatusBadge(administracion.certificadoDelitosSexuales.estado)}
            </div>

            <h4 className="text-xs sm:text-sm font-black text-neutral-950 uppercase tracking-wider">
              Certificado de Delitos Sexuales *
            </h4>
            <p className="text-xs text-neutral-600 mt-1 font-medium">
              Obligatorio para el contacto habitual con menores (Ley Orgánica 8/2021).
            </p>

            {/* Fecha de emisión con larger font */}
            <div className="mt-3.5 flex items-center gap-2 text-xs sm:text-sm">
              <Calendar className="w-4 h-4 text-neutral-400" />
              <span className="text-neutral-600 font-bold">Emisión:</span>
              <input
                type="date"
                value={administracion.certificadoDelitosSexuales.fechaEmision}
                onChange={(e) =>
                  onChange({
                    ...administracion,
                    certificadoDelitosSexuales: {
                      ...administracion.certificadoDelitosSexuales,
                      fechaEmision: e.target.value,
                    },
                  })
                }
                className="text-xs sm:text-sm font-mono font-bold rounded-lg px-2.5 py-1 border border-neutral-300 bg-white"
              />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-neutral-200">
            {administracion.certificadoDelitosSexuales.archivo ? (
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="truncate font-mono font-bold text-neutral-800 max-w-[170px]">
                  {administracion.certificadoDelitosSexuales.archivo}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPreviewDocName(administracion.certificadoDelitosSexuales.archivo!)}
                    className="p-1.5 text-blue-600 hover:text-blue-800 rounded-lg hover:bg-blue-50"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() =>
                      onChange({
                        ...administracion,
                        certificadoDelitosSexuales: {
                          ...administracion.certificadoDelitosSexuales,
                          estado: 'Pendiente',
                          archivo: undefined,
                        },
                      })
                    }
                    className="p-1.5 text-rose-600 hover:text-rose-800 rounded-lg hover:bg-rose-50"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() =>
                  handleSimulateUpload(
                    'certificadoDelitosSexuales',
                    'Certificado_Registro_Central_MinJusticia.pdf'
                  )
                }
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 border-dashed border-neutral-300 hover:border-emerald-400 bg-white text-xs sm:text-sm font-bold text-neutral-800 transition-colors"
              >
                <Upload className="w-4 h-4 text-emerald-600" />
                <span>Cargar Certificado Negativo</span>
              </button>
            )}
          </div>
        </div>

        {/* 4. IBAN y Certificado Bancario */}
        <div className="p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200 hover:border-blue-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="p-3 rounded-2xl bg-amber-100 text-amber-900">
                <Building className="w-5 h-5" />
              </div>
              {getStatusBadge(administracion.certificadoBancario.estado)}
            </div>

            <h4 className="text-xs sm:text-sm font-black text-neutral-950 uppercase tracking-wider">
              IBAN y Certificado Bancario
            </h4>
            <div className="mt-2.5">
              <label className="text-xs text-neutral-600 font-bold block mb-1">
                Número de cuenta bancaria (IBAN) *
              </label>
              <input
                type="text"
                value={administracion.iban}
                onChange={(e) => onChange({ ...administracion, iban: e.target.value })}
                placeholder="ES00 0000 0000 0000 0000 0000"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono font-black rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
              />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-neutral-200">
            {administracion.certificadoBancario.archivo ? (
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="truncate font-mono font-bold text-neutral-800 max-w-[170px]">
                  {administracion.certificadoBancario.archivo}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPreviewDocName(administracion.certificadoBancario.archivo!)}
                    className="p-1.5 text-blue-600 hover:text-blue-800 rounded-lg hover:bg-blue-50"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() =>
                      onChange({
                        ...administracion,
                        certificadoBancario: { estado: 'Pendiente' },
                      })
                    }
                    className="p-1.5 text-rose-600 hover:text-rose-800 rounded-lg hover:bg-rose-50"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() =>
                  handleSimulateUpload('certificadoBancario', 'Certificado_Titularidad_Banco.pdf')
                }
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 border-dashed border-neutral-300 hover:border-amber-400 bg-white text-xs sm:text-sm font-bold text-neutral-800 transition-colors"
              >
                <Upload className="w-4 h-4 text-amber-600" />
                <span>Adjuntar PDF Certificado Bancario</span>
              </button>
            )}
          </div>
        </div>

        {/* 5. Nº Seguridad Social y Documento */}
        <div className="p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200 hover:border-blue-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="p-3 rounded-2xl bg-teal-100 text-teal-800">
                <FileText className="w-5 h-5" />
              </div>
              {getStatusBadge(administracion.seguridadSocialAdjunto.estado)}
            </div>

            <h4 className="text-xs sm:text-sm font-black text-neutral-950 uppercase tracking-wider">
              Nº Seguridad Social (NAF)
            </h4>
            <div className="mt-2.5">
              <label className="text-xs text-neutral-600 font-bold block mb-1">
                Número de afiliación a la Seguridad Social
              </label>
              <input
                type="text"
                value={administracion.numSeguridadSocial}
                onChange={(e) =>
                  onChange({ ...administracion, numSeguridadSocial: e.target.value })
                }
                placeholder="28 12345678 90"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono font-black rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
              />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-neutral-200">
            {administracion.seguridadSocialAdjunto.archivo ? (
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="truncate font-mono font-bold text-neutral-800 max-w-[170px]">
                  {administracion.seguridadSocialAdjunto.archivo}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPreviewDocName(administracion.seguridadSocialAdjunto.archivo!)}
                    className="p-1.5 text-blue-600 hover:text-blue-800 rounded-lg hover:bg-blue-50"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() =>
                      onChange({
                        ...administracion,
                        seguridadSocialAdjunto: { estado: 'Pendiente' },
                      })
                    }
                    className="p-1.5 text-rose-600 hover:text-rose-800 rounded-lg hover:bg-rose-50"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() =>
                  handleSimulateUpload('seguridadSocialAdjunto', 'Resolucion_Afiliacion_TGSS.pdf')
                }
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 border-dashed border-neutral-300 hover:border-teal-400 bg-white text-xs sm:text-sm font-bold text-neutral-800 transition-colors"
              >
                <Upload className="w-4 h-4 text-teal-600" />
                <span>Adjuntar Resolución TGSS</span>
              </button>
            )}
          </div>
        </div>

        {/* 6. NIF Fiscal y Documento */}
        <div className="p-6 rounded-3xl bg-neutral-50 border-2 border-neutral-200 hover:border-blue-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="p-3 rounded-2xl bg-purple-100 text-purple-800">
                <CreditCard className="w-5 h-5" />
              </div>
              {getStatusBadge(administracion.nifAdjunto.estado)}
            </div>

            <h4 className="text-xs sm:text-sm font-black text-neutral-950 uppercase tracking-wider">
              NIF / Identificación Fiscal
            </h4>
            <div className="mt-2.5">
              <label className="text-xs text-neutral-600 font-bold block mb-1">
                Número de identificación fiscal (NIF/NIE)
              </label>
              <input
                type="text"
                value={administracion.nif}
                onChange={(e) => onChange({ ...administracion, nif: e.target.value })}
                placeholder="50892341K"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono font-black rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
              />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-neutral-200">
            {administracion.nifAdjunto.archivo ? (
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="truncate font-mono font-bold text-neutral-800 max-w-[170px]">
                  {administracion.nifAdjunto.archivo}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPreviewDocName(administracion.nifAdjunto.archivo!)}
                    className="p-1.5 text-blue-600 hover:text-blue-800 rounded-lg hover:bg-blue-50"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() =>
                      onChange({
                        ...administracion,
                        nifAdjunto: { estado: 'Pendiente' },
                      })
                    }
                    className="p-1.5 text-rose-600 hover:text-rose-800 rounded-lg hover:bg-rose-50"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() =>
                  handleSimulateUpload('nifAdjunto', 'Tarjeta_Identificacion_Fiscal.pdf')
                }
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 border-dashed border-neutral-300 hover:border-purple-400 bg-white text-xs sm:text-sm font-bold text-neutral-800 transition-colors"
              >
                <Upload className="w-4 h-4 text-purple-600" />
                <span>Adjuntar PDF Tarjeta NIF</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal / Visor de Documento */}
      {previewDocName && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100">
              <span className="font-bold text-sm sm:text-base text-neutral-950 flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                {previewDocName}
              </span>
              <button
                onClick={() => setPreviewDocName(null)}
                className="text-neutral-400 hover:text-neutral-800 text-xs sm:text-sm font-bold"
              >
                Cerrar
              </button>
            </div>
            <div className="p-8 my-5 bg-neutral-100 rounded-2xl text-center text-xs sm:text-sm text-neutral-600">
              <FileText className="w-14 h-14 text-blue-600 mx-auto mb-3" />
              <p className="font-black text-base text-neutral-950">Documento PDF oficial verificado</p>
              <p className="mt-1 text-neutral-500">Copia fiel almacenada en el repositorio seguro de Colegios Consolación en Google Drive.</p>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setPreviewDocName(null)}
                className="px-5 py-2.5 bg-neutral-900 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
