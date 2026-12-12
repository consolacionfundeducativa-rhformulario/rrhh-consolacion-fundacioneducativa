// Real PDF generation (via html2pdf.js with Tailwind v4 oklch normalization + jsPDF fallback)
// Never falls back to downloading an .html file.

export interface ExportPdfOptions {
  filename?: string;
  orientation?: 'portrait' | 'landscape';
  format?: 'a4' | 'letter';
  margin?: number | [number, number, number, number];
  scale?: number;
  /**
   * Cómo reparte las páginas html2pdf. 'avoid-all' no parte ningún bloque que quepa en una página
   * (ni una sección entera); con solo 'css' se respetan los `break-inside: avoid` del documento.
   */
  pagebreakMode?: Array<'avoid-all' | 'css' | 'legacy'>;
}

/** Número de cada elemento al copiar sus colores al PDF. */
const COLOR_INDEX_ATTR = 'data-pdf-color-index';

let colorCanvasCtx: CanvasRenderingContext2D | null = null;

function getColorCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!colorCanvasCtx) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    colorCanvasCtx = canvas.getContext('2d', { willReadFrequently: true });
  }
  return colorCanvasCtx;
}

/**
 * Converts any browser-supported CSS color (including oklch, oklab, color-mix, lab, lch)
 * into a standard rgba(r, g, b, a) string that html2canvas v1.x can parse safely.
 */
function toSafeRgba(colorExpr: string, fallback = 'rgba(0, 0, 0, 0)'): string {
  const trimmed = (colorExpr || '').trim();
  if (!trimmed || trimmed === 'none' || trimmed === 'transparent') return trimmed || fallback;
  if (/^#([0-9a-f]{3,8})$/i.test(trimmed) || /^rgba?\(/i.test(trimmed)) return trimmed;

  const ctx = getColorCtx();
  if (!ctx) return fallback;

  try {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    ctx.fillStyle = trimmed;
    ctx.fillRect(0, 0, 1, 1);
    const data = ctx.getImageData(0, 0, 1, 1).data;
    const a = +(data[3] / 255).toFixed(3);
    if (a === 0) return 'rgba(0, 0, 0, 0)';
    if (a === 1) return `rgb(${data[0]}, ${data[1]}, ${data[2]})`;
    return `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${a})`;
  } catch {
    return fallback;
  }
}

/**
 * Finds modern CSS color functions (oklch, oklab, lch, lab, color-mix, color)
 * with balanced parentheses and replaces them with safe rgba(...) values.
 */
function sanitizeCssModernColors(cssText: string): string {
  if (!cssText) return cssText;
  const fnRegex = /\b(?:oklch|oklab|lch|lab|color-mix|color)\s*\(/gi;
  let result = '';
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = fnRegex.exec(cssText)) !== null) {
    const start = match.index;
    result += cssText.slice(lastIdx, start);

    // Walk forward balancing parentheses
    let depth = 0;
    let end = start;
    for (let i = start; i < cssText.length; i++) {
      const ch = cssText[i];
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }

    if (end <= start) {
      result += match[0];
      lastIdx = start + match[0].length;
      continue;
    }

    const expr = cssText.slice(start, end);
    const replacement = expr.includes('var(') ? 'rgb(30, 41, 59)' : toSafeRgba(expr, 'rgb(30, 41, 59)');
    result += replacement;
    lastIdx = end;
    fnRegex.lastIndex = end;
  }

  result += cssText.slice(lastIdx);
  return result;
}

/**
 * Fallback direct-text PDF builder using jsPDF (always produces a real .pdf binary).
 */
