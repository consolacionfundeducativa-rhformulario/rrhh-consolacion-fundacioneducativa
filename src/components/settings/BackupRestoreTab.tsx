import React, { useMemo, useRef, useState } from 'react';
import { Copy, Download, ExternalLink, FileSpreadsheet, ShieldAlert } from 'lucide-react';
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
import { BACKUP_DAYS_KEPT, BACKUP_FOLDER_NAME, buildDailyBackupAppsScript } from '../../services/backupAppsScript';
import { getSupabaseConfig } from '../../services/supabase';
import { Button, buttonClasses, Section } from '../ui';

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
  const codeDetailsRef = useRef<HTMLDetailsElement>(null);
  const codeRef = useRef<HTMLTextAreaElement>(null);
  const dailyBackupScript = useMemo(() => {
    const { url, anonKey } = getSupabaseConfig();
    return buildDailyBackupAppsScript(url, anonKey);
  }, []);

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

  const handleCopyBackupScript = async () => {
    try {
      await navigator.clipboard.writeText(dailyBackupScript);
      showToast('Código copiado. Ahora abre Apps Script y pégalo.');
    } catch {
      // Sin permiso para el portapapeles: se deja el código a la vista y seleccionado.
      if (codeDetailsRef.current) codeDetailsRef.current.open = true;
      codeRef.current?.focus();
      codeRef.current?.select();
      showToast('No se ha podido copiar solo. El código está seleccionado: pulsa Ctrl+C.');
    }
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

      <Section
        title="Copia automática cada noche"
        description={`Un script de Google guarda cada noche una copia de toda la base de datos en una carpeta de Google Drive y conserva las de los últimos ${BACKUP_DAYS_KEPT} días. Se pone en marcha una sola vez.`}
      >
        <ol className="list-decimal space-y-2 pl-5 text-sm text-neutral-700 marker:text-neutral-400">
          <li>
            Pulsa «Copiar el código» y después «Abrir Apps Script». Entra con la cuenta de Google de la Fundación donde
            quieras guardar las copias: mejor una del equipo que la de una sola persona.
          </li>
          <li>Borra el código de ejemplo, pega el copiado y guarda con Ctrl+S.</li>
          <li>
            En el engranaje «Configuración del proyecto» → «Propiedades del script», añade la propiedad
            «SUPABASE_CLAVE_SECRETA» con la clave secreta de Supabase (Project Settings → API Keys). No la pegues en
            el código ni la compartas.
          </li>
          <li>
            Arriba, elige la función «instalar» y pulsa «Ejecutar». Google pedirá permiso para usar tu Drive,
            conectarse a un servicio externo (la base de datos), enviar correos y ejecutarse cuando no estés: acéptalo.
            Si avisa de que la aplicación no está verificada, es tu propio script: pulsa «Configuración avanzada» y
            después «Ir a… (no seguro)».
          </li>
          <li>
            En tu Drive aparece la carpeta «{BACKUP_FOLDER_NAME}» con la primera copia. Desde entonces se hace sola cada
            noche, hacia las 3.
          </li>
        </ol>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button onClick={handleCopyBackupScript} icon={<Copy aria-hidden="true" />}>
            Copiar el código
          </Button>
          <a
            href="https://script.new"
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses('secondary', 'md')}
          >
            <ExternalLink aria-hidden="true" />
            Abrir Apps Script
            <span className="sr-only">, en otra pestaña</span>
          </a>
        </div>
        <p className="mt-3 text-sm text-neutral-500">
          Si una noche falla, o la copia sale con muchos menos candidatos que la anterior, llega un aviso por correo a
          esa cuenta. La carpeta contiene datos personales: no la compartas fuera del equipo de selección.
        </p>

        <details ref={codeDetailsRef} className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-neutral-700 hover:text-neutral-900">
            Ver el código
          </summary>
          <textarea
            ref={codeRef}
            readOnly
            value={dailyBackupScript}
            spellCheck={false}
            wrap="off"
            aria-label="Código del script de la copia automática"
            className="mt-3 block h-64 w-full resize-y rounded-xl border border-neutral-200 bg-neutral-50 p-3 font-mono text-xs leading-relaxed text-neutral-800"
          />
        </details>
      </Section>

      <Section title="Recuperar datos">
        <p className="text-sm text-neutral-600">
          Los datos se guardan al momento en la base de datos. Recuperar información a partir de una copia, descargada o
          automática, es una tarea técnica que se hace directamente en la base de datos: hacerlo desde el navegador
          podría sobrescribir el trabajo de otras personas, por eso esta pantalla no lo ofrece.
        </p>
      </Section>
    </div>
  );
};
