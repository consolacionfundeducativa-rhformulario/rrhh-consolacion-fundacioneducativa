/**
 * Caché local en IndexedDB.
 *
 * Guarda en el navegador una réplica de los datos que más pesan (los candidatos con su ficha
 * completa) para que la aplicación los pinte al instante al abrirse y después descargue solo lo
 * que haya cambiado. Es solo una caché: la fuente de verdad sigue siendo Supabase.
 *
 * Si el navegador no permite IndexedDB (modo privado estricto, cuota llena…), todas las funciones
 * devuelven un resultado vacío y la aplicación sigue funcionando directamente contra Supabase.
 */

const DB_NAME = 'consolacion-seleccion';
const DB_VERSION = 1;

export const CANDIDATES_STORE = 'candidates';
export const META_STORE = 'meta';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CANDIDATES_STORE)) {
        db.createObjectStore(CANDIDATES_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Si otra pestaña abre una versión más nueva, liberamos la conexión.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx: IDBTransaction): Promise<boolean> {
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
    tx.onabort = () => resolve(false);
  });
}

export async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const tx = db.transaction(storeName, 'readonly');
    return (await requestToPromise(tx.objectStore(storeName).getAll())) as T[];
  } catch {
    return [];
  }
}

export async function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDb();
  if (!db) return undefined;
  try {
    const tx = db.transaction(storeName, 'readonly');
    return (await requestToPromise(tx.objectStore(storeName).get(key))) as T | undefined;
  } catch {
    return undefined;
  }
}

export async function idbGetMany<T>(storeName: string, keys: IDBValidKey[]): Promise<(T | undefined)[]> {
  if (keys.length === 0) return [];
  const db = await openDb();
  if (!db) return keys.map(() => undefined);
  try {
    const store = db.transaction(storeName, 'readonly').objectStore(storeName);
    return (await Promise.all(keys.map((key) => requestToPromise(store.get(key))))) as (T | undefined)[];
  } catch {
    return keys.map(() => undefined);
  }
}

/** Guarda varios valores en una sola transacción. Con `key`, el almacén no usa keyPath. */
export async function idbPutMany(storeName: string, values: unknown[], key?: IDBValidKey): Promise<boolean> {
  if (values.length === 0) return true;
  const db = await openDb();
  if (!db) return false;
  try {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const value of values) {
      if (key !== undefined) store.put(value, key);
      else store.put(value);
    }
    return await transactionDone(tx);
  } catch {
    return false;
  }
}

export async function idbDeleteMany(storeName: string, keys: IDBValidKey[]): Promise<boolean> {
  if (keys.length === 0) return true;
  const db = await openDb();
  if (!db) return false;
  try {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const key of keys) store.delete(key);
    return await transactionDone(tx);
  } catch {
    return false;
  }
}

export async function idbClear(storeName: string): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  try {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    return await transactionDone(tx);
  } catch {
    return false;
  }
}