async function generateTextPdfWithJsPdf(
  element: HTMLElement,
  cleanFilename: string,
  orientation: 'portrait' | 'landscape',
  format: 'a4' | 'letter'
): Promise<boolean> {
  const jsPdfMod = await import('jspdf');
  const JsPDF = (jsPdfMod as any).jsPDF || (jsPdfMod as any).default;
  if (!JsPDF) return false;

  const doc = new JsPDF({
    orientation,
    unit: 'mm',
    format,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const maxWidth = pageWidth - marginX * 2;
  let y = 16;

  // Institutional header bar
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 12, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text('Fundación Educativa Colegios Consolación · Documento Oficial', marginX, 8);

  doc.setTextColor(20, 20, 20);
  doc.setFontSize(9.5);

  const rawText = (element.innerText || element.textContent || '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);

  for (const line of rawText) {
    const wrapped = doc.splitTextToSize(line, maxWidth);
    for (const wLine of wrapped) {
      if (y > pageHeight - 14) {
        doc.addPage();
        y = 14;
      }
      doc.text(wLine, marginX, y);
      y += 4.8;
    }
    y += 1.2;
  }

  doc.save(cleanFilename);
  return true;
}

/**
 * Exports an HTML element directly to a real downloadable .pdf file using html2pdf.js,
 * normalizing Tailwind v4 oklch/oklab colors and falling back to jsPDF if needed.
 */
export async function exportElementToPdf(
  element: HTMLElement | null,
  options: ExportPdfOptions = {}
): Promise<boolean> {
  if (!element) {
    console.error('exportElementToPdf: element is null');
    return false;
  }

  const {
    filename = 'documento_oficial.pdf',
    orientation = 'portrait',
    format = 'a4',
    margin = orientation === 'landscape' ? [6, 8, 6, 8] : [8, 8, 8, 8],
    scale = 2,
    pagebreakMode = ['avoid-all', 'css', 'legacy'],
  } = options;

  const cleanFilename = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;

  // Snapshot resolved RGB colors from the live DOM before cloning. Each node is numbered: html2pdf
  // wraps the element in its own container and adds page breaks, so the copy's order does not match.
  const liveNodes = [element, ...Array.from(element.querySelectorAll('*'))] as HTMLElement[];
  liveNodes.forEach((node, index) => node.setAttribute(COLOR_INDEX_ATTR, String(index)));
  const colorSnapshots = liveNodes.map((node) => {
    try {
      const cs = window.getComputedStyle(node);
      return {
        color: toSafeRgba(cs.color, 'rgb(15, 23, 42)'),
        backgroundColor: toSafeRgba(cs.backgroundColor, 'rgba(0, 0, 0, 0)'),
        borderTopColor: toSafeRgba(cs.borderTopColor, 'rgb(229, 231, 235)'),
        borderRightColor: toSafeRgba(cs.borderRightColor, 'rgb(229, 231, 235)'),
        borderBottomColor: toSafeRgba(cs.borderBottomColor, 'rgb(229, 231, 235)'),
        borderLeftColor: toSafeRgba(cs.borderLeftColor, 'rgb(229, 231, 235)'),
      };
    } catch {
      return null;
    }
  });

  const opt = {
    margin,
    filename: cleanFilename,
    image: { type: 'jpeg', quality: 0.96 },
    pagebreak: { mode: pagebreakMode },
    html2canvas: {
      scale,
      useCORS: true,
      allowTaint: false,
      logging: false,
      scrollY: 0,
      backgroundColor: '#ffffff',
      windowWidth: orientation === 'landscape' ? 1123 : 794,
      onclone: (clonedDoc: Document, clonedEl: HTMLElement) => {
        // Ensure the cloned root matches printable DIN A4 without fixed min-height causing blank trailing pages
        clonedEl.style.minHeight = 'auto';
        clonedEl.style.height = 'auto';
        clonedEl.style.maxWidth = 'none';
        clonedEl.style.width = orientation === 'landscape' ? '281mm' : '194mm';
        clonedEl.style.margin = '0';
        clonedEl.style.border = 'none';
        clonedEl.style.borderRadius = '0';
        clonedEl.style.boxShadow = 'none';

        // 1. Strip/normalize modern color functions from all <style> elements in clonedDoc
        const styleTags = Array.from(clonedDoc.querySelectorAll('style'));
        for (const st of styleTags) {
          if (st.textContent && /(oklch|oklab|lch|lab|color-mix|color\()/i.test(st.textContent)) {
            st.textContent = sanitizeCssModernColors(st.textContent);
          }
        }

        // Remove external stylesheets in clone after checking if they fail html2canvas,
        // or inline sanitized rules if accessible
        const linkTags = Array.from(clonedDoc.querySelectorAll('link[rel="stylesheet"]'));
        for (const lk of linkTags) {
          const href = lk.getAttribute('href') || '';
          try {
            const matchingSheet = Array.from(document.styleSheets).find((s) => s.href && href && s.href.includes(href));
            if (matchingSheet && matchingSheet.cssRules) {
              const cssStr = Array.from(matchingSheet.cssRules).map((r) => r.cssText).join('\n');
              const inlineStyle = clonedDoc.createElement('style');
              inlineStyle.textContent = sanitizeCssModernColors(cssStr);
              lk.parentNode?.insertBefore(inlineStyle, lk);
              lk.remove();
            }
          } catch {
            // Ignore cross-origin stylesheet restrictions
          }
        }

        // 2. Apply each live node's RGB snapshot onto its own copy (skip SVG geometry so radar charts render crisply)
        const clonedNodes = [clonedEl, ...Array.from(clonedEl.querySelectorAll('*'))] as HTMLElement[];
        clonedNodes.forEach((cNode) => {
          const isSvgNode =
            cNode.namespaceURI === 'http://www.w3.org/2000/svg' ||
            cNode.tagName.toLowerCase() === 'svg';
          const index = cNode.getAttribute(COLOR_INDEX_ATTR);
          const snap = index === null ? null : colorSnapshots[Number(index)];
          if (snap && !isSvgNode) {
            cNode.style.color = snap.color;
            cNode.style.backgroundColor = snap.backgroundColor;
            cNode.style.borderTopColor = snap.borderTopColor;
            cNode.style.borderRightColor = snap.borderRightColor;
            cNode.style.borderBottomColor = snap.borderBottomColor;
            cNode.style.borderLeftColor = snap.borderLeftColor;
            cNode.style.boxShadow = 'none';
          }
          if (cNode.tagName === 'IMG') {
            const img = cNode as HTMLImageElement;
            if (!img.complete || img.naturalWidth === 0) {
              img.style.display = 'none';
            }
          }
        });
      },
    },
    jsPDF: {
      unit: 'mm',
      format,
      orientation,
    },
  };

  try {
    const html2pdfModule = await import('html2pdf.js');
    const html2pdf = (html2pdfModule.default || html2pdfModule) as any;
    const pdfPromise = html2pdf().set(opt).from(element).save();
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('PDF generation timed out')), 20000)
    );

    await Promise.race([pdfPromise, timeoutPromise]);
    return true;
  } catch (err) {
    console.warn('html2pdf visual capture failed, generating direct jsPDF binary:', err);
    try {
      return await generateTextPdfWithJsPdf(element, cleanFilename, orientation, format);
    } catch (jsPdfErr) {
      console.error('Direct jsPDF fallback also failed:', jsPdfErr);
      return false;
    }
  } finally {
    liveNodes.forEach((node) => node.removeAttribute(COLOR_INDEX_ATTR));
  }
}

/**
 * Collects accessible CSS rules synchronously from document.styleSheets
 * so an offscreen print iframe has full styling immediately without async waits.
 */
function collectInlineStylesSync(): string {
  if (typeof document === 'undefined') return '';
  const chunks: string[] = [];

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (rules) {
        chunks.push(Array.from(rules).map((r) => r.cssText).join('\n'));
      }
    } catch {
      // Skip cross-origin sheets that disallow cssRules inspection
    }
  }

  if (chunks.length === 0) {
    document.querySelectorAll('style').forEach((st) => {
      if (st.textContent) chunks.push(st.textContent);
    });
  }

  return chunks.join('\n');
}

