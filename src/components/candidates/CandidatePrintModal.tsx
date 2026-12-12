import React, { useRef, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { CandidateDetailed, DegreeInfo } from '../../types';
import { Button, cx } from '../ui';
import { Dialog } from '../ui/Dialog';
import { CheckboxField } from '../ui/Field';
import { getFundacionSettings } from '../../utils/fundacionStorage';
import { exportElementToPdf, printElementCleanly } from '../../utils/pdfExport';
import { formatIsoDateEs, getTodayIsoDate } from '../../utils/nextCourseAlerts';
import { displayCase, displayProperName, joinEs } from '../../utils/displayText';
import { CANDIDATE_STATUS_LABEL } from './candidateStatus';
import {
  CONTRACT_DOCUMENTS,
  EMPTY_ADMINISTRACION,
  countDeliveredDocuments,
  deliveredDocumentsLabel,
  isDocumentDelivered,
} from './contractDocuments';
import { candidateDriveLink } from './driveLink';
import {
  languagesNote,
  languageValueLabel,
  masterHint,
  practicasCentreHint,
  secondDegreeHint,
  vacancyHint,
  yearHint,
} from './fichaHints';
import {
  COMPETENCIAS,
  EMPTY_VALORACION,
  IMPORT_PLACEHOLDER_NOTE,
  baremoSummary,
  competencyScore,
  interviewResultLabel,
  isImportPlaceholderInterview,
} from './valoracionModel';

export type PrintSectionKey = 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion';

/** Las partes del papel, con los nombres de las pestañas de la ficha. */
const SECTIONS: { key: PrintSectionKey; label: string }[] = [
  { key: 'personal', label: 'Datos personales' },
  { key: 'titulacion', label: 'Titulación' },
  { key: 'postulaA', label: 'Candidatura' },
  { key: 'administracion', label: 'Documentación' },
  { key: 'valoracion', label: 'Valoración' },
];

interface CandidatePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: CandidateDetailed;
  initialSection?: 'all' | PrintSectionKey;
  /** Nombre corto de un colegio («Burriana»); sin él, el nombre guardado. */
  schoolLabel?: (rawSchool: string) => string;
}

const NO_CONSTA = 'No consta';

const clean = (value?: string | null): string => {
  const text = (value || '').trim();
  return text === 'undefined' ? '' : text;
};

/** «Grado en Magisterio, Universitat de València, 2015». */
const degreeLine = (degree?: Partial<DegreeInfo> | null): string =>
  [displayCase(clean(degree?.estudios)), clean(degree?.universidad), clean(degree?.anioFinalizacion)]
    .filter(Boolean)
    .join(', ');

/** Un dato del papel: etiqueta, valor (o «No consta») y, si hace falta, la misma nota que en la ficha. */
const Item: React.FC<{ label: string; value?: React.ReactNode; note?: string }> = ({ label, value, note }) => (
  <dl className="min-w-0">
    <dt className="text-xs text-neutral-500">{label}</dt>
    <dd className="mt-0.5 text-sm break-words text-neutral-900">
      {value ? value : <span className="text-neutral-500">{NO_CONSTA}</span>}
      {note ? <span className="mt-0.5 block text-xs text-neutral-600 italic">{note}</span> : null}
    </dd>
  </dl>
);

/**
 * Una fila de datos. Es un bloque normal, con un poco de aire debajo para los rasgos de la letra:
 * así el PDF la pasa entera a la página siguiente en vez de cortarla (html2pdf no sabe hacerlo
 * dentro de una rejilla).
 */
const Row: React.FC<{ children: React.ReactNode; columns?: 1 | 2 | 3 }> = ({ children, columns = 2 }) => (
  <div
    className={cx(
      'grid gap-x-8 pb-1 break-inside-avoid',
      columns === 3 ? 'grid-cols-3' : columns === 2 ? 'grid-cols-2' : 'grid-cols-1'
    )}
  >
    {children}
  </div>
);

const Rows: React.FC<{ children: React.ReactNode }> = ({ children }) => <div className="space-y-2">{children}</div>;

/*
 * Los títulos no se quedan solos al final de una página: su bloque no se parte y reserva, con un
 * hueco invisible que el margen negativo devuelve, el sitio de la primera fila que los sigue.
 */
const SheetSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="mt-7">
    <div className="break-inside-avoid">
      <h2 className="border-b border-neutral-300 pb-1 text-sm font-semibold text-neutral-900">{title}</h2>
      <div aria-hidden="true" className="-mb-13 h-16" />
    </div>
    {children}
  </section>
);

const SubTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="mt-5 break-inside-avoid first:mt-0">
    <h3 className="text-xs font-semibold text-neutral-700">{children}</h3>
    <div aria-hidden="true" className="-mb-10 h-12" />
  </div>
);

/**
 * Ficha imprimible del aspirante: solo lo que dice la ficha, con «No consta» donde falta y las
 * mismas notas que en pantalla. Se elige qué partes salen y si sale sin datos que la identifiquen.
 */
export const CandidatePrintModal: React.FC<CandidatePrintModalProps> = ({
  isOpen,
  onClose,
  candidate,
  initialSection = 'all',
  schoolLabel,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Record<PrintSectionKey, boolean>>(() => ({
    personal: initialSection === 'all' || initialSection === 'personal',
    titulacion: initialSection === 'all' || initialSection === 'titulacion',
    postulaA: initialSection === 'all' || initialSection === 'postulaA',
    administracion: initialSection === 'all' || initialSection === 'administracion',
    valoracion: initialSection === 'all' || initialSection === 'valoracion',
  }));
  const [anonymous, setAnonymous] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [status, setStatus] = useState('');

  const personal = candidate.personal || ({} as CandidateDetailed['personal']);
  const titulacion = candidate.titulacion || ({} as CandidateDetailed['titulacion']);
  const postulaA = candidate.postulaA || ({} as CandidateDetailed['postulaA']);
  const administracion = candidate.administracion || EMPTY_ADMINISTRACION;
  const valoracion = {
    ...EMPTY_VALORACION,
    ...candidate.valoracion,
    entrevista: { ...EMPTY_VALORACION.entrevista, ...candidate.valoracion?.entrevista },
    competencias: { ...EMPTY_VALORACION.competencias, ...candidate.valoracion?.competencias },
    reportes: { ...EMPTY_VALORACION.reportes, ...candidate.valoracion?.reportes },
  };

  const fundacion = getFundacionSettings();
  const reference = clean(candidate.refId).replace(/^ref:\s*/i, '');
  const fullName = displayProperName(`${clean(personal.nombre)} ${clean(personal.apellidos)}`.trim());
  const shownName = anonymous ? 'Aspirante anónimo' : fullName || 'Sin nombre';
  const statusLabel = CANDIDATE_STATUS_LABEL[candidate.estadoGeneral] || candidate.estadoGeneral;
  const drive = candidateDriveLink(candidate.driveFolderUrl);
  const anySelected = SECTIONS.some(({ key }) => selected[key]);

  const firstDegree = titulacion.primeraTitulacion;
  const secondDegree = titulacion.segundaTitulacion;
  const master = titulacion.master;
  const idiomas = titulacion.idiomas;
  const languages = (
    [
      ['Inglés', idiomas?.ingles],
      ['Francés', idiomas?.frances],
      ['Catalán', idiomas?.catalan],
      ['Valenciano', idiomas?.valenciano],
    ] as const
  )
    .map(([label, value]) => [label, languageValueLabel(clean(value))] as const)
    .filter(([, value]) => value);
  const especialidades = joinEs(
    [
      titulacion.especialidades?.infantil ? 'Educación Infantil' : '',
      titulacion.especialidades?.primaria ? 'Educación Primaria' : '',
    ].filter(Boolean)
  );

  const entrevista = valoracion.entrevista;
  const evaluaciones = valoracion.evaluadoresProfesionales || [];
  const informes = [
    { label: 'Recursos Humanos', text: clean(valoracion.reportes.informeRrhh) },
    { label: 'Jefatura de etapa o tutoría', text: clean(valoracion.reportes.informeTutor) },
    { label: 'Dirección', text: clean(valoracion.reportes.informeDireccion) },
  ].filter((report) => report.text);

  const fileBase = (anonymous ? `Ficha_${reference || 'anonima'}` : `Ficha_${fullName || reference}`)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_');

  const handleDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setStatus('Preparando el PDF…');
    try {
      const ok = await exportElementToPdf(sheetRef.current, {
        filename: `${fileBase}.pdf`,
        orientation: 'portrait',
        format: 'a4',
        margin: 8,
        scale: 2,
        // Solo se mantienen juntas las filas, las líneas de las listas y los títulos con su primera fila
        pagebreakMode: ['css', 'legacy'],
      });
      setStatus(ok ? 'PDF descargado.' : 'No se pudo crear el PDF.');
    } catch (error) {
      console.error('No se pudo crear el PDF de la ficha:', error);
      setStatus('No se pudo crear el PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    setStatus('');
    if (!printElementCleanly(sheetRef.current, 'portrait', fileBase)) {
      setStatus('El navegador no dejó imprimir: se descarga el PDF.');
      void handleDownload();
    }
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title="Imprimir la ficha"
      size="xl"
      bodyClassName="space-y-4"
      footer={
        <>
          <p role="status" className="mr-auto text-sm text-neutral-600">
            {status}
          </p>
          <Button
            icon={<Download aria-hidden="true" />}
            onClick={() => void handleDownload()}
            disabled={!anySelected || isExporting}
          >
            Descargar PDF
          </Button>
          <Button variant="primary" icon={<Printer aria-hidden="true" />} onClick={handlePrint} disabled={!anySelected}>
            Imprimir
          </Button>
        </>
      }
    >
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .candidate-print-sheet, .candidate-print-sheet * { visibility: visible !important; }
          .candidate-print-sheet { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; }
        }
      `}</style>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-neutral-800">Partes que salen</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {SECTIONS.map(({ key, label }) => (
            <CheckboxField
              key={key}
              label={label}
              checked={selected[key]}
              onChange={(checked) => setSelected((prev) => ({ ...prev, [key]: checked }))}
            />
          ))}
        </div>
      </fieldset>
      <CheckboxField
        label="Ficha anónima"
        hint="Sin nombre, foto, DNI, fecha de nacimiento ni datos de contacto, para valorar sin saber quién es."
        checked={anonymous}
        onChange={setAnonymous}
      />

      <div className="rounded-xl bg-neutral-100 p-3 sm:p-5">
        <div
          ref={sheetRef}
          className="candidate-print-sheet mx-auto w-full max-w-[210mm] bg-white p-6 text-neutral-900 shadow-sm sm:p-[12mm]"
        >
          {/* «print-header»: la hoja de estilos de impresión oculta los demás <header> de la app */}
          <header className="print-header flex items-start justify-between gap-6 border-b border-neutral-300 pb-4">
            <div className="flex min-w-0 items-center gap-3">
              {fundacion.logoUrl ? (
                <img src={fundacion.logoUrl} alt="" className="size-12 shrink-0 object-contain" />
              ) : null}
              <div className="min-w-0">
                <p className="text-base font-semibold text-neutral-900">{fundacion.nombreFundacion}</p>
                {fundacion.subtituloFundacion ? (
                  <p className="text-xs text-neutral-600">{fundacion.subtituloFundacion}</p>
                ) : null}
                <p className="text-xs text-neutral-500">
                  {[fundacion.cif ? `CIF ${fundacion.cif}` : '', fundacion.direccionSede, fundacion.telefono]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-semibold text-neutral-900">Ficha de candidatura</p>
              <p className="text-xs text-neutral-500">Impresa el {formatIsoDateEs(getTodayIsoDate())}</p>
            </div>
          </header>

          <div className="mt-5 flex items-start justify-between gap-6">
            <div className="flex min-w-0 items-start gap-4">
              {personal.fotoCarnetUrl && !anonymous ? (
                <img src={personal.fotoCarnetUrl} alt="" className="h-20 w-16 shrink-0 rounded object-cover" />
              ) : null}
              <div className="min-w-0">
                <p className="text-xl font-semibold text-neutral-900">{shownName}</p>
                <p className="mt-0.5 text-sm text-neutral-600">
                  {anonymous
                    ? reference
                      ? `Referencia ${reference}`
                      : ''
                    : displayCase(clean(firstDegree?.estudios))}
                </p>
              </div>
            </div>
            <p className="shrink-0 text-sm text-neutral-700">Estado: {statusLabel}</p>
          </div>

          {!anySelected ? (
            <p className="mt-8 text-sm text-neutral-500">Elige al menos una parte para imprimir.</p>
          ) : null}

          {selected.personal ? (
            <SheetSection title="Datos personales">
              {anonymous ? (
                <Rows>
                  <Row>
                    <Item label="Provincia" value={displayProperName(clean(personal.provincia))} />
                    <Item label="Referencia" value={reference} />
                  </Row>
                </Rows>
              ) : (
                <Rows>
                  <Row>
                    <Item label="Nombre" value={fullName} />
                    <Item label="DNI o NIE" value={clean(personal.dni)} />
                  </Row>
                  <Row>
                    <Item label="Fecha de nacimiento" value={formatIsoDateEs(clean(personal.fechaNacimiento))} />
                    <Item label="Teléfono" value={clean(personal.telefono)} />
                  </Row>
                  <Row>
                    <Item label="Correo" value={clean(personal.email)} />
                    <Item
                      label="Residencia"
                      value={[displayProperName(clean(personal.ciudad)), displayProperName(clean(personal.provincia))]
                        .filter(Boolean)
                        .join(', ')}
                    />
                  </Row>
                  <Row>
                    <Item
                      label="Currículum"
                      value={drive ? (drive.isFolder ? 'En su carpeta de Drive' : 'En Drive, enviado con el formulario') : ''}
                    />
                  </Row>
                </Rows>
              )}
            </SheetSection>
          ) : null}

          {selected.titulacion ? (
            <SheetSection title="Titulación">
              <Rows>
                <Row columns={1}>
                  <Item
                    label="Primera titulación"
                    value={degreeLine(firstDegree)}
                    note={yearHint(firstDegree?.anioFinalizacion)}
                  />
                </Row>
                <Row columns={1}>
                  <Item
                    label="Segunda titulación"
                    value={degreeLine(secondDegree)}
                    note={
                      secondDegreeHint(secondDegree?.estudios, firstDegree?.anioFinalizacion) ||
                      yearHint(secondDegree?.anioFinalizacion)
                    }
                  />
                </Row>
                <Row columns={1}>
                  <Item label="Máster" value={degreeLine(master)} note={masterHint(master?.estudios)} />
                </Row>
                <Row>
                  <Item label="Especialidad de Magisterio" value={especialidades} />
                  <Item label="DECA" value={master?.deca ? 'Sí' : ''} />
                </Row>
                <Row>
                  <Item
                    label="Idiomas"
                    note={languagesNote(idiomas)}
                    value={
                      languages.length
                        ? languages.map(([label, value]) => (
                            <span key={label} className="block">
                              {label}: {value}
                            </span>
                          ))
                        : ''
                    }
                  />
                  <Item label="Quién certifica el inglés" value={clean(idiomas?.certificacionIngles)} />
                </Row>
                <Row columns={1}>
                  <Item
                    label="Certificado de capacitación para la enseñanza de idiomas"
                    value={idiomas?.certificadoCapacitacion ? 'Sí' : ''}
                  />
                </Row>
              </Rows>
            </SheetSection>
          ) : null}

          {selected.postulaA ? (
            <SheetSection title="Candidatura">
              <Rows>
                <Row columns={1}>
                  <Item label="Etapas" value={joinEs((postulaA.nivelesEducativos || []).map(displayCase))} />
                </Row>
                <Row columns={1}>
                  <Item
                    label="Colegios"
                    value={joinEs(
                      (postulaA.colegiosInteres || []).map((school) => (schoolLabel ? schoolLabel(school) : school))
                    )}
                  />
                </Row>
                <Row columns={1}>
                  <Item
                    label="Vacante a la que se presenta"
                    value={clean(postulaA.vacanteEspecifica)}
                    note={vacancyHint(postulaA.vacanteEspecifica)}
                  />
                </Row>
                <Row>
                  <Item label="Cómo conoció la oferta" value={clean(postulaA.comoConocioOferta)} />
                  <Item label="Vínculo con la familia Consolación" value={clean(postulaA.vinculacionConsolacion)} />
                </Row>
                <Row>
                  <Item
                    label="Hizo prácticas en uno de nuestros colegios"
                    value={postulaA.practicasCurriculares ? 'Sí' : ''}
                  />
                  <Item
                    label="Centro de prácticas"
                    value={clean(postulaA.centroPracticas)}
                    note={practicasCentreHint(postulaA.centroPracticas)}
                  />
                </Row>
                {clean(postulaA.comentarios) ? (
                  <Row columns={1}>
                    <Item
                      label="Comentarios"
                      value={<span className="whitespace-pre-line">{clean(postulaA.comentarios)}</span>}
                    />
                  </Row>
                ) : null}
              </Rows>
            </SheetSection>
          ) : null}

          {selected.administracion ? (
            <SheetSection title="Documentación para el contrato">
              <ul className="divide-y divide-neutral-200 text-sm">
                {CONTRACT_DOCUMENTS.map(({ key, label }) => {
                  const doc = administracion[key];
                  const delivered = isDocumentDelivered(doc);
                  const issued =
                    key === 'certificadoDelitosSexuales' && delivered && clean(doc?.fechaEmision)
                      ? `, expedido el ${formatIsoDateEs(clean(doc?.fechaEmision))}`
                      : '';
                  return (
                    <li key={key} className="flex items-baseline justify-between gap-6 py-1.5 break-inside-avoid">
                      <span>{label}</span>
                      <span className={cx('shrink-0', delivered ? 'text-neutral-900' : 'text-neutral-500')}>
                        {delivered ? `Entregado${issued}` : 'Pendiente'}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-sm text-neutral-600">{deliveredDocumentsLabel(countDeliveredDocuments(administracion))}</p>
            </SheetSection>
          ) : null}

          {selected.valoracion ? (
            <SheetSection title="Valoración">
              <div>
                <SubTitle>Entrevista</SubTitle>
                {isImportPlaceholderInterview(entrevista) ? (
                  <p className="mb-2 text-xs text-neutral-600 italic">{IMPORT_PLACEHOLDER_NOTE}</p>
                ) : null}
                <Row columns={3}>
                  <Item label="Fecha" value={formatIsoDateEs(clean(entrevista.fecha))} />
                  <Item label="Quién entrevistó" value={joinEs(entrevista.entrevistadores || [])} />
                  <Item label="Resultado" value={interviewResultLabel(entrevista.resultado)} />
                </Row>

                <SubTitle>Evaluaciones del tribunal</SubTitle>
                {evaluaciones.length ? (
                  <ul className="divide-y divide-neutral-200 text-sm">
                    {evaluaciones.map((ev) => (
                      <li key={ev.id} className="py-1.5 break-inside-avoid">
                        <p className="flex items-baseline justify-between gap-6">
                          <span>
                            {ev.nombre}
                            <span className="text-neutral-500">
                              {[clean(ev.rol), formatIsoDateEs(clean(ev.fecha))].filter(Boolean).length
                                ? `, ${[clean(ev.rol), formatIsoDateEs(clean(ev.fecha))].filter(Boolean).join(', ')}`
                                : ''}
                            </span>
                          </span>
                          <span className="shrink-0 font-medium">{ev.dictamen}</span>
                        </p>
                        {clean(ev.notas) ? (
                          <p className="mt-0.5 whitespace-pre-line text-neutral-700">{clean(ev.notas)}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-neutral-500">Todavía no hay evaluaciones.</p>
                )}

                <SubTitle>Competencias</SubTitle>
                <ul className="divide-y divide-neutral-200 text-sm">
                  {COMPETENCIAS.map(({ key, label }) => {
                    const score = competencyScore(valoracion.competencias, key);
                    return (
                      <li key={key} className="flex items-baseline justify-between gap-6 py-1.5 break-inside-avoid">
                        <span>{label}</span>
                        <span className={cx('shrink-0', score ? 'text-neutral-900' : 'text-neutral-500')}>
                          {score ? `${score} de 5` : 'Sin valorar'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-2 text-sm text-neutral-700">{baremoSummary(valoracion.competencias)}</p>

                <SubTitle>Informes escritos</SubTitle>
                {informes.length ? (
                  <Rows>
                    {informes.map(({ label, text }) => (
                      <Row key={label} columns={1}>
                        <Item label={label} value={<span className="whitespace-pre-line">{text}</span>} />
                      </Row>
                    ))}
                  </Rows>
                ) : (
                  <p className="text-sm text-neutral-500">No hay informes escritos.</p>
                )}
              </div>
            </SheetSection>
          ) : null}

          <div className="mt-12 grid grid-cols-2 gap-12 text-center text-xs text-neutral-600 break-inside-avoid">
            <div>
              <div className="mb-1 h-12 border-b border-neutral-400" />
              Recursos Humanos
            </div>
            <div>
              <div className="mb-1 h-12 border-b border-neutral-400" />
              Dirección
            </div>
          </div>
          <p className="mt-6 border-t border-neutral-200 pt-2 text-xs text-neutral-500">
            Documento confidencial: contiene datos personales protegidos por el RGPD.
          </p>
        </div>
      </div>
    </Dialog>
  );
};
