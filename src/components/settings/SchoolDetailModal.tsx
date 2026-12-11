import React, { useState, useEffect } from 'react';
import {
  X,
  Building,
  MapPin,
  Phone,
  Mail,
  User,
  Users,
  FolderOpen,
  CheckCircle,
  Save,
  Trash2,
  ExternalLink,
  GraduationCap
} from 'lucide-react';
import { SchoolRecord, COLEGIOS_ZONAS } from '../../data/settingsMock';
import { VacancyEtapa, ThemeConfig } from '../../types';

interface SchoolDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (school: SchoolRecord) => void;
  onDelete?: (schoolId: string) => void;
  schoolToEdit: SchoolRecord | null;
  theme: ThemeConfig;
}

export const SchoolDetailModal: React.FC<SchoolDetailModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  schoolToEdit,
  theme,
}) => {
  const [formData, setFormData] = useState<SchoolRecord>({
    id: '',
    codigo: '',
    nombre: '',
    ciudad: '',
    provincia: '',
    comunidadAutonoma: '',
    zona: 'Levante',
    direccion: '',
    telefono: '',
    tutorRrhhNombre: '',
    tutorRrhhEmail: '',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: '',
    totalDocentes: 45,
    activo: true
  });

  useEffect(() => {
    if (schoolToEdit) {
      setFormData(schoolToEdit);
    } else {
      setFormData({
        id: `col-${Date.now()}`,
        codigo: '',
        nombre: '',
        ciudad: '',
        provincia: '',
        comunidadAutonoma: 'Comunidad Valenciana',
        zona: 'Levante',
        direccion: '',
        telefono: '',
        tutorRrhhNombre: '',
        tutorRrhhEmail: '',
        etapasImpartidas: ['INF', 'PRIM', 'SEC', 'PAS'],
        driveFolderUrl: 'https://drive.google.com/drive/folders/claustro-nuevo-centro',
        totalDocentes: 35,
        activo: true
      });
    }
  }, [schoolToEdit, isOpen]);

  if (!isOpen) return null;

  const toggleEtapa = (etapa: VacancyEtapa) => {
    if (formData.etapasImpartidas.includes(etapa)) {
      if (formData.etapasImpartidas.length > 1) {
        setFormData({
          ...formData,
          etapasImpartidas: formData.etapasImpartidas.filter((e) => e !== etapa)
        });
      }
    } else {
      setFormData({
        ...formData,
        etapasImpartidas: [...formData.etapasImpartidas, etapa]
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.codigo.trim() || !formData.nombre.trim()) {
      alert('Por favor, indica el Código y Nombre del Colegio.');
      return;
    }
    onSave(formData);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full my-6 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-brand-900 to-indigo-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center font-bold text-white border border-white/20">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase text-amber-300">
                  DIRECTORIO MAESTRO DE COLEGIOS
                </span>
                {formData.codigo && (
                  <span className="font-mono text-xs font-bold bg-white/20 px-2 py-0.5 rounded">
                    CÓDIGO {formData.codigo}
                  </span>
                )}
              </div>
              <h3 className="text-xl font-black text-white">
                {schoolToEdit ? `Editar Ficha: ${schoolToEdit.nombre}` : 'Añadir Nuevo Colegio / Sede'}
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-white/70 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-7 overflow-y-auto space-y-5 flex-1 text-sm bg-neutral-50/40">
          {/* Código y Nombre */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-3">
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1.5">
                Código *
              </label>
              <input
                type="text"
                required
                maxLength={4}
                placeholder="Ej. 19"
                value={formData.codigo}
                onChange={(e) => setFormData({ ...formData, codigo: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2.5 font-mono font-black text-sm text-center rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 shadow-2xs"
              />
            </div>

            <div className="sm:col-span-9">
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1.5">
                Nombre Oficial del Colegio *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Colegio Ntra. Sra. Consolación-Benicarlo"
                value={formData.nombre}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                className="w-full px-4 py-2.5 font-bold text-sm rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 shadow-2xs"
              />
            </div>
          </div>

          {/* Localización: Ciudad, Provincia, Zona */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Ciudad / Municipio *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Castellón"
                value={formData.ciudad}
                onChange={(e) => setFormData({ ...formData, ciudad: e.target.value })}
                className="w-full px-3 py-2 text-xs font-bold rounded-xl border-2 border-neutral-200 bg-white text-neutral-900 focus:outline-none focus:border-brand-600"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Provincia *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Castellón"
                value={formData.provincia}
                onChange={(e) => setFormData({ ...formData, provincia: e.target.value })}
                className="w-full px-3 py-2 text-xs font-bold rounded-xl border-2 border-neutral-200 bg-white text-neutral-900 focus:outline-none focus:border-brand-600"
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1 flex items-center justify-between">
                <span>Zona de Gestión *</span>
                <span className="text-[10px] text-brand-600 font-bold lowercase">
                  (red oficial consolación)
                </span>
              </label>
              <select
                value={formData.zona}
                onChange={(e) => setFormData({ ...formData, zona: e.target.value })}
                className="w-full px-3 py-2 text-xs font-black rounded-xl border-2 border-neutral-200 bg-white text-neutral-900 cursor-pointer focus:outline-none focus:border-brand-600 shadow-2xs"
              >
                {COLEGIOS_ZONAS.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.descripcion}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Plantilla de Docentes, Teléfono y Dirección */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            {/* Campo: Número de Docentes (Solicitado expresamente) */}
            <div className="sm:col-span-4 p-3 rounded-2xl bg-brand-50/70 border-2 border-brand-200">
              <label className="block text-xs font-black text-brand-950 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-brand-700" />
                <span>Nº de Docentes (Plantilla) *</span>
              </label>
              <input
                type="number"
                min={1}
                max={300}
                required
                placeholder="Ej. 45"
                value={formData.totalDocentes || ''}
                onChange={(e) => setFormData({ ...formData, totalDocentes: Math.max(1, parseInt(e.target.value, 10) || 0) })}
                className="w-full px-3 py-2 font-mono font-black text-sm text-center rounded-xl border-2 border-brand-300 focus:outline-none focus:border-brand-600 bg-white text-brand-950 shadow-2xs"
              />
              <p className="text-[10px] text-brand-700/80 font-semibold mt-1">
                Total docentes en plantilla activa.
              </p>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-brand-600" />
                <span>Teléfono de Secretaría</span>
              </label>
              <input
                type="text"
                placeholder="+34 964 000 000"
                value={formData.telefono}
                onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border-2 border-neutral-200 bg-white text-neutral-900 focus:outline-none focus:border-brand-600 shadow-2xs"
              />
              <p className="text-[10px] text-neutral-500 font-medium mt-1">
                Centralita o teléfono de contacto.
              </p>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-brand-600" />
                <span>Dirección Física</span>
              </label>
              <input
                type="text"
                placeholder="C/ Mayor, 28, CP 12001"
                value={formData.direccion}
                onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                className="w-full px-3 py-2 text-xs font-medium rounded-xl border-2 border-neutral-200 bg-white text-neutral-900 focus:outline-none focus:border-brand-600 shadow-2xs"
              />
              <p className="text-[10px] text-neutral-500 font-medium mt-1">
                Calle, número y código postal.
              </p>
            </div>
          </div>

          {/* Tutor / Referente de RRHH */}
          <div className="p-4 rounded-2xl bg-white border-2 border-neutral-200 space-y-3 shadow-2xs">
            <span className="text-xs font-black text-neutral-800 uppercase tracking-wider flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-brand-600" />
              <span>Persona / Tutor de RRHH de Referencia en el Centro</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1">
                  Nombre y Apellidos:
                </label>
                <input
                  type="text"
                  placeholder="D. Carlos Herrero"
                  value={formData.tutorRrhhNombre}
                  onChange={(e) => setFormData({ ...formData, tutorRrhhNombre: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-neutral-300 bg-neutral-50/50 text-neutral-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1">
                  Correo Electrónico Oficial:
                </label>
                <input
                  type="email"
                  placeholder="rrhh.centro@colegiosconsolacion.com"
                  value={formData.tutorRrhhEmail}
                  onChange={(e) => setFormData({ ...formData, tutorRrhhEmail: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono font-semibold rounded-xl border border-neutral-300 bg-neutral-50/50 text-neutral-900"
                />
              </div>
            </div>
          </div>

          {/* Etapas Impartidas en este centro */}
          <div>
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-brand-600" />
              <span>Etapas Educativas Impartidas (Marcar todas las que apliquen)</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'AULA_03', label: 'Aula Infantil (0-3)' },
                  { id: 'INF', label: 'Educación Infantil (INF)' },
                  { id: 'PRIM', label: 'Educación Primaria (PRIM)' },
                  { id: 'SEC', label: 'Secundaria (SEC)' },
                  { id: 'BACH', label: 'Bachillerato (BACH)' },
                  { id: 'CFGM', label: 'Grado Medio (Tortosa)' },
                  { id: 'FP', label: 'Formación Prof. (Reus)' },
                  { id: 'PAS', label: 'Personal PAS' }
                ] as const
              ).map((etapa) => {
                const isChecked = formData.etapasImpartidas.includes(etapa.id);
                return (
                  <button
                    key={etapa.id}
                    type="button"
                    onClick={() => toggleEtapa(etapa.id)}
                    className={`p-2.5 rounded-xl border-2 text-xs font-bold text-center transition-all cursor-pointer ${
                      isChecked
                        ? 'bg-brand-50 border-brand-500 text-brand-900 shadow-2xs'
                        : 'bg-white border-neutral-200 text-neutral-500 hover:bg-neutral-50'
                    }`}
                  >
                    <span>{etapa.label}</span>
                    {isChecked && <CheckCircle className="w-3.5 h-3.5 text-brand-600 mx-auto mt-1" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Enlace Carpeta Google Drive */}
          <div>
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5 text-amber-600" />
              <span>Carpeta Raíz en Google Drive (Documentación del Centro)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                placeholder="https://drive.google.com/drive/folders/claustro-centro"
                value={formData.driveFolderUrl}
                onChange={(e) => setFormData({ ...formData, driveFolderUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs font-mono font-semibold rounded-xl border-2 border-neutral-200 bg-white text-neutral-900 shadow-2xs"
              />
              {formData.driveFolderUrl && (
                <a
                  href={formData.driveFolderUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2.5 rounded-xl border border-neutral-300 hover:bg-neutral-100 text-neutral-700 cursor-pointer shrink-0"
                  title="Abrir carpeta en Google Drive"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>

          {/* Switch Activo / Inactivo */}
          <div className="p-3.5 rounded-2xl bg-white border-2 border-neutral-200 flex items-center justify-between">
            <div>
              <span className="text-xs font-black text-neutral-900 block">
                Estado del Colegio en la Red
              </span>
              <span className="text-[11px] text-neutral-500">
                Los colegios inactivos no aparecerán en los formularios de nuevas vacantes ni candidaturas.
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.activo}
                onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-neutral-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-600"></div>
            </label>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-neutral-100 border-t-2 border-neutral-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            {schoolToEdit && onDelete && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`¿Seguro que deseas eliminar la ficha del centro "${schoolToEdit.nombre}"?`)) {
                    onDelete(schoolToEdit.id);
                    onClose();
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Eliminar Centro</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setFormData({
                  ...formData,
                  direccion: '',
                  telefono: '',
                  tutorRrhhNombre: '',
                  tutorRrhhEmail: '',
                  etapasImpartidas: [],
                  driveFolderUrl: '',
                  totalDocentes: 0
                });
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-neutral-600 hover:bg-neutral-200 text-xs font-bold transition-colors cursor-pointer"
              title="Vaciar dirección, teléfono, tutor y etapas de esta ficha"
            >
              <span>Vaciar Campos</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl border-2 border-neutral-300 text-neutral-700 hover:bg-white text-xs font-bold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={(e) => handleSubmit(e as any)}
              className="flex items-center gap-2 px-6 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black transition-all shadow-md shadow-brand-600/30 active:scale-98 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{schoolToEdit ? 'Actualizar Ficha' : 'Guardar Colegio'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
