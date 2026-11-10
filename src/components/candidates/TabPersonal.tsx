import React, { useRef } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  CreditCard,
  ShieldCheck,
  Check,
  Camera,
  Upload,
  FileText,
  Trash2,
  Eye,
  Download,
  Sparkles
} from 'lucide-react';
import { PersonalInfo } from '../../types';
import { PROVINCIAS_ESPANA } from '../../data/candidateDetailsMock';

interface TabPersonalProps {
  personal: PersonalInfo;
  onChange: (field: keyof PersonalInfo, value: string) => void;
}

export const TabPersonal: React.FC<TabPersonalProps> = ({ personal, onChange }) => {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const cvInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onChange('fotoCarnetUrl', reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onChange('cvArchivo', file.name);
      onChange('cvTamano', `${(file.size / 1024 / 1024).toFixed(1)} MB`);
      onChange('cvFechaSubida', new Date().toLocaleDateString('es-ES'));
    }
  };

  const handleRemovePhoto = () => {
    onChange('fotoCarnetUrl', '');
  };

  return (
    <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-6 sm:p-8 space-y-7">
      {/* Header */}
      <div className="pb-5 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
              PESTAÑA 1 DE 5 · DATOS PERSONALES Y CV
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-neutral-950 mt-1">
            Información Personal, Foto Carnet y Curriculum Vitae
          </h3>
          <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-0.5">
            Datos identificativos oficiales del aspirante para el expediente administrativo del claustro.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs sm:text-sm text-emerald-900 bg-emerald-100 border border-emerald-300 px-4 py-2 rounded-2xl font-bold">
          <ShieldCheck className="w-5 h-5 text-emerald-700" />
          <span>Identidad Verificada Oficialmente</span>
        </div>
      </div>

      {/* BLOQUE DESTACADO: SUBIDA DE FOTO CARNET Y SUBIDA DE CV */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-5 sm:p-6 rounded-3xl bg-blue-50/40 border-2 border-blue-100">
        {/* Subir Foto Carnet (Col span 4) */}
        <div className="md:col-span-4 bg-white p-5 rounded-2xl border-2 border-blue-200/80 shadow-2xs flex flex-col items-center text-center space-y-3">
          <span className="text-xs font-black text-neutral-900 uppercase tracking-wider block">
            Foto Carnet Oficial
          </span>

          <div className="relative group">
            {personal.fotoCarnetUrl ? (
              <img
                src={personal.fotoCarnetUrl}
                alt={`${personal.nombre} ${personal.apellidos}`}
                className="w-28 h-36 rounded-2xl object-cover border-2 border-blue-300 shadow-sm"
              />
            ) : (
              <div className="w-28 h-36 rounded-2xl bg-gradient-to-tr from-blue-900 to-indigo-700 text-amber-300 font-black text-3xl flex items-center justify-center border-2 border-blue-300 shadow-sm">
                {personal.nombre ? personal.nombre[0] : 'U'}
                {personal.apellidos ? personal.apellidos[0] : ''}
              </div>
            )}

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="absolute inset-0 bg-black/40 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Cambiar</span>
            </button>
          </div>

          <input
            type="file"
            ref={photoInputRef}
            onChange={handlePhotoUpload}
            accept="image/*"
            className="hidden"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{personal.fotoCarnetUrl ? 'Cambiar Foto' : 'Subir Foto Carnet'}</span>
            </button>

            {personal.fotoCarnetUrl && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="p-1.5 text-neutral-400 hover:text-rose-600 rounded-xl hover:bg-neutral-100 transition-colors cursor-pointer"
                title="Quitar foto carnet"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <p className="text-[11px] text-neutral-500 font-medium">
            Formato vertical carnet (JPG, PNG). Se utiliza en la credencial escolar y en los informes oficiales.
          </p>
        </div>

        {/* Subir Curriculum Vitae (Col span 8) */}
        <div className="md:col-span-8 bg-white p-5 rounded-2xl border-2 border-blue-200/80 shadow-2xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-neutral-900 uppercase tracking-wider flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Curriculum Vitae Actualizado (PDF)</span>
              </span>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                ✓ Documento en Expediente
              </span>
            </div>

            {/* Current CV status card */}
            <div className="mt-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h5 className="font-bold text-xs sm:text-sm text-neutral-950 font-mono">
                    {personal.cvArchivo || `CV_${personal.nombre || 'Docente'}_${personal.apellidos || 'Consolacion'}_2026.pdf`}
                  </h5>
                  <p className="text-[11px] text-neutral-500 font-medium">
                    Tamaño: {personal.cvTamano || '2.4 MB'} · Subido: {personal.cvFechaSubida || '15/09/2026'} · Formato PDF oficial
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => alert(`Previsualizando ${personal.cvArchivo || 'CV Oficial'}...`)}
                  className="p-2 text-neutral-600 hover:text-blue-600 rounded-lg hover:bg-white border border-neutral-200 transition-colors cursor-pointer"
                  title="Ver documento"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => alert(`Descargando ${personal.cvArchivo || 'CV Oficial'}...`)}
                  className="p-2 text-neutral-600 hover:text-blue-600 rounded-lg hover:bg-white border border-neutral-200 transition-colors cursor-pointer"
                  title="Descargar documento"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Action button to upload / replace CV */}
          <div className="pt-2 border-t border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="file"
              ref={cvInputRef}
              onChange={handleCvUpload}
              accept=".pdf,.doc,.docx"
              className="hidden"
            />
            <p className="text-xs text-neutral-500 font-medium">
              Sube el CV completo en PDF con el historial docente, publicaciones y méritos.
            </p>

            <button
              type="button"
              onClick={() => cvInputRef.current?.click()}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98 shrink-0"
            >
              <Upload className="w-4 h-4" />
              <span>Subir / Reemplazar CV</span>
            </button>
          </div>
        </div>
      </div>

      {/* FORMULARIO DE DATOS IDENTIFICATIVOS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
        {/* DNI / NIE */}
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
            DNI / NIE *
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-blue-600">
              <CreditCard className="w-5 h-5" />
            </div>
            <input
              type="text"
              value={personal.dni}
              onChange={(e) => onChange('dni', e.target.value.toUpperCase())}
              placeholder="Ej. 12345678Z"
              className="w-full pl-12 pr-4 py-3 text-sm sm:text-base font-mono font-black rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 transition-all text-neutral-950 bg-neutral-50/50"
            />
          </div>
          <p className="text-xs text-neutral-500 font-medium mt-1.5">
            Documento nacional de identidad oficial o permiso de residencia.
          </p>
        </div>

        {/* Nombre */}
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
            Nombre *
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-blue-600">
              <User className="w-5 h-5" />
            </div>
            <input
              type="text"
              value={personal.nombre}
              onChange={(e) => onChange('nombre', e.target.value)}
              placeholder="Nombre de pila"
              className="w-full pl-12 pr-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 transition-all text-neutral-950"
            />
          </div>
        </div>

        {/* Apellidos */}
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
            Apellidos *
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-blue-600">
              <User className="w-5 h-5" />
            </div>
            <input
              type="text"
              value={personal.apellidos}
              onChange={(e) => onChange('apellidos', e.target.value)}
              placeholder="Primer y segundo apellido"
              className="w-full pl-12 pr-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 transition-all text-neutral-950"
            />
          </div>
        </div>

        {/* Fecha de nacimiento */}
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
            Fecha de nacimiento *
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-blue-600">
              <Calendar className="w-5 h-5" />
            </div>
            <input
              type="date"
              value={personal.fechaNacimiento}
              onChange={(e) => onChange('fechaNacimiento', e.target.value)}
              className="w-full pl-12 pr-4 py-3 text-sm sm:text-base font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 transition-all text-neutral-950 bg-white"
            />
          </div>
          <p className="text-xs text-neutral-500 font-medium mt-1.5">
            Para baremación de trienios y acreditaciones.
          </p>
        </div>

        {/* Teléfono de contacto */}
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
            Teléfono de contacto *
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-blue-600">
              <Phone className="w-5 h-5" />
            </div>
            <input
              type="tel"
              value={personal.telefono}
              onChange={(e) => onChange('telefono', e.target.value)}
              placeholder="+34 600 000 000"
              className="w-full pl-12 pr-4 py-3 text-sm sm:text-base font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 transition-all text-neutral-950"
            />
          </div>
        </div>

        {/* Email de contacto */}
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
            Email de contacto *
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-blue-600">
              <Mail className="w-5 h-5" />
            </div>
            <input
              type="email"
              value={personal.email}
              onChange={(e) => onChange('email', e.target.value)}
              placeholder="docente@ejemplo.com"
              className="w-full pl-12 pr-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 transition-all text-neutral-950"
            />
          </div>
          <p className="text-xs text-neutral-500 font-medium mt-1.5">
            Canal preferente para convocatorias oficiales y entrevistas.
          </p>
        </div>

        {/* Ciudad de residencia */}
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
            Ciudad de residencia *
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-blue-600">
              <MapPin className="w-5 h-5" />
            </div>
            <input
              type="text"
              value={personal.ciudad}
              onChange={(e) => onChange('ciudad', e.target.value)}
              placeholder="Ej. Madrid, Castellón, Valencia..."
              className="w-full pl-12 pr-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 transition-all text-neutral-950"
            />
          </div>
        </div>

        {/* Provincia (Desplegable) */}
        <div>
          <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
            Provincia *
          </label>
          <div className="relative">
            <select
              value={personal.provincia}
              onChange={(e) => onChange('provincia', e.target.value)}
              className="w-full px-4 py-3 text-sm sm:text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 transition-all text-neutral-950 bg-white"
            >
              <option value="">Selecciona provincia</option>
              {PROVINCIAS_ESPANA.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-neutral-500 font-medium mt-1.5">
            Para asignación de zona geográfica de colegios Consolación.
          </p>
        </div>
      </div>
    </div>
  );
};
