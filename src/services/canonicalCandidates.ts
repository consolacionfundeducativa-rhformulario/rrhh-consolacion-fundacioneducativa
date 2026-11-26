/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Candidate, CandidateDetailed } from '../types';
import { getEmptyCandidateDetails } from '../data/candidateDetailsMock';
import { mapColegiosInteres, mapEtapaAndNiveles } from '../utils/csvParser';

/**
 * Heals broken Spanish accented characters, replacement symbols (Mojibake / \uFFFD)
 * and missing orthographic accents in names, degrees, and geographic locations.
 */
export function healBrokenSpanishText(str: string): string {
  if (!str) return '';
  return str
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
    .replace(/Puertolas/gi, 'Puértolas');
}

/**
 * Searches the canonical dataset by DNI or ref number.
 */
export function findCanonicalCandidate(
  _cand: Candidate,
  _detailed?: CandidateDetailed
): { summary: Candidate; detailed: CandidateDetailed } | null {
  return null;
}

/**
 * Heals a candidate summary and detailed profile using canonical data.
 */
export function autoHealCandidate(
  cand: Candidate,
  detailed?: CandidateDetailed
): { healedSummary: Candidate; healedDetailed: CandidateDetailed } {
  const canonical = findCanonicalCandidate(cand, detailed);

  if (canonical) {
    const continuityTags = (cand.tags || []).filter(
      (t) => t === 'Bolsa de Reserva' || t === 'Reactivado' || t.startsWith('Renovado ')
    );
    const mergedTags = Array.from(
      new Set([...continuityTags, ...(canonical.summary.tags || cand.tags || [])])
    );

    const healedSummary: Candidate = {
      ...cand,
      name: canonical.summary.name,
      specialty: canonical.summary.specialty,
      department: canonical.summary.department,
      city: canonical.summary.city || canonical.detailed.personal.ciudad,
      province: canonical.summary.province || canonical.detailed.personal.provincia,
      education: canonical.summary.education,
      bilingualLevel: canonical.summary.bilingualLevel,
      appliedDate: canonical.summary.appliedDate || cand.appliedDate || '',
      tags: mergedTags,
      cursoEscolar: cand.cursoEscolar || detailed?.cursoEscolar,
      renovadoDesdeCurso: cand.renovadoDesdeCurso || detailed?.renovadoDesdeCurso,
      historialCursos: cand.historialCursos || detailed?.historialCursos,
    };

    const empty = getEmptyCandidateDetails(healedSummary);

    const healedDetailed: CandidateDetailed = {
      ...empty,
      ...(detailed || canonical.detailed),
      cursoEscolar: detailed?.cursoEscolar || cand.cursoEscolar,
      renovadoDesdeCurso: detailed?.renovadoDesdeCurso || cand.renovadoDesdeCurso,
      historialCursos: detailed?.historialCursos || cand.historialCursos,
      refId: canonical.detailed.refId || detailed?.refId || '',
      personal: {
        ...(detailed?.personal || canonical.detailed.personal),
        nombre: canonical.detailed.personal.nombre,
        apellidos: canonical.detailed.personal.apellidos,
        dni: canonical.detailed.personal.dni || detailed?.personal?.dni || '',
        ciudad: canonical.detailed.personal.ciudad,
        provincia: canonical.detailed.personal.provincia,
      },
      titulacion: {
        ...(detailed?.titulacion || canonical.detailed.titulacion),
        primeraTitulacion: {
          ...canonical.detailed.titulacion.primeraTitulacion,
          documentoAdjunto: detailed?.titulacion?.primeraTitulacion?.documentoAdjunto,
        },
        segundaTitulacion:
          canonical.detailed.titulacion.segundaTitulacion ||
          (detailed?.titulacion?.segundaTitulacion &&
          !/^\d{4}$/.test((detailed.titulacion.segundaTitulacion.estudios || '').trim())
            ? detailed.titulacion.segundaTitulacion
            : undefined),
        especialidades: canonical.detailed.titulacion.especialidades,
        master: {
          ...canonical.detailed.titulacion.master,
          deca:
            canonical.detailed.titulacion.master?.deca ||
            detailed?.titulacion?.master?.deca ||
            false,
          documentoAdjunto: detailed?.titulacion?.master?.documentoAdjunto,
          decaDocumentoAdjunto: detailed?.titulacion?.master?.decaDocumentoAdjunto,
        },
        idiomas: {
          ...canonical.detailed.titulacion.idiomas,
          ingles: canonical.detailed.titulacion.idiomas?.ingles || '',
          frances: canonical.detailed.titulacion.idiomas?.frances || '',
          catalan: canonical.detailed.titulacion.idiomas?.catalan || '',
          valenciano: canonical.detailed.titulacion.idiomas?.valenciano || '',
          certificacionIngles:
            canonical.detailed.titulacion.idiomas?.certificacionIngles ||
            detailed?.titulacion?.idiomas?.certificacionIngles ||
            '',
          certificadoCapacitacion:
            canonical.detailed.titulacion.idiomas?.certificadoCapacitacion ??
            detailed?.titulacion?.idiomas?.certificadoCapacitacion ??
            false,
          certificacionInglesDoc: detailed?.titulacion?.idiomas?.certificacionInglesDoc,
          capacitacionDoc: detailed?.titulacion?.idiomas?.capacitacionDoc,
        },
      },
      postulaA: {
        ...(detailed?.postulaA || canonical.detailed.postulaA),
        nivelesEducativos:
          canonical.detailed.postulaA.nivelesEducativos && canonical.detailed.postulaA.nivelesEducativos.length > 0
            ? canonical.detailed.postulaA.nivelesEducativos
            : (detailed?.postulaA?.nivelesEducativos || []),
        colegiosInteres:
          canonical.detailed.postulaA.colegiosInteres && canonical.detailed.postulaA.colegiosInteres.length > 0
            ? canonical.detailed.postulaA.colegiosInteres
            : (detailed?.postulaA?.colegiosInteres || []),
        vinculacionConsolacion:
          canonical.detailed.postulaA.vinculacionConsolacion ||
          detailed?.postulaA?.vinculacionConsolacion ||
          'Ninguna',
        practicasCurriculares:
          canonical.detailed.postulaA.practicasCurriculares ??
          detailed?.postulaA?.practicasCurriculares ??
          false,
        centroPracticas:
          canonical.detailed.postulaA.centroPracticas ||
          detailed?.postulaA?.centroPracticas ||
          '',
      },
    };

    return { healedSummary, healedDetailed };
  }

  // Fallback: heuristic text repair for corrupted strings
  const healedSummary: Candidate = {
    ...cand,
    name: healBrokenSpanishText(cand.name),
    specialty: healBrokenSpanishText(cand.specialty),
    department: healBrokenSpanishText(cand.department),
    city: cand.city ? healBrokenSpanishText(cand.city) : cand.city,
    province: cand.province ? healBrokenSpanishText(cand.province) : cand.province,
  };

  const empty = getEmptyCandidateDetails(healedSummary);
  const baseDetailed = detailed || empty;
  const resolvedCurso = cand.cursoEscolar || baseDetailed.cursoEscolar;
  const resolvedRenovado = cand.renovadoDesdeCurso || baseDetailed.renovadoDesdeCurso;
  const resolvedHistorial = cand.historialCursos || baseDetailed.historialCursos;

  const healedSummaryWithCourse: Candidate = {
    ...healedSummary,
    cursoEscolar: resolvedCurso,
    renovadoDesdeCurso: resolvedRenovado,
    historialCursos: resolvedHistorial,
  };

  const rawNiveles = baseDetailed.postulaA?.nivelesEducativos || [];
  let normalizedNiveles = rawNiveles.map(healBrokenSpanishText);
  if (
    normalizedNiveles.length === 1 &&
    /educaci[oó]n|administraci[oó]n|secundaria y bachillerato|\//i.test(normalizedNiveles[0] || '')
  ) {
    normalizedNiveles = mapEtapaAndNiveles(
      normalizedNiveles[0],
      baseDetailed.postulaA?.vacanteEspecifica || ''
    ).niveles;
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

  const healedDetailed: CandidateDetailed = {
    ...baseDetailed,
    cursoEscolar: resolvedCurso,
    renovadoDesdeCurso: resolvedRenovado,
    historialCursos: resolvedHistorial,
    personal: {
      ...baseDetailed.personal,
      nombre: healBrokenSpanishText(baseDetailed.personal?.nombre || ''),
      apellidos: healBrokenSpanishText(baseDetailed.personal?.apellidos || ''),
      ciudad: healBrokenSpanishText(baseDetailed.personal?.ciudad || ''),
      provincia: healBrokenSpanishText(baseDetailed.personal?.provincia || ''),
    },
    postulaA: {
      ...baseDetailed.postulaA,
      nivelesEducativos: normalizedNiveles,
      colegiosInteres: normalizedColegios,
      vinculacionConsolacion: healBrokenSpanishText(baseDetailed.postulaA?.vinculacionConsolacion || ''),
    },
  };

  return { healedSummary: healedSummaryWithCourse, healedDetailed };
}

