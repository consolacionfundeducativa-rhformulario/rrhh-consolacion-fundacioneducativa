/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Candidate, CandidateDetailed } from '../types';
import { getEmptyCandidateDetails } from '../data/candidateDetailsMock';
import {
  cleanAccentedText,
  formatPersonNameText,
  mapColegiosInteres,
  mapEtapaAndNiveles,
  normHeader,
} from '../utils/csvParser';
import { memoizeShortText } from '../utils/memo';

/** Medio centenar de sustituciones por texto: se memoriza, porque los mismos textos se corrigen una y otra vez. */
const healShortText = memoizeShortText(healBrokenSpanishTextUncached, 300);

/**
 * Heals broken Spanish accented characters, replacement symbols (Mojibake / \uFFFD)
 * and missing orthographic accents in names, degrees, and geographic locations.
 */
export function healBrokenSpanishText(str: string): string {
  if (!str) return '';
  return healShortText(str);
}

function healBrokenSpanishTextUncached(str: string): string {
  return cleanAccentedText(str)
    // Replacement chars & mojibake
    .replace(/[\uFFFD]/g, '')
    // Common first names
    .replace(/\bMaria\b/g, 'María')
    .replace(/\bMARIA\b/g, 'MARÍA')
    .replace(/\bJose\b/g, 'José')
    .replace(/\bJOSE\b/g, 'JOSÉ')
    .replace(/\bLucia\b/g, 'Lucía')
    .replace(/\bLUCIA\b/g, 'LUCÍA')
    .replace(/\bSofia\b/g, 'Sofía')
    .replace(/\bSOFIA\b/g, 'SOFÍA')
    .replace(/\bRuben\b/g, 'Rubén')
    .replace(/\bRUBEN\b/g, 'RUBÉN')
    .replace(/\bAngel\b/g, 'Ángel')
    .replace(/\bANGEL\b/g, 'ÁNGEL')
    .replace(/\bAlvaro\b/g, 'Álvaro')
    .replace(/\bALVARO\b/g, 'ÁLVARO')
    .replace(/\bOscar\b/g, 'Óscar')
    .replace(/\bOSCAR\b/g, 'ÓSCAR')
    .replace(/\bVictor\b/g, 'Víctor')
    .replace(/\bVICTOR\b/g, 'VÍCTOR')
    .replace(/\bJesus\b/g, 'Jesús')
    .replace(/\bJESUS\b/g, 'JESÚS')
    .replace(/\bIvan\b/g, 'Iván')
    .replace(/\bIVAN\b/g, 'IVÁN')
    .replace(/\bInes\b/g, 'Inés')
    .replace(/\bINES\b/g, 'INÉS')
    .replace(/\bRamon\b/g, 'Ramón')
    .replace(/\bRAMON\b/g, 'RAMÓN')
    .replace(/\bAdrian\b/g, 'Adrián')
    .replace(/\bADRIAN\b/g, 'ADRIÁN')
    .replace(/\bCesar\b/g, 'César')
    .replace(/\bCESAR\b/g, 'CÉSAR')
    .replace(/\bHector\b/g, 'Héctor')
    .replace(/\bHECTOR\b/g, 'HÉCTOR')
    .replace(/\bRaul\b/g, 'Raúl')
    .replace(/\bRAUL\b/g, 'RAÚL')
    .replace(/\bBelen\b/g, 'Belén')
    .replace(/\bBELEN\b/g, 'BELÉN')
    .replace(/\bRocio\b/g, 'Rocío')
    .replace(/\bROCIO\b/g, 'ROCÍO')
    .replace(/\bMonica\b/g, 'Mónica')
    .replace(/\bMONICA\b/g, 'MÓNICA')
    .replace(/\bVeronica\b/g, 'Verónica')
    .replace(/\bVERONICA\b/g, 'VERÓNICA')
    .replace(/\bJoaquin\b/g, 'Joaquín')
    .replace(/\bTomas\b/g, 'Tomás')
    .replace(/\bAndres\b/g, 'Andrés')
    .replace(/\bMartin\b/g, 'Martín')
    .replace(/\bAgustin\b/g, 'Agustín')
    .replace(/\bSebastian\b/g, 'Sebastián')
    // Surnames
    .replace(/\bGarcia\b/g, 'García')
    .replace(/\bGARCIA\b/g, 'GARCÍA')
    .replace(/\bMartinez\b/g, 'Martínez')
    .replace(/\bMARTINEZ\b/g, 'MARTÍNEZ')
    .replace(/\bFernandez\b/g, 'Fernández')
    .replace(/\bFERNANDEZ\b/g, 'FERNÁNDEZ')
    .replace(/\bRodriguez\b/g, 'Rodríguez')
    .replace(/\bRODRIGUEZ\b/g, 'RODRÍGUEZ')
    .replace(/\bGonzalez\b/g, 'González')
    .replace(/\bGONZALEZ\b/g, 'GONZÁLEZ')
    .replace(/\bSanchez\b/g, 'Sánchez')
    .replace(/\bSANCHEZ\b/g, 'SÁNCHEZ')
    .replace(/\bLopez\b/g, 'López')
    .replace(/\bLOPEZ\b/g, 'LÓPEZ')
    .replace(/\bDiaz\b/g, 'Díaz')
    .replace(/\bDIAZ\b/g, 'DÍAZ')
    .replace(/\bPerez\b/g, 'Pérez')
    .replace(/\bPEREZ\b/g, 'PÉREZ')
    .replace(/\bGomez\b/g, 'Gómez')
    .replace(/\bGOMEZ\b/g, 'GÓMEZ')
    .replace(/\bAlvarez\b/g, 'Álvarez')
    .replace(/\bALVAREZ\b/g, 'ÁLVAREZ')
    .replace(/\bJimenez\b/g, 'Jiménez')
    .replace(/\bJIMENEZ\b/g, 'JIMÉNEZ')
    .replace(/\bHernandez\b/g, 'Hernández')
    .replace(/\bHERNANDEZ\b/g, 'HERNÁNDEZ')
    .replace(/\bMunoz\b/g, 'Muñoz')
    .replace(/\bMUNOZ\b/g, 'MUÑOZ')
    .replace(/\bNunez\b/g, 'Núñez')
    .replace(/\bNUNEZ\b/g, 'NÚÑEZ')
    .replace(/\bPena\b/g, 'Peña')
    .replace(/\bPENA\b/g, 'PEÑA')
    // Academic & geographic
    .replace(/\bEducacion\b/gi, 'Educación')
    .replace(/\bTitulacion\b/gi, 'Titulación')
    .replace(/\bMaster\b/g, 'Máster')
    .replace(/\bMASTER\b/g, 'MÁSTER')
    .replace(/\bPedagogia\b/gi, 'Pedagogía')
    .replace(/\bPsicologia\b/gi, 'Psicología')
    .replace(/\bFilologia\b/gi, 'Filología')
    .replace(/\bMatematicas\b/gi, 'Matemáticas')
    .replace(/\bFisica\b/gi, 'Física')
    .replace(/\bQuimica\b/gi, 'Química')
    .replace(/\bMusica\b/gi, 'Música')
    .replace(/\bBiologia\b/gi, 'Biología')
    .replace(/\bGeologia\b/gi, 'Geología')
    .replace(/\bFilosofia\b/gi, 'Filosofía')
    .replace(/\bIngles\b/gi, 'Inglés')
    .replace(/\bFrances\b/gi, 'Francés')
    .replace(/\bCatalan\b/gi, 'Catalán')
    .replace(/\bValenciano\b/gi, 'Valenciano')
    .replace(/\bCastellon\b/gi, 'Castellón')
    .replace(/\bBenicarlo\b/gi, 'Benicarló')
    .replace(/\bVinaros\b/gi, 'Vinaròs')
    .replace(/\bAutonoma\b/gi, 'Autónoma')
    .replace(/\bPolitecnica\b/gi, 'Politécnica')
    .replace(/\bPsicopedagogia\b/gi, 'Psicopedagogía')
    .replace(/\bFormacion\b/gi, 'Formación')
    .replace(/\bTerapeutica\b/gi, 'Terapéutica')
    .replace(/\bTerapeútica\b/gi, 'Terapéutica')
    .replace(/\bPeniscola\b/gi, 'Peñíscola')
    .replace(/\bVall d['’]Uixo\b/gi, "Vall d'Uixó")
    .replace(/\bCastello\b/gi, 'Castellón')
    .replace(/\bAlcala\b/gi, 'Alcalá')
    .replace(/\bLeon\b/gi, 'León')
    .replace(/\bCadiz\b/gi, 'Cádiz')
    .replace(/\bMalaga\b/gi, 'Málaga')
    .replace(/\bJaen\b/gi, 'Jaén')
    .replace(/\bCordoba\b/gi, 'Córdoba')
    .replace(/\bAlmeria\b/gi, 'Almería')
    .replace(/\bCaceres\b/gi, 'Cáceres')
    .replace(/\bAvila\b/gi, 'Ávila')
    .replace(/\bA Coruna\b/gi, 'A Coruña')
    .replace(/\bSi\b/g, 'Sí')
    .replace(/Purtolas/gi, 'Puértolas')
    .replace(/Puertolas/gi, 'Puértolas')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normaliza (repara) el resumen y la ficha detallada de un candidato: acentos rotos,
 * mayúsculas de nombres, centros de interés, etapas, fechas de registro…
 * Es una función pura: no consulta ningún registro externo.
 */
export function autoHealCandidate(
  cand: Candidate,
  detailed?: CandidateDetailed,
  rawData?: Record<string, any>
): { healedSummary: Candidate; healedDetailed: CandidateDetailed } {
  // Fallback: heuristic text & canonical field repair
  const baseDetailed = detailed || getEmptyCandidateDetails(cand);

  const hasBogusHeaderTimestamp =
    Boolean(
      rawData &&
        /^(marca temporal|fecha de registro|fecha registro)$/i.test(String(rawData['Marca temporal'] || '').trim()) &&
        !rawData.submittedAtIso
    ) || /^(marca temporal|fecha de registro|fecha registro)$/i.test((cand.appliedDate || '').trim());

  const healedName = healBrokenSpanishText(formatPersonNameText(cand.name));
  const healedCity = cand.city ? healBrokenSpanishText(formatPersonNameText(cand.city)) : cand.city;
  const healedProvince = cand.province ? healBrokenSpanishText(formatPersonNameText(cand.province)) : cand.province;
  const healedEmail = (cand.email || '').trim().toLowerCase();

  const rawNormMap: Record<string, string> = {};
  if (rawData && typeof rawData === 'object') {
    Object.entries(rawData).forEach(([k, v]) => {
      const nk = normHeader(k);
      if (nk && rawNormMap[nk] === undefined && v !== undefined && v !== null) {
        rawNormMap[nk] = String(v).trim();
      }
    });
  }
  const getRawField = (...aliases: string[]): string => {
    for (const a of aliases) {
      const nk = normHeader(a);
      if (rawNormMap[nk]) return rawNormMap[nk];
    }
    return '';
  };

  const recoveredVacante = healBrokenSpanishText(
    getRawField('colag', 'nombredelavacantesiaplica', 'nombrevacante', 'col33', 'col32')
  );
  // La pregunta de comentarios del formulario de Google llega a veces sin título (clave vacía).
  const untitledFormAnswer =
    rawData && typeof rawData === 'object' && typeof (rawData as Record<string, unknown>)[''] === 'string'
      ? String((rawData as Record<string, unknown>)['']).trim()
      : '';
  const recoveredComentarios = healBrokenSpanishText(
    getRawField('columna36', 'observaciones', 'comentarios', 'observacions', 'comentaris', 'col35') || untitledFormAnswer
  );
  const healedUntitledAnswer = healBrokenSpanishText(untitledFormAnswer);
  const recoveredMaster = healBrokenSpanishText(
    getRawField('masterformacioncomplementaria', 'estudiosdemaster', 'master', 'estudisdemaster')
  );
  const recoveredEtapa = getRawField('etapaeducativadeinteres', 'etapa');

  const vacanteRaw =
    healBrokenSpanishText(baseDetailed.postulaA?.vacanteEspecifica || '') || recoveredVacante;
  const baseComentarios = healBrokenSpanishText(baseDetailed.postulaA?.comentarios || '');
  // Si ya tiene comentario, la respuesta sin título se añade detrás (es otra pregunta del formulario).
  const comentariosRaw = baseComentarios
    ? healedUntitledAnswer && !baseComentarios.includes(healedUntitledAnswer)
      ? `${baseComentarios}\n\n${healedUntitledAnswer}`
      : baseComentarios
    : recoveredComentarios;
  const masterRaw =
    healBrokenSpanishText(baseDetailed.titulacion?.master?.estudios || '') || recoveredMaster;
  const tit1Raw = healBrokenSpanishText(baseDetailed.titulacion?.primeraTitulacion?.estudios || '');
  const pasFallbackHint = [vacanteRaw, comentariosRaw, masterRaw]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const tit1FallbackNorm = tit1Raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const etapaMapped = mapEtapaAndNiveles(cand.department || recoveredEtapa || '', vacanteRaw);
  const isFallbackExplicitPas =
    (!tit1FallbackNorm || tit1FallbackNorm === 'otro' || tit1FallbackNorm === 'otra') &&
    etapaMapped.department === 'Secundaria y Bachillerato' &&
    /\b(vetllador[ae]?s?|vetlador[ae]?s?|vetllara|velador[ae]?s?|limpieza|limpienza|neteja|netejador[ae]?|mantenimiento|manteniment|conserje|conserge|porteria|recepcion|recepcio|cocin[ae]r[oa]?|cuin[ae]r?[a]?|auxiliar de cocina|auxiliar de comedor|comedor escolar|menjador|escola matinera|guarderia|monitor[ae]? de comedor)\b/.test(
      pasFallbackHint
    ) &&
    !/secundaria|\beso\b|bachillerato|batxillerat|docente|profesor|professor/.test(pasFallbackHint);

  const resolvedDepartment = isFallbackExplicitPas
    ? 'Personal de Administración y Servicios (PAS)'
    : cand.department && cand.department.trim()
      ? etapaMapped.department
      : healBrokenSpanishText(cand.department || '');

  const rawNiveles = baseDetailed.postulaA?.nivelesEducativos || [];
  let normalizedNiveles = rawNiveles.map(healBrokenSpanishText).filter(Boolean);
  const needsNivelesNormalization =
    isFallbackExplicitPas ||
    normalizedNiveles.length === 0 ||
    etapaMapped.stageCode === 'PAS' ||
    normalizedNiveles.some((n) =>
      /educaci[oó]n?|administraci[oó]n?|secund[aà]ria [iy] (bachillerato|batxillerat)|por clasificar|otros|altres|\//i.test(n)
    );
  if (needsNivelesNormalization) {
    normalizedNiveles = isFallbackExplicitPas ? ['PAS'] : etapaMapped.niveles;
  }

  const normalizedColegios: string[] = [];
  const seenColegios = new Set<string>();
  (baseDetailed.postulaA?.colegiosInteres || []).forEach((rawCol) => {
    const mappedList = mapColegiosInteres(healBrokenSpanishText(rawCol || ''));
    mappedList.forEach((col) => {
      const cleanCol = col.trim();
      const key = cleanCol.toLowerCase();
      if (cleanCol && !seenColegios.has(key)) {
        seenColegios.add(key);
        normalizedColegios.push(cleanCol);
      }
    });
  });

  const healedTags = [...(cand.tags || [])];
  if (rawData && typeof rawData === 'object') {
    const rawEspInf = String(rawData['Especialidad Maestro/a en Educación Infantil'] || rawData['Col_15'] || '').trim();
    const rawEspPri = String(rawData['Especialidad Maestro/a en Educación Primaria'] || rawData['Col_16'] || '').trim();
    [rawEspInf, rawEspPri].forEach((val) => {
      const cleaned = healBrokenSpanishText(val);
      if (!cleaned || /^(s[ií]|no|ninguna?|no aplica)$/i.test(cleaned)) return;
      const tag = `Esp. ${cleaned}`;
      if (!healedTags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
        healedTags.push(tag);
      }
    });
  }

  const resolvedCurso = cand.cursoEscolar || baseDetailed.cursoEscolar;
  const resolvedRenovado = cand.renovadoDesdeCurso || baseDetailed.renovadoDesdeCurso;
  const resolvedHistorial = cand.historialCursos || baseDetailed.historialCursos;

  const healedSpecialty = healBrokenSpanishText(cand.specialty);
  const resolvedSpecialty =
    (!healedSpecialty || /^otr[oa]$/i.test(healedSpecialty)) && vacanteRaw
      ? vacanteRaw
      : healedSpecialty;

  const healedSummaryWithCourse: Candidate = {
    ...cand,
    name: healedName,
    email: healedEmail,
    specialty: resolvedSpecialty,
    department: resolvedDepartment,
    city: healedCity,
    province: healedProvince,
    appliedDate: hasBogusHeaderTimestamp ? '' : cand.appliedDate,
    tags: healedTags,
    cursoEscolar: resolvedCurso,
    renovadoDesdeCurso: resolvedRenovado,
    historialCursos: resolvedHistorial,
  };

  const cleanDni = (baseDetailed.personal?.dni || baseDetailed.administracion?.nif || '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .trim();

  const healedDetailed: CandidateDetailed = {
    ...baseDetailed,
    cursoEscolar: resolvedCurso,
    renovadoDesdeCurso: resolvedRenovado,
    historialCursos: resolvedHistorial,
    personal: {
      ...baseDetailed.personal,
      dni: cleanDni || baseDetailed.personal?.dni || '',
      nombre: healBrokenSpanishText(formatPersonNameText(baseDetailed.personal?.nombre || '')),
      apellidos: healBrokenSpanishText(formatPersonNameText(baseDetailed.personal?.apellidos || '')),
      email: (baseDetailed.personal?.email || healedEmail).trim().toLowerCase(),
      ciudad: healBrokenSpanishText(formatPersonNameText(baseDetailed.personal?.ciudad || '')),
      provincia: healBrokenSpanishText(formatPersonNameText(baseDetailed.personal?.provincia || '')),
    },
    titulacion: {
      ...baseDetailed.titulacion,
      primeraTitulacion: {
        ...baseDetailed.titulacion?.primeraTitulacion,
        estudios: healBrokenSpanishText(baseDetailed.titulacion?.primeraTitulacion?.estudios || ''),
        universidad: healBrokenSpanishText(baseDetailed.titulacion?.primeraTitulacion?.universidad || ''),
      },
      master: {
        ...baseDetailed.titulacion?.master,
        estudios: masterRaw,
        universidad: healBrokenSpanishText(baseDetailed.titulacion?.master?.universidad || ''),
      },
      idiomas: {
        ...baseDetailed.titulacion?.idiomas,
        certificacionIngles: healBrokenSpanishText(
          (baseDetailed.titulacion?.idiomas?.certificacionIngles || '').replace(/^[:\-–\s]+/, '').trim()
        ),
      },
    },
    postulaA: {
      ...baseDetailed.postulaA,
      nivelesEducativos: normalizedNiveles,
      colegiosInteres: normalizedColegios,
      vacanteEspecifica: vacanteRaw,
      comentarios: comentariosRaw || baseDetailed.postulaA?.comentarios || '',
      vinculacionConsolacion: healBrokenSpanishText(baseDetailed.postulaA?.vinculacionConsolacion || ''),
    },
  };

  return { healedSummary: healedSummaryWithCourse, healedDetailed };
}

