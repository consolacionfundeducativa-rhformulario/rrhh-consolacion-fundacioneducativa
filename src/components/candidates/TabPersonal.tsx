import React from 'react';
import { ExternalLink, FileText, ImagePlus, Trash2 } from 'lucide-react';
import type { PersonalInfo } from '../../types';
import { PROVINCIAS_ESPANA } from '../../data/candidateDetailsMock';
import { extractTextFromFile } from '../../utils/documentTextExtractor';
import { DEFAULT_PARENT_DRIVE_FOLDER_ID } from '../../services/googleDrive';
import { Button, Section, buttonClasses } from '../ui';
import { FIELD_CLASSES, FormField } from '../ui/Field';
import { formatCount } from '../panel/panelDates';

interface TabPersonalProps {
  personal: PersonalInfo;
  /** Enlace de Drive de la ficha: el CV que llegó con el formulario o su carpeta. */
  driveUrl?: string;
  onChange: (field: keyof PersonalInfo, value: string) => void;
}

function normalizeDateInput(value: string | null | undefined): string {
  const date = (value || '').trim();
  if (!date) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;

  const dayFirst = date.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (dayFirst) {
    const [, day, month, year] = dayFirst;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  const isoDateTime = date.match(/^(\d{4}-\d{2}-\d{2})T/);
  return isoDateTime?.[1] || '';
}

/** La foto se guarda dentro de la ficha: se reduce a 320 px para que no pese. */
async function resizePhoto(file: File, maxSide = 320): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const TabPersonal: React.FC<TabPersonalProps> = ({ personal, driveUrl, onChange }) => {
  const idPrefix = React.useId();
  const fieldId = (name: string) => `${idPrefix}-${name}`;
  const photoInputRef = React.useRef<HTMLInputElement>(null);
  const cvInputRef = React.useRef<HTMLInputElement>(null);
  const [cvStatus, setCvStatus] = React.useState<string | null>(null);
  const [photoError, setPhotoError] = React.useState<string | null>(null);
  const [isReadingCv, setIsReadingCv] = React.useState(false);

  const drive = (driveUrl || '').trim();
  const hasDriveLink = /^https?:\/\//i.test(drive) && !drive.includes(DEFAULT_PARENT_DRIVE_FOLDER_ID);
  const driveIsFolder = /\/folders\//.test(drive);
  const cvText = (personal.cvTextoExtraido || '').trim();

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      onChange('fotoCarnetUrl', await resizePhoto(file));
      setPhotoError(null);
    } catch {
      setPhotoError('No se ha podido abrir la imagen. Prueba con una foto en JPG o PNG.');
    }
  };

  const handleCvUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setIsReadingCv(true);
    setCvStatus(null);
    try {
      const extracted = (await extractTextFromFile(file)).trim();
      if (!extracted) {
        setCvStatus(`No se ha podido sacar texto de «${file.name}». Si es un escaneo, no tiene texto que leer.`);
        return;
      }
      onChange('cvTextoExtraido', extracted);
      onChange('cvArchivo', file.name);
      onChange('cvTamano', `${(file.size / 1024 / 1024).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB`);
      onChange('cvFechaSubida', new Date().toLocaleDateString('es-ES'));
      setCvStatus(null);
    } finally {
      setIsReadingCv(false);
    }
  };

  const handleRemoveCvText = () => {
    onChange('cvTextoExtraido', '');
    onChange('cvFechaSubida', '');
    onChange('cvTamano', '');
  };

  return (
    <div className="space-y-5">
      <Section title="Identidad y contacto">
        <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField id={fieldId('nombre')} label="Nombre">
            <input
              type="text"
              value={personal.nombre}
              onChange={(e) => onChange('nombre', e.target.value)}
              autoComplete="off"
              className={FIELD_CLASSES}
            />
          </FormField>
          <FormField id={fieldId('apellidos')} label="Apellidos">
            <input
              type="text"
              value={personal.apellidos}
              onChange={(e) => onChange('apellidos', e.target.value)}
              autoComplete="off"
              className={FIELD_CLASSES}
            />
          </FormField>
          <FormField id={fieldId('dni')} label="DNI o NIE">
            <input
              type="text"
              value={personal.dni}
              onChange={(e) => onChange('dni', e.target.value.toUpperCase())}
              autoComplete="off"
              spellCheck={false}
              className={`${FIELD_CLASSES} tabular-nums`}
            />
          </FormField>
          <FormField id={fieldId('nacimiento')} label="Fecha de nacimiento">
            <input
              type="date"
              value={normalizeDateInput(personal.fechaNacimiento)}
              onChange={(e) => onChange('fechaNacimiento', e.target.value)}
              autoComplete="off"
              className={`${FIELD_CLASSES} tabular-nums`}
            />
          </FormField>
          <FormField id={fieldId('telefono')} label="Teléfono">
            <input
              type="tel"
              value={personal.telefono}
              onChange={(e) => onChange('telefono', e.target.value)}
              autoComplete="off"
              className={`${FIELD_CLASSES} tabular-nums`}
            />
          </FormField>
          <FormField id={fieldId('correo')} label="Correo electrónico">
            <input
              type="email"
              value={personal.email}
              onChange={(e) => onChange('email', e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className={FIELD_CLASSES}
            />
          </FormField>
          <FormField id={fieldId('ciudad')} label="Ciudad">
            <input
              type="text"
              value={personal.ciudad}
              onChange={(e) => onChange('ciudad', e.target.value)}
              autoComplete="off"
              className={FIELD_CLASSES}
            />
          </FormField>
          <FormField id={fieldId('provincia')} label="Provincia">
            <select
              value={personal.provincia}
              onChange={(e) => onChange('provincia', e.target.value)}
              className={`${FIELD_CLASSES} cursor-pointer`}
            >
              <option value="">Sin indicar</option>
              {personal.provincia && !PROVINCIAS_ESPANA.includes(personal.provincia) ? (
                <option value={personal.provincia}>{personal.provincia}</option>
              ) : null}
              {PROVINCIAS_ESPANA.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>
          </FormField>
          <div className="min-w-0">
            <span className="mb-1.5 block text-sm font-medium text-neutral-800">Foto</span>
            <div className="flex items-center gap-3">
              {personal.fotoCarnetUrl ? (
                <img
                  src={personal.fotoCarnetUrl}
                  alt="Foto de la ficha"
                  className="h-14 w-11 shrink-0 rounded-md border border-neutral-200 bg-neutral-100 object-cover"
                />
              ) : null}
              <Button size="sm" icon={<ImagePlus aria-hidden="true" />} onClick={() => photoInputRef.current?.click()}>
                {personal.fotoCarnetUrl ? 'Cambiar' : 'Añadir una foto'}
              </Button>
              {personal.fotoCarnetUrl ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Trash2 aria-hidden="true" />}
                  onClick={() => onChange('fotoCarnetUrl', '')}
                >
                  Quitar
                </Button>
              ) : null}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoUpload(e)}
                className="hidden"
                tabIndex={-1}
                aria-hidden="true"
              />
            </div>
            {photoError ? (
              <p role="status" className="mt-1.5 text-xs text-amber-800">
                {photoError}
              </p>
            ) : null}
          </div>
        </div>
      </Section>

      <Section title="Currículum">
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-neutral-700">
              {hasDriveLink
                ? driveIsFolder
                  ? 'Su documentación está en una carpeta de Drive.'
                  : 'El CV que envió con el formulario está en Drive.'
                : 'No hay ningún CV enlazado en Drive.'}
            </p>
            {hasDriveLink ? (
              <a href={drive} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary', 'sm')}>
                {driveIsFolder ? 'Abrir la carpeta' : 'Abrir el CV'}
                <ExternalLink aria-hidden="true" />
              </a>
            ) : null}
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3 border-t border-neutral-100 pt-4">
            <div className="min-w-0">
              <p className="font-medium text-neutral-900">Búsqueda por palabras</p>
              <p className="mt-0.5 text-neutral-600">
                {cvText ? (
                  <>
                    Encuentra esta ficha por lo que dice su CV
                    {personal.cvArchivo ? ` («${personal.cvArchivo}»` : ' ('}
                    {formatCount(cvText.length)} caracteres
                    {personal.cvFechaSubida ? `, leído el ${personal.cvFechaSubida}` : ''}).
                  </>
                ) : (
                  'Todavía no lee su CV. Si lo cargas aquí, la búsqueda lo encontrará por lo que dice.'
                )}
              </p>
              <p className="mt-0.5 text-xs text-neutral-500">Se guarda solo el texto, no el archivo.</p>
              {cvStatus ? (
                <p role="status" className="mt-2 text-sm text-amber-800">
                  {cvStatus}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                size="sm"
                icon={<FileText aria-hidden="true" />}
                disabled={isReadingCv}
                onClick={() => cvInputRef.current?.click()}
              >
                {isReadingCv ? 'Leyendo…' : cvText ? 'Leer otro CV' : 'Leer un CV'}
              </Button>
              {cvText ? (
                <Button size="sm" variant="ghost" disabled={isReadingCv} onClick={handleRemoveCvText}>
                  Quitar el texto
                </Button>
              ) : null}
              <input
                ref={cvInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.odt,.txt,.rtf"
                onChange={(e) => void handleCvUpload(e)}
                className="hidden"
                tabIndex={-1}
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </Section>
    </div>
  );
};
