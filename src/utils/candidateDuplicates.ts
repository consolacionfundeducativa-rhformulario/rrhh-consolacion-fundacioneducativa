/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ArchiveRecordCandidate,
  Candidate,
  CandidateCourseHistoryEntry,
  CandidateDetailed,
  VacancyItem,
} from '../types';
import { getEmptyCandidateDetails } from '../data/candidateDetailsMock';
import { cleanAccentedText, formatPersonNameText, mapColegiosInteres } from './csvParser';

const INVALID_DNI_TOKENS = new Set([
  '',
  'PENDIENTE',
  'SINDNI',
  'SINNIF',
  'NODISPONIBLE',
  'DESCONOCIDO',
  '00000000',
  '000000000',
  '00000000T',
  'XXXXXXXX',
  'XXXXXXXXX',
  'NAN',
  'NULL',
  'NONE',
  'NA',
  'NO',
]);

const PLACEHOLDER_EMAIL_PATTERNS = [
  /^aspirante@consolacion\.edu$/i,
  /^sinemail@/i,
  /^noemail@/i,
  /^pendiente@/i,
  /^desconocido@/i,
];

const PLACEHOLDER_PHONES = new Set(['', '000000000', '600000000', '900000000', '123456789']);

const STAGE_PRIORITY: Record<Candidate['stage'], number> = {
  revision: 1,
  competencias: 2,
  entrevista: 3,
  simulacion: 4,
  oferta: 5,
  contratado: 6,
  descartado: 0,
};

const LANGUAGE_LEVEL_PRIORITY: Record<string, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
  C2: 6,
};

export function normalizeDni(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '')
    .trim();
  if (cleaned.length < 6 || INVALID_DNI_TOKENS.has(cleaned)) {
    return '';
  }
  return cleaned;
}

export function normalizeEmail(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned || !cleaned.includes('@') || !cleaned.includes('.')) {
    return '';
  }
  if (PLACEHOLDER_EMAIL_PATTERNS.some((rx) => rx.test(cleaned))) {
    return '';
  }
  return cleaned;
}

export function normalizePhone(raw?: string): string {
  if (!raw) return '';
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0034') && digits.length >= 13) {
    digits = digits.slice(4);
  } else if (digits.startsWith('34') && digits.length === 11) {
    digits = digits.slice(2);
  }
  if (digits.length < 7 || PLACEHOLDER_PHONES.has(digits)) {
    return '';
  }
  return digits;
}

export function normalizePersonName(raw?: string): string {
  if (!raw) return '';
  const tokens = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && t !== 'de' && t !== 'del' && t !== 'la' && t !== 'las' && t !== 'los');

  if (tokens.length < 2) return '';
  return [...tokens].sort().join(' ');
}

export function extractCandidateDni(cand?: Candidate, det?: CandidateDetailed): string {
  return normalizeDni(det?.personal?.dni || det?.administracion?.nif || '');
}

export function extractCandidateEmail(cand?: Candidate, det?: CandidateDetailed): string {
  return normalizeEmail(det?.personal?.email || cand?.email || '');
}

export function extractCandidatePhone(cand?: Candidate, det?: CandidateDetailed): string {
  return normalizePhone(det?.personal?.telefono || cand?.phone || '');
}

function isMeaningfulText(val?: string, placeholders: string[] = []): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (['no especificado', 'sin especificar', 'pendiente', 'aspirante', '-', 'n/a', 'null'].includes(lower)) {
    return false;
  }
  return !placeholders.some((p) => p.toLowerCase() === lower);
}

function pickBestText(primary?: string, fallback?: string, placeholders: string[] = []): string {
  if (isMeaningfulText(primary, placeholders)) return primary!.trim();
  if (isMeaningfulText(fallback, placeholders)) return fallback!.trim();
  return (primary || fallback || '').trim();
}

function pickHigherLangLevel(a?: string, b?: string): string {
  const normA = (a || '').trim().toUpperCase();
  const normB = (b || '').trim().toUpperCase();
  const scoreA = LANGUAGE_LEVEL_PRIORITY[normA] || 0;
  const scoreB = LANGUAGE_LEVEL_PRIORITY[normB] || 0;
  if (scoreB > scoreA) return (b || '').trim();
  if (scoreA > scoreB) return (a || '').trim();
  return pickBestText(a, b);
}

function mergeUniqueStrings(a: string[] = [], b: string[] = []): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  [...a, ...b].forEach((item) => {
    const clean = (item || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  });
  return out;
}

function mergeCourseHistories(
  a: CandidateCourseHistoryEntry[] = [],
  b: CandidateCourseHistoryEntry[] = []
): CandidateCourseHistoryEntry[] | undefined {
  const merged: CandidateCourseHistoryEntry[] = [];
  const seen = new Set<string>();
  [...a, ...b].forEach((entry) => {
    if (!entry) return;
    const sig = `${entry.cursoEscolar}|${entry.accion}|${entry.fecha}|${entry.motivoLabel}`;
    if (!seen.has(sig)) {
      seen.add(sig);
      merged.push(entry);
    }
  });
  return merged.length > 0 ? merged : undefined;
}

function hasRealEvaluationData(cand: Candidate, det?: CandidateDetailed): boolean {
  const val = det?.valoracion;
  if (!val) return false;
  if ((val.evaluadoresProfesionales?.length || 0) > 0) return true;
  if (
    Boolean(val.reportes?.informeRrhh?.trim()) ||
    Boolean(val.reportes?.informeTutor?.trim()) ||
    Boolean(val.reportes?.informeDireccion?.trim())
  ) {
    return true;
  }
  if (val.entrevista?.resultado && val.entrevista.resultado !== 'En Proceso') return true;
  if (cand.stage !== 'revision') return true;
  return false;
}

function hasRealAdminDocuments(det?: CandidateDetailed): boolean {
  const adm = det?.administracion;
  if (!adm) return false;
  if (adm.iban?.trim() || adm.numSeguridadSocial?.trim()) return true;
  if ((adm.documentosAdicionales?.length || 0) > 0) return true;
  const docFields = [
    adm.formRetencionesIrpf,
    adm.dniEscaneado,
    adm.certificadoBancario,
    adm.certificadoDelitosSexuales,
    adm.seguridadSocialAdjunto,
    adm.nifAdjunto,
  ];
  return docFields.some((d) => d && d.estado && d.estado !== 'Pendiente');
}

export function computeCandidateCompletenessScore(
  cand: Candidate,
  det?: CandidateDetailed,
  assignedVacancyCount = 0
): number {
  let score = 0;
  if (extractCandidateDni(cand, det)) score += 20;
  if (extractCandidateEmail(cand, det)) score += 12;
  if (extractCandidatePhone(cand, det)) score += 8;
  if (isMeaningfulText(det?.personal?.ciudad || cand.city)) score += 5;
  if (isMeaningfulText(det?.titulacion?.primeraTitulacion?.estudios || cand.education)) score += 8;
  if (isMeaningfulText(det?.titulacion?.master?.estudios)) score += 6;
  if (det?.titulacion?.master?.deca) score += 4;
  if (isMeaningfulText(det?.driveFolderUrl)) score += 8;
  if ((det?.postulaA?.colegiosInteres?.length || 0) > 0) score += 6;
  if (hasRealEvaluationData(cand, det)) score += 45;
  if (hasRealAdminDocuments(det)) score += 30;
  score += Math.min(24, (STAGE_PRIORITY[cand.stage] || 0) * 4);
  score += assignedVacancyCount * 35;
  score += Math.round((cand.rating || 0) * 2);
  return score;
}

