import React, { useMemo, useState } from 'react';
import { X, UserPlus, AlertTriangle, ExternalLink, GitMerge } from 'lucide-react';
import { ArchiveRecordCandidate, Candidate, CandidateDetailed, ThemeConfig } from '../../types';
import {
  buildCandidateLookupIndex,
  findDuplicateMatchByFields,
} from '../../utils/candidateDuplicates';

export interface ManualCandidateInput {
  nombre: string;
  apellidos: string;
  dni: string;
  email: string;
  telefono: string;
  department: string;
  specialty: string;
  education: string;
  bilingualLevel: string;
  deca: boolean;
  ciudad: string;
  provincia: string;
}

interface NewCandidateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCandidate: (candidateData: ManualCandidateInput) => void;
  theme: ThemeConfig;
  existingCandidates?: Candidate[];
  detailedMap?: Record<string, CandidateDetailed>;
  archivedCandidates?: ArchiveRecordCandidate[];
  onOpenExistingCandidate?: (candidateId: string) => void;
  onMergeIntoExisting?: (existingCandidateId: string, candidateData: ManualCandidateInput) => void;
}

export const NewCandidateModal: React.FC<NewCandidateModalProps> = ({
  isOpen,
  onClose,
  onAddCandidate,
  existingCandidates = [],
  detailedMap = {},
  archivedCandidates = [],
  onOpenExistingCandidate,
  onMergeIntoExisting,
}) => {
  const [nombre, setNombre] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [dni, setDni] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [department, setDepartment] = useState('Secundaria y Bachillerato');
  const [specialty, setSpecialty] = useState('');
  const [education, setEducation] = useState('');
  const [bilingualLevel, setBilingualLevel] = useState('B2');
  const [deca, setDeca] = useState(false);
  const [ciudad, setCiudad] = useState('');
  const [provincia, setProvincia] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const lookupIndex = useMemo(
    () => (isOpen ? buildCandidateLookupIndex(existingCandidates, detailedMap, archivedCandidates) : null),
    [isOpen, existingCandidates, detailedMap, archivedCandidates]
  );

  const liveDuplicate = useMemo(() => {
    if (!isOpen || !lookupIndex) return null;
    if (!dni.trim() && !email.trim()) return null;
    return findDuplicateMatchByFields({ dni, email }, lookupIndex);
  }, [isOpen, dni, email, lookupIndex]);

  if (!isOpen) return null;

  const buildPayload = (): ManualCandidateInput => ({
    nombre: nombre.trim(),
    apellidos: apellidos.trim(),
    dni: dni.trim(),
    email: email.trim(),
    telefono: telefono.trim(),
    department,
    specialty: specialty.trim(),
    education: education.trim(),
    bilingualLevel,
    deca,
    ciudad: ciudad.trim(),
    provincia: provincia.trim(),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !apellidos.trim()) {
      setFormError('Por favor, introduzca al menos el nombre y los apellidos del candidato.');
      return;
    }
    if (liveDuplicate) {
      setFormError(
        `Ya existe una ficha registrada con ese ${liveDuplicate.matchType === 'dni' ? 'DNI' : 'Email'} (${liveDuplicate.existingCandidate.name}). Utiliza "Actualizar y fusionar" o abre la ficha existente.`
      );
      return;
    }
    setFormError(null);
    onAddCandidate(buildPayload());
    onClose();
  };

  const handleMergeExisting = () => {
    if (!liveDuplicate) return;
    if (!nombre.trim() && !apellidos.trim() && !liveDuplicate.existingCandidate.name) {
      setFormError('Introduce los datos que deseas actualizar o fusionar.');
      return;
    }
    setFormError(null);
    if (onMergeIntoExisting && liveDuplicate.source === 'active') {
      onMergeIntoExisting(liveDuplicate.existingCandidate.id, buildPayload());
    } else {
      onAddCandidate(buildPayload());
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-3xl shadow-2xl border border-neutral-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 bg-neutral-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center font-black shadow-xs">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-lg">Nuevo Candidato / Docente</h3>
              <p className="text-xs text-neutral-400 font-medium">
                Alta manual con control automático de duplicados por DNI y Email
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1 text-sm">
          {formError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {liveDuplicate && (
            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-amber-950">
                    Candidato duplicado detectado por {liveDuplicate.matchType === 'dni' ? 'DNI / NIE' : 'Email'} ({liveDuplicate.matchedValue})
                  </p>
                  <p className="text-xs text-amber-900 mt-0.5">
                    Ficha existente: <strong>{liveDuplicate.existingCandidate.name}</strong> ·{' '}
                    {liveDuplicate.source === 'archived'
                      ? `En Archivo e Histórico (${liveDuplicate.archiveRecord?.motivoLabel || 'Histórico'} · Curso ${liveDuplicate.archiveRecord?.cursoEscolar || ''})`
                      : `${liveDuplicate.existingCandidate.stageLabel} · ${liveDuplicate.existingCandidate.specialty}`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {liveDuplicate.source === 'active' && onOpenExistingCandidate && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenExistingCandidate(liveDuplicate.existingCandidate.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 text-xs font-bold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Ver ficha existente</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleMergeExisting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer"
                >
                  <GitMerge className="w-3.5 h-3.5" />
                  <span>
                    {liveDuplicate.source === 'archived'
                      ? 'Reactivar y fusionar con historial'
                      : 'Actualizar y fusionar con ficha existente'}
                  </span>
                </button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                Nombre *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Ana María"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 font-bold text-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                Apellidos *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. García López"
                value={apellidos}
                onChange={(e) => setApellidos(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 font-bold text-neutral-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                DNI / NIF
              </label>
              <input
                type="text"
                placeholder="Ej. 12345678X"
                value={dni}
                onChange={(e) => setDni(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 font-medium text-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                Correo Electrónico
              </label>
              <input
                type="email"
                placeholder="correo@ejemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 font-medium text-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                Teléfono
              </label>
              <input
                type="text"
                placeholder="600000000"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 font-medium text-neutral-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                Departamento / Etapa
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 font-bold text-neutral-900 bg-neutral-50 cursor-pointer"
              >
                <option value="Secundaria y Bachillerato">Secundaria y Bachillerato</option>
                <option value="Educación Primaria">Educación Primaria</option>
                <option value="Educación Infantil">Educación Infantil</option>
                <option value="Departamento de Orientación">Departamento de Orientación</option>
                <option value="Área STEM & Nuevas Tecnologías">Área STEM & Nuevas Tecnologías</option>
                <option value="Idiomas">Idiomas</option>
                <option value="Personal PAS / Administración">Personal PAS / Administración</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                Especialidad / Plaza
              </label>
              <input
                type="text"
                placeholder="Ej. Matemáticas, Inglés, Educación Infantil..."
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 font-bold text-neutral-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
              Titulación Académica Principal
            </label>
            <input
              type="text"
              placeholder="Ej. Grado en Filología Inglesa + Máster del Profesorado"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 font-medium text-neutral-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                Nivel de Idioma (Inglés)
              </label>
              <select
                value={bilingualLevel}
                onChange={(e) => setBilingualLevel(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 font-bold text-neutral-900 bg-neutral-50 cursor-pointer"
              >
                <option value="A2">A2 (Básico)</option>
                <option value="B1">B1 (Intermedio)</option>
                <option value="B2">B2 (Intermedio Alto - Bilingüe)</option>
                <option value="C1">C1 (Avanzado - C1)</option>
                <option value="C2">C2 (Competencia Bilingüe Plena)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                DECA (Religión Católica)
              </label>
              <select
                value={deca ? 'si' : 'no'}
                onChange={(e) => setDeca(e.target.value === 'si')}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 font-bold text-neutral-900 bg-neutral-50 cursor-pointer"
              >
                <option value="si">Sí (Posee DECA)</option>
                <option value="no">No posee DECA</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                  Ciudad
                </label>
                <input
                  type="text"
                  placeholder="Ciudad"
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 text-neutral-900 font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                  Provincia
                </label>
                <input
                  type="text"
                  placeholder="Provincia"
                  value={provincia}
                  onChange={(e) => setProvincia(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 text-neutral-900 font-medium"
                />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-neutral-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-bold text-xs transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-black text-xs transition-all shadow-md shadow-brand-500/20 cursor-pointer flex items-center gap-2 active:scale-98"
            >
              <UserPlus className="w-4 h-4" />
              <span>Guardar y Registrar Candidato</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
