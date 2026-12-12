import { DEFAULT_PARENT_DRIVE_FOLDER_ID } from '../../services/googleDrive';

/**
 * Enlace de Drive propio de una ficha: el CV que envió con el formulario o su carpeta. La carpeta
 * general de la Fundación no cuenta (antes se abría filtrada por el apellido cuando no había
 * enlace). Lo usan la cabecera, Datos personales y la ficha imprimible.
 */
export function candidateDriveLink(url?: string | null): { href: string; isFolder: boolean } | null {
  const href = (url || '').trim();
  if (!/^https?:\/\//i.test(href) || href.includes(DEFAULT_PARENT_DRIVE_FOLDER_ID)) return null;
  return { href, isFolder: /\/folders\//.test(href) };
}