function extractDniNumericBase(dni?: string): string {
  const norm = normalizeDni(dni);
  if (!norm) return '';
  const m = /^(\d{7,8})[A-Z]?$/.exec(norm);
  return m ? m[1] : '';
}

function haveCommonNameTokens(nameA?: string, nameB?: string): boolean {
  const normA = normalizePersonName(nameA);
  const normB = normalizePersonName(nameB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  const setA = new Set(normA.split(' '));
  const tokensB = normB.split(' ');
  let shared = 0;
  for (const t of tokensB) {
    if (setA.has(t)) shared += 1;
  }
  return shared >= 2;
}

function parseEsDateToMs(dateStr?: string): number {
  const trimmed = (dateStr || '').trim();
  if (!trimmed || /^(marca temporal|fecha de registro|fecha registro)$/i.test(trimmed)) return -1;
  const parts = trimmed.split(/[\/-]/);
  if (parts.length !== 3) return -1;
  if (parts[0].length === 4) {
    const ms = Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return Number.isNaN(ms) ? -1 : ms;
  }
  const d = Number(parts[0]);
  const m = Number(parts[1]);
  const y = Number(parts[2]);
  if (!d || !m || !y || m > 12 || d > 31) return -1;
  const ms = Date.UTC(y, m - 1, d);
  return Number.isNaN(ms) ? -1 : ms;
}

function pickLatestAppliedDate(masterDate?: string, incomingDate?: string, preferIncoming = false): string {
  const mMs = parseEsDateToMs(masterDate);
  const iMs = parseEsDateToMs(incomingDate);
  if (mMs >= 0 && iMs >= 0) {
    if (preferIncoming && iMs > mMs) return incomingDate!.trim();
    return masterDate!.trim();
  }
  if (iMs >= 0) return incomingDate!.trim();
  if (mMs >= 0) return masterDate!.trim();
  return '';
}

function extractDriveFileKey(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq')) return '';
  const idParam = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{15,})/)?.[1];
  if (idParam) return idParam;
  const pathId = trimmed.match(/\/d\/([a-zA-Z0-9_-]{15,})/)?.[1];
  if (pathId) return pathId;
  return '';
}

export interface CandidateDuplicateMatch {
  matchType: 'dni' | 'email';
  matchedValue: string;
  source: 'active' | 'archived';
  existingCandidate: Candidate;
  existingDetailed: CandidateDetailed;
  archiveRecord?: ArchiveRecordCandidate;
}

export interface CandidateLookupEntry {
  candidate: Candidate;
  detailed: CandidateDetailed;
  source: 'active' | 'archived';
  archiveRecord?: ArchiveRecordCandidate;
}

export interface CandidateLookupIndex {
  byDni: Map<string, CandidateLookupEntry>;
  byDniBase: Map<string, CandidateLookupEntry[]>;
  byEmail: Map<string, CandidateLookupEntry>;
  byNamePhone: Map<string, CandidateLookupEntry>;
  byId: Map<string, CandidateLookupEntry>;
  byBrokenDriveKey: Map<string, CandidateLookupEntry>;
}

export function buildCandidateLookupIndex(
  activeCandidates: Candidate[],
  detailedMap: Record<string, CandidateDetailed> = {},
  archivedCandidates: ArchiveRecordCandidate[] = []
): CandidateLookupIndex {
  const byDni = new Map<string, CandidateLookupEntry>();
  const byDniBase = new Map<string, CandidateLookupEntry[]>();
  const byEmail = new Map<string, CandidateLookupEntry>();
  const byNamePhone = new Map<string, CandidateLookupEntry>();
  const byId = new Map<string, CandidateLookupEntry>();
  const byBrokenDriveKey = new Map<string, CandidateLookupEntry>();

  const registerEntry = (entry: CandidateLookupEntry) => {
    const id = entry.candidate.id;
    if (!byId.has(id) || entry.source === 'active') {
      byId.set(id, entry);
    }
    const dni = extractCandidateDni(entry.candidate, entry.detailed);
    if (dni) {
      const prev = byDni.get(dni);
      if (!prev || (prev.source === 'archived' && entry.source === 'active')) {
        byDni.set(dni, entry);
      }
      const dniBase = extractDniNumericBase(dni);
      if (dniBase) {
        const list = byDniBase.get(dniBase) || [];
        if (!list.some((e) => e.candidate.id === entry.candidate.id)) {
          list.push(entry);
          byDniBase.set(dniBase, list);
        }
      }
    }
    const email = extractCandidateEmail(entry.candidate, entry.detailed);
    if (email) {
      const prev = byEmail.get(email);
      if (!prev || (prev.source === 'archived' && entry.source === 'active')) {
        byEmail.set(email, entry);
      }
    }
    const phone = extractCandidatePhone(entry.candidate, entry.detailed);
    const normName = normalizePersonName(entry.candidate.name);
    if (normName && phone) {
      const npKey = `${normName}::${phone}`;
      const prev = byNamePhone.get(npKey);
      if (!prev || (prev.source === 'archived' && entry.source === 'active')) {
        byNamePhone.set(npKey, entry);
      }
    }
    const isBrokenPlaceholder =
      !dni &&
      !email &&
      (!isMeaningfulText(entry.candidate.name, ['Aspirante', 'Candidato Google Forms']) ||
        /^aspirante@consolacion\.edu$/i.test(entry.candidate.email || ''));
    if (isBrokenPlaceholder && entry.source === 'active') {
      const driveKey = extractDriveFileKey(entry.detailed?.driveFolderUrl);
      if (driveKey && !byBrokenDriveKey.has(driveKey)) {
        byBrokenDriveKey.set(driveKey, entry);
      }
    }
  };

  activeCandidates.forEach((cand) => {
    const detailed = detailedMap[cand.id] || getEmptyCandidateDetails(cand);
    registerEntry({ candidate: cand, detailed, source: 'active' });
  });

  archivedCandidates.forEach((rec) => {
    const fallbackCand: Candidate = rec.originalCandidate || {
      id: rec.candidateId,
      name: rec.candidateName,
      email: rec.email,
      phone: rec.phone,
      specialty: rec.specialty,
      department: rec.department,
      stage: 'revision',
      stageLabel: 'Archivo e Histórico',
      source: 'Portal Claustro',
      experienceYears: 3,
      education: rec.specialty,
      rating: rec.puntuacion || 4.5,
      appliedDate: rec.fechaArchivo,
      tags: ['Archivo'],
      cursoEscolar: rec.cursoEscolar,
      historialCursos: rec.historialCursos,
    };
    const fallbackDet: CandidateDetailed = rec.originalDetailed || getEmptyCandidateDetails(fallbackCand);
    registerEntry({
      candidate: fallbackCand,
      detailed: fallbackDet,
      source: 'archived',
      archiveRecord: rec,
    });
  });

  return { byDni, byDniBase, byEmail, byNamePhone, byId, byBrokenDriveKey };
}