/**
 * Prints an HTML element cleanly via a hidden same-origin iframe,
 * executing synchronously within the user click gesture so Chrome/Edge
 * do not suppress window.print(). Returns true only if the print dialog
 * actually fired (beforeprint or synchronous modal block); returns false
 * if blocked by iframe sandbox or browser policy so caller can auto-download PDF.
 */
export function printElementCleanly(
  element: HTMLElement | null,
  orientation: 'portrait' | 'landscape' = 'portrait',
  /** Título del documento: el navegador lo propone como nombre al guardarlo en PDF. */
  title = 'Fundación Educativa Consolación'
): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }

  if (!element) {
    return safeTriggerPrint();
  }

  try {
    const existing = document.getElementById('__claustro_print_frame');
    if (existing) existing.remove();

    const iframe = document.createElement('iframe');
    iframe.id = '__claustro_print_frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      iframe.remove();
      return safeTriggerPrint();
    }

    const inlineCss = collectInlineStylesSync();
    const baseHref = typeof window !== 'undefined' ? window.location.origin + '/' : '/';

    doc.open();
    doc.write(`<!DOCTYPE html>
<html lang="es" data-theme="${document.documentElement.dataset.theme || ''}">
<head>
  <meta charset="utf-8" />
  <base href="${baseHref}" />
  <title>${title.replace(/[<>&"]/g, '')}</title>
  <style>${inlineCss}</style>
  <style>
    @page { size: A4 ${orientation}; margin: 10mm; }
    html, body { background: #ffffff !important; margin: 0 !important; padding: 0 !important; height: auto !important; overflow: visible !important; }
    .print-container { width: 100% !important; max-width: none !important; box-shadow: none !important; border: none !important; padding: 0 !important; margin: 0 !important; }
    .print-container > * { width: 100% !important; max-width: none !important; min-height: auto !important; height: auto !important; box-shadow: none !important; border: none !important; border-radius: 0 !important; margin: 0 !important; padding: 0 !important; }
    thead { display: table-header-group; }
    tr, .break-inside-avoid, .print-break-inside-avoid { break-inside: avoid; page-break-inside: avoid; }
    .no-print { display: none !important; }
  </style>
</head>
<body>
  <div class="print-container">${element.outerHTML}</div>
</body>
</html>`);
    doc.close();

    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    const cleanup = () => {
      try {
        win.removeEventListener('beforeprint', onBeforePrint);
        win.removeEventListener('afterprint', cleanup);
      } catch {
        // ignore
      }
      setTimeout(() => {
        if (iframe.parentNode) iframe.remove();
      }, 500);
    };

    win.addEventListener('beforeprint', onBeforePrint);
    win.addEventListener('afterprint', cleanup);

    const t0 = performance.now();
    win.focus();
    win.print();
    const elapsed = performance.now() - t0;

    // Fallback cleanup in case afterprint does not fire
    setTimeout(() => {
      if (iframe.parentNode) iframe.remove();
    }, 60000);

    if (beforePrintFired || elapsed > 60) {
      return true;
    }

    // Iframe print was silently suppressed; clean up iframe and try parent window synchronously
    iframe.remove();
    return safeTriggerPrint();
  } catch (err) {
    console.warn('Iframe print failed, falling back to window.print():', err);
    return safeTriggerPrint();
  }
}

/**
 * Safely triggers window.print() synchronously and detects if the browser
 * actually opened the print dialog (via beforeprint or synchronous UI block).
 */
export function safeTriggerPrint(): boolean {
  if (typeof window === 'undefined') return false;
  let beforePrintFired = false;
  const onBeforePrint = () => {
    beforePrintFired = true;
  };
  try {
    window.addEventListener('beforeprint', onBeforePrint);
    const t0 = performance.now();
    window.print();
    const elapsed = performance.now() - t0;
    window.removeEventListener('beforeprint', onBeforePrint);
    return beforePrintFired || elapsed > 60;
  } catch (error) {
    window.removeEventListener('beforeprint', onBeforePrint);
    console.warn('window.print() error or blocked in iframe:', error);
    return false;
  }
}
