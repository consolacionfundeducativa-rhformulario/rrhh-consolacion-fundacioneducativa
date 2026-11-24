import { Candidate, CandidateDetailed, DocumentUpload } from '../types';
import { getEmptyCandidateDetails } from '../data/candidateDetailsMock';
import { resolvePerfilMatchesFromTexts } from '../data/reportsMock';

export type MatchSourceType =
  | 'personal'
  | 'titulacion'
  | 'postulaA'
  | 'administracion'
  | 'valoracion'
  | 'documento_cv'
  | 'documento_adjunto'
  | 'drive';

export interface IndexedSection {
  source: MatchSourceType;
  label: string;
  tabId: 1 | 2 | 3 | 4 | 5;
  docName?: string;
  driveUrl?: string;
  text: string;
}

export interface MatchedSectionSnippet {
  source: MatchSourceType;
  label: string;
  tabId: 1 | 2 | 3 | 4 | 5;
  docName?: string;
  driveUrl?: string;
  snippet: string;
  matchedTerms: string[];
}

export interface KeywordSearchResult {
  candidate: Candidate;
  detailed: CandidateDetailed;
  score: number;
  hasDocumentMatch: boolean;
  matchedSections: MatchedSectionSnippet[];
}

export interface DriveKeywordCandidateHit {
  candidateId?: string;
  folderName: string;
  folderUrl: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  webViewLink: string;
  extractedText?: string;
}