export function registerCandidateInLookupIndex(
  index: CandidateLookupIndex,
  candidate: Candidate,
  detailed: CandidateDetailed,
  source: 'active' | 'archived' = 'active'
): void {
  const entry: CandidateLookupEntry = { candidate, detailed, source };
  index.byId.set(candidate.id, entry);
  const dni = extractCandidateDni(candidate, detailed);
  if (dni) {
    index.byDni.set(dni, entry);
    const dniBase = extractDniNumericBase(dni);
    if (dniBase) {
      const list = index.byDniBase.get(dniBase) || [];
      const existingIdx = list.findIndex((e) => e.candidate.id === candidate.id);
      if (existingIdx >= 0) {
        list[existingIdx] = entry;
      } else {
        list.push(entry);
      }
      index.byDniBase.set(dniBase, list);
    }
  }
  const email = extractCandidateEmail(candidate, detailed);
  if (email) {
    index.byEmail.set(email, entry);
  }
  const phone = extractCandidatePhone(candidate, detailed);
  const normName = normalizePersonName(candidate.name);
  if (normName && phone) {
    index.byNamePhone.set(`${normName}::${phone}`, entry);
  }
}

export function findDuplicateMatchByFields(
  fields: { dni?: string; email?: string },
  index: CandidateLookupIndex,
  excludeId?: string
): CandidateDuplicateMatch | null {
  const normDni = normalizeDni(fields.dni);
  if (normDni) {
    const match = index.byDni.get(normDni);
    if (match && match.candidate.id !== excludeId) {
      return {
        matchType: 'dni',
        matchedValue: normDni,
        source: match.source,
        existingCandidate: match.candidate,
        existingDetailed: match.detailed,
        archiveRecord: match.archiveRecord,
      };
    }
  }

  const normEmail = normalizeEmail(fields.email);
  if (normEmail) {
    const match = index.byEmail.get(normEmail);
    if (match && match.candidate.id !== excludeId) {
      return {
        matchType: 'email',
        matchedValue: normEmail,
        source: match.source,
        existingCandidate: match.candidate,
        existingDetailed: match.detailed,
        archiveRecord: match.archiveRecord,
      };
    }
  }

  return null;
}

export function findDuplicateMatch(
  cand: Candidate,
  detailed: CandidateDetailed | undefined,
  index: CandidateLookupIndex
): CandidateDuplicateMatch | null {
  const rawDni = detailed?.personal?.dni || detailed?.administracion?.nif;
  const direct = findDuplicateMatchByFields(
    {
      dni: rawDni,
      email: detailed?.personal?.email || cand.email,
    },
    index,
    undefined
  );
  if (direct) return direct;

  // Fallback 1: 8-digit DNI missing letter vs full DNI (confirmed by name tokens or phone)
  const normDni = normalizeDni(rawDni);
  const dniBase = extractDniNumericBase(normDni);
  const candPhone = extractCandidatePhone(cand, detailed);
  if (dniBase) {
    const candidatesByBase = index.byDniBase.get(dniBase) || [];
    for (const entry of candidatesByBase) {
      const entryDni = extractCandidateDni(entry.candidate, entry.detailed);
      const eitherMissingLetter = /^\d{7,8}$/.test(normDni) || /^\d{7,8}$/.test(entryDni);
      if (!eitherMissingLetter) continue;
      const entryPhone = extractCandidatePhone(entry.candidate, entry.detailed);
      if (
        haveCommonNameTokens(cand.name, entry.candidate.name) ||
        (candPhone && entryPhone && candPhone === entryPhone)
      ) {
        return {
          matchType: 'dni',
          matchedValue: normDni,
          source: entry.source,
          existingCandidate: entry.candidate,
          existingDetailed: entry.detailed,
          archiveRecord: entry.archiveRecord,
        };
      }
    }
  }

  // Fallback 2: Same normalized name + phone (when email/DNI changed or missing)
  const normName = normalizePersonName(cand.name);
  if (normName && candPhone) {
    const npMatch = index.byNamePhone.get(`${normName}::${candPhone}`);
    if (npMatch) {
      return {
        matchType: 'email',
        matchedValue: candPhone,
        source: npMatch.source,
        existingCandidate: npMatch.candidate,
        existingDetailed: npMatch.detailed,
        archiveRecord: npMatch.archiveRecord,
      };
    }
  }

  const driveKey = extractDriveFileKey(detailed?.driveFolderUrl);
  if (driveKey) {
    const brokenMatch = index.byBrokenDriveKey.get(driveKey);
    if (brokenMatch) {
      return {
        matchType: 'email',
        matchedValue: driveKey,
        source: brokenMatch.source,
        existingCandidate: brokenMatch.candidate,
        existingDetailed: brokenMatch.detailed,
        archiveRecord: brokenMatch.archiveRecord,
      };
    }
  }
  return null;
}

export interface MergeCandidateOptions {
  /** Cuando true (ej. nueva respuesta de Forms o CSV), actualiza datos de contacto/CV más recientes si vienen rellenos */
  preferIncomingContact?: boolean;
  /** Etiqueta de auditoría a añadir en historial si procede */
  mergeNote?: string;
}

