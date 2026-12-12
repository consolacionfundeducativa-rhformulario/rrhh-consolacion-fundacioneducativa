import { DEFAULT_PARENT_DRIVE_FOLDER_ID } from '../../services/googleDrive';
import type { CandidateDetailed } from '../../types';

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

export interface CandidateDocumentLink {
  href: string;
  /** Nombre para un menú: «CV del formulario», «Carpeta de Drive», «Otro documento», el del archivo… */
  label: string;
  kind: 'cv' | 'carpeta' | 'documento';
}

const GOOGLE_LINK = /https?:\/\/(?:drive|docs)\.google\.com\/[^\s,;"'<>()[\]]+/g;

/** El archivo o la carpeta a la que apunta un enlace de Drive, para no repetirlo. */
function driveTarget(href: string): string {
  const id = href.match(/(?:[?&]id=|\/d\/|\/folders\/)([\w-]{20,})/);
  return id ? id[1] : href.replace(/[?#].*$/, '');
}

/**
 * Documentos de Drive de una ficha, sin repetir y el CV primero: el PDF que mandó con el
 * formulario (o su carpeta), los documentos de Drive que se hayan leído y los enlaces de Drive
 * que alguien haya pegado en los comentarios. El formulario solo pide un archivo, «Mi CV».
 */
export function candidateDocumentLinks(
  detailed?: Pick<CandidateDetailed, 'driveFolderUrl' | 'driveIndexedDocs' | 'postulaA'> | null
): CandidateDocumentLink[] {
  if (!detailed) return [];
  const links: CandidateDocumentLink[] = [];
  const seen = new Set<string>();
  const add = (href: string, label: string, kind: CandidateDocumentLink['kind']) => {
    const target = driveTarget(href);
    if (seen.has(target)) return;
    seen.add(target);
    links.push({ href, label, kind });
  };

  const main = candidateDriveLink(detailed.driveFolderUrl);
  if (main) add(main.href, main.isFolder ? 'Carpeta de Drive' : 'CV del formulario', main.isFolder ? 'carpeta' : 'cv');

  for (const doc of detailed.driveIndexedDocs || []) {
    const href = doc.webViewLink || (doc.fileId ? `https://drive.google.com/open?id=${doc.fileId}` : '');
    if (candidateDriveLink(href)) add(href, doc.name || 'Documento de Drive', 'documento');
  }

  const fromComments = ((detailed.postulaA?.comentarios || '').match(GOOGLE_LINK) || [])
    .map((href) => href.replace(/[.,:;!?]+$/, ''))
    .filter((href) => candidateDriveLink(href) && !seen.has(driveTarget(href)))
    .filter((href, index, list) => list.findIndex((other) => driveTarget(other) === driveTarget(href)) === index);
  fromComments.forEach((href, index) => {
    // El menú es estrecho: «Otro documento» cabe entero.
    const label = fromComments.length === 1 ? 'Otro documento' : `Otro documento ${index + 1}`;
    add(href, label, /\/folders\//.test(href) ? 'carpeta' : 'documento');
  });

  return links;
}

/** Texto corto de un documento para un botón: «Ver el CV», «Abrir la carpeta», «Ver el documento». */
export function documentActionLabel(kind: CandidateDocumentLink['kind']): string {
  if (kind === 'cv') return 'Ver el CV';
  if (kind === 'carpeta') return 'Abrir la carpeta';
  return 'Ver el documento';
}
