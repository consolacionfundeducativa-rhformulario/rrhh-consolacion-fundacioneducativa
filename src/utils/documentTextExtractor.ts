/**
 * Client-side text extraction utility for uploaded and Drive-hosted candidate documents
 * (PDF, DOCX, DOC, ODT, HTML, RTF, TXT, CSV).
 */

const MAX_EXTRACTED_CHARS = 150_000;

export function normalizeExtractedText(raw: string, maxLength = MAX_EXTRACTED_CHARS): string {
  if (!raw) return '';
  return raw
    .replace(/\u0000/g, ' ')
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength);
}

function decodeHtmlAndXmlEntities(input: string): string {
  const named: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&apos;': "'",
    '&#39;': "'",
    '&nbsp;': ' ',
    '&middot;': '·',
    '&ndash;': '–',
    '&mdash;': '—',
    '&aacute;': 'á',
    '&agrave;': 'à',
    '&eacute;': 'é',
    '&egrave;': 'è',
    '&iacute;': 'í',
    '&igrave;': 'ì',
    '&iuml;': 'ï',
    '&oacute;': 'ó',
    '&ograve;': 'ò',
    '&uacute;': 'ú',
    '&ugrave;': 'ù',
    '&ntilde;': 'ñ',
    '&ccedil;': 'ç',
    '&uuml;': 'ü',
    '&Aacute;': 'Á',
    '&Agrave;': 'À',
    '&Eacute;': 'É',
    '&Egrave;': 'È',
    '&Iacute;': 'Í',
    '&Igrave;': 'Ì',
    '&Iuml;': 'Ï',
    '&Oacute;': 'Ó',
    '&Ograve;': 'Ò',
    '&Uacute;': 'Ú',
    '&Ugrave;': 'Ù',
    '&Ntilde;': 'Ñ',
    '&Ccedil;': 'Ç',
    '&Uuml;': 'Ü',
    '&laquo;': '«',
    '&raquo;': '»',
    '&euro;': '€',
  };

  return input
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCharCode(code) : ' ';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCharCode(code) : ' ';
    })
    .replace(/&[a-zA-Z0-9#]+;/g, (entity) => named[entity] ?? ' ');
}

function stripHtmlContent(html: string): string {
  const withoutBlocks = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<xml[\s\S]*?<\/xml>/gi, ' ')
    .replace(/<(br|p|div|li|tr|h[1-6]|section|header|footer)\b[^>]*>/gi, '\n')
    .replace(/<(td|th)\b[^>]*>/gi, ' · ')
    .replace(/<[^>]+>/g, ' ');

  return normalizeExtractedText(decodeHtmlAndXmlEntities(withoutBlocks));
}

function stripRtfContent(rtf: string): string {
  const cleaned = rtf
    .replace(/\\par\b/g, '\n')
    .replace(/\\tab\b/g, ' ')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : ' ';
    })
    .replace(/\\[a-zA-Z]+-?\d* ?/g, ' ')
    .replace(/[{}]/g, ' ');

  return normalizeExtractedText(cleaned);
}

function extractReadableRunsFromBinaryDoc(bytes: Uint8Array): string {
  const parts: string[] = [];

  // Extract UTF-16LE text runs common in Microsoft Word .doc OLE2 streams
  let currentUtf16 = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const code = bytes[i] | (bytes[i + 1] << 8);
    const isSpanishWordChar =
      (code >= 0x20 && code <= 0x7e) ||
      (code >= 0x00a0 && code <= 0x017f) ||
      code === 0x0a ||
      code === 0x0d;
    if (isSpanishWordChar) {
      currentUtf16 += String.fromCharCode(code);
    } else {
      if (currentUtf16.trim().length >= 5) {
        parts.push(currentUtf16.trim());
      }
      currentUtf16 = '';
    }
  }
  if (currentUtf16.trim().length >= 5) {
    parts.push(currentUtf16.trim());
  }

  // Fallback Latin1/ASCII runs
  if (parts.join(' ').length < 60) {
    let currentAscii = '';
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if ((b >= 32 && b <= 126) || (b >= 192 && b <= 255) || b === 10 || b === 13) {
        currentAscii += String.fromCharCode(b);
      } else {
        if (currentAscii.trim().length >= 6 && /[a-zA-ZáéíóúÁÉÍÓÚàèìòùÀÈÌÒÙçÇïÏüÜñÑ]{3,}/.test(currentAscii)) {
          parts.push(currentAscii.trim());
        }
        currentAscii = '';
      }
    }
    if (currentAscii.trim().length >= 6) {
      parts.push(currentAscii.trim());
    }
  }

  return normalizeExtractedText(parts.join(' '));
}

function fallbackExtractTextFromPdfBytes(bytes: Uint8Array): string {
  const raw = new TextDecoder('latin1').decode(bytes);
  const chunks: string[] = [];

  // Capture literal strings inside PDF text arrays/operators: (Text here)
  const regex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    const candidate = match[1]
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, ' ')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\');

    if (candidate.trim().length >= 2 && /[a-zA-Z0-9áéíóúÁÉÍÓÚàèìòùÀÈÌÒÙçÇïÏüÜñÑ]/.test(candidate)) {
      chunks.push(candidate);
    }
    if (chunks.length > 15_000) break;
  }

  return normalizeExtractedText(chunks.join(' '));
}

