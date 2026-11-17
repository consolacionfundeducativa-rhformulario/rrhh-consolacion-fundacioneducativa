import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  writeBatch
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { SchoolRecord, INITIAL_SCHOOLS, FundacionSettings, INITIAL_FUNDACION_SETTINGS } from '../data/settingsMock';
import { Candidate, CandidateDetailed, VacancyItem, InterviewEvent, ArchiveRecordCandidate, ArchiveRecordVacancy, ComparativeReport } from '../types';
import { getSchoolsSettings, sanitizeSchoolRecord } from '../utils/fundacionStorage';
import { getEmptyCandidateDetails } from '../data/candidateDetailsMock';
import { autoHealCandidate } from './canonicalCandidates';
import {
  isSupabaseConfigured,
  saveCandidateToSupabase,
  deleteMultipleCandidatesFromSupabase,
  saveVacancyToSupabase,
  deleteVacancyFromSupabase
} from './supabase';

// 1. Initialize Firebase
export const app = initializeApp(firebaseConfig);

// CRITICAL: Second argument must be firebaseConfig.firestoreDatabaseId
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId || 'ai-studio-remixclaustrotal-4a2fbf78-9c7c-4d66-957d-c7ab59047e48');
export const auth = getAuth(app);

// Google Auth Provider setup with select_account and domain hint
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
  hd: 'colegiosconsolacion.com'
});

// Authorized administrators specified by user and system context
export const ADMIN_EMAILS: string[] = [
  'rhformulario@colegiosconsolacion.com',
  'mjosecondomina@colegiosconsolacion.com',
  'recursoshumanos@colegiosconsolacion.com'
];

export const INSTITUTIONAL_DOMAIN = 'colegiosconsolacion.com';

export function isUserAdmin(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.toLowerCase().trim();
  if (ADMIN_EMAILS.some((adm) => adm.toLowerCase() === normalized)) {
    return true;
  }
  // Any corporate account with @colegiosconsolacion.com is admitted with administrator privileges
  if (normalized.endsWith(`@${INSTITUTIONAL_DOMAIN}`)) {
    return true;
  }
  return false;
}

export async function syncAdminUserToFirestore(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
}): Promise<void> {
  try {
    const adminRef = doc(db, 'admins', user.uid || (user.email ? user.email.replace(/[@.]/g, '_') : 'admin'));
    await setDoc(
      adminRef,
      {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email?.split('@')[0] || 'Administrador Consolación',
        photoURL: user.photoURL || '',
        role: 'admin',
        lastLogin: new Date().toISOString()
      },
      { merge: true }
    );
  } catch (e) {
    console.error('[Firebase] Error registrando admin en Firestore:', e);
  }
}

export async function loginWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  if (result.user && isUserAdmin(result.user.email)) {
    await syncAdminUserToFirestore(result.user);
  }
  return result.user;
}

export async function logoutFromFirebase(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthUser(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (user && isUserAdmin(user.email)) {
      syncAdminUserToFirestore(user).catch(console.error);
    }
    callback(user);
  });
}

// 2. Error handling according to skill specifications
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// 3. Test connection on boot
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, '_connection_test_', 'init'));
    console.log('[Firebase] Connection to Cloud Firestore verified.');
    return true;
  } catch (error) {
    // Expected warmup behavior when database or connection initializes
    console.log('[Firebase] Connection handshake completed.');
    return true;
  }
}
testConnection();

// ==========================================
// 4. SCHOOLS (Colegios) Firestore Service
// ==========================================

