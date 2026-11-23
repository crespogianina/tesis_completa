// Variante de corpus/planilla_escenario_A.gs para un proyecto de Apps Script independiente (la que está
// instalada en la planilla del evaluador). Si se regenera la planilla, rehacer estos cambios.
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

const PRACTICA = [
  ["P1", "Valeria Quiroga", "valeria.quiroga@example.com", "2615590011", "web", "Hola, soy Valeria. Quiero alquilar un departamento de 2 dormitorios en Godoy Cruz. Puedo pagar entre 300 y 350 lucas por mes. Estoy buscando activamente. Gracias."],
  ["P2", "", "", "2615590022", "whatsapp", "Buenas, soy Esteban. Vi la casa que publicaron en Maipú, cuánto sale? Solo quería saber."],
  ["P3", "Marina Ojeda", "marina.ojeda@example.com", "2615590033", "web", "Hola! Estoy viendo opciones para alquilar un departamento en Las Heras, pero lo necesito para este mes porque se me vence el contrato."],
  ["P4", "Ramiro Arce", "", "2615590044", "web", "Hola, info de terrenos. Pensamos construir el año que viene."],
  ["P5", "Valeria Quiroga", "", "0261 559-0011", "whatsapp", "Hola, les escribí por la web. Sigo buscando depto de 2 dormitorios para alquilar en Godoy Cruz, hasta 350 lucas."],
];
const CASOS = [
  ["L001", "Lucía López", "lucia.lopez5@example.com", "2615538210", "web", "Hola, soy Lucía. Estoy buscando un terreno para comprar en Dorrego. Mi presupuesto es de USD 30.000. Lo antes posible, por favor. Saludos."],
  ["L002", "Paula Pérez", "paula.perez47@example.com", "02615578077", "web", "Buenas tardes, soy Paula. Quiero alquilar un departamento de 3 ambientes en Chacras de Coria. Tengo 840 lucas por mes. Por ahora estoy viendo opciones. Muchas gracias."],
  ["L003", "Ezequiel Ponce", "ezequiel.ponce97@example.com", "02615596503", "web", "Buenas tardes, necesito alquilar un local chico. Mi presupuesto es de 500 mil pesos mensuales. Lo antes posible, por favor. Saludos."],
  ["L004", "Daniela Gómez", "daniela.gomez72@example.com", "261 556-5179", "web", "Buen día, quiero vender mi casa en la Quinta Sección. Solo quería saber qué hay."],
  ["L005", "Nicolás Herrera", "nicolas.herrera57@example.com", "02615567440", "web", "Buen día, soy Nicolás. Quiero alquilar un departamento de 3 ambientes en Godoy Cruz. Puedo pagar hasta $860.000 por mes. Solo quería saber qué hay. Gracias."],
  ["L006", "Facundo Díaz", "facundo.diaz16@example.com", "2615548493", "web", "Buenas tardes, busco un local chico para alquilar. Puedo pagar hasta $950.000 por mes. Estoy consultando precios. Quedo atento."],
  ["L007", "Hernán Castro", "hernan.castro43@example.com", "261 554-0065", "web", "Buenas, quería información sobre las propiedades que tienen. Quedo atento."],
  ["L008", "Juan Álvarez", "juan.alvarez14@example.com", "02615589689", "web", "Buen día, quería saber si tienen locales comerciales para alquilar. Por ahora estoy viendo opciones. Gracias."],
  ["L009", "Andrés Núñez", "", "2615566240", "whatsapp", "buenas, tienen locales p alquilar sobre calle aristides? algo chico p una cafeteria. estamos viendo opciones, consultando precios mas q nada"],
  ["L010", "Natalia Castro", "natalia.castro24@example.com", "02615590592", "web", "Buenas, quería saber si tienen casas de 3 dormitorios para alquilar. Por ahora estoy viendo opciones."],
  ["L011", "Ignacio Fernández", "ignacio.fernandez53@example.com", "2615522026", "web", "Hola! Quiero comprar una casa de 3 dormitorios en la Quinta Sección. Solo quería saber qué hay."],
  ["L012", "Natalia Álvarez", "natalia.alvarez70@example.com", "261 552-8020", "web", "Buenas tardes, soy Natalia. Busco un monoambiente para alquilar en la 5ta Sección. Mi presupuesto es de $680.000 mensuales. Solo por curiosidad."],
  ["L013", "Valentina Sosa", "valentina.sosa73@example.com", "02615570649", "web", "Buenas tardes, soy Valentina. Quiero comprar un monoambiente en Dorrego. Tengo hasta u$s 285000. Solo quería saber qué hay. Quedo atento."],
  ["L014", "Paula Giménez", "paula.gimenez13@example.com", "2615524884", "web", "Buenas tardes, soy Paula. Quiero comprar un terreno en Luján de Cuyo. Cuento con 90.000 dólares. Lo necesito urgente. Saludos."],
  ["L015", "Hernán Ortiz", "hernan.ortiz7@example.com", "2615526764", "web", "Buenas, me interesa el local de Chacras de Coria, ¿qué precio tiene? Gracias."],
  ["L016", "Hernán Álvarez", "", "2615521185", "whatsapp", "Buen día, quiero alquilar un local comercial. Mi presupuesto es de 650 mil pesos mensuales. Por ahora estoy viendo opciones. Saludos."],
  ["L017", "Paula Ponce", "paula.ponce89@example.com", "261 552-3258", "web", "Hola! Soy Paula. Busco un monoambiente para alquilar en Dorrego. Mi presupuesto es de 830 mil pesos mensuales. La idea es mudarnos en los próximos meses."],
  ["L018", "Micaela Torres", "", "2615548135", "whatsapp", "Buenas tardes, soy Micaela. Busco un departamento de 2 dormitorios para alquilar en Maipú. Tengo 310 lucas por mes. Necesito mudarme ya. Saludos."],
  ["L019", "Agustina Molina", "agustina.molina36@example.com", "02615529279", "web", "Buenas tardes, soy Agustina. Quiero comprar un lote para construir en Ciudad de Mendoza. Puedo invertir 40 mil dólares. Estamos buscando activamente. ¿Se puede coordinar una visita?"],
  ["L020", "Hernán Fernández", "", "2615563744", "whatsapp", "hola info"],
  ["L021", "Matías López", "matias.lopez89@example.com", "261 555-9451", "web", "Hola, me gustaría ver un depto en el centro. ¿Se puede coordinar una visita? Estoy buscando activamente. Saludos."],
  ["L022", "Rocío Ríos", "rocio.rios80@example.com", "02615531219", "web", "che una consulta, alquilan cocheras? x la zona de la quinta seccion. es para ya xq casi me roban el auto en la calle jaja"],
  ["L023", "Nicolás Martínez", "nicolas.martinez20@example.com", "02615573990", "web", "Buenas tardes, me interesa la cochera de la Quinta Sección, ¿qué precio tiene?"],
  ["L024", "Nicolás Ortiz", "", "2615557928", "whatsapp", "Hola! Quiero vender mi terreno en la Quinta Sección. Estoy buscando activamente. Saludos."],
  ["L025", "Ezequiel Medina", "ezequiel.medina7@example.com", "261 554-3581", "web", "Buenas tardes, me gustaría ver una casa en Maipú. ¿Se puede coordinar una visita? Estamos buscando activamente. Gracias."],
  ["L026", "Joaquín Herrera", "joaquin.herrera14@example.com", "2615532721", "web", "Hola, quería saber si tienen departamentos de 2 dormitorios para comprar. Solo por curiosidad. Muchas gracias."],
  ["L027", "Pablo Aguirre", "pablo.aguirre20@example.com", "2615570890", "web", "Buenas tardes, soy Pablo. Busco una casa con patio para alquilar en Dorrego. Puedo pagar hasta $750.000 por mes. Solo quería saber qué hay. Muchas gracias."],
  ["L028", "", "", "2615529928", "whatsapp", "hola soy Gonzalo, tengo un depto en las heras q quiero vender y con esa plata comprar una casa en maipu. el depto es de 2 dormitorios. me pueden tasar el depto primero? no tengo apuro, solo quería saber mas o menos cuanto vale"],
  ["L029", "", "", "2615540664", "whatsapp", "Hola! Quería saber si tienen casas con patio para comprar. Estoy consultando precios. Gracias."],
  ["L030", "Gonzalo Herrera", "", "2615551049", "whatsapp", "Buen día, soy Gonzalo. Busco una cochera para alquilar en Luján. Mi presupuesto es de 70 mil pesos mensuales. Solo quería saber qué hay. Gracias."],
  ["L031", "Ignacio Rodríguez", "ignacio.rodriguez56@example.com", "261 556-8516", "web", "Buen día, busco algo para comprar en el centro. Lo antes posible, por favor. Gracias."],
  ["L032", "Carolina López", "carolina.lopez32@example.com", "261 556-7693", "web", "Buenas tardes, quería información sobre las propiedades que tienen. Quedo atento."],
  ["L033", "Ezequiel Rodríguez", "ezequiel.rodriguez30@example.com", "02615549194", "web", "Hola, soy Ezequiel. Quiero comprar un terreno en Godoy Cruz. Tengo hasta u$s 40000. Estamos buscando activamente. Saludos."],
  ["L034", "Santiago Sosa", "santiago.sosa26@example.com", "261 555-3572", "web", "Hola! Estoy buscando un terreno para comprar en la Quinta Sección. Lo necesito urgente. Saludos."],
  ["L035", "", "", "2615588306", "whatsapp", "Buen día, soy Joaquín. Quiero comprar un lote para construir en Guaymallén. Puedo invertir 70 mil dólares. Estoy consultando precios. ¿Se puede coordinar una visita? Quedo atento."],
  ["L036", "", "", "2615529493", "whatsapp", "Buen día, soy Martín. Busco un local comercial para alquilar en Godoy Cruz. Tengo 750 lucas por mes. Solo por curiosidad. Muchas gracias."],
  ["L037", "Santiago Ortiz", "santiago.ortiz31@example.com", "2615517370", "web", "Buenas tardes, soy Santiago. Me interesa comprar un lote para construir en Capital. Tengo hasta u$s 25000. Estoy consultando precios. ¿Cuándo se podría ir a ver?"],
  ["L038", "", "", "2615573464", "whatsapp", "Hola, soy Federico. Estoy buscando un lote para construir para comprar en Dorrego. Tengo hasta u$s 40000. Estoy buscando activamente. Muchas gracias."],
  ["L039", "Micaela Gómez", "", "2615534650", "whatsapp", "Hola, quería saber si tienen lotes para comprar. Por ahora estoy viendo opciones. Saludos."],
  ["L040", "", "federico.alvarez86@example.com", "2615573464", "whatsapp", "Hola, soy Federico. Estoy buscando un lote para construir para comprar en Dorrego. Tengo hasta u$s 40000. Estoy buscando activamente. Muchas gracias."],
  ["L041", "Federico Ortiz", "federico.ortiz87@example.com", "2615517520", "web", "ola kiero comprar dpto en lujan o chacras, entre 70 y 90 mil dolares, lo antes posible pq me caso en marzo"],
  ["L042", "", "", "2615536915", "whatsapp", "Hola! Soy Hernán. ¿Me pueden pasar información de lo que tienen? Saludos."],
  ["L043", "Leandro Benítez", "leandro.benitez81@example.com", "261 557-6313", "web", "Buenas, quiero vender mi casa en Capital. Solo quería saber qué hay. Gracias."],
  ["L044", "Emiliano Videla", "emiliano.videla93@example.com", "261 555-4597", "web", "Hola! Busco un depto de 1 dormitorio para alquilar en Luján de Cuyo. Necesito mudarme ya."],
  ["L045", "Andrés Benítez", "andres.benitez63@example.com", "02615535310", "web", "soy de mza. Busco 2amb x el parque, max u$s 95k, compra. Cuando se puede ver?"],
  ["L046", "Belén Gómez", "belen.gomez33@example.com", "2615518692", "web", "Buen día, estoy buscando una casa de 2 dormitorios con cochera para comprar. Puedo invertir 215 mil dólares. La idea es mudarnos en los próximos meses. Quedo atento."],
  ["L047", "", "", "2615561440", "whatsapp", "busco depto p alquilar urgente!!!! 2 dorm, en ciudad o godoy cruz, hasta 600mil, tengo mascota, si no aceptan mascotas no me sirve. URGENTEEE"],
  ["L048", "Lucía Ruiz", "lucia.ruiz98@example.com", "02615580574", "web", "Hola, soy Lucía. Quiero comprar un lote para construir en Ciudad de Mendoza. Tengo hasta u$s 65000. Estoy consultando precios. Muchas gracias."],
  ["L049", "Facundo Luna", "facundo.luna35@example.com", "2615557864", "web", "Buenas tardes queria saber si tienen casas en godoi crus o x ahi, somos 4 y un perro asi q necesitamos patio. estamos viendo opciones todavia, no sabemos si comprar o alquilar, depende de los numeros"],
  ["L050", "Juan Luna", "juan.luna42@example.com", "02615588054", "web", "Buen día, soy Juan. Busco un local comercial para alquilar en Godoy Cruz. Puedo pagar hasta $1.200.000 por mes. Lo necesito urgente. Muchas gracias."],
  ["L051", "Sofía Romero", "sofia.romero5@example.com", "261 556-0702", "web", "Hola! Soy Sofía. Busco una cochera para alquilar en la Quinta Sección. Mi presupuesto es de 110 mil pesos mensuales. Lo antes posible, por favor. Gracias."],
  ["L052", "Pablo Aguirre", "pablo.aguirre20@example.com", "0261-5570890", "web", "Buenas tardes, soy Pablo. Busco una casa con patio para alquilar en Dorrego. Puedo pagar hasta $750.000 por mes. Solo quería saber qué hay. Muchas gracias."],
  ["L053", "", "", "2615566069", "whatsapp", "Buen día, busco una cochera para alquilar en Las Heras. Lo antes posible, por favor. Muchas gracias."],
  ["L054", "Santiago Ríos", "santiago.rios64@example.com", "02615544857", "web", "Hola! Quiero vender mi casa en Luján. Estoy consultando precios. Muchas gracias."],
  ["L055", "Santiago Ruiz", "santiago.ruiz14@example.com", "2615593860", "web", "Hola! Busco algo para comprar en Ciudad de Mendoza. Solo quería saber qué hay."],
  ["L056", "Camila Ríos", "camila.rios96@example.com", "2615550828", "web", "Hola! Necesitamos alquilar algo ya en Godoy Cruz mientras terminamos de vender nuestra casa, y despues la idea es comprar. Por ahora alquiler, hasta 700 mil pesos. 3 dormitorios."],
  ["L057", "Gonzalo Molina", "gonzalo.molina4@example.com", "02615550640", "web", "Buenas tardes, me interesa la cochera de Guaymallén, ¿qué precio tiene?"],
  ["L058", "Ezequiel Ortiz", "", "2615529442", "whatsapp", "Buenas tardes, me gustaría ver una casa en Guaymallén. ¿Cuándo se podría ir a ver? La idea es mudarnos en los próximos meses."],
  ["L059", "", "", "2615518895", "whatsapp", "Hola. Quiero vender mi casa en Maipú. Cuánto cobran de comisión? Es para este mes porque me voy del país."],
  ["L060", "Ignacio Álvarez", "ignacio.alvarez43@example.com", "02615585307", "web", "Hola! Soy Ignacio. Busco un departamento de 3 ambientes para alquilar en la 5ta Sección. Tengo 680 lucas por mes. Por ahora estoy viendo opciones. ¿Cuándo se podría ir a ver? Quedo atento."],
  ["L061", "", "", "2615584176", "whatsapp", "Buen día, me gustaría ver un local en la Quinta Sección. ¿Cuándo se podría ir a ver? Lo necesito urgente. Muchas gracias."],
  ["L062", "Rocío Morales", "rocio.morales10@example.com", "2615567989", "web", "Buen día. Mi marido y yo estamos pensando en mudarnos a Mendoza el año que viene por trabajo, venimos de Córdoba. No conocemos mucho las zonas, nos dijeron que Luján es lindo y tranquilo para chicos. Quisiéramos comprar una casa de 3 dormitorios, tenemos ahorrados unos 180.000 dólares más o menos. Estamos buscando activamente así que cualquier cosa que tengan nos sirve para ir viendo."],
  ["L063", "Carolina Díaz", "carolina.diaz92@example.com", "2615535257", "web", "nesecito alkilar un departamneto de 2 anbientes en guaymayen urgente, mi presupuesto es de 380 mil pesos maximo, porfa avisenme"],
  ["L064", "Daniela Pérez", "daniela.perez14@example.com", "261 554-6403", "web", "Buenas tardes, busco algo para alquilar en Guaymallén. Estamos buscando activamente. Gracias."],
  ["L065", "", "", "2615562750", "whatsapp", "Buen día, soy Natalia. Me interesa comprar un terreno en Dorrego. Lo necesito urgente."],
  ["L066", "Daniela López", "daniela.lopez65@example.com", "2615540747", "web", "Buenas, soy Daniela. Quiero comprar un monoambiente en Luján. Cuento con 250.000 dólares. Solo por curiosidad. Gracias."],
  ["L067", "", "", "2615560402", "whatsapp", "Buenas, ¿Qué propiedades tienen disponibles? Saludos."],
  ["L068", "Federico Fernández", "federico.fernandez5@example.com", "02615590234", "web", "Buenas, soy Federico. Busco un depto de 1 dormitorio para alquilar en Guaymallén. Mi presupuesto es de 870 mil pesos mensuales. La idea es mudarnos en los próximos meses. Quedo atento."],
  ["L069", "Romina Ruiz", "", "2615537095", "whatsapp", "Buenas, quiero vender mi departamento en Dorrego. Estoy buscando activamente. Quedo atento."],
  ["L070", "Agustina Silva", "agustina.silva54@example.com", "02615568463", "web", "Hola me interesa la propiedad codigo 1432 que vi en zonaprop, sigue disponible? q precio tiene"],
  ["L071", "", "", "2615560686", "whatsapp", "hola!! vi un cartel de uds en una casa en chacras, la de la esquina con el porton verde. cuanto sale? se puede ir a verla esta semana?"],
  ["L072", "", "", "2615529792", "whatsapp", "Buen día, soy Rocío. Busco una cochera para alquilar en Chacras. Tengo 110 lucas por mes. Estoy consultando precios. ¿Cuándo se podría ir a ver? Muchas gracias."],
  ["L073", "Daniela López", "daniela.lopez65@example.com", "2615540747", "web", "BUENAS SOY DANIELA!! QUIERO COMPRAR UN MONOAMBIENTE EN LUJÁN!! CUENTO CON 250.000 DÓLARES!! SOLO POR CURIOSIDAD!! GRACIAS!!"],
  ["L074", "", "", "2615581742", "whatsapp", "Hola, buenas noches!! Perdon la hora. Les queria preguntar xq estoy re perdida con esto, nunca alquile nada. Q papeles piden? garantia propietaria si o si? Busco algo en las heras para mi y mi hija"],
  ["L075", "Belén Morales", "belen.morales92@example.com", "02615581813", "web", "Buen día, soy Belén. Estoy buscando una casa con patio para comprar en Dorrego. Mi presupuesto es de USD 95.000. La idea es mudarnos en los próximos meses."],
  ["L076", "Rocío Fernández", "rocio.fernandez45@example.com", "2615558432", "web", "hola si mira te comento estoy buscando una casa para comprar en la zona de dorrego guaymallen algo de tres dormitorios con cochera tengo un presupuesto de ciento veinte mil dolares y la idea es en los proximos meses ya mudarnos bueno espero respuesta gracias"],
  ["L077", "Romina Videla", "romina.videla31@example.com", "261 557-9037", "web", "Buen día, me interesa el terreno de Chacras de Coria, ¿qué precio tiene? Muchas gracias."],
  ["L078", "Ignacio Ríos", "ignacio.rios2@example.com", "261 557-5228", "web", "Buenas, soy Ignacio. Quiero alquilar una cochera en Maipú. Mi presupuesto es de 120 mil pesos mensuales. Estoy consultando precios. Muchas gracias."],
  ["L079", "Laura Díaz", "laura.diaz64@example.com", "02615516367", "web", "Buenas, busco algo para alquilar en Maipú. Lo necesito urgente. Gracias."],
  ["L080", "Ignacio Aguirre", "", "2615546771", "whatsapp", "holaaa buenas!! como andan? les escribo xq una amiga me paso el contacto, ella alquilo con uds hace un tiempo. estoy buscando algo chiquito tipo monoambiente o 1 dormi x la zona del centro, cerca de la peatonal si se puede jaja. no tengo auto asi q tiene q ser cerca de todo. lo necesito ya xq me tengo q ir del depto donde estoy a fin de mes. tengo como 450 lucas x mes"],
  ["L081", "Julieta Sosa", "julieta.sosa44@example.com", "2615513259", "web", "Buen día, soy Julieta. Quiero alquilar un local chico en Chacras de Coria. Tengo 750 lucas por mes. Estoy consultando precios. Muchas gracias."],
  ["L082", "", "", "2615560686", "whatsapp", "Hola de nuevo. Les vuelvo a escribir: quería consultar por una propiedad por la zona de Chacras de Coria. ¿Tienen algo?"],
  ["L083", "Hernán Herrera", "hernan.herrera13@example.com", "2615537831", "web", "busco terreno para construir, puede ser en maipu o en lujan, lo q sea mas barato. tengo 40 mil verdes. estoy viendo opciones"],
  ["L084", "Lucía Morales", "lucia.morales67@example.com", "261 552-9858", "web", "Buenas, soy Lucía. Me interesa comprar una casa con patio en Luján. Tengo hasta u$s 330000. Solo quería saber qué hay."],
  ["L085", "Hernán Videla", "", "2615570895", "whatsapp", "Buen día, busco algo para comprar en el centro. Por ahora estoy viendo opciones. Quedo atento."],
  ["L086", "Martín Herrera", "martin.herrera90@example.com", "2615572284", "web", "Hola, me gustaría ver un terreno en Guaymallén. ¿Cuándo se podría ir a ver? Estoy buscando activamente. Gracias."],
  ["L087", "", "", "2615584195", "whatsapp", "Buenas, soy Ignacio. Me interesa la cochera de la Quinta Sección, ¿qué precio tiene? Gracias."],
  ["L088", "", "", "2615544524", "whatsapp", "Hi! Busco un loft o studio para rentar en Godoy Cruz, short term, unos 6 meses. Budget 500k ARS. Lo antes posible pls"],
  ["L089", "Nicolás Giménez", "nicolas.gimenez88@example.com", "261 555-1225", "web", "Hola, soy Nicolás. Me interesa comprar un monoambiente en Guaymallén. Puedo invertir 155 mil dólares. Necesito mudarme ya. Quedo atento."],
  ["L090", "", "", "2615557036", "whatsapp", "info dptos 1 dorm centro"],
  ["L091", "Joaquín Díaz", "joaquin.diaz26@example.com", "261 555-0673", "web", "Hola, soy Joaquín. Me interesa comprar una casa de 2 dormitorios con cochera en Chacras de Coria. Cuento con 130.000 dólares. Necesito mudarme ya. ¿Se puede coordinar una visita? Gracias."],
  ["L092", "Camila Morales", "camila.morales58@example.com", "2615592685", "web", "Buenas tardes, soy Camila. Busco un local chico para alquilar en Maipú. Puedo pagar hasta $1.000.000 por mes. Estoy buscando activamente. Muchas gracias."],
  ["L093", "Santiago Ruiz", "santiago.ruiz14@example.com", "2615593860", "web", "Hola de nuevo. Les vuelvo a escribir: quería consultar por una propiedad por la zona de Ciudad de Mendoza. ¿Tienen algo?"],
  ["L094", "Daniela Díaz", "daniela.diaz48@example.com", "2615539393", "web", "Buen día, ¿Me pueden pasar información de lo que tienen? Saludos."],
  ["L095", "Martín Acosta", "", "2615569699", "whatsapp", "Buenas tardes, me interesa comprar un terreno. Mi presupuesto es de USD 80.000. Estamos buscando activamente."],
  ["L096", "Martín Acosta", "martin.acosta69@example.com", "2615569699", "web", "Buenas tardes, me interesa comprar un terreno. Mi presupuesto es de USD 80.000. Estamos buscando activamente."],
  ["L097", "Camila Morales", "camila.morales58@example.com", "2615592685", "web", "Buenas tardes, soy Camila. Busco un local chico para alquilar en Maipu. Puedo pagar hasta $1.000.000 por mes. Estoy buscando activamente. Muchas gracias."],
  ["L098", "Rocío Fernández", "rocio.fernandez45@example.com", "2615558432", "web", "Hola, les escribí hace un rato por la casa. ¿Me pueden responder?"],
  ["L099", "Joaquín Díaz", "joaquin.diaz26@example.com", "+54 9 261 555-0673", "web", "Hola, soy Joaquín. Me interesa comprar una casa de 2 dormitorios con cochera en Chacras de Coria. Cuento con 130.000 dólares. Necesito mudarme ya. ¿Se puede coordinar una visita? Gracias."],
  ["L100", "", "", "2615529792", "whatsapp", "Buen día, soy Rocío. Busco una cochera para alquilar en Chacras. Tengo 110 lucas por mes. Estoy consultando precios. ¿Cuándo se podría ir a ver? Muchas gracias."],
];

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