async function extractTextFromPdfBuffer(bytes: Uint8Array): Promise<string> {
  try {
    // Ensure Promise.try exists for pdfjs-dist v6+ on runtimes lacking ES2025 Promise.try
    if (typeof (Promise as any).try !== 'function') {
      (Promise as any).try = function <T>(fn: (...args: any[]) => T, ...args: any[]): Promise<T> {
        return new Promise((resolve, reject) => {
          try {
            resolve(fn(...args));
          } catch (err) {
            reject(err);
          }
        });
      };
    }

    const pdfjs: any =
      typeof window === 'undefined'
        ? await import('pdfjs-dist/legacy/build/pdf.mjs')
        : await import('pdfjs-dist');

    if (typeof window !== 'undefined' && pdfjs.GlobalWorkerOptions) {
      try {
        const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        if (workerMod?.default) {
          pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
        }
      } catch {
        // Worker URL optional fallback
      }
    }

    const loadingTask = pdfjs.getDocument({
      data: bytes,
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    });
    const pdfDoc = await loadingTask.promise;
    const totalPages = Math.min(pdfDoc.numPages || 0, 60);
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const strings = (textContent.items || [])
        .map((item: any) => (typeof item?.str === 'string' ? item.str : ''))
        .filter(Boolean);
      if (strings.length > 0) {
        pageTexts.push(strings.join(' '));
      }
    }

    const extracted = normalizeExtractedText(pageTexts.join('\n'));
    if (extracted.length > 0) {
      return extracted;
    }
  } catch (err) {
    console.warn('[DocumentExtractor] pdfjs fallback activado:', err);
  }

  return fallbackExtractTextFromPdfBytes(bytes);
}

async function extractTextFromZipOfficeBuffer(bytes: Uint8Array, ext: string): Promise<string> {
  try {
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(bytes);

    const xmlFiles =
      ext === 'odt'
        ? ['content.xml', 'styles.xml']
        : Object.keys(zip.files)
            .filter(
              (name) =>
                name === 'word/document.xml' ||
                /^word\/header\d*\.xml$/i.test(name) ||
                /^word\/footer\d*\.xml$/i.test(name)
            )
            .sort();

    const sections: string[] = [];
    for (const xmlPath of xmlFiles) {
      const entry = zip.file(xmlPath);
      if (!entry) continue;
      const xml = await entry.async('string');
      const plain = xml
        .replace(/<\/(w:p|text:p|text:h|w:tr)>/gi, '\n')
        .replace(/<w:tab[^>]*\/>/gi, ' ')
        .replace(/<[^>]+>/g, ' ');
      sections.push(decodeHtmlAndXmlEntities(plain));
    }

    return normalizeExtractedText(sections.join('\n'));
  } catch (err) {
    console.warn('[DocumentExtractor] Error leyendo archivo ZIP/DOCX:', err);
    return '';
  }
}

export async function extractTextFromBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
  mimeType = ''
): Promise<string> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.byteLength === 0) return '';

  const lowerName = (fileName || '').toLowerCase();
  const ext = lowerName.includes('.') ? lowerName.split('.').pop() || '' : '';
  const lowerMime = (mimeType || '').toLowerCase();

  const startsWithPdf =
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46;

  if (ext === 'pdf' || lowerMime.includes('pdf') || startsWithPdf) {
    return extractTextFromPdfBuffer(bytes);
  }

  const startsWithZip = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (
    ext === 'docx' ||
    ext === 'odt' ||
    lowerMime.includes('wordprocessingml') ||
    lowerMime.includes('opendocument.text') ||
    (startsWithZip && (ext === 'doc' || ext === ''))
  ) {
    const zipText = await extractTextFromZipOfficeBuffer(bytes, ext || 'docx');
    if (zipText) return zipText;
  }

  // Detect UTF-16LE BOM (0xFF 0xFE)
  let decoded = '';
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    decoded = new TextDecoder('utf-16le').decode(bytes.subarray(2));
  } else {
    decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }

  // Legacy binary Word .doc (OLE2 Compound File)
  const startsWithOle2 =
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0;
  if (startsWithOle2) {
    return extractReadableRunsFromBinaryDoc(bytes);
  }

  if (
    ext === 'html' ||
    ext === 'htm' ||
    lowerMime.includes('text/html') ||
    /<(html|body|table|div|section|p)\b/i.test(decoded.slice(0, 2000))
  ) {
    return stripHtmlContent(decoded);
  }

  if (ext === 'rtf' || lowerMime.includes('rtf') || decoded.trimStart().startsWith('{\\rtf')) {
    return stripRtfContent(decoded);
  }

  if (
    ext === 'txt' ||
    ext === 'csv' ||
    ext === 'md' ||
    ext === 'json' ||
    ext === 'xml' ||
    lowerMime.startsWith('text/') ||
    lowerMime.includes('json') ||
    lowerMime.includes('csv')
  ) {
    if (ext === 'xml') {
      return normalizeExtractedText(decodeHtmlAndXmlEntities(decoded.replace(/<[^>]+>/g, ' ')));
    }
    return normalizeExtractedText(decoded);
  }

  // Unknown document format fallback: only keep if it has mostly readable characters
  if (decoded.trim().length > 0 && !/[\uFFFD]{10,}/.test(decoded.slice(0, 500))) {
    return normalizeExtractedText(decoded);
  }

  return '';
}

export async function extractTextFromFile(file: File): Promise<string> {
  try {
    if (!file) return '';
    // Skip images cleanly (no OCR needed unless PDF/Document)
    if (file.type?.startsWith('image/')) {
      return '';
    }
    // Cap max parsed file size at 25 MB to keep browser responsive
    if (file.size > 25 * 1024 * 1024) {
      return '';
    }
    const buffer = await file.arrayBuffer();
    return await extractTextFromBuffer(buffer, file.name, file.type);
  } catch (err) {
    console.warn(`[DocumentExtractor] No se pudo extraer texto de "${file?.name}":`, err);
    return '';
  }
}
