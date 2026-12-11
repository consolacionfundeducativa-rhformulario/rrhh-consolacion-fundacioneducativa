import React from 'react';
import {
  Users,
  Briefcase,
  Calendar,
  FileSpreadsheet,
  GitCompare,
  Archive,
  Settings,
  ArrowLeft,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { NavItemId, ThemeConfig } from '../types';

interface PlaceholderViewProps {
  navId: NavItemId;
  theme: ThemeConfig;
  onBackToPanel: () => void;
}

export const PlaceholderView: React.FC<PlaceholderViewProps> = ({
  navId,
  theme,
  onBackToPanel,
}) => {
  const viewConfig: Record<
    NavItemId,
    { title: string; subtitle: string; icon: React.ReactNode; specs: string[] }
  > = {
    panel: {
      title: 'Panel',
      subtitle: 'Visión general de talento',
      icon: null,
      specs: [],
    },
    busqueda: {
      title: 'Búsqueda por palabras',
      subtitle: 'Localización integral en expedientes, PDFs y documentos adjuntos',
      icon: null,
      specs: [],
    },
    candidatos: {
      title: 'Candidatos',
      subtitle: 'Base de datos curricular y baremación de aspirantes docentes',
      icon: <Users className="w-8 h-8 text-brand-600" />,
      specs: [
        'Filtro por especialidad docente (Infantil, Primaria, Secundaria, Bachillerato)',
        'Búsqueda por titulación, máster de profesorado y nivel C1/C2 de idiomas',
        'Historial de baremación, rúbricas de entrevista y notas de simulación',
        'Carga masiva de CVs y sincronización con portales de empleo educativo',
      ],
    },
    vacantes: {
      title: 'Vacantes',
      subtitle: 'Convocatorias de plazas docentes y necesidades de claustro',
      icon: <Briefcase className="w-8 h-8 text-amber-600" />,
      specs: [
        'Publicación de convocatorias ordinarias y sustituciones temporales',
        'Definición de perfil competencial y requisitos de acreditación oficial',
        'Asignación de comisiones de selección y jefatura de departamento',
        'Seguimiento de fechas límite y previsión de inicio de curso',
      ],
    },
    'vacantes-no-docentes': {
      title: 'Vacantes No Docentes',
      subtitle: 'Convocatorias de personal no docente con búsqueda por palabras clave en el CV (PDF)',
      icon: <Briefcase className="w-8 h-8 text-teal-600" />,
      specs: [
        'Apertura de plazas no docentes sin etapas, asignaturas, idiomas acreditados ni DECA',
        'Lectura de texto completo de currículums en PDF desde Google Drive',
        'Cribado automático de candidatos afines por palabras clave en el CV',
        'Asignación directa de candidatos y exportación de listados en PDF y CSV',
      ],
    },
    calendario: {
      title: 'Calendario',
      subtitle: 'Agenda de entrevistas, pruebas didácticas y tribunales de selección',
      icon: <Calendar className="w-8 h-8 text-emerald-600" />,
      specs: [
        'Sincronización con Google Calendar y salas de reuniones / aulas de prueba',
        'Envío automático de citaciones con plantilla oficial a candidatos',
        'Gestión de disponibilidad del equipo directivo y coordinadores',
        'Vista semanal, mensual y por tribunal evaluador',
      ],
    },
    listados: {
      title: 'Listados',
      subtitle: 'Bolsas de trabajo, baremos ordenados y clasificaciones',
      icon: <FileSpreadsheet className="w-8 h-8 text-indigo-600" />,
      specs: [
        'Exportación a Excel / CSV y generación de actas oficiales de claustro en PDF',
        'Baremación automática ponderada por méritos y experiencia',
        'Clasificación por orden de mérito y reservas para sustituciones urgentes',
        'Control de consentimiento RGPD y custodia de expedientes docentes',
      ],
    },
    comparar: {
      title: 'Comparar',
      subtitle: 'Herramienta de análisis comparativo de candidatos finalistas',
      icon: <GitCompare className="w-8 h-8 text-purple-600" />,
      specs: [
        'Matriz lado a lado de 2 a 4 candidatos por vacante',
        'Comparación de competencias pedagógicas, idiomas y años de docencia',
        'Ponderación de la unidad didáctica evaluada por el tribunal',
        'Votación colegiada de la comisión de contratación',
      ],
    },
    archivo: {
      title: 'Archivo e Histórico',
      subtitle: 'Custodia documental, archivo por curso escolar y retención RGPD',
      icon: <Archive className="w-8 h-8 text-amber-600" />,
      specs: [
        'Clasificación por curso académico (2023 a 2027) y año natural',
        'Histórico de vacantes vencidas por plazo, anuladas o concluidas',
        'Expedientes de aspirantes no seleccionados y cumplimiento RGPD',
        'Reactivación inmediata a bolsa activa con trazabilidad completa',
      ],
    },
    ajustes: {
      title: 'Ajustes',
      subtitle: 'Configuración de la plataforma, roles, plantillas y baremos',
      icon: <Settings className="w-8 h-8 text-neutral-700" />,
      specs: [
        'Gestión de usuarios y permisos (Dirección, Jefatura de Estudios, Tribunales)',
        'Personalización de criterios de baremo y rúbricas de evaluación',
        'Configuración de correos de notificación y recordatorios',
        'Integraciones con sistemas de gestión escolar y colegios de la orden',
      ],
    },
  };

  const current = viewConfig[navId];

  return (
    <div className="max-w-4xl mx-auto py-8">
      <button
        onClick={onBackToPanel}
        className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 mb-6 group transition-colors"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        <span>Volver al Panel Principal</span>
      </button>

      <div className="bg-white rounded-2xl p-8 border border-neutral-200/90 shadow-xs">
        <div className="flex items-center gap-4 pb-6 border-b border-neutral-100">
          <div className="p-3.5 rounded-2xl bg-neutral-100 border border-neutral-200">
            {current.icon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xs font-bold uppercase tracking-wider text-neutral-400">
                MÓDULO PREPARADO
              </span>
              <span className="text-2xs font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                Estructura lista
              </span>
            </div>
            <h2 className="text-2xl font-bold text-neutral-900 mt-1">
              {current.title}
            </h2>
            <p className="text-sm text-neutral-500 mt-0.5">
              {current.subtitle}
            </p>
          </div>
        </div>

        <div className="mt-8">
          <h3 className="text-sm font-bold text-neutral-800 uppercase tracking-wider text-xs mb-4">
            Especificaciones y campos previstos para esta sección:
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {current.specs.map((spec, i) => (
              <div
                key={i}
                className="flex items-start gap-3 p-3.5 rounded-xl border border-neutral-100 bg-neutral-50/70"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="text-xs text-neutral-700 leading-relaxed font-medium">
                  {spec}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-8 p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Estructura arquitectónica conectada:</strong> Esta vista está lista para recibir los campos, tablas, formularios e instrucciones específicas que me indiques en el siguiente paso. Puedes volver al <strong>Panel</strong> en cualquier momento desde el menú lateral.
            </p>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={onBackToPanel}
              className="px-5 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors"
            >
              Ir a la vista "Panel"
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