export function mergeCandidateRecords(
  masterCand: Candidate,
  masterDetInput: CandidateDetailed | undefined,
  incomingCand: Candidate,
  incomingDetInput: CandidateDetailed | undefined,
  options: MergeCandidateOptions = {}
): {
  mergedCandidate: Candidate;
  mergedDetailed: CandidateDetailed;
  mergedFieldsSummary: string[];
} {
  const masterDet = masterDetInput || getEmptyCandidateDetails(masterCand);
  const incomingDet = incomingDetInput || getEmptyCandidateDetails(incomingCand);
  const preferIncoming = Boolean(options.preferIncomingContact);
  const summaryNotes: string[] = [];

  const canonicalId = masterCand.id;

  const masterStageRank = STAGE_PRIORITY[masterCand.stage] ?? 0;
  const incomingStageRank = STAGE_PRIORITY[incomingCand.stage] ?? 0;
  const keepMasterStage = masterStageRank >= incomingStageRank;

  const masterDniNorm = normalizeDni(masterDet.personal?.dni || masterDet.administracion?.nif);
  const incomingDniNorm = normalizeDni(incomingDet.personal?.dni || incomingDet.administracion?.nif);
  const isFullNif = (val: string) => /^([0-9]{7,8}[A-Z]|[XYZ][0-9]{6,8}[A-Z])$/.test(val);
  const mergedDni =
    (isFullNif(masterDniNorm)
      ? masterDniNorm
      : isFullNif(incomingDniNorm)
        ? incomingDniNorm
        : masterDniNorm || incomingDniNorm) ||
    (masterDet.personal?.dni || incomingDet.personal?.dni || '').trim();

  const masterEmail = extractCandidateEmail(masterCand, masterDet);
  const incomingEmail = extractCandidateEmail(incomingCand, incomingDet);
  const mergedEmail = preferIncoming && incomingEmail
    ? incomingEmail
    : masterEmail || incomingEmail || (masterCand.email || incomingCand.email || '').trim().toLowerCase();

  const masterPhone = normalizePhone(masterCand.phone || masterDet.personal?.telefono);
  const incomingPhone = normalizePhone(incomingCand.phone || incomingDet.personal?.telefono);
  const mergedPhone = preferIncoming && incomingPhone
    ? (incomingDet.personal?.telefono || incomingCand.phone)
    : (masterPhone ? (masterDet.personal?.telefono || masterCand.phone) : (incomingDet.personal?.telefono || incomingCand.phone || ''));

  const masterNameClean = isMeaningfulText(masterCand.name, ['Aspirante', 'Candidato Google Forms'])
    ? formatPersonNameText(cleanAccentedText(masterCand.name))
    : '';
  const incomingNameClean = isMeaningfulText(incomingCand.name, ['Aspirante', 'Candidato Google Forms'])
    ? formatPersonNameText(cleanAccentedText(incomingCand.name))
    : '';
  const mergedName =
    masterNameClean.length >= incomingNameClean.length
      ? (masterNameClean || incomingCand.name)
      : incomingNameClean;

  const mergedCity = preferIncoming
    ? pickBestText(incomingDet.personal?.ciudad || incomingCand.city, masterDet.personal?.ciudad || masterCand.city)
    : pickBestText(masterDet.personal?.ciudad || masterCand.city, incomingDet.personal?.ciudad || incomingCand.city);

  const mergedProvince = preferIncoming
    ? pickBestText(incomingDet.personal?.provincia || incomingCand.province, masterDet.personal?.provincia || masterCand.province)
    : pickBestText(masterDet.personal?.provincia || masterCand.province, incomingDet.personal?.provincia || incomingCand.province);

  const mergedIngles = pickHigherLangLevel(masterDet.titulacion?.idiomas?.ingles, incomingDet.titulacion?.idiomas?.ingles);
  const mergedFrances = pickHigherLangLevel(masterDet.titulacion?.idiomas?.frances, incomingDet.titulacion?.idiomas?.frances);
  const mergedCatalan = pickHigherLangLevel(masterDet.titulacion?.idiomas?.catalan, incomingDet.titulacion?.idiomas?.catalan);
  const mergedValenciano = pickHigherLangLevel(masterDet.titulacion?.idiomas?.valenciano, incomingDet.titulacion?.idiomas?.valenciano);
  const mergedBilingual = pickHigherLangLevel(masterCand.bilingualLevel, incomingCand.bilingualLevel) || mergedIngles;

  const isMasterUnmappedPlaceholder = !masterNameClean && Boolean(incomingNameClean);
  const normalizeSchoolsList = (list: string[] = []): string[] =>
    list.flatMap((item) => mapColegiosInteres(item || ''));
  const mergedColegios = mergeUniqueStrings(
    normalizeSchoolsList(masterDet.postulaA?.colegiosInteres),
    normalizeSchoolsList(incomingDet.postulaA?.colegiosInteres)
  );
  const mergedNiveles = isMasterUnmappedPlaceholder
    ? (incomingDet.postulaA?.nivelesEducativos || [])
    : mergeUniqueStrings(
        masterDet.postulaA?.nivelesEducativos,
        incomingDet.postulaA?.nivelesEducativos
      );
  const mergedTags = mergeUniqueStrings(masterCand.tags, incomingCand.tags);
  const mergedHistoriales = mergeCourseHistories(
    masterDet.historialCursos || masterCand.historialCursos,
    incomingDet.historialCursos || incomingCand.historialCursos
  );

  // Merge evaluadores profesionales deduped by id or nombre+fecha
  const evalMap = new Map<string, NonNullable<CandidateDetailed['valoracion']['evaluadoresProfesionales']>[number]>();
  [
    ...(masterDet.valoracion?.evaluadoresProfesionales || []),
    ...(incomingDet.valoracion?.evaluadoresProfesionales || []),
  ].forEach((ev) => {
    const key = ev.id || `${ev.nombre}|${ev.fecha}`;
    if (!evalMap.has(key)) evalMap.set(key, ev);
  });
  const mergedEvaluadores = Array.from(evalMap.values());

  // Merge driveIndexedDocs
  const driveDocMap = new Map<string, NonNullable<CandidateDetailed['driveIndexedDocs']>[number]>();
  [...(masterDet.driveIndexedDocs || []), ...(incomingDet.driveIndexedDocs || [])].forEach((doc) => {
    const key = doc.fileId || doc.name;
    if (key && !driveDocMap.has(key)) driveDocMap.set(key, doc);
  });

  // Merge documentos adicionales (titulacion & administracion)
  const extraTitDocsMap = new Map<string, NonNullable<CandidateDetailed['titulacion']['documentosAdicionales']>[number]>();
  [
    ...(masterDet.titulacion?.documentosAdicionales || []),
    ...(incomingDet.titulacion?.documentosAdicionales || []),
  ].forEach((d) => {
    const key = d.id || d.titulo;
    if (key && !extraTitDocsMap.has(key)) extraTitDocsMap.set(key, d);
  });

  const extraAdmDocsMap = new Map<string, NonNullable<CandidateDetailed['administracion']['documentosAdicionales']>[number]>();
  [
    ...(masterDet.administracion?.documentosAdicionales || []),
    ...(incomingDet.administracion?.documentosAdicionales || []),
  ].forEach((d) => {
    const key = d.id || `${d.tipo}:${d.descripcion}`;
    if (key && !extraAdmDocsMap.has(key)) extraAdmDocsMap.set(key, d);
  });

  const mergedAdminDoc = <T extends { estado?: string }>(a: T, b: T): T => {
    if (a?.estado && a.estado !== 'Pendiente') return a;
    if (b?.estado && b.estado !== 'Pendiente') return b;
    return a || b;
  };

  const mergedReports = {
    informeRrhh: pickBestText(
      masterDet.valoracion?.reportes?.informeRrhh,
      incomingDet.valoracion?.reportes?.informeRrhh
    ),
    informeTutor: pickBestText(
      masterDet.valoracion?.reportes?.informeTutor,
      incomingDet.valoracion?.reportes?.informeTutor
    ),
    informeDireccion: pickBestText(
      masterDet.valoracion?.reportes?.informeDireccion,
      incomingDet.valoracion?.reportes?.informeDireccion
    ),
    baremoCalculado: Math.max(
      Number(masterDet.valoracion?.reportes?.baremoCalculado) || 0,
      Number(incomingDet.valoracion?.reportes?.baremoCalculado) || 0
    ),
  };

  const defaultDriveFolder = 'https://drive.google.com/drive/folders/1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq';
  const masterDrive = masterDet.driveFolderUrl && masterDet.driveFolderUrl !== defaultDriveFolder
    ? masterDet.driveFolderUrl
    : '';
  const incomingDrive = incomingDet.driveFolderUrl && incomingDet.driveFolderUrl !== defaultDriveFolder
    ? incomingDet.driveFolderUrl
    : '';

  const mergedDriveUrl = preferIncoming && incomingDrive
    ? incomingDrive
    : (masterDrive || incomingDrive || masterDet.driveFolderUrl || incomingDet.driveFolderUrl || defaultDriveFolder);

  if (mergedDni && !normalizeDni(masterDet.personal?.dni)) summaryNotes.push('DNI completado');
  if (mergedColegios.length > (masterDet.postulaA?.colegiosInteres?.length || 0)) summaryNotes.push('Colegios de interés ampliados');
  if (mergedEvaluadores.length > (masterDet.valoracion?.evaluadoresProfesionales?.length || 0)) summaryNotes.push('Evaluaciones conservadas');
  if (incomingDrive && incomingDrive !== masterDrive) summaryNotes.push('CV / Drive actualizado');

  const mergedCandidate: Candidate = {
    ...masterCand,
    id: canonicalId,
    name: mergedName,
    email: mergedEmail,
    phone: mergedPhone,
    specialty: pickBestText(masterCand.specialty, incomingCand.specialty, ['Docencia Colegiada', 'Docencia']),
    department: isMasterUnmappedPlaceholder
      ? (incomingCand.department || masterCand.department)
      : pickBestText(masterCand.department, incomingCand.department),
    stage: keepMasterStage ? masterCand.stage : incomingCand.stage,
    stageLabel: keepMasterStage ? masterCand.stageLabel : incomingCand.stageLabel,
    experienceYears: Math.max(masterCand.experienceYears || 0, incomingCand.experienceYears || 0),
    education: pickBestText(masterCand.education, incomingCand.education, ['Grado Universitario']),
    bilingualLevel: mergedBilingual || masterCand.bilingualLevel,
    rating: Math.max(masterCand.rating || 0, incomingCand.rating || 0),
    appliedDate: isMasterUnmappedPlaceholder
      ? (incomingCand.appliedDate || masterCand.appliedDate)
      : pickLatestAppliedDate(masterCand.appliedDate, incomingCand.appliedDate, preferIncoming),
    tags: mergedTags,
    city: mergedCity,
    province: mergedProvince,
    cursoEscolar: masterCand.cursoEscolar || incomingCand.cursoEscolar,
    renovadoDesdeCurso: masterCand.renovadoDesdeCurso || incomingCand.renovadoDesdeCurso,
    historialCursos: mergedHistoriales,
  };

  const masterVal = masterDet.valoracion;
  const incomingVal = incomingDet.valoracion;
  const mergedResult =
    masterVal?.entrevista?.resultado && masterVal.entrevista.resultado !== 'En Proceso'
      ? masterVal.entrevista.resultado
      : incomingVal?.entrevista?.resultado || 'En Proceso';

  const mergedRefId =
    masterDet.refId && /^Ref:\s*GF\//i.test(masterDet.refId) && incomingDet.refId && /^Ref:\s*\d+\//i.test(incomingDet.refId)
      ? incomingDet.refId
      : pickBestText(masterDet.refId, incomingDet.refId);

  const mergedDetailed: CandidateDetailed = {
    ...masterDet,
    id: canonicalId,
    refId: mergedRefId,
    fotoUrl: masterDet.fotoUrl || incomingDet.fotoUrl,
    driveFolderUrl: mergedDriveUrl,
    estadoGeneral:
      masterDet.estadoGeneral && masterDet.estadoGeneral !== 'En Proceso'
        ? masterDet.estadoGeneral
        : incomingDet.estadoGeneral || 'En Proceso',
    cursoEscolar: masterDet.cursoEscolar || incomingDet.cursoEscolar,
    renovadoDesdeCurso: masterDet.renovadoDesdeCurso || incomingDet.renovadoDesdeCurso,
    historialCursos: mergedHistoriales,
    personal: {
      ...masterDet.personal,
      dni: mergedDni,
      apellidos: pickBestText(masterDet.personal?.apellidos, incomingDet.personal?.apellidos),
      nombre: pickBestText(masterDet.personal?.nombre, incomingDet.personal?.nombre, ['Aspirante']),
      fechaNacimiento: pickBestText(masterDet.personal?.fechaNacimiento, incomingDet.personal?.fechaNacimiento),
      telefono: mergedPhone,
      email: mergedEmail,
      ciudad: mergedCity,
      provincia: mergedProvince,
      fotoCarnetUrl: masterDet.personal?.fotoCarnetUrl || incomingDet.personal?.fotoCarnetUrl,
      cvArchivo: preferIncoming
        ? pickBestText(incomingDet.personal?.cvArchivo, masterDet.personal?.cvArchivo)
        : pickBestText(masterDet.personal?.cvArchivo, incomingDet.personal?.cvArchivo),
      cvTamano: pickBestText(masterDet.personal?.cvTamano, incomingDet.personal?.cvTamano),
      cvFechaSubida: pickBestText(masterDet.personal?.cvFechaSubida, incomingDet.personal?.cvFechaSubida),
      cvTextoExtraido: pickBestText(masterDet.personal?.cvTextoExtraido, incomingDet.personal?.cvTextoExtraido),
    },
    titulacion: {
      primeraTitulacion: {
        estudios: pickBestText(
          masterDet.titulacion?.primeraTitulacion?.estudios,
          incomingDet.titulacion?.primeraTitulacion?.estudios
        ),
        universidad: pickBestText(
          masterDet.titulacion?.primeraTitulacion?.universidad,
          incomingDet.titulacion?.primeraTitulacion?.universidad
        ),
        anioFinalizacion: pickBestText(
          masterDet.titulacion?.primeraTitulacion?.anioFinalizacion,
          incomingDet.titulacion?.primeraTitulacion?.anioFinalizacion
        ),
        documentoAdjunto:
          masterDet.titulacion?.primeraTitulacion?.documentoAdjunto ||
          incomingDet.titulacion?.primeraTitulacion?.documentoAdjunto,
      },
      segundaTitulacion:
        masterDet.titulacion?.segundaTitulacion?.estudios || incomingDet.titulacion?.segundaTitulacion?.estudios
          ? {
              estudios: pickBestText(
                masterDet.titulacion?.segundaTitulacion?.estudios,
                incomingDet.titulacion?.segundaTitulacion?.estudios
              ),
              universidad: pickBestText(
                masterDet.titulacion?.segundaTitulacion?.universidad,
                incomingDet.titulacion?.segundaTitulacion?.universidad
              ),
              anioFinalizacion: pickBestText(
                masterDet.titulacion?.segundaTitulacion?.anioFinalizacion,
                incomingDet.titulacion?.segundaTitulacion?.anioFinalizacion
              ),
              documentoAdjunto:
                masterDet.titulacion?.segundaTitulacion?.documentoAdjunto ||
                incomingDet.titulacion?.segundaTitulacion?.documentoAdjunto,
            }
          : undefined,
      especialidades: {
        infantil: Boolean(
          masterDet.titulacion?.especialidades?.infantil || incomingDet.titulacion?.especialidades?.infantil
        ),
        primaria: Boolean(
          masterDet.titulacion?.especialidades?.primaria || incomingDet.titulacion?.especialidades?.primaria
        ),
      },
      master: {
        estudios: pickBestText(
          masterDet.titulacion?.master?.estudios,
          incomingDet.titulacion?.master?.estudios,
          ['Sin Máster requerido']
        ),
        universidad: pickBestText(
          masterDet.titulacion?.master?.universidad,
          incomingDet.titulacion?.master?.universidad
        ),
        anioFinalizacion: pickBestText(
          masterDet.titulacion?.master?.anioFinalizacion,
          incomingDet.titulacion?.master?.anioFinalizacion
        ),
        deca: Boolean(masterDet.titulacion?.master?.deca || incomingDet.titulacion?.master?.deca),
        decaDocumentoAdjunto:
          masterDet.titulacion?.master?.decaDocumentoAdjunto ||
          incomingDet.titulacion?.master?.decaDocumentoAdjunto,
      },
      idiomas: {
        ingles: mergedIngles,
        frances: mergedFrances,
        catalan: mergedCatalan,
        valenciano: mergedValenciano,
        certificacionIngles: pickBestText(
          masterDet.titulacion?.idiomas?.certificacionIngles,
          incomingDet.titulacion?.idiomas?.certificacionIngles
        ),
        certificadoCapacitacion: Boolean(
          masterDet.titulacion?.idiomas?.certificadoCapacitacion ||
            incomingDet.titulacion?.idiomas?.certificadoCapacitacion
        ),
        certificacionInglesDoc:
          masterDet.titulacion?.idiomas?.certificacionInglesDoc ||
          incomingDet.titulacion?.idiomas?.certificacionInglesDoc,
        capacitacionDoc:
          masterDet.titulacion?.idiomas?.capacitacionDoc || incomingDet.titulacion?.idiomas?.capacitacionDoc,
      },
      documentosAdicionales: Array.from(extraTitDocsMap.values()),
    },
    postulaA: {
      practicasCurriculares: Boolean(
        masterDet.postulaA?.practicasCurriculares || incomingDet.postulaA?.practicasCurriculares
      ),
      centroPracticas: pickBestText(masterDet.postulaA?.centroPracticas, incomingDet.postulaA?.centroPracticas),
      vinculacionConsolacion: pickBestText(
        masterDet.postulaA?.vinculacionConsolacion,
        incomingDet.postulaA?.vinculacionConsolacion,
        ['Ninguna']
      ),
      nivelesEducativos: mergedNiveles,
      colegiosInteres: mergedColegios,
      vacanteEspecifica: pickBestText(
        masterDet.postulaA?.vacanteEspecifica,
        incomingDet.postulaA?.vacanteEspecifica
      ),
      comoConocioOferta: pickBestText(
        masterDet.postulaA?.comoConocioOferta,
        incomingDet.postulaA?.comoConocioOferta
      ),
      cvNombreArchivo: pickBestText(
        masterDet.postulaA?.cvNombreArchivo,
        incomingDet.postulaA?.cvNombreArchivo
      ),
      cvTamano: pickBestText(masterDet.postulaA?.cvTamano, incomingDet.postulaA?.cvTamano),
      cvTextoExtraido: pickBestText(
        masterDet.postulaA?.cvTextoExtraido,
        incomingDet.postulaA?.cvTextoExtraido
      ),
      comentarios: [masterDet.postulaA?.comentarios, incomingDet.postulaA?.comentarios]
        .map((c) => (c || '').trim())
        .filter((c, i, arr) => c && arr.indexOf(c) === i)
        .join(' · '),
    },
    administracion: {
      formRetencionesIrpf: mergedAdminDoc(
        masterDet.administracion.formRetencionesIrpf,
        incomingDet.administracion.formRetencionesIrpf
      ),
      dniEscaneado: mergedAdminDoc(
        masterDet.administracion.dniEscaneado,
        incomingDet.administracion.dniEscaneado
      ),
      iban: pickBestText(masterDet.administracion.iban, incomingDet.administracion.iban),
      certificadoBancario: mergedAdminDoc(
        masterDet.administracion.certificadoBancario,
        incomingDet.administracion.certificadoBancario
      ),
      certificadoDelitosSexuales: mergedAdminDoc(
        masterDet.administracion.certificadoDelitosSexuales,
        incomingDet.administracion.certificadoDelitosSexuales
      ),
      numSeguridadSocial: pickBestText(
        masterDet.administracion.numSeguridadSocial,
        incomingDet.administracion.numSeguridadSocial
      ),
      seguridadSocialAdjunto: mergedAdminDoc(
        masterDet.administracion.seguridadSocialAdjunto,
        incomingDet.administracion.seguridadSocialAdjunto
      ),
      nif: mergedDni || pickBestText(masterDet.administracion.nif, incomingDet.administracion.nif),
      nifAdjunto: mergedAdminDoc(
        masterDet.administracion.nifAdjunto,
        incomingDet.administracion.nifAdjunto
      ),
      driveSyncStatus:
        masterDet.administracion.driveSyncStatus === 'sincronizado' ||
        incomingDet.administracion.driveSyncStatus === 'sincronizado'
          ? 'sincronizado'
          : 'pendiente',
      ultimaSincronizacionDrive: pickBestText(
        masterDet.administracion.ultimaSincronizacionDrive,
        incomingDet.administracion.ultimaSincronizacionDrive
      ),
      documentosAdicionales: Array.from(extraAdmDocsMap.values()),
    },
    valoracion: {
      entrevista: {
        fecha: pickBestText(masterVal?.entrevista?.fecha, incomingVal?.entrevista?.fecha),
        entrevistadores: mergeUniqueStrings(
          masterVal?.entrevista?.entrevistadores,
          incomingVal?.entrevista?.entrevistadores
        ),
        resultado: mergedResult,
      },
      competencias: {
        trabajoEquipo: Math.max(masterVal?.competencias?.trabajoEquipo || 0, incomingVal?.competencias?.trabajoEquipo || 0),
        comunicacion: Math.max(masterVal?.competencias?.comunicacion || 0, incomingVal?.competencias?.comunicacion || 0),
        organizacion: Math.max(masterVal?.competencias?.organizacion || 0, incomingVal?.competencias?.organizacion || 0),
        orientacionAprendizaje: Math.max(
          masterVal?.competencias?.orientacionAprendizaje || 0,
          incomingVal?.competencias?.orientacionAprendizaje || 0
        ),
        responsabilidad: Math.max(masterVal?.competencias?.responsabilidad || 0, incomingVal?.competencias?.responsabilidad || 0),
        gestionAula: Math.max(masterVal?.competencias?.gestionAula || 0, incomingVal?.competencias?.gestionAula || 0),
        compromisoProyecto: Math.max(
          masterVal?.competencias?.compromisoProyecto || 0,
          incomingVal?.competencias?.compromisoProyecto || 0
        ),
      },
      aspectosValorables: masterVal?.aspectosValorables || incomingVal?.aspectosValorables,
      reportes: mergedReports,
      evaluadoresProfesionales: mergedEvaluadores.length > 0 ? mergedEvaluadores : undefined,
      valoracionAutomatica: masterVal?.valoracionAutomatica || incomingVal?.valoracionAutomatica,
    },
    driveIndexedDocs: driveDocMap.size > 0 ? Array.from(driveDocMap.values()) : undefined,
  };

  return {
    mergedCandidate,
    mergedDetailed,
    mergedFieldsSummary: summaryNotes,
  };
}

