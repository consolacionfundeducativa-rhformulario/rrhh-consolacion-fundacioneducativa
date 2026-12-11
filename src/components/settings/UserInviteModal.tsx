import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  UserPlus,
  Plus,
  ShieldCheck,
  Mail,
  User,
  Building,
  Check,
  Copy,
  Trash2,
  Save,
  Send,
  AlertCircle,
  Search,
  CheckCircle2,
  Lock,
  ExternalLink,
} from 'lucide-react';
import {
  SchoolRecord,
  USER_ROLE_DEFINITIONS,
  UserPermissionItem,
  UserRoleType,
} from '../../data/settingsMock';
import { ADMIN_EMAILS } from '../../services/firebaseAuth';
import { generateSecureInviteToken } from '../../utils/fundacionStorage';

export type UserModalMode = 'add' | 'invite';

interface UserInviteModalProps {
  isOpen: boolean;
  mode: UserModalMode;
  onClose: () => void;
  onSave: (user: UserPermissionItem, isNew: boolean, mode: UserModalMode) => Promise<void> | void;
  onDelete?: (userId: string) => Promise<void> | void;
  userToEdit: UserPermissionItem | null;
  schools: SchoolRecord[];
  existingUsers: UserPermissionItem[];
  currentAdminEmail?: string | null;
  onCopyText?: (text: string, successMessage: string) => Promise<boolean> | void;
  buildInviteUrl?: (user: UserPermissionItem) => string;
  buildInviteMessageText?: (user: UserPermissionItem) => string;
  buildGmailComposeHref?: (user: UserPermissionItem) => string;
  buildMailtoHref?: (user: UserPermissionItem) => string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function formatNowShort(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const UserInviteModal: React.FC<UserInviteModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSave,
  onDelete,
  userToEdit,
  schools,
  existingUsers,
  currentAdminEmail,
  onCopyText,
  buildInviteUrl,
  buildInviteMessageText,
  buildGmailComposeHref,
  buildMailtoHref,
}) => {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [rol, setRol] = useState<UserRoleType>('Gestor Selección');
  const [allSchools, setAllSchools] = useState(true);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [schoolQuery, setSchoolQuery] = useState('');
  const [activo, setActivo] = useState(true);
  const [notas, setNotas] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [createdInviteUser, setCreatedInviteUser] = useState<UserPermissionItem | null>(null);
  const [copiedField, setCopiedField] = useState<'link' | 'message' | null>(null);

  const sortedSchools = useMemo(
    () =>
      [...schools]
        .filter((s) => s.activo !== false)
        .sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })),
    [schools]
  );

  const filteredSchools = useMemo(() => {
    const q = schoolQuery.toLowerCase().trim();
    if (!q) return sortedSchools;
    return sortedSchools.filter(
      (s) =>
        s.nombre.toLowerCase().includes(q) ||
        s.ciudad.toLowerCase().includes(q) ||
        (s.codigo || '').toLowerCase().includes(q) ||
        (s.zona || '').toLowerCase().includes(q)
    );
  }, [sortedSchools, schoolQuery]);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setConfirmDelete(false);
    setSchoolQuery('');
    setIsSaving(false);
    setCreatedInviteUser(null);
    setCopiedField(null);

    if (userToEdit) {
      setNombre(userToEdit.nombre);
      setEmail(userToEdit.email);
      setRol(userToEdit.rol);
      const hasAll =
        !userToEdit.schoolCodes ||
        userToEdit.schoolCodes.length === 0 ||
        userToEdit.schoolCodes.includes('ALL') ||
        userToEdit.centrosAsignados === 'Todos los centros';
      setAllSchools(hasAll);
      setSelectedCodes(hasAll ? [] : userToEdit.schoolCodes || []);
      setActivo(userToEdit.activo !== false);
      setNotas(userToEdit.notas || '');
    } else {
      setNombre('');
      setEmail('');
      setRol('Gestor Selección');
      setAllSchools(true);
      setSelectedCodes([]);
      setActivo(true);
      setNotas('');
    }
  }, [isOpen, userToEdit, mode]);

  if (!isOpen) return null;

  const isEditing = Boolean(userToEdit);
  const isDirectAdd = !isEditing && mode === 'add';
  const normalizedTargetEmail = email.toLowerCase().trim();
  const isProtectedSelfOrRoot = Boolean(
    userToEdit &&
      (ADMIN_EMAILS.includes(userToEdit.email.toLowerCase().trim()) ||
        (currentAdminEmail && userToEdit.email.toLowerCase().trim() === currentAdminEmail.toLowerCase().trim()))
  );

  const toggleSchoolCode = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const buildCentrosResumen = (): { summary: string; codes: string[] } => {
    if (allSchools) {
      return { summary: 'Todos los centros', codes: ['ALL'] };
    }
    const chosen = sortedSchools.filter((s) => selectedCodes.includes(s.codigo || s.id));
    if (chosen.length === 0) {
      return { summary: '', codes: [] };
    }
    if (chosen.length === 1) {
      const s = chosen[0];
      return {
        summary: `${s.codigo ? `[${s.codigo}] ` : ''}${s.nombre}`,
        codes: [s.codigo || s.id],
      };
    }
    const codes = chosen.map((s) => s.codigo || s.id);
    const preview = chosen
      .slice(0, 3)
      .map((s) => s.codigo || s.ciudad)
      .join(', ');
    const extra = chosen.length > 3 ? ` +${chosen.length - 3}` : '';
    return {
      summary: `${chosen.length} centros (${preview}${extra})`,
      codes,
    };
  };

  const triggerLocalCopy = async (text: string, field: 'link' | 'message', toastMsg: string) => {
    if (onCopyText) {
      await onCopyText(text, toastMsg);
    } else {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // Ignore if unavailable
      }
    }
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2600);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = nombre.trim();
    const cleanEmail = normalizedTargetEmail;

    if (!cleanName || cleanName.length < 2) {
      setFormError('Introduce el nombre completo del usuario.');
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Introduce una dirección de correo electrónico válida.');
      return;
    }

    if (ADMIN_EMAILS.includes(cleanEmail) && (!userToEdit || userToEdit.email.toLowerCase() !== cleanEmail)) {
      setFormError('Este correo ya dispone de acceso maestro permanente como administrador raíz.');
      return;
    }

    const duplicate = existingUsers.find(
      (u) => u.email.toLowerCase().trim() === cleanEmail && u.id !== userToEdit?.id
    );
    if (duplicate) {
      setFormError(`El correo ${cleanEmail} ya está registrado en la lista de usuarios.`);
      return;
    }

    const centros = buildCentrosResumen();
    if (!allSchools && centros.codes.length === 0) {
      setFormError('Selecciona al menos un centro educativo o marca "Todos los centros".');
      return;
    }

    const payload: UserPermissionItem = {
      id: userToEdit?.id || `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nombre: cleanName,
      email: cleanEmail,
      rol,
      centrosAsignados: centros.summary,
      schoolCodes: centros.codes,
      ultimoAcceso: userToEdit
        ? userToEdit.ultimoAcceso
        : isDirectAdd
        ? `Alta directa · ${formatNowShort()}`
        : 'Pendiente de primer acceso',
      activo: isProtectedSelfOrRoot ? true : activo,
      invitationStatus: userToEdit
        ? userToEdit.invitationStatus || 'pendiente'
        : isDirectAdd
        ? 'aceptada'
        : 'pendiente',
      invitedAt: userToEdit?.invitedAt || new Date().toISOString(),
      invitedBy: userToEdit?.invitedBy || currentAdminEmail || 'rhformulario@colegiosconsolacion.com',
      inviteToken: userToEdit?.inviteToken || generateSecureInviteToken(),
      notas: notas.trim() || undefined,
    };

    setIsSaving(true);
    try {
      await onSave(payload, !isEditing, mode);
      if (!isEditing && mode === 'invite') {
        setCreatedInviteUser(payload);
      } else {
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!userToEdit || !onDelete || isProtectedSelfOrRoot) return;
    setIsSaving(true);
    try {
      await onDelete(userToEdit.id);
    } finally {
      setIsSaving(false);
    }
  };

  const generatedInviteUrl = createdInviteUser
    ? buildInviteUrl
      ? buildInviteUrl(createdInviteUser)
      : `${typeof window !== 'undefined' ? window.location.origin : ''}/?invite=${encodeURIComponent(
          createdInviteUser.inviteToken || ''
        )}&email=${encodeURIComponent(createdInviteUser.email)}`
    : '';

  const generatedMessageText = createdInviteUser
    ? buildInviteMessageText
      ? buildInviteMessageText(createdInviteUser)
      : `Hola ${createdInviteUser.nombre},\n\nAcceso asignado (${createdInviteUser.rol}) para ${createdInviteUser.centrosAsignados}:\n${generatedInviteUrl}`
    : '';

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-neutral-950/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-neutral-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/70">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow-xs ${
                isDirectAdd ? 'bg-emerald-600' : 'bg-teal-600'
              }`}
            >
              {isDirectAdd ? <Plus className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                {createdInviteUser
                  ? 'Invitación Creada y Lista para Compartir'
                  : isEditing
                  ? 'Editar Usuario y Permisos'
                  : isDirectAdd
                  ? 'Añadir Nuevo Usuario'
                  : 'Invitar Nuevo Usuario'}
              </h3>
              <p className="text-xs text-neutral-500">
                {createdInviteUser
                  ? 'El usuario ya tiene acceso autorizado. Envíale su enlace o mensaje por Gmail, correo o WhatsApp.'
                  : isEditing
                  ? 'Actualiza el rol, los centros autorizados o el estado de acceso.'
                  : isDirectAdd
                  ? 'Da de alta directa al usuario como activo con su rol y centros autorizados.'
                  : 'Asigna rol y centros para generar su enlace personal de invitación.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-xl transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 2: Invitation Created & Share View */}
        {createdInviteUser ? (
          <div className="overflow-y-auto p-6 space-y-5 flex-1">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-950 space-y-0.5">
                <p className="font-bold text-sm">
                  {createdInviteUser.nombre} ({createdInviteUser.email}) guardado correctamente
                </p>
                <p>
                  Rol: <strong>{createdInviteUser.rol}</strong> · Centros:{' '}
                  <strong>{createdInviteUser.centrosAsignados}</strong>
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-neutral-700">
                Enlace personal de activación
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={generatedInviteUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 px-3 py-2 text-xs font-mono rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-800 focus:outline-none focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={() =>
                    void triggerLocalCopy(
                      generatedInviteUrl,
                      'link',
                      `Enlace personal copiado para ${createdInviteUser.email}`
                    )
                  }
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {copiedField === 'link' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedField === 'link' ? 'Copiado' : 'Copiar enlace'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-neutral-700">
                  Mensaje de invitación listo para enviar
                </label>
                <button
                  type="button"
                  onClick={() =>
                    void triggerLocalCopy(
                      generatedMessageText,
                      'message',
                      'Mensaje completo de invitación copiado al portapapeles.'
                    )
                  }
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedField === 'message' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'message' ? 'Mensaje copiado' : 'Copiar mensaje completo'}</span>
                </button>
              </div>
              <textarea
                readOnly
                rows={6}
                value={generatedMessageText}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-800 focus:outline-none focus:border-teal-600 resize-none"
              />
            </div>

            <div className="flex items-center justify-between flex-wrap gap-2.5 pt-3 border-t border-neutral-100">
              <div className="flex items-center gap-2 flex-wrap">
                {buildGmailComposeHref && (
                  <a
                    href={buildGmailComposeHref(createdInviteUser)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Abrir en Gmail Web</span>
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </a>
                )}
                {buildMailtoHref && (
                  <a
                    href={buildMailtoHref(createdInviteUser)}
                    className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>App de correo</span>
                  </a>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Listo
              </button>
            </div>
          </div>
        ) : (
          /* Form Body */
          <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {/* Nombre y Correo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Nombre completo *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="Ej. Ana María Torres"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 bg-neutral-50 text-neutral-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Correo electrónico *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="nombre@colegiosconsolacion.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 bg-neutral-50 text-neutral-900 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Rol selector */}
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-2">
                Rol y Nivel de Permisos *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {USER_ROLE_DEFINITIONS.map((def) => {
                  const selected = rol === def.rol;
                  return (
                    <button
                      key={def.rol}
                      type="button"
                      onClick={() => setRol(def.rol)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                        selected
                          ? 'bg-teal-50/90 border-teal-500 ring-1 ring-teal-500/25'
                          : 'bg-white border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                          selected ? 'bg-teal-600 border-teal-600 text-white' : 'border-neutral-300 bg-white'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-neutral-900">{def.rol}</p>
                        <p className="text-[11px] text-neutral-500 leading-snug mt-0.5">{def.shortDesc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Centros asignados */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="block text-xs font-semibold text-neutral-700">
                  Centros Educativos Autorizados
                </label>
                <div className="inline-flex rounded-xl border border-neutral-200 bg-neutral-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setAllSchools(true)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      allSchools ? 'bg-white text-teal-800 shadow-2xs' : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    Todos los centros
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllSchools(false)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      !allSchools ? 'bg-white text-teal-800 shadow-2xs' : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    Seleccionar centros ({selectedCodes.length})
                  </button>
                </div>
              </div>

              {allSchools ? (
                <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-teal-900 flex items-center gap-2">
                  <Building className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>
                    El usuario tendrá visibilidad sobre los <strong>{sortedSchools.length}</strong> centros y la Sede de la Fundación.
                  </span>
                </div>
              ) : (
                <div className="border border-neutral-200 rounded-xl overflow-hidden bg-neutral-50/50">
                  <div className="p-2.5 bg-white border-b border-neutral-200 flex items-center gap-2">
                    <Search className="w-4 h-4 text-neutral-400 shrink-0" />
                    <input
                      type="text"
                      placeholder="Filtrar colegio por nombre, ciudad, código o zona..."
                      value={schoolQuery}
                      onChange={(e) => setSchoolQuery(e.target.value)}
                      className="w-full text-xs bg-transparent focus:outline-none text-neutral-800"
                    />
                    {selectedCodes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCodes([])}
                        className="text-[11px] font-semibold text-neutral-500 hover:text-neutral-800 whitespace-nowrap cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                  <div className="max-h-44 overflow-y-auto p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {filteredSchools.map((s) => {
                      const codeKey = s.codigo || s.id;
                      const checked = selectedCodes.includes(codeKey);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleSchoolCode(codeKey)}
                          className={`px-2.5 py-2 rounded-lg border text-left text-xs flex items-center gap-2 transition-colors cursor-pointer ${
                            checked
                              ? 'bg-teal-50 border-teal-400 text-teal-950 font-semibold'
                              : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-300'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              checked ? 'bg-teal-600 border-teal-600 text-white' : 'border-neutral-300'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </div>
                          <span className="truncate">
                            {s.codigo ? `[${s.codigo}] ` : ''}
                            {s.nombre}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Estado & Notas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-neutral-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-teal-600" />
                    <span>Estado de acceso</span>
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    {isProtectedSelfOrRoot
                      ? 'Protegido (cuenta actual o maestra)'
                      : activo
                      ? 'Autorizado para entrar al portal'
                      : 'Acceso bloqueado temporalmente'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isProtectedSelfOrRoot}
                  onClick={() => setActivo((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                    activo
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-rose-100 text-rose-800 border border-rose-300'
                  }`}
                >
                  {activo ? 'Activo' : 'Desactivado'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Notas internas (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Dirección Pedagógica Primaria · Reus"
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 bg-neutral-50 text-neutral-900"
                />
              </div>
            </div>

            {/* Invite Link Preview & Actions when editing */}
            {isEditing && userToEdit && (
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {userToEdit.invitationStatus === 'aceptada' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Mail className="w-4 h-4 text-amber-600" />
                    )}
                    <span className="text-xs font-bold text-neutral-900">
                      {userToEdit.invitationStatus === 'aceptada'
                        ? `Acceso activo · Último registro: ${userToEdit.ultimoAcceso}`
                        : 'Invitación pendiente de primer acceso'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {buildInviteUrl && onCopyText && (
                    <button
                      type="button"
                      onClick={() =>
                        void triggerLocalCopy(
                          buildInviteUrl(userToEdit),
                          'link',
                          `Enlace personal copiado para ${userToEdit.email}`
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-white border border-neutral-200 hover:bg-neutral-100 text-neutral-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-teal-600" />
                      <span>Copiar enlace personal</span>
                    </button>
                  )}
                  {buildGmailComposeHref && (
                    <a
                      href={buildGmailComposeHref(userToEdit)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Gmail Web</span>
                    </a>
                  )}
                  {buildMailtoHref && (
                    <a
                      href={buildMailtoHref(userToEdit)}
                      className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>App de correo</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Footer Buttons */}
            <div className="pt-4 border-t border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                {isEditing && onDelete && userToEdit && !isProtectedSelfOrRoot ? (
                  confirmDelete ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-rose-700">¿Eliminar usuario?</span>
                      <button
                        type="button"
                        onClick={() => void handleConfirmDelete()}
                        disabled={isSaving}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Sí, eliminar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-medium cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Eliminar acceso</span>
                    </button>
                  )
                ) : isProtectedSelfOrRoot ? (
                  <span className="text-[11px] text-neutral-500 inline-flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" />
                    Cuenta protegida contra eliminación
                  </span>
                ) : null}
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-700 hover:bg-neutral-100 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className={`px-5 py-2 rounded-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:bg-neutral-300 ${
                    isDirectAdd ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-teal-600 hover:bg-teal-700'
                  }`}
                >
                  {isEditing ? (
                    <Save className="w-4 h-4" />
                  ) : isDirectAdd ? (
                    <Plus className="w-4 h-4" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  <span>
                    {isEditing
                      ? 'Guardar Permisos'
                      : isDirectAdd
                      ? 'Añadir Usuario'
                      : 'Generar Invitación'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
