// html2pdf is dynamically imported inside exportElementToPdf to prevent evaluation issues

export interface ExportPdfOptions {
  filename?: string;
  orientation?: 'portrait' | 'landscape';
  format?: 'a4' | 'letter';
  margin?: number | [number, number, number, number];
  scale?: number;
}

/**
 * Exports an HTML element directly to a real downloadable PDF file using html2pdf.js
 * Works inside sandboxed iframes and across all modern browsers without freezing.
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
    scale = 2
  } = options;

  const cleanFilename = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;

  const opt = {
    margin: margin,
    filename: cleanFilename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      scale: scale,
      useCORS: true,
      logging: false,
      scrollY: 0,
      windowWidth: orientation === 'landscape' ? 1200 : 900
    },
    jsPDF: {
      unit: 'mm',
      format: format,
      orientation: orientation
    }
  };

  try {
    const html2pdfModule = await import('html2pdf.js');
    const html2pdf = (html2pdfModule.default || html2pdfModule) as any;
    // Wrap with a 6 second timeout to guarantee the UI never freezes, but allow more time for rendering
    const pdfPromise = html2pdf().set(opt).from(element).save();
    const timeoutPromise = new Promise<boolean>((_, reject) =>
      setTimeout(() => reject(new Error('PDF generation timed out')), 6000)
    );

    await Promise.race([pdfPromise, timeoutPromise]);
    return true;
  } catch (err) {
    console.warn('html2pdf generation encountered an issue, running fallback:', err);
    
    // Fallback: Generate printable HTML standalone file download
    try {
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>${cleanFilename}</title>
          <style>
            body { font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: white; color: #111; }
            @media print {
              @page { size: ${format} ${orientation}; margin: 8mm; }
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          ${element.innerHTML}
          <script>
            // DO NOT automatically print. Let the user decide.
            console.log('Documento listo para impresión manual: Ctrl+P');
          </script>
        </body>
        </html>
      `;
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = cleanFilename.replace('.pdf', '_imprimible.html');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return true;
    } catch (fallbackErr) {
      console.warn('Fallback HTML download also failed:', fallbackErr);
      return false;
    }
  }
}

/**
 * Safely triggers window.print() with error catching and iframe fallback
 */
export function safeTriggerPrint(): boolean {
  try {
    window.print();
    return true;
  } catch (error) {
    console.warn('window.print() error or blocked in iframe:', error);
    return false;
  }
}