export interface IncomingBatchRecord {
  summary: Candidate;
  detailed: CandidateDetailed;
  formRawData?: Record<string, any>;
}

export interface DeduplicatedBatchMatchItem {
  rowName: string;
  matchedBy: 'dni' | 'email';
  matchedValue: string;
  targetId: string;
  targetName: string;
  source: 'active' | 'archived' | 'batch';
}

export interface DeduplicatedBatchResult {
  records: IncomingBatchRecord[];
  stats: {
    totalInputRows: number;
    finalUniqueRecords: number;
    newCount: number;
    updatedExistingCount: number;
    mergedWithinFileCount: number;
    matchedInArchiveCount: number;
    sampleMatches: DeduplicatedBatchMatchItem[];
  };
}

export function deduplicateIncomingBatch(
  incomingList: IncomingBatchRecord[],
  existingCandidates: Candidate[],
  existingDetailedMap: Record<string, CandidateDetailed> = {},
  archivedCandidates: ArchiveRecordCandidate[] = []
): DeduplicatedBatchResult {
  const index = buildCandidateLookupIndex(existingCandidates, existingDetailedMap, archivedCandidates);
  const existingActiveIds = new Set(existingCandidates.map((c) => c.id));
  const batchOutputById = new Map<string, IncomingBatchRecord>();
  const firstBatchOriginById = new Map<string, 'active' | 'archived' | 'new'>();

  let updatedExistingCount = 0;
  let mergedWithinFileCount = 0;
  let matchedInArchiveCount = 0;
  let newCount = 0;
  const sampleMatches: DeduplicatedBatchMatchItem[] = [];

  for (const item of incomingList) {
    const match = findDuplicateMatch(item.summary, item.detailed, index);

    if (match) {
      const targetId = match.existingCandidate.id;
      const alreadyInBatch = batchOutputById.get(targetId);

      if (alreadyInBatch) {
        const { mergedCandidate, mergedDetailed } = mergeCandidateRecords(
          alreadyInBatch.summary,
          alreadyInBatch.detailed,
          item.summary,
          item.detailed,
          { preferIncomingContact: true }
        );
        const nextRec: IncomingBatchRecord = {
          summary: mergedCandidate,
          detailed: mergedDetailed,
          formRawData: { ...(alreadyInBatch.formRawData || {}), ...(item.formRawData || {}) },
        };
        batchOutputById.set(targetId, nextRec);
        registerCandidateInLookupIndex(index, mergedCandidate, mergedDetailed, 'active');
        mergedWithinFileCount += 1;
        if (sampleMatches.length < 30) {
          sampleMatches.push({
            rowName: item.summary.name,
            matchedBy: match.matchType,
            matchedValue: match.matchedValue,
            targetId,
            targetName: mergedCandidate.name,
            source: 'batch',
          });
        }
      } else {
        const { mergedCandidate, mergedDetailed } = mergeCandidateRecords(
          match.existingCandidate,
          match.existingDetailed,
          item.summary,
          item.detailed,
          { preferIncomingContact: true }
        );
        const nextRec: IncomingBatchRecord = {
          summary: mergedCandidate,
          detailed: mergedDetailed,
          formRawData: item.formRawData,
        };
        batchOutputById.set(targetId, nextRec);
        registerCandidateInLookupIndex(index, mergedCandidate, mergedDetailed, 'active');

        if (match.source === 'archived') {
          firstBatchOriginById.set(targetId, 'archived');
          matchedInArchiveCount += 1;
        } else if (existingActiveIds.has(targetId)) {
          firstBatchOriginById.set(targetId, 'active');
          updatedExistingCount += 1;
        } else {
          firstBatchOriginById.set(targetId, 'new');
          newCount += 1;
        }

        if (sampleMatches.length < 30) {
          sampleMatches.push({
            rowName: item.summary.name,
            matchedBy: match.matchType,
            matchedValue: match.matchedValue,
            targetId,
            targetName: match.existingCandidate.name,
            source: match.source,
          });
        }
      }
    } else {
      // Ensure unique ID within batch even if incoming IDs collided (e.g., same second Date.now())
      let safeId = item.summary.id;
      if (batchOutputById.has(safeId)) {
        safeId = `${safeId}-${batchOutputById.size + 1}`;
      }
      const cleanSummary = safeId === item.summary.id ? item.summary : { ...item.summary, id: safeId };
      const cleanDetailed = safeId === item.detailed.id ? item.detailed : { ...item.detailed, id: safeId };

      const rec: IncomingBatchRecord = {
        summary: cleanSummary,
        detailed: cleanDetailed,
        formRawData: item.formRawData,
      };
      batchOutputById.set(safeId, rec);
      firstBatchOriginById.set(safeId, 'new');
      registerCandidateInLookupIndex(index, cleanSummary, cleanDetailed, 'active');
      newCount += 1;
    }
  }

  return {
    records: Array.from(batchOutputById.values()),
    stats: {
      totalInputRows: incomingList.length,
      finalUniqueRecords: batchOutputById.size,
      newCount,
      updatedExistingCount,
      mergedWithinFileCount,
      matchedInArchiveCount,
      sampleMatches,
    },
  };
}

