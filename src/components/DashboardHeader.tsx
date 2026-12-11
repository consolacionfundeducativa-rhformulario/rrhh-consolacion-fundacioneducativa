import React from 'react';
import { Plus, Search } from 'lucide-react';
import { Button, PageHeader } from './ui';

interface DashboardHeaderProps {
  onNewVacancyClick: () => void;
  onSearchClick: () => void;
  academicYear: string;
  setAcademicYear: (year: string) => void;
}

const COURSES = [
  { value: '2025/26', label: 'Curso 2025/26 (anterior)' },
  { value: '2026/27', label: 'Curso 2026/27 (actual)' },
  { value: '2027/28', label: 'Curso 2027/28 (próximo)' },
];

/** Cabecera del panel: curso escolar, búsqueda y la acción principal. */
export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  onNewVacancyClick,
  onSearchClick,
  academicYear,
  setAcademicYear,
}) => (
  <PageHeader
    title="Panel"
    actions={
      <>
        <label htmlFor="panel-academic-year" className="sr-only">
          Curso escolar
        </label>
        <select
          id="panel-academic-year"
          value={academicYear}
          onChange={(e) => setAcademicYear(e.target.value)}
          className="h-10 cursor-pointer rounded-lg border border-neutral-200 bg-white pr-8 pl-3 text-sm font-medium text-neutral-800 shadow-xs hover:border-neutral-300"
        >
          {COURSES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <Button icon={<Search aria-hidden="true" />} onClick={onSearchClick}>
          Buscar
        </Button>
        <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={onNewVacancyClick}>
          Nueva vacante
        </Button>
      </>
    }
  />
);
