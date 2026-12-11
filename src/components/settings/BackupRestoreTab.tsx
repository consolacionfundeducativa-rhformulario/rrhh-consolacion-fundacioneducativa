import React, { useState } from 'react';
import { Download, FileSpreadsheet, ShieldAlert } from 'lucide-react';
import type {
  ArchiveRecordCandidate,
  ArchiveRecordVacancy,
  CalendarEvent,
  Candidate,
  CandidateDetailed,
  VacancyItem,
} from '../../types';
import {
  getDropdownsSettings,
  getFundacionSettings,
  getSchoolsSettings,
  getTaxonomiesSettings,
  getUsersAccessSettings,
} from '../../utils/fundacionStorage';
import { Button, Section } from '../ui';

interface BackupRestoreTabProps {
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  vacancies: VacancyItem[];
  archivedCandidates: ArchiveRecordCandidate[];
  archivedVacancies: ArchiveRecordVacancy[];
  calendarEvents: CalendarEvent[];
  /** Descarga las fichas que falten y devuelve todas. */
  onEnsureAllCandidateDetails?: () => Promise<Record<string, CandidateDetailed>>;
  showToast: (msg: string) => void;
}

const NUMBER_ES = new Intl.NumberFormat('es-ES');

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function downloadBlob(content: string, type: string, fileName: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Se libera después de que el navegador haya empezado la descarga.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function csvCell(value: string | number | boolean | undefined | null): string {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

/**
 * Copia de seguridad real: descarga lo que tiene cargado la aplicación (candidatos con su ficha,
 * vacantes, archivo, calendario y ajustes). Sustituye a una pantalla simulada que exportaba una
 * lista de ejemplo vacía y fingía restaurar.
 */
export const BackupRestoreTab: React.FC<BackupRestoreTabProps> = ({
  candidates,
  candidateDetailedMap,
  vacancies,
  archivedCandidates,
  archivedVacancies,
  calendarEvents,
  onEnsureAllCandidateDetails,
  showToast,
}) => {
  const [isPreparing, setIsPreparing] = useState(false);

  const loadedDetails = candidates.reduce((n, c) => (candidateDetailedMap[c.id] ? n + 1 : n), 0);
  const schoolsCount = getSchoolsSettings().length;

  const totals: Array<[string, number]> = [
    ['Candidatos', candidates.length],
    ['Vacantes', vacancies.length],
    ['En el archivo', archivedCandidates.length + archivedVacancies.length],
    ['Citas del calendario', calendarEvents.length],
    ['Colegios', schoolsCount],
  ];

  const handleDownloadFullBackup = async () => {
    setIsPreparing(true);
    try {
      let details = candidateDetailedMap;
      if (onEnsureAllCandidateDetails && loadedDetails < candidates.length) {
        showToast('Descargando las fichas que faltan para la copia…');
        details = await onEnsureAllCandidateDetails();
      }
      const withDetails = candidates.reduce((n, c) => (details[c.id] ? n + 1 : n), 0);
      const backup = {
        format: 'consolacion-seleccion-copia',
        version: 1,
        exportedAt: new Date().toISOString(),
        counts: {
          candidates: candidates.length,
          candidatesWithDetails: withDetails,
          vacancies: vacancies.length,
          archivedCandidates: archivedCandidates.length,
          archivedVacancies: archivedVacancies.length,
          calendarEvents: calendarEvents.length,
          schools: schoolsCount,
        },
        candidates: candidates.map((summary) => ({ summary, detailed: details[summary.id] || null })),
        vacancies,
        archivedCandidates,
        archivedVacancies,
        calendarEvents,
        settings: {
          fundacion: getFundacionSettings(),
          schools: getSchoolsSettings(),
          dropdowns: getDropdownsSettings(),
          taxonomies: getTaxonomiesSettings(),
          usersAccess: getUsersAccessSettings(),
        },
      };
      const fileName = `copia_seleccion_consolacion_${todayStamp()}.json`;
      downloadBlob(JSON.stringify(backup), 'application/json', fileName);
      showToast(
        `Copia descargada: ${NUMBER_ES.format(candidates.length)} candidatos (${NUMBER_ES.format(
          withDetails
        )} con ficha completa) y ${NUMBER_ES.format(vacancies.length)} vacantes.`
      );
    } catch (err) {
      console.error('No se pudo preparar la copia de seguridad', err);
      showToast('No se pudo preparar la copia. Revisa la conexión e inténtalo de nuevo.');
    } finally {
      setIsPreparing(false);
    }
  };

  const handleDownloadVacanciesCsv = () => {
    const headers = [
      'Código',
      'Puesto',
      'Colegio',
      'Etapas',
      'Asignatura',
      'Estado',
      'Prioridad',
      'Plazas',
      'Fecha de registro',
      'Fecha límite',
      'Responsable',
    ];
    const rows = vacancies.map((v) =>
      [
        v.numRegistro,
        v.puestoVacante,
        v.nombreColegio,
        (v.etapas && v.etapas.length ? v.etapas : [v.etapa]).filter(Boolean).join(' | '),
        v.nombreAsignatura,
        v.estadoProceso,
        v.prioridad,
        v.plazas,
        v.fechaRegistro,
        v.fechaLimite,
        v.responsableSeleccion,
      ]
        .map(csvCell)
        .join(';')
    );
    const csv = '﻿' + [headers.map(csvCell).join(';'), ...rows].join('\r\n');
    downloadBlob(csv, 'text/csv;charset=utf-8', `vacantes_consolacion_${todayStamp()}.csv`);
    showToast(`Hoja de cálculo descargada con ${NUMBER_ES.format(vacancies.length)} vacantes.`);
  };

  return (
    <div className="space-y-6">
      <Section
        title="Copia de seguridad"
        description="Descarga una copia de todo lo que gestiona la aplicación: candidatos con su ficha, vacantes, archivo, calendario y ajustes."
      >
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-neutral-200 bg-neutral-200 sm:grid-cols-5">
          {totals.map(([label, value]) => (
            <div key={label} className="bg-white px-3 py-2.5">
              <dt className="text-xs text-neutral-500">{label}</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-neutral-900">{NUMBER_ES.format(value)}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            onClick={handleDownloadFullBackup}
            disabled={isPreparing}
            icon={<Download aria-hidden="true" />}
          >
            {isPreparing ? 'Preparando la copia…' : 'Descargar copia completa'}
          </Button>
          <Button onClick={handleDownloadVacanciesCsv} disabled={vacancies.length === 0} icon={<FileSpreadsheet aria-hidden="true" />}>
            Vacantes en hoja de cálculo
          </Button>
        </div>
        <p className="mt-3 text-sm text-neutral-500">
          La copia completa es un archivo JSON. Para los candidatos en hoja de cálculo, usa «Exportar a hoja de
          cálculo» en Candidatos, que respeta los filtros.
        </p>

        <div className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            El archivo contiene datos personales de los candidatos. Guárdalo solo en una carpeta protegida de la
            Fundación y bórralo cuando deje de hacer falta.
          </p>
        </div>
      </Section>

      <Section title="Recuperar datos">
        <p className="text-sm text-neutral-600">
          Los datos viven en Supabase y se guardan al momento. Recuperar información a partir de una copia es una tarea
          técnica que se hace directamente en Supabase: hacerlo desde el navegador podría sobrescribir el trabajo de otras
          personas, por eso esta pantalla no lo ofrece.
        </p>
      </Section>
    </div>
  );
};