export type DuplicateClusterReason = 'dni' | 'email' | 'dni_y_email' | 'nombre_telefono';

export interface DuplicateClusterMember {
  candidate: Candidate;
  detailed: CandidateDetailed;
  completenessScore: number;
  hasEvaluation: boolean;
  hasDocuments: boolean;
  assignedVacancyCount: number;
  dni: string;
  email: string;
  phone: string;
}

export interface DuplicateCluster {
  id: string;
  reason: DuplicateClusterReason;
  reasonLabel: string;
  confidence: 'alta' | 'media';
  matchedKeys: string[];
  members: DuplicateClusterMember[];
  recommendedMasterId: string;
}

export interface ArchiveCrossMatch {
  activeCandidate: Candidate;
  archiveRecord: ArchiveRecordCandidate;
  matchedBy: 'dni' | 'email';
  matchedValue: string;
}

export interface DuplicateDetectionResult {
  totalScanned: number;
  clusters: DuplicateCluster[];
  highConfidenceCount: number;
  mediumConfidenceCount: number;
  redundantRecordsCount: number;
  archiveCrossMatches: ArchiveCrossMatch[];
}

export function detectDuplicateClusters(
  candidates: Candidate[],
  detailedMap: Record<string, CandidateDetailed> = {},
  vacancies: VacancyItem[] = [],
  archivedCandidates: ArchiveRecordCandidate[] = [],
  options: { includeNamePhoneHeuristic?: boolean } = {}
): DuplicateDetectionResult {
  const includeHeuristic = options.includeNamePhoneHeuristic !== false;
  const n = candidates.length;
  if (n === 0) {
    return {
      totalScanned: 0,
      clusters: [],
      highConfidenceCount: 0,
      mediumConfidenceCount: 0,
      redundantRecordsCount: 0,
      archiveCrossMatches: [],
    };
  }

  // Count assigned vacancies per candidateId
  const vacancyCountMap = new Map<string, number>();
  vacancies.forEach((v) => {
    (v.candidateIds || []).forEach((cid) => {
      vacancyCountMap.set(cid, (vacancyCountMap.get(cid) || 0) + 1);
    });
  });

  // Disjoint Set Union
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const dniGroups = new Map<string, number[]>();
  const dniBaseGroups = new Map<string, number[]>();
  const emailGroups = new Map<string, number[]>();
  const namePhoneGroups = new Map<string, number[]>();

  const membersMeta: DuplicateClusterMember[] = candidates.map((cand, idx) => {
    const detailed = detailedMap[cand.id] || getEmptyCandidateDetails(cand);
    const dni = extractCandidateDni(cand, detailed);
    const email = extractCandidateEmail(cand, detailed);
    const phone = extractCandidatePhone(cand, detailed);
    const normName = normalizePersonName(cand.name);
    const assignedVacancyCount = vacancyCountMap.get(cand.id) || 0;

    if (dni) {
      const list = dniGroups.get(dni) || [];
      list.push(idx);
      dniGroups.set(dni, list);
      const base = extractDniNumericBase(dni);
      if (base) {
        const bList = dniBaseGroups.get(base) || [];
        bList.push(idx);
        dniBaseGroups.set(base, bList);
      }
    }
    if (email) {
      const list = emailGroups.get(email) || [];
      list.push(idx);
      emailGroups.set(email, list);
    }
    if (includeHeuristic && normName && phone) {
      const npKey = `${normName}::${phone}`;
      const list = namePhoneGroups.get(npKey) || [];
      list.push(idx);
      namePhoneGroups.set(npKey, list);
    }

    return {
      candidate: cand,
      detailed,
      completenessScore: computeCandidateCompletenessScore(cand, detailed, assignedVacancyCount),
      hasEvaluation: hasRealEvaluationData(cand, detailed),
      hasDocuments: hasRealAdminDocuments(detailed),
      assignedVacancyCount,
      dni,
      email,
      phone,
    };
  });

  const linkGroupIndices = (groups: Map<string, number[]>) => {
    groups.forEach((indices) => {
      if (indices.length > 1) {
        const first = indices[0];
        for (let k = 1; k < indices.length; k++) {
          union(first, indices[k]);
        }
      }
    });
  };

  linkGroupIndices(dniGroups);
  linkGroupIndices(emailGroups);
  dniBaseGroups.forEach((indices) => {
    if (indices.length < 2) return;
    for (let a = 0; a < indices.length; a++) {
      for (let b = a + 1; b < indices.length; b++) {
        const ma = membersMeta[indices[a]];
        const mb = membersMeta[indices[b]];
        const eitherMissingLetter = /^\d{7,8}$/.test(ma.dni) || /^\d{7,8}$/.test(mb.dni);
        if (
          eitherMissingLetter &&
          (haveCommonNameTokens(ma.candidate.name, mb.candidate.name) ||
            (ma.phone && mb.phone && ma.phone === mb.phone))
        ) {
          union(indices[a], indices[b]);
        }
      }
    }
  });
  if (includeHeuristic) {
    linkGroupIndices(namePhoneGroups);
  }

  // Group into connected components
  const components = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const list = components.get(root) || [];
    list.push(i);
    components.set(root, list);
  }

  const clusters: DuplicateCluster[] = [];

  components.forEach((indices) => {
    if (indices.length < 2) return;

    const members = indices
      .map((i) => membersMeta[i])
      .sort((a, b) => b.completenessScore - a.completenessScore);

    // Determine exact match reasons inside this cluster
    const dniCounts = new Map<string, number>();
    const emailCounts = new Map<string, number>();
    const npCounts = new Map<string, number>();

    members.forEach((m) => {
      if (m.dni) dniCounts.set(m.dni, (dniCounts.get(m.dni) || 0) + 1);
      if (m.email) emailCounts.set(m.email, (emailCounts.get(m.email) || 0) + 1);
      const normName = normalizePersonName(m.candidate.name);
      if (normName && m.phone) {
        const key = `${normName}::${m.phone}`;
        npCounts.set(key, (npCounts.get(key) || 0) + 1);
      }
    });

    const matchedDnis = Array.from(dniCounts.entries()).filter(([, c]) => c > 1).map(([k]) => k);
    const matchedEmails = Array.from(emailCounts.entries()).filter(([, c]) => c > 1).map(([k]) => k);
    const matchedNps = Array.from(npCounts.entries()).filter(([, c]) => c > 1).map(([k]) => k);

    const hasDniMatch = matchedDnis.length > 0;
    const hasEmailMatch = matchedEmails.length > 0;

    let reason: DuplicateClusterReason = 'nombre_telefono';
    let reasonLabel = 'Nombre y teléfono coincidentes';
    let confidence: 'alta' | 'media' = 'media';

    if (hasDniMatch && hasEmailMatch) {
      reason = 'dni_y_email';
      reasonLabel = 'Mismo DNI y Email';
      confidence = 'alta';
    } else if (hasDniMatch) {
      reason = 'dni';
      reasonLabel = 'Mismo DNI / NIE';
      confidence = 'alta';
    } else if (hasEmailMatch) {
      reason = 'email';
      reasonLabel = 'Mismo Email';
      confidence = 'alta';
    } else if (matchedNps.length > 0) {
      reason = 'nombre_telefono';
      reasonLabel = 'Mismo Nombre y Teléfono';
      confidence = 'media';
    }

    const matchedKeys: string[] = [
      ...matchedDnis.map((d) => `DNI: ${d}`),
      ...matchedEmails.map((e) => `Email: ${e}`),
      ...(matchedDnis.length === 0 && matchedEmails.length === 0 && matchedNps.length > 0
        ? matchedNps.map((np) => {
            const [, ph] = np.split('::');
            return `Tel: ${ph}`;
          })
        : []),
    ];

    clusters.push({
      id: `dup-${members.map((m) => m.candidate.id).slice(0, 2).join('-')}-${members.length}`,
      reason,
      reasonLabel,
      confidence,
      matchedKeys,
      members,
      recommendedMasterId: members[0].candidate.id,
    });
  });

  // Sort high-confidence first, then largest clusters
  clusters.sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === 'alta' ? -1 : 1;
    return b.members.length - a.members.length;
  });

  // Cross-match active candidates vs archivedCandidates (e.g. Bolsa de Reserva / anteriores)
  const archByDni = new Map<string, ArchiveRecordCandidate>();
  const archByEmail = new Map<string, ArchiveRecordCandidate>();
  archivedCandidates.forEach((rec) => {
    const dni = normalizeDni(rec.originalDetailed?.personal?.dni || rec.originalDetailed?.administracion?.nif);
    const email = normalizeEmail(rec.email || rec.originalDetailed?.personal?.email || rec.originalCandidate?.email);
    if (dni && !archByDni.has(dni)) archByDni.set(dni, rec);
    if (email && !archByEmail.has(email)) archByEmail.set(email, rec);
  });

  const archiveCrossMatches: ArchiveCrossMatch[] = [];
  const seenCrossIds = new Set<string>();
  membersMeta.forEach((m) => {
    if (m.dni && archByDni.has(m.dni)) {
      const rec = archByDni.get(m.dni)!;
      if (rec.candidateId !== m.candidate.id && !seenCrossIds.has(`${m.candidate.id}::${rec.id}`)) {
        seenCrossIds.add(`${m.candidate.id}::${rec.id}`);
        archiveCrossMatches.push({
          activeCandidate: m.candidate,
          archiveRecord: rec,
          matchedBy: 'dni',
          matchedValue: m.dni,
        });
      }
    } else if (m.email && archByEmail.has(m.email)) {
      const rec = archByEmail.get(m.email)!;
      if (rec.candidateId !== m.candidate.id && !seenCrossIds.has(`${m.candidate.id}::${rec.id}`)) {
        seenCrossIds.add(`${m.candidate.id}::${rec.id}`);
        archiveCrossMatches.push({
          activeCandidate: m.candidate,
          archiveRecord: rec,
          matchedBy: 'email',
          matchedValue: m.email,
        });
      }
    }
  });

  const highConfidenceCount = clusters.filter((c) => c.confidence === 'alta').length;
  const mediumConfidenceCount = clusters.filter((c) => c.confidence === 'media').length;
  const redundantRecordsCount = clusters.reduce((sum, c) => sum + (c.members.length - 1), 0);

  return {
    totalScanned: n,
    clusters,
    highConfidenceCount,
    mediumConfidenceCount,
    redundantRecordsCount,
    archiveCrossMatches,
  };
}