// Proyecto independiente (no está dentro de la planilla): se abre la planilla por su ID y el control de
// cada edición corre con un disparador instalable que crea configurar(). Así funciona igual que un script
// pegado con Extensiones → Apps Script.
// Si el script se pega con Extensiones → Apps Script, usa la planilla donde está pegado y ID_PLANILLA
// queda vacío. Solo en un proyecto independiente hay que poner acá el ID de la planilla nueva.
const ID_PLANILLA = '';
function libro() {
  return ID_PLANILLA ? SpreadsheetApp.openById(ID_PLANILLA) : SpreadsheetApp.getActiveSpreadsheet();
}

function configurar() {
  const ss = libro();
  if (ss.getSheetByName('Casos')) throw new Error('La planilla ya está configurada.');
  ss.setSpreadsheetLocale('es_AR');
  ss.setSpreadsheetTimeZone('America/Argentina/Mendoza');
  const inicial = ss.getSheets();
  crearHoja(ss, 'Práctica', PRACTICA);
  crearHoja(ss, 'Casos', CASOS);
  inicial.forEach(h => ss.deleteSheet(h));
  ss.setActiveSheet(ss.getSheetByName('Práctica'));
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('alEditar').forSpreadsheet(ss).onEdit().create();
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

function alEditar(e) {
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
    libro().toast('Primero terminá el caso anterior: le falta la prioridad.');
    return;
  }
  const oculta = h.getParent().getSheetByName(OCULTA[h.getName()]);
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
    libro().toast('Marcá "Abrir" antes de completar el caso.');
    return;
  }
  const ahora = new Date();
  t1.setValue(ahora);
  h.getRange(fila, col('t_A_seg')).setValue(Math.round((ahora - t0) / 1000));
}