export function normalizeSearchText(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeSearchQuery(query: string): string[] {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  const rawTokens = norm.split(/\s+/).filter(Boolean);
  return Array.from(new Set(rawTokens));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildAccentInsensitivePattern(token: string): string {
  const normalized = normalizeSearchText(token);
  const accentGroups: Record<string, string> = {
    a: '[aáàäâ]',
    e: '[eéèëê]',
    i: '[iíìïî]',
    o: '[oóòöô]',
    u: '[uúùüû]',
    n: '[nñ]',
    c: '[cç]',
  };
  return Array.from(normalized)
    .map((ch) => accentGroups[ch] || escapeRegExp(ch))
    .join('');
}

export function buildHighlightRegex(query: string): RegExp | null {
  const tokens = tokenizeSearchQuery(query);
  if (tokens.length === 0) return null;
  const sorted = [...tokens].sort((a, b) => b.length - a.length);
  const pattern = sorted.map(buildAccentInsensitivePattern).join('|');
  try {
    return new RegExp(`(${pattern})`, 'gi');
  } catch {
    return null;
  }
}

function appendDocSection(
  sections: IndexedSection[],
  label: string,
  tabId: 1 | 2 | 3 | 4 | 5,
  doc?: DocumentUpload
) {
  if (!doc) return;
  const parts = [doc.archivo, doc.fechaEmision, doc.textoExtraido].filter(Boolean);
  if (parts.length === 0) return;
  sections.push({
    source: 'documento_adjunto',
    label,
    tabId,
    docName: doc.archivo || label,
    text: parts.join(' · '),
  });
}

export function buildCandidateSearchSections(
  candidate: Candidate,
  detailed?: CandidateDetailed
): IndexedSection[] {
  const det = detailed || candidate.detailedData || getEmptyCandidateDetails(candidate);
  const sections: IndexedSection[] = [];

  // 1. Personal & metadata
  const personalParts = [
    det.refId,
    candidate.name,
    det.personal?.nombre,
    det.personal?.apellidos,
    det.personal?.dni,
    det.personal?.email || candidate.email,
    det.personal?.telefono || candidate.phone,
    det.personal?.ciudad || candidate.city,
    det.personal?.provincia || candidate.province,
    det.estadoGeneral,
    candidate.stageLabel,
    candidate.source,
    candidate.appliedDate,
    ...(candidate.tags || []),
  ].filter(Boolean);

  if (personalParts.length > 0) {
    sections.push({
      source: 'personal',
      label: 'Datos personales',
      tabId: 1,
      text: personalParts.join(' · '),
    });
  }

  // 2. Titulación, Máster, DECA, Idiomas
  const tit = det.titulacion;
  const titParts = [
    candidate.specialty,
    candidate.department,
    candidate.education,
    candidate.bilingualLevel,
    candidate.experienceYears !== undefined ? `${candidate.experienceYears} años experiencia` : '',
    tit?.primeraTitulacion?.estudios,
    tit?.primeraTitulacion?.universidad,
    tit?.primeraTitulacion?.anioFinalizacion,
    tit?.segundaTitulacion?.estudios,
    tit?.segundaTitulacion?.universidad,
    tit?.segundaTitulacion?.anioFinalizacion,
    tit?.especialidades?.infantil ? 'Especialidad Educación Infantil' : '',
    tit?.especialidades?.primaria ? 'Especialidad Educación Primaria' : '',
    tit?.master?.estudios,
    tit?.master?.universidad,
    tit?.master?.anioFinalizacion,
    tit?.master?.deca ? 'DECA Declaración Eclesiástica de Competencia Académica' : '',
    tit?.idiomas?.ingles ? `Inglés ${tit.idiomas.ingles}` : '',
    tit?.idiomas?.frances ? `Francés ${tit.idiomas.frances}` : '',
    tit?.idiomas?.catalan ? `Catalán ${tit.idiomas.catalan}` : '',
    tit?.idiomas?.valenciano ? `Valenciano ${tit.idiomas.valenciano}` : '',
    tit?.idiomas?.certificacionIngles,
    tit?.idiomas?.certificadoCapacitacion ? 'Certificado de capacitación lenguas' : '',
    ...(tit?.documentosAdicionales || []).map((d) =>
      [d.titulo, d.entidad, d.anio, d.documento?.archivo].filter(Boolean).join(' ')
    ),
  ].filter(Boolean);

  if (titParts.length > 0) {
    sections.push({
      source: 'titulacion',
      label: 'Titulación e idiomas',
      tabId: 2,
      text: titParts.join(' · '),
    });
  }

  // 2b. Perfiles y PAS (categorías de tabla maestra 4. Perfiles y PAS)
  const perfilMatches = resolvePerfilMatchesFromTexts([
    candidate.specialty,
    candidate.department,
    candidate.education,
    ...(candidate.tags || []),
    tit?.primeraTitulacion?.estudios || '',
    tit?.segundaTitulacion?.estudios || '',
    tit?.master?.estudios || '',
    det.postulaA?.vacanteEspecifica || '',
    det.postulaA?.comentarios || '',
    det.personal?.cvTextoExtraido || '',
    det.postulaA?.cvTextoExtraido || '',
  ]);

  if (perfilMatches.labels.length > 0) {
    sections.push({
      source: 'postulaA',
      label: 'Perfiles y PAS',
      tabId: 3,
      text: perfilMatches.labels.join(' · '),
    });
  }

  // 3. Postulación & Colegios
  const post = det.postulaA;
  const postParts = [
    ...(post?.nivelesEducativos || []),
    ...(post?.colegiosInteres || []),
    post?.vacanteEspecifica,
    post?.vinculacionConsolacion,
    post?.practicasCurriculares ? `Prácticas curriculares ${post.centroPracticas || ''}` : '',
    post?.comoConocioOferta,
    post?.comentarios,
  ].filter(Boolean);

  if (postParts.length > 0) {
    sections.push({
      source: 'postulaA',
      label: 'Postulación y colegios',
      tabId: 3,
      text: postParts.join(' · '),
    });
  }

  // 4. Administración
  const adm = det.administracion;
  const admParts = [
    adm?.nif,
    adm?.numSeguridadSocial,
    adm?.iban,
    adm?.driveSyncStatus,
    ...(adm?.documentosAdicionales || []).map((d) =>
      [d.tipo, d.descripcion, d.documento?.archivo].filter(Boolean).join(' ')
    ),
  ].filter(Boolean);

  if (admParts.length > 0) {
    sections.push({
      source: 'administracion',
      label: 'Administración',
      tabId: 4,
      text: admParts.join(' · '),
    });
  }

  // 5. Valoración, Informes y Baremo automático
  const val = det.valoracion;
  const valParts: string[] = [];
  if (val?.entrevista) {
    if (val.entrevista.resultado) valParts.push(`Resultado: ${val.entrevista.resultado}`);
    if (val.entrevista.fecha) valParts.push(`Fecha entrevista: ${val.entrevista.fecha}`);
    if (val.entrevista.entrevistadores?.length) {
      valParts.push(`Entrevistadores: ${val.entrevista.entrevistadores.join(', ')}`);
    }
  }
  if (val?.reportes) {
    if (val.reportes.informeRrhh) valParts.push(`Informe RRHH: ${val.reportes.informeRrhh}`);
    if (val.reportes.informeTutor) valParts.push(`Informe Tutor: ${val.reportes.informeTutor}`);
    if (val.reportes.informeDireccion) {
      valParts.push(`Informe Dirección: ${val.reportes.informeDireccion}`);
    }
  }
  if (val?.aspectosValorables) {
    Object.values(val.aspectosValorables).forEach((asp) => {
      if (asp?.observaciones) valParts.push(asp.observaciones);
    });
  }
  if (val?.evaluadoresProfesionales?.length) {
    val.evaluadoresProfesionales.forEach((ev) => {
      valParts.push([ev.nombre, ev.rol, ev.dictamen, ev.notas].filter(Boolean).join(' '));
    });
  }
  if (val?.valoracionAutomatica) {
    const va = val.valoracionAutomatica;
    valParts.push(
      va.nivelIdoneidad,
      va.resumenEstadistico,
      ...(va.puntosFuertes || []),
      ...(va.aspectosMejora || []),
      ...(va.criteriosDocente || []).map((c) => `${c.nombre} ${c.justificacion}`),
      ...(va.criteriosPas || []).map((c) => `${c.nombre} ${c.justificacion}`)
    );
  }

  const cleanValText = valParts.filter(Boolean).join(' · ');
  if (cleanValText) {
    sections.push({
      source: 'valoracion',
      label: 'Valoración e informes',
      tabId: 5,
      text: cleanValText,
    });
  }

  // 6. Currículum Vitae (PDF / DOCX / Texto extraído)
  const cvPersonalText = [det.personal?.cvArchivo, det.personal?.cvTextoExtraido]
    .filter(Boolean)
    .join(' · ');
  if (cvPersonalText) {
    sections.push({
      source: 'documento_cv',
      label: 'CV (PDF / Documento)',
      tabId: 1,
      docName: det.personal?.cvArchivo || 'Currículum Vitae',
      text: cvPersonalText,
    });
  }

  const cvPostText = [post?.cvNombreArchivo, post?.cvTextoExtraido].filter(Boolean).join(' · ');
  if (
    cvPostText &&
    cvPostText !== cvPersonalText
  ) {
    sections.push({
      source: 'documento_cv',
      label: 'CV Postulación (PDF / Doc)',
      tabId: 3,
      docName: post?.cvNombreArchivo || 'Currículum Vitae',
      text: cvPostText,
    });
  }

  // 7. Documentos adjuntos (PDF / Word / Certificados en Titulación y Administración)
  appendDocSection(sections, 'Doc. 1ª Titulación', 2, tit?.primeraTitulacion?.documentoAdjunto);
  appendDocSection(sections, 'Doc. 2ª Titulación', 2, tit?.segundaTitulacion?.documentoAdjunto);
  appendDocSection(sections, 'Doc. Máster', 2, tit?.master?.documentoAdjunto);
  appendDocSection(sections, 'Doc. DECA', 2, tit?.master?.decaDocumentoAdjunto);
  appendDocSection(sections, 'Doc. Certificado Inglés', 2, tit?.idiomas?.certificacionInglesDoc);
  appendDocSection(sections, 'Doc. Capacitación', 2, tit?.idiomas?.capacitacionDoc);
  (tit?.documentosAdicionales || []).forEach((extra) => {
    appendDocSection(
      sections,
      `Doc. ${extra.titulo || 'Mérito adicional'}`,
      2,
      extra.documento
    );
  });

  appendDocSection(sections, 'Doc. Modelo 145 IRPF', 4, adm?.formRetencionesIrpf);
  appendDocSection(sections, 'Doc. DNI/NIE', 4, adm?.dniEscaneado);
  appendDocSection(sections, 'Doc. Titularidad Bancaria', 4, adm?.certificadoBancario);
  appendDocSection(sections, 'Doc. Delitos Sexuales', 4, adm?.certificadoDelitosSexuales);
  appendDocSection(sections, 'Doc. Seguridad Social', 4, adm?.seguridadSocialAdjunto);
  appendDocSection(sections, 'Doc. NIF', 4, adm?.nifAdjunto);
  (adm?.documentosAdicionales || []).forEach((extra) => {
    appendDocSection(
      sections,
      `Doc. ${extra.tipo || 'Administrativo'}`,
      4,
      extra.documento
    );
  });

  // 8. Google Drive (carpeta e informes/archivos indexados)
  if (det.driveFolderUrl) {
    sections.push({
      source: 'drive',
      label: 'Carpeta Google Drive',
      tabId: 4,
      driveUrl: det.driveFolderUrl,
      text: det.driveFolderUrl,
    });
  }
  (det.driveIndexedDocs || []).forEach((driveDoc) => {
    const txt = [driveDoc.name, driveDoc.textoExtraido].filter(Boolean).join(' · ');
    if (txt) {
      sections.push({
        source: 'drive',
        label: 'Google Drive (PDF / Doc)',
        tabId: 4,
        docName: driveDoc.name,
        driveUrl: driveDoc.webViewLink || det.driveFolderUrl,
        text: txt,
      });
    }
  });

  return sections;
}

export function extractBestSnippet(text: string, matchedTerms: string[], radius = 95): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= radius * 2) return clean;

  let firstMatchIdx = -1;
  for (const term of matchedTerms) {
    try {
      const rx = new RegExp(buildAccentInsensitivePattern(term), 'i');
      const m = rx.exec(clean);
      if (m && (firstMatchIdx === -1 || m.index < firstMatchIdx)) {
        firstMatchIdx = m.index;
      }
    } catch {
      // ignore invalid regex fallback
    }
  }

  if (firstMatchIdx === -1) {
    return `${clean.slice(0, radius * 2)}…`;
  }

  const start = Math.max(0, firstMatchIdx - radius);
  const end = Math.min(clean.length, firstMatchIdx + radius + 40);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

export function countCandidatesWithExtractedDocs(
  candidates: Candidate[],
  detailedMap: Record<string, CandidateDetailed>
): number {
  let count = 0;
  for (const cand of candidates) {
    const det = detailedMap[cand.id] || cand.detailedData;
    if (!det) continue;
    const hasCv = Boolean(det.personal?.cvTextoExtraido || det.postulaA?.cvTextoExtraido);
    const hasDriveIndexed = Boolean(det.driveIndexedDocs && det.driveIndexedDocs.length > 0);
    const hasTitDoc = Boolean(
      det.titulacion?.primeraTitulacion?.documentoAdjunto?.textoExtraido ||
        det.titulacion?.segundaTitulacion?.documentoAdjunto?.textoExtraido ||
        det.titulacion?.master?.documentoAdjunto?.textoExtraido ||
        det.titulacion?.master?.decaDocumentoAdjunto?.textoExtraido ||
        det.titulacion?.idiomas?.certificacionInglesDoc?.textoExtraido ||
        det.titulacion?.idiomas?.capacitacionDoc?.textoExtraido ||
        det.titulacion?.documentosAdicionales?.some((d) => d.documento?.textoExtraido)
    );
    const hasAdmDoc = Boolean(
      det.administracion?.formRetencionesIrpf?.textoExtraido ||
        det.administracion?.dniEscaneado?.textoExtraido ||
        det.administracion?.certificadoBancario?.textoExtraido ||
        det.administracion?.certificadoDelitosSexuales?.textoExtraido ||
        det.administracion?.seguridadSocialAdjunto?.textoExtraido ||
        det.administracion?.nifAdjunto?.textoExtraido ||
        det.administracion?.documentosAdicionales?.some((d) => d.documento?.textoExtraido)
    );
    if (hasCv || hasDriveIndexed || hasTitDoc || hasAdmDoc) {
      count += 1;
    }
  }
  return count;
}

export function getCandidateMatchedPerfiles(
  candidate: Candidate,
  detailed?: CandidateDetailed
): string[] {
  const det = detailed || candidate.detailedData;
  const tit = det?.titulacion;
  const post = det?.postulaA;
  return resolvePerfilMatchesFromTexts([
    candidate.specialty,
    candidate.department,
    candidate.education,
    ...(candidate.tags || []),
    tit?.primeraTitulacion?.estudios || '',
    tit?.segundaTitulacion?.estudios || '',
    tit?.master?.estudios || '',
    post?.vacanteEspecifica || '',
    post?.comentarios || '',
    det?.personal?.cvTextoExtraido || '',
    post?.cvTextoExtraido || '',
  ]).labels;
}

function matchCandidateToDriveFolder(
  cand: Candidate,
  det: CandidateDetailed,
  hit: DriveKeywordCandidateHit
): boolean {
  if (hit.candidateId && hit.candidateId === cand.id) return true;
  if (det.driveFolderUrl && hit.folderUrl && det.driveFolderUrl.includes(hit.folderUrl)) return true;

  const folderNorm = normalizeSearchText(hit.folderName);
  if (!folderNorm || folderNorm.length < 3) return false;

  const apellidosNorm = normalizeSearchText(det.personal?.apellidos || '');
  if (apellidosNorm && (apellidosNorm === folderNorm || apellidosNorm.includes(folderNorm) || folderNorm.includes(apellidosNorm))) {
    return true;
  }

  const nameNorm = normalizeSearchText(cand.name);
  if (nameNorm && nameNorm.includes(folderNorm)) return true;

  return false;
}

export function searchCandidatesByKeywords(
  candidates: Candidate[],
  detailedMap: Record<string, CandidateDetailed>,
  query: string,
  driveHits: DriveKeywordCandidateHit[] = []
): KeywordSearchResult[] {
  const tokens = tokenizeSearchQuery(query);
  if (tokens.length === 0) return [];

  const normalizedQuery = normalizeSearchText(query);
  const results: KeywordSearchResult[] = [];

  for (const cand of candidates) {
    const det = detailedMap[cand.id] || cand.detailedData || getEmptyCandidateDetails(cand);
    const sections = buildCandidateSearchSections(cand, det);

    // Attach any matching live Drive hits for this candidate
    if (driveHits.length > 0) {
      for (const hit of driveHits) {
        if (matchCandidateToDriveFolder(cand, det, hit)) {
          sections.push({
            source: 'drive',
            label: 'Google Drive (PDF / Doc en la nube)',
            tabId: 4,
            docName: hit.fileName,
            driveUrl: hit.webViewLink || hit.folderUrl,
            text: [hit.fileName, hit.folderName, hit.extractedText].filter(Boolean).join(' · '),
          });
        }
      }
    }

    // Phase 1 fast check: all tokens must appear across the candidate's record/documents
    const fullNormalizedBlob = normalizeSearchText(sections.map((s) => s.text).join(' '));
    const allTokensFoundLocally = tokens.every((tok) => fullNormalizedBlob.includes(tok));
    const hasLiveDriveHit = sections.some((s) => s.source === 'drive' && Boolean(s.docName));

    if (!allTokensFoundLocally && !hasLiveDriveHit) {
      continue;
    }

    // Phase 2 detailed section breakdown & snippets
    const matchedSections: MatchedSectionSnippet[] = [];
    let score = 0;

    if (fullNormalizedBlob.includes(normalizedQuery)) {
      score += 40;
    }

    const nameNorm = normalizeSearchText(cand.name);
    if (tokens.every((t) => nameNorm.includes(t))) {
      score += 35;
    }

    for (const section of sections) {
      const secNorm = normalizeSearchText(section.text);
      const matchedTerms = tokens.filter((t) => secNorm.includes(t));
      const isDriveMatch = section.source === 'drive' && Boolean(section.docName);

      if (matchedTerms.length > 0 || isDriveMatch) {
        const termsForSnippet = matchedTerms.length > 0 ? matchedTerms : tokens;
        matchedSections.push({
          source: section.source,
          label: section.label,
          tabId: section.tabId,
          docName: section.docName,
          driveUrl: section.driveUrl,
          snippet: extractBestSnippet(section.text, termsForSnippet),
          matchedTerms: termsForSnippet,
        });

        score += matchedTerms.length * 10;
        if (
          section.source === 'documento_cv' ||
          section.source === 'documento_adjunto' ||
          section.source === 'drive'
        ) {
          score += 12;
        }
      }
    }

    if (matchedSections.length === 0) continue;

    const hasDocumentMatch = matchedSections.some(
      (s) => s.source === 'documento_cv' || s.source === 'documento_adjunto' || s.source === 'drive'
    );

    results.push({
      candidate: cand,
      detailed: det,
      score,
      hasDocumentMatch,
      matchedSections: matchedSections.slice(0, 6),
    });
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.candidate.name.localeCompare(b.candidate.name, 'es');
  });

  return results;
}
