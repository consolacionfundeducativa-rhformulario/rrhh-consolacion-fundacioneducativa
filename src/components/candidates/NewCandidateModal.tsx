import React, { useState } from 'react';
import { X, UserPlus, GraduationCap, Mail, Phone, MapPin, Building, ShieldCheck } from 'lucide-react';
import { Candidate, ThemeConfig } from '../../types';

interface NewCandidateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCandidate: (candidateData: {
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
  }) => void;
  theme: ThemeConfig;
}

export const NewCandidateModal: React.FC<NewCandidateModalProps> = ({
  isOpen,
  onClose,
  onAddCandidate,
  theme,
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

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !apellidos.trim()) {
      alert('Por favor, introduzca al menos el nombre y los apellidos del candidato.');
      return;
    }

    onAddCandidate({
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

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-3xl shadow-2xl border border-neutral-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 bg-neutral-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black shadow-xs">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-lg">Nuevo Candidato / Docente</h3>
              <p className="text-xs text-neutral-400 font-medium">
                Alta manual de aspirante en el repositorio oficial de selección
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
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 font-bold text-neutral-900"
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
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 font-bold text-neutral-900"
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
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 font-medium text-neutral-900"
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
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 font-medium text-neutral-900"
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
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 font-medium text-neutral-900"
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
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 font-bold text-neutral-900 bg-neutral-50 cursor-pointer"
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
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 font-bold text-neutral-900"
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
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 font-medium text-neutral-900"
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
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 font-bold text-neutral-900 bg-neutral-50 cursor-pointer"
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
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 font-bold text-neutral-900 bg-neutral-50 cursor-pointer"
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
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 text-neutral-900 font-medium"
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
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 text-neutral-900 font-medium"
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
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs transition-all shadow-md shadow-blue-500/20 cursor-pointer flex items-center gap-2 active:scale-98"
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