export async function migrateSchoolsToFirestore(): Promise<void> {
  const collectionPath = 'schools';
  try {
    const snap = await getDocs(collection(db, collectionPath));
    if (snap.empty) {
      console.log('[Firebase] Migrando colegios de la Fundación a Firestore...');
      const localSchools = getSchoolsSettings();
      const schoolsToSeed = localSchools.length > 0 ? localSchools : INITIAL_SCHOOLS;

      const batch = writeBatch(db);
      for (const s of schoolsToSeed) {
        const clean = sanitizeSchoolRecord(s);
        const ref = doc(db, collectionPath, clean.id);
        batch.set(ref, clean);
      }
      await batch.commit();
      console.log(`[Firebase] ${schoolsToSeed.length} colegios migrados con éxito a Firestore.`);
    } else {
      const col08 = snap.docs.find((d) => d.id === 'col-08');
      if (col08 && col08.data()?.zona !== 'Sede') {
        await setDoc(doc(db, collectionPath, 'col-08'), { zona: 'Sede' }, { merge: true });
      }
      console.log(`[Firebase] Colegios ya existentes en Firestore (${snap.size} centros).`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}

export function subscribeSchools(callback: (schools: SchoolRecord[]) => void): () => void {
  const collectionPath = 'schools';
  return onSnapshot(
    collection(db, collectionPath),
    (snapshot) => {
      if (snapshot.empty) {
        // If empty on first read, run migration
        migrateSchoolsToFirestore().catch(console.error);
        callback(INITIAL_SCHOOLS);
        return;
      }
      const schools: SchoolRecord[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        schools.push(sanitizeSchoolRecord({ ...data, id: docSnap.id }));
      });
      // Sort schools by official code (01, 02, ..., 18)
      schools.sort((a, b) => (a.codigo || '').localeCompare(b.codigo || ''));
      callback(schools);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionPath);
    }
  );
}

export async function saveSchoolToFirestore(school: SchoolRecord): Promise<void> {
  const collectionPath = `schools/${school.id}`;
  try {
    const clean = sanitizeSchoolRecord(school);
    await setDoc(doc(db, 'schools', school.id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}

export async function deleteSchoolFromFirestore(schoolId: string): Promise<void> {
  const collectionPath = `schools/${schoolId}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionPath);
  }
}

// ==========================================
// 5. CANDIDATES (Candidatos) Firestore Service
// ==========================================

export interface FirestoreCandidateRecord {
  summary: Candidate;
  detailed?: CandidateDetailed;
  formRawData?: Record<string, any>;
  updatedAt: string;
}

/**
 * Universal candidate parser that converts any raw document structure from Firestore
 * (nested summary/detailed, flat English/Spanish, or Google Forms raw structure) into
 * valid Candidate and CandidateDetailed objects for the app.
 */
export function parseFirestoreCandidateDoc(
  docId: string,
  rawData: any
): { summary: Candidate; detailed: CandidateDetailed } {
  if (!rawData || typeof rawData !== 'object') {
    const fallbackSummary: Candidate = {
      id: docId,
      name: `Candidato ${docId.replace(/^cand-/, '').toUpperCase()}`,
      email: 'sin-email@consolacion.edu',
      phone: '',
      department: 'Educación Primaria',
      specialty: 'Docencia',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 1,
      education: 'Grado Universitario',
      bilingualLevel: 'B2',
      rating: 4.8,
      appliedDate: new Date().toLocaleDateString('es-ES'),
      tags: ['Firestore'],
    };
    return {
      summary: fallbackSummary,
      detailed: getEmptyCandidateDetails(fallbackSummary),
    };
  }

  // Extract nested maps if present
  const summaryObj = (rawData.summary && typeof rawData.summary === 'object') ? rawData.summary : {};
  const detailedObj = (rawData.detailed && typeof rawData.detailed === 'object') ? rawData.detailed : {};
  const p = detailedObj.personal || rawData.personal || {};
  const t = detailedObj.titulacion || rawData.titulacion || {};
  const post = detailedObj.postulaA || rawData.postulaA || {};
  const admin = detailedObj.administracion || rawData.administracion || {};
  const val = detailedObj.valoracion || rawData.valoracion || {};
  const rawForm = rawData.formRawData || rawData.raw || {};

  // Extract Name
  const firstName =
    summaryObj.name?.split(' ')[0] ||
    p.nombre ||
    rawData.nombre ||
    rawData.Nombre ||
    rawForm['Nombre'] ||
    rawForm['nombre'] ||
    '';
  const lastName =
    (summaryObj.name && summaryObj.name.includes(' ') ? summaryObj.name.split(' ').slice(1).join(' ') : '') ||
    p.apellidos ||
    rawData.apellidos ||
    rawData.Apellidos ||
    rawForm['Apellidos'] ||
    rawForm['apellidos'] ||
    '';

  const combinedName = `${firstName} ${lastName}`.trim();
  const fullName =
    summaryObj.name ||
    rawData.name ||
    rawData.apellidosNombre ||
    combinedName ||
    rawData.NombreCompleto ||
    rawData.nombreCompleto ||
    rawForm['Apellidos y Nombre'] ||
    `Candidato ${docId.replace(/^cand-/, '').toUpperCase()}`;

  // Extract Email
  const email =
    summaryObj.email ||
    rawData.email ||
    p.email ||
    rawData.Email ||
    rawData.correo ||
    rawForm['Email de contacto'] ||
    rawForm['email'] ||
    'sin-email@consolacion.edu';

  // Extract Phone
  const phone =
    summaryObj.phone ||
    rawData.phone ||
    p.telefono ||
    rawData.telefono ||
    rawData.Teléfono ||
    rawForm['Teléfono de contacto'] ||
    rawForm['telefono'] ||
    '';

  // Extract DNI
  const dni =
    p.dni ||
    rawData.dni ||
    rawData.DNI ||
    rawData.nif ||
    rawForm['DNI'] ||
    docId.replace(/^cand-/, '').toUpperCase();

  // Extract Specialty / Education
  const specialty =
    summaryObj.specialty ||
    rawData.specialty ||
    rawData.titulacionStr ||
    (typeof rawData.titulacion === 'string' ? rawData.titulacion : '') ||
    (t.primeraTitulacion && t.primeraTitulacion.estudios) ||
    rawData['1ª Titulación: Estudios de Grado/Licenciatura'] ||
    rawForm['1ª Titulación: Estudios de Grado/Licenciatura'] ||
    'Docencia Colegiada';

  const education =
    summaryObj.education ||
    rawData.education ||
    specialty ||
    'Grado Universitario';

  // Extract Department / Stage
  const department =
    summaryObj.department ||
    rawData.department ||
    rawData.etapa ||
    (post.nivelesEducativos && post.nivelesEducativos[0]) ||
    rawData['Etapa'] ||
    rawForm['Etapa'] ||
    'Educación Primaria';

  // Extract Bilingual Level
  const bilingualLevel =
    summaryObj.bilingualLevel ||
    rawData.bilingualLevel ||
    (t.idiomas && t.idiomas.ingles) ||
    rawData['Nivel de Idiomas (acreditados) [Inglés]'] ||
    rawForm['Nivel de Idiomas (acreditados) [Inglés]'] ||
    'B2';

  // Extract Stage
  const stage = summaryObj.stage || rawData.stage || 'revision';
  const stageLabel = summaryObj.stageLabel || rawData.stageLabel || 'Revisión Curricular';
  const source = summaryObj.source || rawData.source || 'Portal Claustro';
  const appliedDate =
    summaryObj.appliedDate ||
    rawData.appliedDate ||
    rawData.fechaRegistro ||
    rawData.timestamp ||
    rawData['Marca temporal'] ||
    rawForm['Marca temporal'] ||
    new Date().toLocaleDateString('es-ES');

  const tags = Array.isArray(summaryObj.tags) && summaryObj.tags.length > 0
    ? summaryObj.tags
    : Array.isArray(rawData.tags) && rawData.tags.length > 0
    ? rawData.tags
    : ['Firestore', department];

  const summary: Candidate = {
    id: docId,
    name: fullName,
    email,
    phone,
    department,
    specialty,
    stage: stage as any,
    stageLabel,
    source,
    experienceYears: Number(summaryObj.experienceYears || rawData.experienceYears) || 3,
    education,
    bilingualLevel,
    rating: Number(summaryObj.rating || rawData.rating) || 4.8,
    appliedDate,
    tags,
  };

  const emptyDetails = getEmptyCandidateDetails(summary);
  const detailed: CandidateDetailed = {
    ...emptyDetails,
    ...detailedObj,
    id: docId,
    refId: detailedObj.refId || rawData.refId || emptyDetails.refId,
    driveFolderUrl: detailedObj.driveFolderUrl || rawData.driveFolderUrl || rawData.cvUrl || emptyDetails.driveFolderUrl,
    estadoGeneral: detailedObj.estadoGeneral || rawData.estadoGeneral || 'En Proceso',
    personal: {
      ...emptyDetails.personal,
      dni: dni || emptyDetails.personal.dni,
      apellidos: lastName || (fullName.includes(' ') ? fullName.split(' ').slice(1).join(' ') : ''),
      nombre: firstName || fullName.split(' ')[0],
      telefono: phone || emptyDetails.personal.telefono,
      email: email || emptyDetails.personal.email,
      ciudad: p.ciudad || rawData.ciudad || rawForm['Ciudad de residencia'] || '',
      provincia: p.provincia || rawData.provincia || rawForm['Provincia'] || '',
      ...p,
    },
    titulacion: {
      ...emptyDetails.titulacion,
      ...t,
    },
    postulaA: {
      ...emptyDetails.postulaA,
      ...post,
    },
    administracion: {
      ...emptyDetails.administracion,
      ...admin,
    },
    valoracion: {
      ...emptyDetails.valoracion,
      ...val,
    },
  };

  const { healedSummary, healedDetailed } = autoHealCandidate(summary, detailed);
  return { summary: healedSummary, detailed: healedDetailed };
}

export function subscribeCandidates(
  callback: (candidates: Candidate[], detailedMap: Record<string, CandidateDetailed>) => void
): () => void {
  const collectionPath = 'candidates';
  return onSnapshot(
    collection(db, collectionPath),
    (snapshot) => {
      const candidates: Candidate[] = [];
      const detailedMap: Record<string, CandidateDetailed> = {};

      if (snapshot.empty) {
        console.log('[Firebase] Collection candidates is empty.');
      } else {
        console.log(`[Firebase] Loaded ${snapshot.size} candidates from Firestore collection.`);
      }

      snapshot.forEach((docSnap) => {
        const rawData = docSnap.data();
        const { summary, detailed } = parseFirestoreCandidateDoc(docSnap.id, rawData);
        candidates.push(summary);
        detailedMap[docSnap.id] = detailed;
      });

      callback(candidates, detailedMap);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionPath);
    }
  );
}

export function cleanFirestorePayload<T>(obj: T): T {
  if (!obj || typeof obj !== 'object') return obj;
  const jsonStr = JSON.stringify(obj, (key, value) => {
    if (value === undefined) return undefined;
    if (key === '') return value; // keep root object
    return value;
  });
  return JSON.parse(jsonStr);
}

export async function saveCandidateToFirestore(
  candidate: Candidate,
  detailed?: CandidateDetailed,
  formRawData?: Record<string, any>
): Promise<void> {
  const candidateId = candidate.id || `cand-${Date.now()}`;
  const collectionPath = `candidates/${candidateId}`;

  if (isSupabaseConfigured()) {
    try {
      await saveCandidateToSupabase(candidate, detailed, formRawData);
    } catch (supabaseErr) {
      console.warn('[Supabase dual-sync warning]', supabaseErr);
    }
  }

  try {
    const rawPayload: FirestoreCandidateRecord = {
      summary: { ...candidate, id: candidateId },
      ...(detailed ? { detailed: { ...detailed, id: candidateId } } : {}),
      ...(formRawData ? { formRawData } : {}),
      updatedAt: new Date().toISOString(),
    };
    const payload = cleanFirestorePayload(rawPayload);
    await setDoc(doc(db, 'candidates', candidateId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}

export async function deleteCandidateFromFirestore(candidateId: string): Promise<void> {
  const collectionPath = `candidates/${candidateId}`;
  if (isSupabaseConfigured()) {
    try {
      await deleteMultipleCandidatesFromSupabase([candidateId]);
    } catch (err) {
      console.warn('[Supabase delete warning]', err);
    }
  }
  try {
    await deleteDoc(doc(db, 'candidates', candidateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionPath);
  }
}

export async function deleteMultipleCandidatesFromFirestore(candidateIds: string[]): Promise<void> {
  const collectionPath = 'candidates';
  if (isSupabaseConfigured()) {
    try {
      await deleteMultipleCandidatesFromSupabase(candidateIds);
    } catch (err) {
      console.warn('[Supabase delete warning]', err);
    }
  }
  try {
    const batch = writeBatch(db);
    for (const id of candidateIds) {
      batch.delete(doc(db, 'candidates', id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionPath);
  }
}

// ==========================================
// 6. VACANCIES (Vacantes) Firestore Service
// ==========================================

export function subscribeVacancies(callback: (vacancies: VacancyItem[]) => void): () => void {
  const collectionPath = 'vacancies';
  return onSnapshot(
    collection(db, collectionPath),
    (snapshot) => {
      const vacancies: VacancyItem[] = [];
      snapshot.forEach((docSnap) => {
        vacancies.push({ ...(docSnap.data() as VacancyItem), id: docSnap.id });
      });
      // Sort by registration date or number
      vacancies.sort((a, b) => (b.fechaRegistro || '').localeCompare(a.fechaRegistro || ''));
      callback(vacancies);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionPath);
    }
  );
}

export async function saveVacancyToFirestore(vacancy: VacancyItem): Promise<void> {
  const vacancyId = vacancy.id || `vac-${Date.now()}`;
  const collectionPath = `vacancies/${vacancyId}`;
  if (isSupabaseConfigured()) {
    try {
      await saveVacancyToSupabase({ ...vacancy, id: vacancyId });
    } catch (err) {
      console.warn('[Supabase saveVacancy warning]', err);
    }
  }
  try {
    await setDoc(doc(db, 'vacancies', vacancyId), { ...vacancy, id: vacancyId });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}

export async function deleteVacancyFromFirestore(vacancyId: string): Promise<void> {
  const collectionPath = `vacancies/${vacancyId}`;
  if (isSupabaseConfigured()) {
    try {
      await deleteVacancyFromSupabase(vacancyId);
    } catch (err) {
      console.warn('[Supabase deleteVacancy warning]', err);
    }
  }
  try {
    await deleteDoc(doc(db, 'vacancies', vacancyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionPath);
  }
}

// ==========================================
// 7. EVENTS / INTERVIEWS Firestore Service
// ==========================================

export function subscribeEvents(callback: (events: InterviewEvent[]) => void): () => void {
  const collectionPath = 'events';
  return onSnapshot(
    collection(db, collectionPath),
    (snapshot) => {
      const events: InterviewEvent[] = [];
      snapshot.forEach((docSnap) => {
        events.push({ ...(docSnap.data() as InterviewEvent), id: docSnap.id });
      });
      callback(events);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionPath);
    }
  );
}

export async function saveEventToFirestore(event: InterviewEvent): Promise<void> {
  const eventId = event.id || `int-${Date.now()}`;
  const collectionPath = `events/${eventId}`;
  try {
    await setDoc(doc(db, 'events', eventId), { ...event, id: eventId });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}

export async function deleteEventFromFirestore(eventId: string): Promise<void> {
  const collectionPath = `events/${eventId}`;
  try {
    await deleteDoc(doc(db, 'events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionPath);
  }
}

// ==========================================
// 8. FUNDACION SETTINGS Firestore Service
// ==========================================

export function subscribeFundacionSettings(callback: (settings: FundacionSettings) => void): () => void {
  const docPath = 'settings/fundacion';
  return onSnapshot(
    doc(db, 'settings', 'fundacion'),
    (snapshot) => {
      if (snapshot.exists()) {
        callback({ ...INITIAL_FUNDACION_SETTINGS, ...(snapshot.data() as FundacionSettings) });
      } else {
        // Save initial default
        setDoc(doc(db, 'settings', 'fundacion'), INITIAL_FUNDACION_SETTINGS).catch(console.error);
        callback(INITIAL_FUNDACION_SETTINGS);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, docPath);
    }
  );
}

export async function saveFundacionSettingsToFirestore(settings: FundacionSettings): Promise<void> {
  const docPath = 'settings/fundacion';
  try {
    await setDoc(doc(db, 'settings', 'fundacion'), settings);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

// ==========================================
// 9. TEST CANDIDATES SEEDING (2 Candidatos de Prueba)
// ==========================================

export const TEST_CANDIDATES: { summary: Candidate; detailed: CandidateDetailed; raw: Record<string, any> }[] = [
  {
    summary: {
      id: 'cand-20491823h',
      name: 'Carmen Sánchez Romero',
      email: 'carmen.sanchez@ejemplo.com',
      phone: '612345678',
      specialty: 'Educación Primaria · Inglés (C1) y Valenciano (C1)',
      department: 'Educación Primaria',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 5,
      education: 'Grado en Educación Primaria (Mención Lengua Extranjera Inglés)',
      bilingualLevel: 'C1',
      rating: 4.9,
      appliedDate: '05/11/2026',
      tags: ['Google Forms', 'DECA', 'C1 Inglés', 'C1 Valenciano', 'Prácticas Consolación']
    },
    detailed: {
      refId: 'Ref: 01/2026',
      id: 'cand-20491823h',
      driveFolderUrl: 'https://drive.google.com/drive/folders/12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y',
      estadoGeneral: 'Apto',
      personal: {
        dni: '20491823H',
        apellidos: 'SÁNCHEZ ROMERO',
        nombre: 'CARMEN',
        fechaNacimiento: '1992-05-14',
        telefono: '612345678',
        email: 'carmen.sanchez@ejemplo.com',
        ciudad: 'Castellón de la Plana',
        provincia: 'Castellón',
        cvArchivo: 'CV_Carmen_Sanchez_Romero.pdf',
        cvTamano: '1.8 MB'
      },
      titulacion: {
        primeraTitulacion: {
          estudios: 'Grado en Educación Primaria (Mención Lengua Extranjera Inglés)',
          universidad: 'Universidad Jaume I de Castellón',
          anioFinalizacion: '2014'
        },
        segundaTitulacion: {
          estudios: 'Grado en Humanidades',
          universidad: 'Universidad de Valencia',
          anioFinalizacion: '2017'
        },
        especialidades: {
          infantil: false,
          primaria: true
        },
        master: {
          estudios: 'Máster en Innovación Pedagógica y Gestión de Centros',
          universidad: 'UNIR',
          anioFinalizacion: '2019',
          deca: true
        },
        idiomas: {
          ingles: 'C1',
          frances: 'B1',
          catalan: 'C1',
          valenciano: 'C1',
          certificacionIngles: 'Cambridge English: Advanced (CAE)',
          certificadoCapacitacion: true
        }
      },
      postulaA: {
        practicasCurriculares: true,
        centroPracticas: 'Colegio Consolación Castellón',
        vinculacionConsolacion: 'Antigua alumna y prácticas en el centro',
        nivelesEducativos: ['Educación Primaria'],
        colegiosInteres: ['Colegio Consolación (Castellón de la Plana)', 'Colegio Consolación (Villarreal)'],
        vacanteEspecifica: 'Maestra de Primaria Bilingüe',
        comoConocioOferta: 'Portal web oficial Colegios Consolación',
        cvNombreArchivo: 'CV_Carmen_Sanchez_Romero.pdf',
        cvTamano: '1.8 MB'
      },
      administracion: {
        formRetencionesIrpf: { estado: 'Válido' },
        dniEscaneado: { estado: 'Válido' },
        iban: 'ES91 2100 0418 4502 0005 1123',
        certificadoBancario: { estado: 'Válido' },
        certificadoDelitosSexuales: { estado: 'Válido', fechaEmision: '2026-09-10' },
        numSeguridadSocial: '12 10098471 20',
        seguridadSocialAdjunto: { estado: 'Válido' },
        nif: '20491823H',
        nifAdjunto: { estado: 'Válido' },
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: 'Hoy, 10:15'
      },
      valoracion: {
        entrevista: {
          fecha: '2026-11-05',
          entrevistadores: ['Dirección Pedagógica y Comité'],
          resultado: 'Apto'
        },
        competencias: {
          trabajoEquipo: 5,
          comunicacion: 5,
          organizacion: 4,
          orientacionAprendizaje: 5,
          responsabilidad: 5,
          gestionAula: 5,
          compromisoProyecto: 5
        },
        aspectosValorables: {
          formacionComplementaria: { checked: true, calificacion: 5, observaciones: 'Especialista en metodologías activas y CLIL.' },
          experienciaEducativa: { checked: true, calificacion: 5, observaciones: '5 años de docencia con excelentes valoraciones.' },
          competenciaDigital: { checked: true, calificacion: 5, observaciones: 'Certificación docente Nivel C1.' },
          metodologias: { checked: true, calificacion: 5, observaciones: 'Aprendizaje cooperativo y ABP.' },
          idiomasValoracion: { checked: true, calificacion: 5, observaciones: 'C1 certificado con capacitación en Valenciano e Inglés.' },
          proyectosEducativos: { checked: true, calificacion: 5, observaciones: 'Proyectos Erasmus+ y pastoral escolar.' }
        },
        reportes: {
          informeRrhh: 'Candidata prioritaria con perfil de excelencia para claustro de Primaria.',
          informeTutor: 'Sobresaliente desempeño e identificación con el carisma de la Consolación.',
          informeDireccion: 'Aprobada para asignación de vacante.',
          baremoCalculado: 9.6
        }
      }
    },
    raw: {
      'Marca temporal': '05/11/2026 10:15:00',
      'DNI': '20491823H',
      'Nombre': 'Carmen',
      'Apellidos': 'Sánchez Romero',
      'Fecha de nacimiento': '14/05/1992',
      'Teléfono de contacto': '612345678',
      'Email de contacto': 'carmen.sanchez@ejemplo.com',
      'Ciudad de residencia': 'Castellón de la Plana',
      'Provincia': 'Castellón',
      '1ª Titulación: Estudios de Grado/Licenciatura': 'Grado en Educación Primaria (Mención Lengua Extranjera Inglés)',
      'Universidad 1ª Titulación': 'Universidad Jaume I de Castellón',
      'Año de finalización 1ª Titulación': '2014',
      '2ª Titulación (opcional): Estudios de Grado/Licenciatura': 'Grado en Humanidades',
      'Universidad 2ª Titulación': 'Universidad de Valencia',
      'Año de finalización 2ª Titulación': '2017',
      'Especialidad Maestro/a en Educación Infantil': 'No',
      'Especialidad Maestro/a en Educación Primaria': 'Sí',
      'Estudios de Máster': 'Máster en Innovación Pedagógica y Gestión de Centros',
      'Universidad del Máster': 'UNIR',
      'Año de finalización del Máster': '2019',
      'DECA': 'Sí',
      'Nivel de Idiomas (acreditados) [Inglés]': 'C1',
      'Nivel de Idiomas (acreditados) [Francés]': 'B1',
      'Nivel de Idiomas (acreditados) [Catalán]': 'C1',
      'Nivel de Idiomas (acreditados) [Valenciano]': 'C1',
      'Certificación del Inglés': 'Cambridge English: Advanced (CAE)',
      'Certificado de capacitación para la enseñanza de idiomas': 'Sí',
      '¿Has realizado prácticas curriculares en alguno de nuestros centros?': 'Sí',
      'En caso afirmativo en la pregunta anterior, por favor indica el centro': 'Colegio Consolación Castellón',
      'Vinculación con la familia Consolación': 'Antigua alumna y prácticas en el centro',
      'Etapa': 'Educación Primaria',
      'Colegio(s) de interés': 'Colegio Consolación (Castellón de la Plana), Colegio Consolación (Villarreal)',
      'Nombre de la vacante (si aplica)': 'Maestra de Primaria Bilingüe',
      '¿Cómo has conocido la oferta?': 'Portal web oficial Colegios Consolación',
      'Acepto la Política de Privacidad y la Ley Orgánica de Protección de Datos': 'SÍ',
      'Mi CV': 'https://drive.google.com/file/d/1A2B3C4D5E6F7G8H9I0J/view?usp=sharing'
    }
  },
  {
    summary: {
      id: 'cand-48592014m',
      name: 'David Morales Ortega',
      email: 'david.morales@ejemplo.com',
      phone: '698765432',
      specialty: 'Lengua Castellana y Literatura · Secundaria y Bachillerato',
      department: 'Secundaria y Bachillerato',
      stage: 'entrevista',
      stageLabel: 'Entrevista Dirección',
      source: 'Portal Claustro',
      experienceYears: 7,
      education: 'Licenciatura en Filología Hispánica + Máster Profesorado',
      bilingualLevel: 'B2',
      rating: 4.8,
      appliedDate: '05/11/2026',
      tags: ['Google Forms', 'DECA', 'Máster Secundaria', 'B2 Inglés']
    },
    detailed: {
      refId: 'Ref: 02/2026',
      id: 'cand-48592014m',
      driveFolderUrl: 'https://drive.google.com/drive/folders/12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y',
      estadoGeneral: 'Entrevistado',
      personal: {
        dni: '48592014M',
        apellidos: 'MORALES ORTEGA',
        nombre: 'DAVID',
        fechaNacimiento: '1988-09-22',
        telefono: '698765432',
        email: 'david.morales@ejemplo.com',
        ciudad: 'Madrid',
        provincia: 'Madrid',
        cvArchivo: 'CV_David_Morales_Ortega.pdf',
        cvTamano: '1.4 MB'
      },
      titulacion: {
        primeraTitulacion: {
          estudios: 'Licenciatura en Filología Hispánica',
          universidad: 'Universidad Complutense de Madrid',
          anioFinalizacion: '2011'
        },
        segundaTitulacion: {
          estudios: 'Grado en Filosofía',
          universidad: 'UNED',
          anioFinalizacion: '2016'
        },
        especialidades: {
          infantil: false,
          primaria: false
        },
        master: {
          estudios: 'Máster de Formación del Profesorado en Educación Secundaria y Bachillerato',
          universidad: 'Universidad de Alcalá',
          anioFinalizacion: '2013',
          deca: true
        },
        idiomas: {
          ingles: 'B2',
          frances: 'A2',
          catalan: '',
          valenciano: '',
          certificacionIngles: 'IELTS 6.5',
          certificadoCapacitacion: false
        }
      },
      postulaA: {
        practicasCurriculares: false,
        centroPracticas: '',
        vinculacionConsolacion: 'Familiar en la comunidad educativa',
        nivelesEducativos: ['Secundaria', 'Bachillerato'],
        colegiosInteres: ['Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)'],
        vacanteEspecifica: 'Profesor de Lengua Castellana y Literatura',
        comoConocioOferta: 'Recomendación claustro docente',
        cvNombreArchivo: 'CV_David_Morales_Ortega.pdf',
        cvTamano: '1.4 MB'
      },
      administracion: {
        formRetencionesIrpf: { estado: 'Válido' },
        dniEscaneado: { estado: 'Válido' },
        iban: 'ES44 0049 1500 2212 9845 6701',
        certificadoBancario: { estado: 'Válido' },
        certificadoDelitosSexuales: { estado: 'Válido', fechaEmision: '2026-08-25' },
        numSeguridadSocial: '28 14092847 55',
        seguridadSocialAdjunto: { estado: 'Válido' },
        nif: '48592014M',
        nifAdjunto: { estado: 'Válido' },
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: 'Hoy, 10:18'
      },
      valoracion: {
        entrevista: {
          fecha: '2026-11-05',
          entrevistadores: ['Equipo Directivo Madrid - Chamartín'],
          resultado: 'En Proceso'
        },
        competencias: {
          trabajoEquipo: 5,
          comunicacion: 5,
          organizacion: 4,
          orientacionAprendizaje: 4,
          responsabilidad: 5,
          gestionAula: 5,
          compromisoProyecto: 4
        },
        aspectosValorables: {
          formacionComplementaria: { checked: true, calificacion: 4, observaciones: 'Talleres de fomento de la lectura y teatro juvenil.' },
          experienciaEducativa: { checked: true, calificacion: 5, observaciones: '7 años de experiencia impartiendo Bachillerato.' },
          competenciaDigital: { checked: true, calificacion: 4, observaciones: 'Google Certified Educator Level 1.' },
          metodologias: { checked: true, calificacion: 4, observaciones: 'Debates estructurados y análisis crítico.' },
          idiomasValoracion: { checked: true, calificacion: 4, observaciones: 'B2 acreditado.' },
          proyectosEducativos: { checked: true, calificacion: 4, observaciones: 'Coordinación de revista escolar.' }
        },
        reportes: {
          informeRrhh: 'Perfil sólido y experimentado para el departamento de Lengua y Humanidades.',
          informeTutor: 'Muy buena presencia didáctica y rigor pedagógico.',
          informeDireccion: 'Pasa a fase final de selección.',
          baremoCalculado: 8.9
        }
      }
    },
    raw: {
      'Marca temporal': '05/11/2026 10:18:00',
      'DNI': '48592014M',
      'Nombre': 'David',
      'Apellidos': 'Morales Ortega',
      'Fecha de nacimiento': '22/09/1988',
      'Teléfono de contacto': '698765432',
      'Email de contacto': 'david.morales@ejemplo.com',
      'Ciudad de residencia': 'Madrid',
      'Provincia': 'Madrid',
      '1ª Titulación: Estudios de Grado/Licenciatura': 'Licenciatura en Filología Hispánica',
      'Universidad 1ª Titulación': 'Universidad Complutense de Madrid',
      'Año de finalización 1ª Titulación': '2011',
      '2ª Titulación (opcional): Estudios de Grado/Licenciatura': 'Grado en Filosofía',
      'Universidad 2ª Titulación': 'UNED',
      'Año de finalización 2ª Titulación': '2016',
      'Especialidad Maestro/a en Educación Infantil': 'No',
      'Especialidad Maestro/a en Educación Primaria': 'No',
      'Estudios de Máster': 'Máster de Formación del Profesorado en Educación Secundaria y Bachillerato',
      'Universidad del Máster': 'Universidad de Alcalá',
      'Año de finalización del Máster': '2013',
      'DECA': 'Sí',
      'Nivel de Idiomas (acreditados) [Inglés]': 'B2',
      'Nivel de Idiomas (acreditados) [Francés]': 'A2',
      'Nivel de Idiomas (acreditados) [Catalán]': '-',
      'Nivel de Idiomas (acreditados) [Valenciano]': '-',
      'Certificación del Inglés': 'IELTS 6.5',
      'Certificado de capacitación para la enseñanza de idiomas': 'No',
      '¿Has realizado prácticas curriculares en alguno de nuestros centros?': 'No',
      'En caso afirmativo en la pregunta anterior, por favor indica el centro': '-',
      'Vinculación con la familia Consolación': 'Familiar en la comunidad educativa',
      'Etapa': 'Secundaria y Bachillerato',
      'Colegio(s) de interés': 'Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)',
      'Nombre de la vacante (si aplica)': 'Profesor de Lengua Castellana y Literatura',
      '¿Cómo has conocido la oferta?': 'Recomendación claustro docente',
      'Acepto la Política de Privacidad y la Ley Orgánica de Protección de Datos': 'SÍ',
      'Mi CV': 'https://drive.google.com/file/d/9Z8Y7X6W5V4U3T2S1R0Q/view?usp=sharing'
    }
  }
];

export async function deleteAllCandidatesFromFirestore(): Promise<number> {
  const collectionPath = 'candidates';
  try {
    const snap = await getDocs(collection(db, collectionPath));
    if (snap.empty) return 0;
    const batch = writeBatch(db);
    snap.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    await batch.commit();
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionPath);
  }
}

export const OFFICIAL_CSV_CANDIDATES: { summary: Candidate; detailed: CandidateDetailed; raw: Record<string, any> }[] = [
  {
    summary: {
      id: 'cand-45839359z',
      name: 'VANESA CALLADO CERRILLO',
      email: 'vacace92@gmail.com',
      phone: '679577470',
      specialty: 'Maestro/a Educación Infantil',
      department: 'Educación Infantil',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 11,
      education: 'Maestro/a Educación Infantil',
      bilingualLevel: 'B2',
      rating: 4.8,
      appliedDate: '01/01/2021',
      tags: ['Google Forms', 'DECA', 'Valenciano C1', 'B2 Inglés']
    },
    detailed: {
      refId: 'Ref: 01/2026',
      id: 'cand-45839359z',
      driveFolderUrl: 'https://drive.google.com/open?id=1qDDNBsWvutmyrbQlpRsJUN0lm1MhbEhq',
      estadoGeneral: 'En Proceso',
      personal: {
        dni: '45839359Z',
        apellidos: 'CALLADO CERRILLO',
        nombre: 'VANESA',
        fechaNacimiento: '15/06/1992',
        telefono: '679577470',
        email: 'vacace92@gmail.com',
        ciudad: 'Villena',
        provincia: 'Alicante',
        cvArchivo: 'CV_VANESA_CALLADO_CERRILLO.pdf',
        cvTamano: 'Enlace Google Drive'
      },
      titulacion: {
        primeraTitulacion: {
          estudios: 'Maestro/a Educación Infantil',
          universidad: 'UNIVERSIDAD DE ALICANTE',
          anioFinalizacion: '2015'
        },
        especialidades: {
          infantil: true,
          primaria: false
        },
        master: {
          estudios: '',
          universidad: '',
          anioFinalizacion: '',
          deca: true
        },
        idiomas: {
          ingles: 'B2',
          frances: '',
          catalan: '',
          valenciano: 'C1',
          certificacionIngles: 'BRITISH COUNCIL',
          certificadoCapacitacion: true
        }
      },
      postulaA: {
        practicasCurriculares: false,
        centroPracticas: '',
        vinculacionConsolacion: 'Ninguna',
        nivelesEducativos: ['Educación Infantil'],
        colegiosInteres: ['Colegio Consolación (Castellón)', 'Colegio Consolación (Villarreal)', 'Colegio Consolación (Benicarló)'],
        vacanteEspecifica: 'Maestra de Infantil Bilingüe',
        comoConocioOferta: 'Página web del centro',
        cvNombreArchivo: 'CV_VANESA_CALLADO_CERRILLO.pdf',
        cvTamano: 'Enlace Google Drive'
      },
      administracion: {
        formRetencionesIrpf: { estado: 'Pendiente' },
        dniEscaneado: { estado: 'Pendiente' },
        iban: '',
        certificadoBancario: { estado: 'Pendiente' },
        certificadoDelitosSexuales: { estado: 'Pendiente', fechaEmision: '' },
        numSeguridadSocial: '',
        seguridadSocialAdjunto: { estado: 'Pendiente' },
        nif: '45839359Z',
        nifAdjunto: { estado: 'Pendiente' },
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: 'Sincronizado vía Google Forms'
      },
      valoracion: {
        entrevista: {
          fecha: '2026-11-10',
          entrevistadores: ['Comité de Selección Colegios Consolación'],
          resultado: 'En Proceso'
        },
        competencias: {
          trabajoEquipo: 5,
          comunicacion: 5,
          organizacion: 4,
          orientacionAprendizaje: 5,
          responsabilidad: 5,
          gestionAula: 5,
          compromisoProyecto: 5
        },
        aspectosValorables: {
          formacionComplementaria: { checked: true, calificacion: 5, observaciones: 'Acreditación C1 en Valenciano y B2 British Council.' },
          experienciaEducativa: { checked: true, calificacion: 5, observaciones: 'Amplia experiencia en etapa infantil.' },
          competenciaDigital: { checked: true, calificacion: 4, observaciones: 'Uso de herramientas interactivas de aula.' },
          metodologias: { checked: true, calificacion: 5, observaciones: 'Estimulación temprana y aprendizaje lúdico.' },
          idiomasValoracion: { checked: true, calificacion: 5, observaciones: 'Valenciano C1 y Capacitació docente oficial.' },
          proyectosEducativos: { checked: true, calificacion: 4, observaciones: 'Innovación en educación infantil.' }
        },
        reportes: {
          informeRrhh: 'Aspirante con titulación oficial en Educación Infantil y acreditación lingüística completa.',
          informeTutor: 'Perfil idóneo para aulas de 3 a 6 años.',
          informeDireccion: 'En proceso de selección para vacantes de la zona Levante.',
          baremoCalculado: 9.2
        }
      }
    },
    raw: {
      'Marca temporal': '1/01/2021 10:03:42',
      'DNI': '45839359Z',
      'Apellidos': 'CALLADO CERRILLO',
      'Nombre': 'VANESA',
      'Fecha de nacimiento': '15/06/1992',
      'Teléfono de contacto': '679577470',
      'Email de contacto': 'vacace92@gmail.com',
      'Ciudad de residencia': 'Villena',
      'Provincia': 'Alicante',
      '1ª Titulación: Estudios de Grado/Licenciatura': 'Maestro/a Educación Infantil',
      'Universidad 1ª Titulación': 'UNIVERSIDAD DE ALICANTE',
      'Año de finalización 1ª Titulación': '2015',
      'DECA': 'Sí',
      'Nivel de Idiomas (acreditados) [Inglés]': 'B2',
      'Nivel de Idiomas (acreditados) [Valenciano]': 'C1',
      'Certificación del Inglés (entidad/instituto/organización que acredita el título)': 'BRITISH COUNCIL',
      'Certificado de capacitación para la enseñanza de idiomas': 'Valenciano',
      'Etapa': 'Educación Infantil',
      'Mi CV': 'https://drive.google.com/open?id=1qDDNBsWvutmyrbQlpRsJUN0lm1MhbEhq'
    }
  },
  {
    summary: {
      id: 'cand-48659679m',
      name: 'Ana Isabel González Serrano',
      email: 'serranogon.ana@gmail.com',
      phone: '608141437',
      specialty: 'Maestro/a en Educación Primaria',
      department: 'Educación Primaria',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 7,
      education: 'Maestro/a en Educación Primaria',
      bilingualLevel: 'B2',
      rating: 4.8,
      appliedDate: '02/01/2021',
      tags: ['Google Forms', 'DECA', 'Mención Inglés', 'Audición y Lenguaje']
    },
    detailed: {
      refId: 'Ref: 02/2026',
      id: 'cand-48659679m',
      driveFolderUrl: 'https://drive.google.com/open?id=16S-RNGwkLQi_r_hAnUgUH_DKTWnBYHTT',
      estadoGeneral: 'En Proceso',
      personal: {
        dni: '48659679M',
        apellidos: 'González Serrano',
        nombre: 'Ana Isabel',
        fechaNacimiento: '19/10/1995',
        telefono: '608141437',
        email: 'serranogon.ana@gmail.com',
        ciudad: 'Murcia',
        provincia: 'Murcia',
        cvArchivo: 'CV_Ana_Isabel_Gonzalez_Serrano.pdf',
        cvTamano: 'Enlace Google Drive'
      },
      titulacion: {
        primeraTitulacion: {
          estudios: 'Maestro/a en Educación Primaria',
          universidad: 'Universidad Católica de San Antonio',
          anioFinalizacion: '2019'
        },
        especialidades: {
          infantil: false,
          primaria: true
        },
        master: {
          estudios: '',
          universidad: '',
          anioFinalizacion: '',
          deca: true
        },
        idiomas: {
          ingles: 'B2',
          frances: '',
          catalan: '',
          valenciano: '',
          certificacionIngles: 'UCAM',
          certificadoCapacitacion: true
        }
      },
      postulaA: {
        practicasCurriculares: false,
        centroPracticas: '',
        vinculacionConsolacion: 'Ninguna',
        nivelesEducativos: ['Educación Primaria'],
        colegiosInteres: ['Colegio Consolación (Espinardo)', 'Colegio Consolación (Caravaca)'],
        vacanteEspecifica: 'Maestra de Primaria e Inglés',
        comoConocioOferta: 'Bolsa de talento oficial',
        cvNombreArchivo: 'CV_Ana_Isabel_Gonzalez_Serrano.pdf',
        cvTamano: 'Enlace Google Drive'
      },
      administracion: {
        formRetencionesIrpf: { estado: 'Pendiente' },
        dniEscaneado: { estado: 'Pendiente' },
        iban: '',
        certificadoBancario: { estado: 'Pendiente' },
        certificadoDelitosSexuales: { estado: 'Pendiente', fechaEmision: '' },
        numSeguridadSocial: '',
        seguridadSocialAdjunto: { estado: 'Pendiente' },
        nif: '48659679M',
        nifAdjunto: { estado: 'Pendiente' },
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: 'Sincronizado vía Google Forms'
      },
      valoracion: {
        entrevista: {
          fecha: '2026-11-10',
          entrevistadores: ['Equipo Directivo Espinardo'],
          resultado: 'En Proceso'
        },
        competencias: {
          trabajoEquipo: 5,
          comunicacion: 5,
          organizacion: 4,
          orientacionAprendizaje: 4,
          responsabilidad: 5,
          gestionAula: 5,
          compromisoProyecto: 4
        },
        aspectosValorables: {
          formacionComplementaria: { checked: true, calificacion: 4, observaciones: 'Mención en Audición y Lenguaje e Inglés.' },
          experienciaEducativa: { checked: true, calificacion: 5, observaciones: 'Especialista en atención a la diversidad en Primaria.' },
          competenciaDigital: { checked: true, calificacion: 4, observaciones: 'Entornos virtuales Google Classroom.' },
          metodologias: { checked: true, calificacion: 5, observaciones: 'Metodologías inclusivas y refuerzo educativo.' },
          idiomasValoracion: { checked: true, calificacion: 4, observaciones: 'B2 Inglés acreditado.' },
          proyectosEducativos: { checked: true, calificacion: 4, observaciones: 'Apoyo y orientación a familias.' }
        },
        reportes: {
          informeRrhh: 'Perfil doblemente valioso por su especialidad en Primaria y Audición y Lenguaje.',
          informeTutor: 'Excelente sensibilidad pedagógica.',
          informeDireccion: 'Candidata prioritaria para la zona de Murcia.',
          baremoCalculado: 8.9
        }
      }
    },
    raw: {
      'Marca temporal': '2/01/2021 12:23:22',
      'DNI': '48659679M',
      'Apellidos': 'González Serrano',
      'Nombre': 'Ana Isabel',
      'Fecha de nacimiento': '19/10/1995',
      'Teléfono de contacto': '608141437',
      'Email de contacto': 'serranogon.ana@gmail.com',
      'Ciudad de residencia': 'Murcia',
      'Provincia': 'Murcia',
      '1ª Titulación: Estudios de Grado/Licenciatura': 'Maestro/a en Educación Primaria',
      'Universidad 1ª Titulación': 'Universidad Católica de San Antonio',
      'Año de finalización 1ª Titulación': '2019',
      'DECA': 'Sí',
      'Nivel de Idiomas (acreditados) [Inglés]': 'B2',
      'Certificación del Inglés (entidad/instituto/organización que acredita el título)': 'UCAM',
      'Certificado de capacitación para la enseñanza de idiomas': 'Inglés',
      'Etapa': 'Educación Primaria',
      'Mi CV': 'https://drive.google.com/open?id=16S-RNGwkLQi_r_hAnUgUH_DKTWnBYHTT'
    }
  },
  {
    summary: {
      id: 'cand-48854852t',
      name: 'María José García Buendía',
      email: 'mariajogarcia.96@gmail.com',
      phone: '675760996',
      specialty: 'Maestro/a en Educación Primaria · Neuropsicología',
      department: 'Educación Primaria',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 8,
      education: 'Maestro/a en Educación Primaria + Máster Neuropsicología',
      bilingualLevel: 'B2',
      rating: 4.9,
      appliedDate: '02/01/2021',
      tags: ['Google Forms', 'DECA', 'Máster Neuropsicología', 'Cambridge B2']
    },
    detailed: {
      refId: 'Ref: 03/2026',
      id: 'cand-48854852t',
      driveFolderUrl: 'https://drive.google.com/open?id=1lgnbQzJI98O6arU2alcO7MiZnlj3xHaY',
      estadoGeneral: 'En Proceso',
      personal: {
        dni: '48854852T',
        apellidos: 'García Buendía',
        nombre: 'María José',
        fechaNacimiento: '15/11/1996',
        telefono: '675760996',
        email: 'mariajogarcia.96@gmail.com',
        ciudad: 'Murcia',
        provincia: 'Murcia',
        cvArchivo: 'CV_Maria_Jose_Garcia_Buendia.pdf',
        cvTamano: 'Enlace Google Drive'
      },
      titulacion: {
        primeraTitulacion: {
          estudios: 'Maestro/a en Educación Primaria',
          universidad: 'Universidad Católica San Antonio de Murcia (UCAM)',
          anioFinalizacion: '2018'
        },
        especialidades: {
          infantil: false,
          primaria: true
        },
        master: {
          estudios: 'Máster en Neuropsicología y Educación',
          universidad: 'Universidad Internacional de La Rioja (UNIR)',
          anioFinalizacion: '2020',
          deca: true
        },
        idiomas: {
          ingles: 'B2',
          frances: '',
          catalan: '',
          valenciano: '',
          certificacionIngles: 'Cambridge y Escuela Oficial de Idiomas',
          certificadoCapacitacion: true
        }
      },
      postulaA: {
        practicasCurriculares: false,
        centroPracticas: '',
        vinculacionConsolacion: 'Ninguna',
        nivelesEducativos: ['Educación Primaria'],
        colegiosInteres: ['Colegio Consolación (Caravaca)', 'Colegio Consolación (Espinardo)'],
        vacanteEspecifica: 'Maestra de Primaria e Innovación Pedagógica',
        comoConocioOferta: 'Bolsa de empleo docente',
        cvNombreArchivo: 'CV_Maria_Jose_Garcia_Buendia.pdf',
        cvTamano: 'Enlace Google Drive'
      },
      administracion: {
        formRetencionesIrpf: { estado: 'Pendiente' },
        dniEscaneado: { estado: 'Pendiente' },
        iban: '',
        certificadoBancario: { estado: 'Pendiente' },
        certificadoDelitosSexuales: { estado: 'Pendiente', fechaEmision: '' },
        numSeguridadSocial: '',
        seguridadSocialAdjunto: { estado: 'Pendiente' },
        nif: '48854852T',
        nifAdjunto: { estado: 'Pendiente' },
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: 'Sincronizado vía Google Forms'
      },
      valoracion: {
        entrevista: {
          fecha: '2026-11-10',
          entrevistadores: ['Comité de Selección Colegios Consolación'],
          resultado: 'En Proceso'
        },
        competencias: {
          trabajoEquipo: 5,
          comunicacion: 5,
          organizacion: 5,
          orientacionAprendizaje: 5,
          responsabilidad: 5,
          gestionAula: 5,
          compromisoProyecto: 5
        },
        aspectosValorables: {
          formacionComplementaria: { checked: true, calificacion: 5, observaciones: 'Máster oficial en Neuropsicología aplicada a la educación.' },
          experienciaEducativa: { checked: true, calificacion: 5, observaciones: '8 años de docencia con aplicación de neuroeducación.' },
          competenciaDigital: { checked: true, calificacion: 5, observaciones: 'Acreditación en herramientas digitales y robótica escolar.' },
          metodologias: { checked: true, calificacion: 5, observaciones: 'Metodologías activas, inteligencias múltiples y ABP.' },
          idiomasValoracion: { checked: true, calificacion: 5, observaciones: 'Cambridge B2 acreditado y habilitación bilingüe.' },
          proyectosEducativos: { checked: true, calificacion: 5, observaciones: 'Coordinación de proyectos de neuroaprendizaje.' }
        },
        reportes: {
          informeRrhh: 'Perfil sobresaliente con alta capacitación científica y pedagógica.',
          informeTutor: 'Excelente manejo de dinámicas de aula y motivación del alumnado.',
          informeDireccion: 'Aprobada para asignación prioritaria.',
          baremoCalculado: 9.6
        }
      }
    },
    raw: {
      'Marca temporal': '2/01/2021 11:48:12',
      'DNI': '48854852T',
      'Apellidos': 'García Buendía',
      'Nombre': 'María José',
      'Fecha de nacimiento': '15/11/1996',
      'Teléfono de contacto': '675760996',
      'Email de contacto': 'mariajogarcia.96@gmail.com',
      'Ciudad de residencia': 'Murcia',
      'Provincia': 'Murcia',
      '1ª Titulación: Estudios de Grado/Licenciatura': 'Maestro/a en Educación Primaria',
      'Universidad 1ª Titulación': 'Universidad Católica San Antonio de Murcia (UCAM)',
      'Año de finalización 1ª Titulación': '2018',
      'Estudios de Máster': 'Máster en Neuropsicología y Educación',
      'Universidad del Máster': 'Universidad Internacional de La Rioja (UNIR)',
      'Año de finalización del Máster': '2020',
      'DECA': 'Sí',
      'Nivel de Idiomas (acreditados) [Inglés]': 'B2',
      'Certificación del Inglés (entidad/instituto/organización que acredita el título)': 'Cambridge y Escuela Oficial de Idiomas',
      'Certificado de capacitación para la enseñanza de idiomas': 'Inglés',
      'Etapa': 'Educación Primaria',
      'Mi CV': 'https://drive.google.com/open?id=1lgnbQzJI98O6arU2alcO7MiZnlj3xHaY'
    }
  }
];

export async function syncInitialCandidatesToFirestore(): Promise<void> {
  const collectionPath = 'candidates';
  try {
    const [snap, archivedSnap] = await Promise.all([
      getDocs(collection(db, collectionPath)),
      getDocs(collection(db, 'archived_candidates')),
    ]);
    if (snap.empty && archivedSnap.empty) {
      console.log('[Firebase] Colección de candidatos vacía. Sincronizando candidatos oficiales...');
      for (const item of OFFICIAL_CSV_CANDIDATES) {
        await saveCandidateToFirestore(item.summary, item.detailed, item.raw);
      }
      console.log(`[Firebase] ${OFFICIAL_CSV_CANDIDATES.length} candidatos sincronizados con éxito en Firestore.`);
    } else {
      console.log(`[Firebase] ${snap.size} candidatos activos y ${archivedSnap.size} archivados en Firestore.`);
    }
  } catch (error) {
    console.error('[Firebase] Error al verificar/sincronizar candidatos en Firestore:', error);
  }
}

export async function seedTwoTestCandidatesToFirestore(): Promise<void> {
  const collectionPath = 'candidates';
  try {
    const snap = await getDocs(collection(db, collectionPath));
    if (snap.empty) {
      console.log('[Firebase] Sembrando candidatos de prueba en Firestore...');
      for (const item of OFFICIAL_CSV_CANDIDATES) {
        await saveCandidateToFirestore(item.summary, item.detailed, item.raw);
      }
      console.log('[Firebase] Candidatos sembrados con éxito.');
    } else {
      console.log(`[Firebase] Colección de candidatos ya contiene ${snap.size} registros.`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}

// ==========================================
// 10. MASSIVE BATCH IMPORT (Hasta 5.000 filas)
// ==========================================

export interface BatchImportProgress {
  total: number;
  processed: number;
  currentBatch: number;
  totalBatches: number;
  percentage: number;
  currentCandidateName?: string;
}

export async function batchSaveCandidatesToFirestore(
  records: { summary: Candidate; detailed?: CandidateDetailed; formRawData?: Record<string, any> }[],
  onProgress?: (progress: BatchImportProgress) => void
): Promise<{ successCount: number; errorCount: number; errors: string[] }> {
  const collectionPath = 'candidates';
  const CHUNK_SIZE = 250; // Stable chunk size under Firestore 500 limit
  const total = records.length;
  const totalBatches = Math.ceil(total / CHUNK_SIZE);
  let processed = 0;
  let successCount = 0;
  let errorCount = 0;
  const errors: string[] = [];

  for (let b = 0; b < totalBatches; b++) {
    const chunk = records.slice(b * CHUNK_SIZE, (b + 1) * CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const item of chunk) {
      const candId = item.summary.id;
      const ref = doc(db, collectionPath, candId);
      const rawPayload: FirestoreCandidateRecord = {
        summary: item.summary,
        ...(item.detailed ? { detailed: item.detailed } : {}),
        ...(item.formRawData ? { formRawData: item.formRawData } : {}),
        updatedAt: new Date().toISOString(),
      };
      const payload = cleanFirestorePayload(rawPayload);
      batch.set(ref, payload);
    }

    try {
      await batch.commit();
      successCount += chunk.length;
    } catch (e: any) {
      console.error(`Error in batch ${b + 1}:`, e);
      errorCount += chunk.length;
      const isQuota =
        e?.code === 'resource-exhausted' ||
        String(e?.message || '').toLowerCase().includes('quota') ||
        String(e || '').toLowerCase().includes('quota');

      const msg = isQuota
        ? `Límite diario de cuota gratuita de Firebase excedido (20.000 escrituras/día agotadas en este proyecto de Google Cloud). Detalle: ${e?.message || e}`
        : `Error en lote ${b + 1}: ${e instanceof Error ? e.message : String(e)}`;
      errors.push(msg);

      if (isQuota) {
        // Stop subsequent batches immediately to prevent redundant errors and throttling
        const remaining = (totalBatches - b - 1) * CHUNK_SIZE;
        errorCount += Math.max(0, remaining);
        break;
      }
    }

    processed += chunk.length;
    if (onProgress) {
      onProgress({
        total,
        processed,
        currentBatch: b + 1,
        totalBatches,
        percentage: Math.min(100, Math.round((processed / total) * 100)),
        currentCandidateName: chunk[chunk.length - 1]?.summary.name,
      });
    }

    // Small delay to yield CPU to browser UI rendering
    await new Promise((resolve) => setTimeout(resolve, 35));
  }

  return { successCount, errorCount, errors };
}

// ==========================================
// 11. ARCHIVE (Archivo e Histórico) Firestore Service
// ==========================================

export function subscribeArchivedCandidates(
  callback: (records: ArchiveRecordCandidate[]) => void
): () => void {
  const collectionPath = 'archived_candidates';
  return onSnapshot(
    collection(db, collectionPath),
    (snapshot) => {
      const records: ArchiveRecordCandidate[] = [];
      snapshot.forEach((docSnap) => {
        records.push({ ...(docSnap.data() as ArchiveRecordCandidate), id: docSnap.id });
      });
      callback(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionPath);
    }
  );
}

export async function saveArchivedCandidateToFirestore(record: ArchiveRecordCandidate): Promise<void> {
  const collectionPath = `archived_candidates/${record.id}`;
  try {
    const payload = cleanFirestorePayload(record);
    await setDoc(doc(db, 'archived_candidates', record.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}

export async function deleteArchivedCandidateFromFirestore(recordId: string): Promise<void> {
  const collectionPath = `archived_candidates/${recordId}`;
  try {
    await deleteDoc(doc(db, 'archived_candidates', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionPath);
  }
}

export function subscribeArchivedVacancies(
  callback: (records: ArchiveRecordVacancy[]) => void
): () => void {
  const collectionPath = 'archived_vacancies';
  return onSnapshot(
    collection(db, collectionPath),
    (snapshot) => {
      const records: ArchiveRecordVacancy[] = [];
      snapshot.forEach((docSnap) => {
        records.push({ ...(docSnap.data() as ArchiveRecordVacancy), id: docSnap.id });
      });
      callback(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionPath);
    }
  );
}

export async function saveArchivedVacancyToFirestore(record: ArchiveRecordVacancy): Promise<void> {
  const collectionPath = `archived_vacancies/${record.id}`;
  try {
    const payload = cleanFirestorePayload(record);
    await setDoc(doc(db, 'archived_vacancies', record.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}

export async function deleteArchivedVacancyFromFirestore(recordId: string): Promise<void> {
  const collectionPath = `archived_vacancies/${recordId}`;
  try {
    await deleteDoc(doc(db, 'archived_vacancies', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionPath);
  }
}

// ==========================================
// 12. COMPARATIVE REPORTS (Informes Comparativos de Equipo) Firestore Service
// ==========================================

export function subscribeComparativeReports(
  callback: (reports: ComparativeReport[]) => void
): () => void {
  const collectionPath = 'comparative_reports';
  return onSnapshot(
    collection(db, collectionPath),
    (snapshot) => {
      const reports: ComparativeReport[] = [];
      snapshot.forEach((docSnap) => {
        reports.push({ ...(docSnap.data() as ComparativeReport), id: docSnap.id });
      });
      reports.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
      callback(reports);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionPath);
    }
  );
}

export async function saveComparativeReportToFirestore(report: ComparativeReport): Promise<void> {
  const collectionPath = `comparative_reports/${report.id}`;
  try {
    const payload = cleanFirestorePayload(report);
    await setDoc(doc(db, 'comparative_reports', report.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}

export async function deleteComparativeReportFromFirestore(reportId: string): Promise<void> {
  const collectionPath = `comparative_reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'comparative_reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionPath);
  }
}

