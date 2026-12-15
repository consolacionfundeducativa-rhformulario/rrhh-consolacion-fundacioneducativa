/**
 * Copia de seguridad automática: un script de Google Apps Script que cada noche descarga todas las
 * tablas de Supabase y guarda un archivo comprimido en una carpeta de Google Drive. El plan gratuito
 * de Supabase no hace copias, y el repositorio no sirve para guardarlas (es público). Se entrega
 * desde Ajustes → Copias de seguridad, con la dirección y la clave pública ya puestas.
 */

/** Todas las tablas de la base de datos. Las dos últimas pueden no existir en otra instalación. */
export const BACKUP_TABLES = [
  'candidates',
  'vacancies',
  'schools',
  'app_records',
  'settings',
  'events',
  'google_form_sync_logs',
  'admins',
];
const OPTIONAL_TABLES = ['google_form_sync_logs', 'admins'];
/** Columna por la que se ordena cada tabla al leerla por páginas; si no se indica, «id». */
const ORDER_COLUMN: Record<string, string> = { admins: 'uid' };

export const BACKUP_FOLDER_NAME = 'Copias de seguridad de Selección';
export const BACKUP_DAYS_KEPT = 30;

export function buildDailyBackupAppsScript(supabaseUrl?: string, supabaseAnonKey?: string): string {
  const url = (supabaseUrl || 'https://TU-PROYECTO.supabase.co').replace(/\/+$/, '');
  void supabaseAnonKey; // la clave pública ya no sirve: se usa la secreta de las propiedades del script

  return `/**
 * COPIA DE SEGURIDAD DIARIA de Selección de personal, Fundación Educativa Consolación
 *
 * Cada noche, hacia las 3, guarda una copia completa de la base de datos de la aplicación en la
 * carpeta «${BACKUP_FOLDER_NAME}» de tu Google Drive y borra las de más de ${BACKUP_DAYS_KEPT} días.
 * Si algo falla, o la copia sale con muchos menos candidatos que la anterior, te avisa por correo.
 *
 * Ponerla en marcha (solo la primera vez):
 * 0. Engranaje «Configuración del proyecto» → «Propiedades del script» → «Añadir propiedad»:
 *    SUPABASE_CLAVE_SECRETA = la clave secreta de Supabase (Project Settings → API Keys →
 *    Secret key / service_role). No la pegues en el código ni la compartas.
 * 1. Guarda (Ctrl+S o el icono del disco).
 * 2. Arriba, elige la función «instalar» y pulsa «Ejecutar».
 * 3. Da los permisos que pide Google: tu Drive, conectarse a un servicio externo (la base de datos),
 *    enviar correos en tu nombre y ejecutarse cuando no estés.
 *    Si avisa de que la aplicación no está verificada: «Configuración avanzada» → «Ir a …».
 * Para hacer una copia en cualquier momento: elige «hacerCopia» y pulsa «Ejecutar».
 *
 * La copia lleva datos personales: no compartas la carpeta fuera del equipo de selección.
 */

const SUPABASE_URL = "${url}";
const SUPABASE_CLAVE_PUBLICA = PropertiesService.getScriptProperties().getProperty("SUPABASE_CLAVE_SECRETA") || "";
const CARPETA = "${BACKUP_FOLDER_NAME}";
const DIAS_QUE_SE_GUARDAN = ${BACKUP_DAYS_KEPT};
const TABLAS = ${JSON.stringify(BACKUP_TABLES)};
const TABLAS_OPCIONALES = ${JSON.stringify(OPTIONAL_TABLES)};
const ORDENAR_POR = ${JSON.stringify(ORDER_COLUMN)};
const FILAS_POR_PAGINA = 1000;
const ZONA_HORARIA = "Europe/Madrid";

function instalar() {
  ScriptApp.getProjectTriggers()
    .filter(function (activador) { return activador.getHandlerFunction() === "hacerCopia"; })
    .forEach(function (activador) { ScriptApp.deleteTrigger(activador); });
  ScriptApp.newTrigger("hacerCopia").timeBased().everyDays(1).atHour(3).inTimezone(ZONA_HORARIA).create();
  hacerCopia();
  console.log("Listo: la copia se hará sola cada noche, hacia las 3.");
}

function hacerCopia() {
  try {
    const copia = {
      formato: "consolacion-seleccion-tablas",
      version: 1,
      hechaEl: new Date().toISOString(),
      filas: {},
      tablas: {}
    };
    TABLAS.forEach(function (tabla) {
      const filas = leerTabla_(tabla);
      if (filas === null) return;
      copia.tablas[tabla] = filas;
      copia.filas[tabla] = filas.length;
    });
    if (!copia.filas.candidates) {
      throw new Error("La copia ha salido sin candidatos: la base de datos no ha dejado leerlos.");
    }

    const propiedades = PropertiesService.getScriptProperties();
    const anteriores = Number(propiedades.getProperty("CANDIDATOS_EN_LA_ULTIMA_COPIA") || 0);
    const bajaFuerte = anteriores > 0 && copia.filas.candidates < anteriores * 0.8;

    const carpeta = carpeta_();
    const nombre = "copia_seleccion_" + Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyy-MM-dd_HHmm") + ".json";
    const json = Utilities.newBlob(JSON.stringify(copia), "application/json", nombre);
    carpeta.createFile(Utilities.gzip(json, nombre + ".gz"));
    propiedades.setProperty("CANDIDATOS_EN_LA_ULTIMA_COPIA", String(copia.filas.candidates));

    if (bajaFuerte) {
      avisar_(
        "La copia de seguridad de Selección tiene muchos menos candidatos",
        "La copia de hoy tiene " + copia.filas.candidates + " candidatos y la anterior tenía " + anteriores + ".\\n" +
          "Si nadie ha archivado ni borrado fichas a propósito, revisa la aplicación. " +
          "Hoy no se ha borrado ninguna copia antigua."
      );
    } else {
      borrarCopiasAntiguas_(carpeta);
    }
    console.log("Copia guardada en «" + CARPETA + "»: " + JSON.stringify(copia.filas));
  } catch (error) {
    avisar_(
      "La copia de seguridad de Selección ha fallado",
      "La copia de esta noche no se ha podido hacer.\\n\\nMotivo: " + (error && error.message ? error.message : error) +
        "\\n\\nLas copias anteriores siguen en la carpeta «" + CARPETA + "» de Google Drive. " +
        "Para ver el detalle, abre el script en script.google.com → Ejecuciones."
    );
    throw error;
  }
}

/** Todas las filas de una tabla, de mil en mil. null si es opcional y no existe. */
function leerTabla_(tabla) {
  const filas = [];
  for (var desde = 0; ; desde += FILAS_POR_PAGINA) {
    const respuesta = UrlFetchApp.fetch(
      SUPABASE_URL + "/rest/v1/" + tabla + "?select=*&order=" + (ORDENAR_POR[tabla] || "id") +
        "&limit=" + FILAS_POR_PAGINA + "&offset=" + desde,
      {
        headers: { apikey: SUPABASE_CLAVE_PUBLICA, Authorization: "Bearer " + SUPABASE_CLAVE_PUBLICA },
        muteHttpExceptions: true
      }
    );
    const codigo = respuesta.getResponseCode();
    if (codigo === 404 && TABLAS_OPCIONALES.indexOf(tabla) !== -1) return null;
    if (codigo !== 200) {
      throw new Error("No se ha podido leer la tabla " + tabla + " (código " + codigo + "): " + respuesta.getContentText().slice(0, 200));
    }
    const pagina = JSON.parse(respuesta.getContentText());
    for (var i = 0; i < pagina.length; i++) filas.push(pagina[i]);
    if (pagina.length < FILAS_POR_PAGINA) return filas;
  }
}

/** La carpeta de las copias; si no existe o está en la papelera, la crea. */
function carpeta_() {
  const propiedades = PropertiesService.getScriptProperties();
  const id = propiedades.getProperty("CARPETA_ID");
  if (id) {
    try {
      const carpeta = DriveApp.getFolderById(id);
      if (!carpeta.isTrashed()) return carpeta;
    } catch (error) {
      // Se borró: se crea otra.
    }
  }
  const nueva = DriveApp.createFolder(CARPETA);
  propiedades.setProperty("CARPETA_ID", nueva.getId());
  return nueva;
}

function borrarCopiasAntiguas_(carpeta) {
  const limite = Date.now() - DIAS_QUE_SE_GUARDAN * 24 * 60 * 60 * 1000;
  const archivos = carpeta.getFiles();
  while (archivos.hasNext()) {
    const archivo = archivos.next();
    if (archivo.getName().indexOf("copia_seleccion_") === 0 && archivo.getDateCreated().getTime() < limite) {
      archivo.setTrashed(true);
    }
  }
}

function avisar_(asunto, texto) {
  try {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), asunto, texto);
  } catch (error) {
    console.error("No se ha podido enviar el aviso por correo: " + error);
  }
}
`;
}
