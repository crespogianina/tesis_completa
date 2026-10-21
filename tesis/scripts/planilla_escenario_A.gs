/**
 * Planilla del Escenario A (Cap. 3, 3.6 y 3.8), con marcas de tiempo automáticas por fila.
 *
 * Plantilla: scripts/generar_planilla_A.py le agrega los casos y escribe corpus/planilla_escenario_A.gs,
 * que es el archivo que se pega en Google Sheets. Uso (una vez, antes de compartir la planilla):
 *   1. Crear una hoja de cálculo de Google vacía.
 *   2. Extensiones → Apps Script: pegar corpus/planilla_escenario_A.gs en lugar del código que trae y guardar.
 *   3. Elegir la función configurar, Ejecutar y aceptar los permisos.
 *
 * Qué hace:
 *   - Crea las hojas "Práctica" (corpus/practica/) y "Casos" (los 100 casos, en el orden de presentación).
 *   - Los datos del formulario y el mensaje quedan en hojas ocultas: aparecen en la fila recién al
 *     marcar "Abrir", que registra t0. Así t0 es el momento en que el evaluador abre el caso.
 *   - Al completar "prioridad" registra t1 y t_A_seg = t1 − t0, en segundos (3.4).
 *   - Un caso se abre solo si el anterior ya tiene prioridad: se procesan en orden, sin saltear (3.7).
 *   - Listas desplegables en los campos con valores cerrados; t0, t1 y t_A_seg avisan si se editan a mano.
 * Al terminar: hoja "Casos" → Archivo → Descargar → CSV. Es la entrada "escenario A" de consolidar_planilla.py.
 */

const PRACTICA = [];  // __PRACTICA__
const CASOS = [];  // __CASOS__

const COLUMNAS = ['id', 'Abrir', 'nombre_formulario', 'email_formulario', 'telefono_formulario', 'canal', 'mensaje',
  't0', 't1', 't_A_seg', 'nombre', 'zona', 'tipo_operacion', 'presupuesto', 'urgencia', 'intencion',
  'completitud', 'score', 'prioridad', 'duplicado', 'observaciones'];
// Datos que se muestran al abrir el caso (columnas contiguas en COLUMNAS).
const DEL_CASO = ['nombre_formulario', 'email_formulario', 'telefono_formulario', 'canal', 'mensaje'];
const OCULTA = { 'Práctica': '_datos_practica', 'Casos': '_datos_casos' };
const LISTAS = {
  tipo_operacion: ['compra', 'alquiler', 'venta'],
  urgencia: ['0,1', '0,4', '0,7', '1,0'],
  intencion: ['0,1', '0,4', '0,7', '1,0'],
  prioridad: ['alta', 'media', 'baja'],
  duplicado: ['1', '0'],
};

function col(nombre) {
  return COLUMNAS.indexOf(nombre) + 1;
}

function configurar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName('Casos')) throw new Error('La planilla ya está configurada.');
  ss.setSpreadsheetLocale('es_AR');
  ss.setSpreadsheetTimeZone('America/Argentina/Mendoza');
  const inicial = ss.getSheets();
  crearHoja(ss, 'Práctica', PRACTICA);
  crearHoja(ss, 'Casos', CASOS);
  inicial.forEach(h => ss.deleteSheet(h));
  ss.setActiveSheet(ss.getSheetByName('Práctica'));
}

function crearHoja(ss, nombre, datos) {
  // Todo como texto: los teléfonos conservan el 0 inicial y los niveles se guardan como "0,7".
  const oculta = ss.insertSheet(OCULTA[nombre]);
  const tabla = [['id'].concat(DEL_CASO)].concat(datos);
  oculta.getRange(1, 1, tabla.length, tabla[0].length).setNumberFormat('@').setValues(tabla);
  oculta.protect().setWarningOnly(true);
  oculta.hideSheet();

  const h = ss.insertSheet(nombre);
  const n = datos.length;
  h.getRange(1, 1, n + 1, COLUMNAS.length).setNumberFormat('@');
  h.getRange(1, 1, 1, COLUMNAS.length).setValues([COLUMNAS]).setFontWeight('bold');
  h.getRange(2, 1, n, 1).setValues(datos.map(f => [f[0]]));
  h.getRange(2, col('Abrir'), n, 1).setNumberFormat('General').insertCheckboxes();
  h.getRange(2, col('t0'), n, 2).setNumberFormat('yyyy-mm-dd hh:mm:ss');
  h.getRange(2, col('t_A_seg'), n, 1).setNumberFormat('0');
  h.getRange(2, col('t0'), n, 3).setBackground('#f3f3f3').protect().setWarningOnly(true);
  Object.keys(LISTAS).forEach(campo => {
    const regla = SpreadsheetApp.newDataValidation().requireValueInList(LISTAS[campo], true)
      .setAllowInvalid(false).build();
    h.getRange(2, col(campo), n, 1).setDataValidation(regla);
  });
  h.setColumnWidth(col('mensaje'), 420);
  h.getRange(2, col('mensaje'), n, 1).setWrap(true);
  h.setFrozenRows(1);
  h.setFrozenColumns(2);
}

function onEdit(e) {
  const h = e.range.getSheet();
  if (!(h.getName() in OCULTA)) return;
  const c0 = e.range.getColumn(), c1 = e.range.getLastColumn();
  for (let fila = Math.max(e.range.getRow(), 2); fila <= e.range.getLastRow(); fila++) {
    if (c0 <= col('Abrir') && col('Abrir') <= c1) abrir(h, fila);
    if (c0 <= col('prioridad') && col('prioridad') <= c1) registrarPrioridad(h, fila);
  }
}

function abrir(h, fila) {
  const marca = h.getRange(fila, col('Abrir'));
  const t0 = h.getRange(fila, col('t0'));
  if (t0.getValue() !== '') {  // un caso abierto no se vuelve a cerrar
    marca.setValue(true);
    return;
  }
  if (marca.getValue() !== true) return;
  if (fila > 2 && h.getRange(fila - 1, col('prioridad')).getValue() === '') {
    marca.setValue(false);
    SpreadsheetApp.getActive().toast('Primero terminá el caso anterior: le falta la prioridad.');
    return;
  }
  const oculta = SpreadsheetApp.getActive().getSheetByName(OCULTA[h.getName()]);
  const datos = oculta.getRange(fila, 1, 1, DEL_CASO.length + 1).getValues()[0];
  if (datos[0] !== h.getRange(fila, col('id')).getValue()) {
    marca.setValue(false);
    throw new Error('La fila ' + fila + ' no coincide con la hoja de datos: no reordenar ni borrar filas.');
  }
  t0.setValue(new Date());
  h.getRange(fila, col(DEL_CASO[0]), 1, DEL_CASO.length).setValues([datos.slice(1)]);
}

function registrarPrioridad(h, fila) {
  const prioridad = h.getRange(fila, col('prioridad'));
  const t1 = h.getRange(fila, col('t1'));
  if (prioridad.getValue() === '' || t1.getValue() !== '') return;  // t1 se registra una sola vez
  const t0 = h.getRange(fila, col('t0')).getValue();
  if (t0 === '') {
    prioridad.setValue('');
    SpreadsheetApp.getActive().toast('Marcá "Abrir" antes de completar el caso.');
    return;
  }
  const ahora = new Date();
  t1.setValue(ahora);
  h.getRange(fila, col('t_A_seg')).setValue(Math.round((ahora - t0) / 1000));
}
