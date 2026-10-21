#!/usr/bin/env python3
"""Genera el corpus sintético del experimento (Cap. 3, sección 3.3) y su ground truth.

Cada caso se arma a partir de datos conocidos (operación, tipo de propiedad, zona, presupuesto,
frase de urgencia, pedido de precio o de visita); el ground truth se deriva de esos datos con las
reglas de la rúbrica (docs/rubrica_anexo_B.md), no se escribe a mano. Los 20 casos ambiguos son
textos redactados a mano con sus datos declarados al lado. La misma semilla produce siempre los
mismos archivos.

Composición: 30 completos, 40 parciales, 20 ambiguos y 10 duplicados (reenvíos de un caso
original por el mismo contacto: 7 con cambios de formato y 3 con el texto reformulado).
Los casos se escriben en el orden de presentación (aleatorio con semilla, cada duplicado después de
su original; Cap. 3, 3.7), que es el orden en que los envía run_experiment.py y en que los procesa
el evaluador del Escenario A. Los id (L001…L100) no revelan la categoría.

Salidas (en --salida, por defecto corpus/):
  corpus.csv                 id, categoria, nombre, email, telefono, mensaje, canal,
                             grupo_duplicado, variacion_duplicado. Entrada de run_experiment.py.
                             NO se entrega al evaluador del Escenario A.
  ground_truth.csv           id, nombre, zona, tipo_operacion, presupuesto, urgencia, intencion,
                             completitud, prioridad, tipo_propiedad, nota (solo no duplicados).
                             Formato de consolidar_planilla.py.
  escenario_A_plantilla.csv  Los 100 casos, sin categoría ni ground truth, con las columnas que
                             completa el evaluador manual (Cap. 3, 3.8).
  anotacion_externa.csv      Submuestra aleatoria de 30 casos no duplicados para el anotador
                             externo (Cap. 3, 3.5).
  huellas.txt                SHA-256 de cada archivo, para el congelamiento (Cap. 3, 3.7).

Urgencia e intención quedan propuestas por la rúbrica: el equipo las revisa por consenso antes del
congelamiento (Cap. 3, 3.5). Si se corrige un valor, se corrige el dato del caso en este script y se
vuelve a generar, para que corpus, ground truth y huellas sigan siendo consistentes.

Uso:  python scripts/generar_corpus.py [--seed 20260927] [--salida corpus]
Solo biblioteca estándar.
"""
import argparse, csv, hashlib, math, os, random, re, sys, unicodedata

NIVELES = (0.1, 0.4, 0.7, 1.0)

# --------------------------------------------------------------------------- datos de base
# Zona: (nombre canónico, alternativas aceptadas en el ground truth, formas de escribirla en el mensaje)
ZONAS = {
    'ciudad':    ('Ciudad de Mendoza', ['Ciudad', 'Centro', 'Capital'], ['Ciudad de Mendoza', 'el centro', 'Capital']),
    'godoy':     ('Godoy Cruz', [], ['Godoy Cruz']),
    'guaymallen': ('Guaymallén', [], ['Guaymallén']),
    'lasheras':  ('Las Heras', [], ['Las Heras']),
    'maipu':     ('Maipú', [], ['Maipú']),
    'lujan':     ('Luján de Cuyo', ['Luján'], ['Luján de Cuyo', 'Luján']),
    'chacras':   ('Chacras de Coria', ['Chacras'], ['Chacras de Coria', 'Chacras']),
    'quinta':    ('Quinta Sección', ['5ta Sección'], ['la Quinta Sección', 'la 5ta Sección']),
    'dorrego':   ('Dorrego', [], ['Dorrego']),
}

TIPOS = {
    'departamento': ['un departamento de 2 dormitorios', 'un depto de 1 dormitorio', 'un departamento de 3 ambientes',
                     'un monoambiente'],
    'casa':         ['una casa de 3 dormitorios', 'una casa con patio', 'una casa de 2 dormitorios con cochera'],
    'terreno':      ['un terreno', 'un lote para construir'],
    'local':        ['un local comercial', 'un local chico'],
    'cochera':      ['una cochera'],
}
TIPOS_POR_OP = {'compra': ['departamento', 'casa', 'terreno'],
                'alquiler': ['departamento', 'casa', 'local', 'cochera']}
PLURAL = {'departamento': ['departamentos de 2 dormitorios', 'deptos de 1 dormitorio'],
          'casa': ['casas con patio', 'casas de 3 dormitorios'], 'terreno': ['terrenos', 'lotes'],
          'local': ['locales comerciales'], 'cochera': ['cocheras']}
SUSTANTIVO = {'departamento': 'el departamento', 'casa': 'la casa', 'terreno': 'el terreno',
              'local': 'el local', 'cochera': 'la cochera'}

FRASE_OP = {
    'compra':   ['quiero comprar {t}', 'estoy buscando {t} para comprar', 'me interesa comprar {t}'],
    'alquiler': ['busco {t} para alquilar', 'necesito alquilar {t}', 'quiero alquilar {t}'],
}

# Frases de urgencia: las mismas expresiones que la guía de clasificación del prompt de WF-2.
URGENCIA = {
    1.0: ['Lo necesito urgente.', 'Es para esta semana.', 'Lo antes posible, por favor.', 'Necesito mudarme ya.'],
    0.7: ['La idea es mudarnos en los próximos meses.', 'Estoy buscando activamente.',
          'Estamos buscando activamente.'],
    0.4: ['Por ahora estoy viendo opciones.', 'Estoy consultando precios.'],
    0.1: ['Solo por curiosidad.', 'Solo quería saber qué hay.'],
}

SALUDOS = ['Hola,', 'Buenas tardes,', 'Buen día,', 'Hola!', 'Buenas,']
CIERRES = ['Gracias.', 'Quedo atento.', 'Saludos.', 'Muchas gracias.', '']
VISITA = ['¿Se puede coordinar una visita?', '¿Cuándo se podría ir a ver?']

NOMBRES = ['Laura', 'Martín', 'Sofía', 'Diego', 'Valentina', 'Juan', 'Camila', 'Federico', 'Lucía', 'Pablo',
           'Florencia', 'Nicolás', 'Agustina', 'Matías', 'Carolina', 'Gonzalo', 'Paula', 'Facundo', 'Micaela',
           'Ignacio', 'Julieta', 'Tomás', 'Rocío', 'Santiago', 'Belén', 'Emiliano', 'Natalia', 'Joaquín',
           'Daniela', 'Hernán', 'Milagros', 'Andrés', 'Antonella', 'Ezequiel', 'Romina', 'Leandro']
APELLIDOS = ['Gómez', 'Fernández', 'Rodríguez', 'López', 'Martínez', 'Pérez', 'Sosa', 'Díaz', 'Álvarez',
             'Romero', 'Torres', 'Ruiz', 'Benítez', 'Acosta', 'Medina', 'Herrera', 'Aguirre', 'Giménez',
             'Molina', 'Castro', 'Ortiz', 'Silva', 'Núñez', 'Luna', 'Ríos', 'Videla', 'Ponce', 'Morales']

# Casos ambiguos o desestructurados (20), redactados a mano. {pila}: nombre de pila del contacto.
# Los datos declarados son los que se derivan al ground truth con la rúbrica; "nota" explica las
# decisiones que no son evidentes y es lo primero que el equipo revisa por consenso.
AMBIGUOS = [
    dict(texto='holaaa buenas!! como andan? les escribo xq una amiga me paso el contacto, ella alquilo con uds hace un '
               'tiempo. estoy buscando algo chiquito tipo monoambiente o 1 dormi x la zona del centro, cerca de la '
               'peatonal si se puede jaja. no tengo auto asi q tiene q ser cerca de todo. lo necesito ya xq me tengo q '
               'ir del depto donde estoy a fin de mes. tengo como 450 lucas x mes',
         op='alquiler', tipo='departamento', zona='ciudad', pres=('ARS', 450000), urg=1.0),
    dict(texto='Buenas tardes queria saber si tienen casas en godoi crus o x ahi, somos 4 y un perro asi q necesitamos '
               'patio. estamos viendo opciones todavia, no sabemos si comprar o alquilar, depende de los numeros',
         op='', tipo='casa', zona='godoy', urg=0.4,
         nota='Duda entre compra y alquiler: no se registra operación. Zona escrita con errores.'),
    dict(texto='hola soy {pila}, tengo un depto en las heras q quiero vender y con esa plata comprar una casa en maipu. '
               'el depto es de 2 dormitorios. me pueden tasar el depto primero? no tengo apuro, solo quería saber mas '
               'o menos cuanto vale',
         op='venta', tipo='departamento', zona='lasheras', urg=0.1, precio=True, nombre_en_texto=True,
         nota='Consulta combinada: se registra lo que pide resolver primero (tasar y vender el depto de Las Heras). '
              '"Cuánto vale" cuenta como pedido de precio.'),
    dict(texto='nesecito alkilar un departamneto de 2 anbientes en guaymayen urgente, mi presupuesto es de 380 mil '
               'pesos maximo, porfa avisenme',
         op='alquiler', tipo='departamento', zona='guaymallen', pres=('ARS', 380000), urg=1.0,
         nota='Errores ortográficos severos en operación, tipo y zona.'),
    dict(texto='hola!! vi un cartel de uds en una casa en chacras, la de la esquina con el porton verde. cuanto sale? '
               'se puede ir a verla esta semana?',
         op='', tipo='casa', zona='chacras', urg=1.0, precio=True, visita=True,
         nota='El cartel no dice si es venta o alquiler: sin operación.'),
    dict(texto='Buen día. Mi marido y yo estamos pensando en mudarnos a Mendoza el año que viene por trabajo, venimos de '
               'Córdoba. No conocemos mucho las zonas, nos dijeron que Luján es lindo y tranquilo para chicos. '
               'Quisiéramos comprar una casa de 3 dormitorios, tenemos ahorrados unos 180.000 dólares más o menos. '
               'Estamos buscando activamente así que cualquier cosa que tengan nos sirve para ir viendo.',
         op='compra', tipo='casa', zona='lujan', pres=('USD', 180000), urg=0.7,
         nota='"El año que viene" y "buscando activamente": se aplica la frase de la guía (0,7).'),
    dict(texto='info dptos 1 dorm centro',
         op='', tipo='departamento', zona='ciudad', urg=0.1, nota='Mensaje telegráfico, sin operación.'),
    dict(texto='che una consulta, alquilan cocheras? x la zona de la quinta seccion. es para ya xq casi me roban el auto '
               'en la calle jaja',
         op='alquiler', tipo='cochera', zona='quinta', urg=1.0),
    dict(texto='Hi! Busco un loft o studio para rentar en Godoy Cruz, short term, unos 6 meses. Budget 500k ARS. '
               'Lo antes posible pls',
         op='alquiler', tipo='departamento', zona='godoy', pres=('ARS', 500000), urg=1.0,
         nota='Mezcla de inglés y español; "rentar" = alquiler.'),
    dict(texto='busco terreno para construir, puede ser en maipu o en lujan, lo q sea mas barato. tengo 40 mil verdes. '
               'estoy viendo opciones',
         op='compra', tipo='terreno', zona=('maipu', 'lujan'), pres=('USD', 40000), urg=0.4,
         nota='Dos zonas: vale cualquiera. Compra implícita (terreno para construir con presupuesto propio).'),
    dict(texto='Hola, buenas noches!! Perdon la hora. Les queria preguntar xq estoy re perdida con esto, nunca alquile '
               'nada. Q papeles piden? garantia propietaria si o si? Busco algo en las heras para mi y mi hija',
         op='alquiler', tipo='', zona='lasheras', urg=0.1,
         nota='Pregunta por requisitos; no indica tipo de propiedad.'),
    dict(texto='Hola me interesa la propiedad codigo 1432 que vi en zonaprop, sigue disponible? q precio tiene',
         op='', tipo='', zona='', urg=0.1, precio=True,
         nota='Referencia a un aviso externo sin ningún dato de la propiedad.'),
    dict(texto='busco depto p alquilar urgente!!!! 2 dorm, en ciudad o godoy cruz, hasta 600mil, tengo mascota, si no '
               'aceptan mascotas no me sirve. URGENTEEE',
         op='alquiler', tipo='departamento', zona=('ciudad', 'godoy'), pres=('ARS', 600000), urg=1.0,
         nota='Dos zonas: vale cualquiera. Presupuesto sin moneda en alquiler: pesos.'),
    dict(texto='hola si mira te comento estoy buscando una casa para comprar en la zona de dorrego guaymallen algo de '
               'tres dormitorios con cochera tengo un presupuesto de ciento veinte mil dolares y la idea es en los '
               'proximos meses ya mudarnos bueno espero respuesta gracias',
         op='compra', tipo='casa', zona=('dorrego', 'guaymallen'), pres=('USD', 120000), urg=1.0,
         nota='Estilo de audio transcripto, sin puntuación; monto escrito en palabras. "En los próximos meses" (0,7) '
              'y "ya" (1,0) figuran en la guía: gana la de mayor nivel.'),
    dict(texto='Hola. Quiero vender mi casa en Maipú. Cuánto cobran de comisión? Es para este mes porque me voy del país.',
         op='venta', tipo='casa', zona='maipu', urg=1.0,
         nota='"Para este mes" está en la rúbrica pero no en la guía del prompt de WF-2: 1,0. Preguntar la comisión no es pedir el precio de una propiedad.'),
    dict(texto='soy de mza. Busco 2amb x el parque, max u$s 95k, compra. Cuando se puede ver?',
         op='compra', tipo='departamento', zona='ciudad', pres=('USD', 95000), urg=0.1, visita=True,
         zona_extra=['Parque'],
         nota='"El parque" = Parque General San Martín (Ciudad). Abreviaturas.'),
    dict(texto='hola info',
         op='', tipo='', zona='', urg=0.1, nota='Sin ningún dato.'),
    dict(texto='Hola! Necesitamos alquilar algo ya en Godoy Cruz mientras terminamos de vender nuestra casa, y despues '
               'la idea es comprar. Por ahora alquiler, hasta 700 mil pesos. 3 dormitorios.',
         op='alquiler', tipo='', zona='godoy', pres=('ARS', 700000), urg=1.0,
         nota='Consulta combinada: se registra el alquiler, que es lo que pide ahora. "3 dormitorios" no define el tipo.'),
    dict(texto='buenas, tienen locales p alquilar sobre calle aristides? algo chico p una cafeteria. estamos viendo '
               'opciones, consultando precios mas q nada',
         op='alquiler', tipo='local', zona='quinta', urg=0.4, zona_extra=['Arístides'],
         nota='Calle Arístides Villanueva (Quinta Sección). "Consultando precios" es una expresión de urgencia, '
              'no una pregunta por el precio de una propiedad: intención 0,7.'),
    dict(texto='ola kiero comprar dpto en lujan o chacras, entre 70 y 90 mil dolares, lo antes posible pq me caso en marzo',
         op='compra', tipo='departamento', zona=('lujan', 'chacras'), pres=('USD', 90000), urg=1.0,
         nota='Rango de presupuesto: se registra el tope (90.000). Dos zonas: vale cualquiera.'),
]

# Variaciones de los duplicados: las 7 primeras cambian solo el formato; las 3 últimas reformulan el texto.
VARIACIONES = ['reenvio_identico', 'telefono_con_prefijo', 'telefono_con_cero', 'mayusculas_y_puntuacion',
               'sin_tildes', 'agrega_email', 'otro_canal',
               'reformulado', 'reformulado', 'reformulado_breve']


# --------------------------------------------------------------------------- reglas (rúbrica)
def intencion(c):
    """Rúbrica de intención (Anexo B), en orden: la primera condición que se cumple."""
    if c.get('pres') or c.get('precio') or c.get('visita'):
        return 1.0
    if c.get('tipo') and c.get('zona'):
        return 0.7
    if c.get('tipo') or c.get('zona') or c.get('op'):
        return 0.4
    return 0.1


def redondear2(x):
    """Como Math.round(x * 100) / 100 de JavaScript (WF-2), no como round() de Python."""
    return math.floor(x * 100 + 0.5) / 100


def prioridad(score):
    return 'alta' if score >= 0.70 else ('media' if score >= 0.40 else 'baja')


def zona_gt(z, extra=()):
    claves = z if isinstance(z, tuple) else ((z,) if z else ())
    nombres = []
    for k in claves:
        canon, alts, _ = ZONAS[k]
        nombres += [canon] + alts
    return '|'.join(nombres + list(extra))


def miles(n):
    return f'{n:,}'.replace(',', '.')


# --------------------------------------------------------------------------- generación
class Generador:
    def __init__(self, seed):
        self.r = random.Random(seed)
        self.telefonos = set()
        self.personas = set()

    def persona(self, canal):
        while True:
            nombre, apellido = self.r.choice(NOMBRES), self.r.choice(APELLIDOS)
            if (nombre, apellido) not in self.personas:
                self.personas.add((nombre, apellido)); break
        while True:  # teléfonos ficticios de Mendoza, únicos por contacto
            tel = f'26155{self.r.randrange(10000, 99999)}'
            if tel not in self.telefonos:
                self.telefonos.add(tel); break
        usuario = unicodedata.normalize('NFD', f'{nombre}.{apellido}'.lower())
        usuario = ''.join(ch for ch in usuario if unicodedata.category(ch) != 'Mn')
        p = {'pila': nombre, 'completo': f'{nombre} {apellido}', 'telefono': tel,
             'email': f'{usuario}{self.r.randrange(1, 99)}@example.com', 'canal': canal}
        # Formulario web: nombre, teléfono y email obligatorios (lead-flow-pro).
        # WhatsApp: siempre el teléfono; el nombre del perfil, en la mitad de los casos.
        p['form'] = ({'nombre': p['completo'], 'telefono': self.formato_tel(tel), 'email': p['email']}
                     if canal == 'web' else
                     {'nombre': p['completo'] if self.r.random() < 0.5 else '', 'telefono': tel, 'email': ''})
        return p

    def formato_tel(self, tel):
        return self.r.choice([tel, f'{tel[:3]} {tel[3:6]}-{tel[6:]}', f'0{tel}'])

    def presupuesto(self, op, tipo):
        if op == 'compra':
            m = self.r.randrange(40, 351, 5) * 1000 if tipo != 'terreno' else self.r.randrange(25, 91, 5) * 1000
            frases = [f'Mi presupuesto es de USD {miles(m)}.', f'Tengo hasta u$s {m}.',
                      f'Puedo invertir {m // 1000} mil dólares.', f'Cuento con {miles(m)} dólares.']
            return ('USD', m), self.r.choice(frases)
        if tipo == 'cochera':
            m = self.r.randrange(60, 131, 10) * 1000
        elif tipo in ('casa', 'local'):
            m = self.r.randrange(500, 1301, 50) * 1000
        else:
            m = self.r.randrange(300, 901, 10) * 1000
        frases = [f'Puedo pagar hasta ${miles(m)} por mes.', f'Mi presupuesto es de ${miles(m)} mensuales.']
        if m < 1000000:
            frases += [f'Mi presupuesto es de {m // 1000} mil pesos mensuales.', f'Tengo {m // 1000} lucas por mes.']
        return ('ARS', m), self.r.choice(frases)

    def frase_operacion(self, op, tipo, urg):
        # "Necesito…" contradice una urgencia baja
        frases = [f for f in FRASE_OP[op] if urg >= 0.7 or not f.startswith('necesito')]
        f = self.r.choice(frases).format(t=self.r.choice(TIPOS[tipo]))
        return f[0].upper() + f[1:]

    def frase_urgencia(self, nivel, tipo):
        # "Mudarse" no tiene sentido para un local, una cochera o un terreno
        frases = [f for f in URGENCIA[nivel] if tipo in ('departamento', 'casa') or 'mud' not in f]
        return self.r.choice(frases)

    def zona_texto(self, k):
        return self.r.choice(ZONAS[k][2])

    def armar(self, partes, p, nombre_en_texto):
        saludo = self.r.choice(SALUDOS)
        coma = saludo.endswith(',')
        if nombre_en_texto:
            saludo += f' {"soy" if coma else "Soy"} {p["pila"]}.'
            coma = False
        if coma:   # "Hola, busco…": después de la coma sigue en minúscula
            partes = [partes[0][0].lower() + partes[0][1:]] + partes[1:]
        return ' '.join(x for x in [saludo] + partes + [self.r.choice(CIERRES)] if x)

    # --- categorías
    def completo(self, i):
        canal = 'whatsapp' if i % 5 == 0 else 'web'
        p = self.persona(canal)
        op = self.r.choice(['compra', 'alquiler'])
        tipo = self.r.choice(TIPOS_POR_OP[op])
        zona = self.r.choice(list(ZONAS))
        pres, frase_pres = self.presupuesto(op, tipo)
        urg = NIVELES[i % 4]                                # niveles de urgencia balanceados
        c = dict(op=op, tipo=tipo, zona=zona, pres=pres, urg=urg, visita=urg > 0.1 and self.r.random() < 0.3,
                 nombre_en_texto=True)
        frase = self.frase_operacion(op, tipo, urg)
        partes = [f'{frase} en {self.zona_texto(zona)}.', frase_pres,
                  self.frase_urgencia(urg, tipo)]
        if c['visita']:
            partes.append(self.r.choice(VISITA))
        c['texto'] = self.armar(partes, p, True)
        return p, c

    def parcial(self, i):
        canal = 'whatsapp' if i % 3 == 0 else 'web'
        p = self.persona(canal)
        nombre_en_texto = canal == 'whatsapp' and not p['form']['nombre'] and self.r.random() < 0.5
        patron = i % 8
        op = self.r.choice(['compra', 'alquiler'])
        tipo = self.r.choice(TIPOS_POR_OP[op])
        zona = self.r.choice(list(ZONAS))
        urg = self.r.choice(NIVELES)
        frase_op = self.frase_operacion(op, tipo, urg)
        frase_urg = self.frase_urgencia(urg, tipo)
        if patron == 0:      # sin presupuesto
            c = dict(op=op, tipo=tipo, zona=zona, urg=urg)
            partes = [f'{frase_op} en {self.zona_texto(zona)}.', frase_urg]
        elif patron == 1:    # sin zona
            pres, fp = self.presupuesto(op, tipo)
            c = dict(op=op, tipo=tipo, zona='', pres=pres, urg=urg)
            partes = [f'{frase_op}.', fp, frase_urg]
        elif patron == 2:    # pregunta el precio de una propiedad puntual; sin operación ni urgencia
            c = dict(op='', tipo=tipo, zona=zona, urg=0.1, precio=True)
            partes = [f'Me interesa {SUSTANTIVO[tipo]} de {self.zona_texto(zona)}, ¿qué precio tiene?']
        elif patron == 3:    # consulta general: pregunta qué hay disponible, sin ningún dato de interés
            c = dict(op='', tipo='', zona='', urg=0.1)
            partes = [self.r.choice(['¿Qué propiedades tienen disponibles?', 'Quería información sobre las propiedades '
                                     'que tienen.', '¿Me pueden pasar información de lo que tienen?'])]
        elif patron == 4:    # solo operación y tipo; urgencia baja
            urg = self.r.choice([0.1, 0.4])
            c = dict(op=op, tipo=tipo, zona='', urg=urg)
            partes = [f'Quería saber si tienen {self.r.choice(PLURAL[tipo])} para '
                      f'{"comprar" if op == "compra" else "alquilar"}.', self.frase_urgencia(urg, tipo)]
        elif patron == 5:    # solo operación y zona
            c = dict(op=op, tipo='', zona=zona, urg=urg)
            partes = [f'Busco algo para {"comprar" if op == "compra" else "alquilar"} en {self.zona_texto(zona)}.',
                      frase_urg]
        elif patron == 6:    # pide visita; sin operación ni presupuesto
            urg = self.r.choice([0.4, 0.7, 1.0])   # pedir una visita "por curiosidad" no es verosímil
            frase_urg = self.frase_urgencia(urg, tipo)
            c = dict(op='', tipo=tipo, zona=zona, urg=urg, visita=True)
            partes = [f'Me gustaría ver {self.r.choice(TIPOS[tipo]).split(" ", 1)[0]} '
                      f'{tipo if tipo != "departamento" else "depto"} en {self.zona_texto(zona)}.',
                      self.r.choice(VISITA), frase_urg]
        else:                # quiere vender
            tipo = self.r.choice(['departamento', 'casa', 'terreno'])
            c = dict(op='venta', tipo=tipo, zona=zona, urg=urg)
            partes = [f'Quiero vender mi {tipo} en {self.zona_texto(zona)}.', self.frase_urgencia(urg, tipo)]
        c['nombre_en_texto'] = nombre_en_texto
        c['texto'] = self.armar(partes, p, nombre_en_texto)
        return p, c

    def ambiguo(self, i):
        datos = dict(AMBIGUOS[i])
        canal = 'whatsapp' if i % 2 == 0 else 'web'
        p = self.persona(canal)
        if datos.get('nombre_en_texto') and canal == 'whatsapp':
            p['form']['nombre'] = ''
        datos.setdefault('nombre_en_texto', False)
        datos['texto'] = datos['texto'].format(pila=p['pila'])
        return p, datos

    def duplicado(self, original, variacion):
        p, c = original
        form = dict(p['form'])
        canal = p['canal']
        texto = c['texto']
        if variacion == 'telefono_con_prefijo':
            t = p['telefono']; form['telefono'] = f'+54 9 {t[:3]} {t[3:6]}-{t[6:]}'
        elif variacion == 'telefono_con_cero':
            form['telefono'] = f'0{p["telefono"][:3]}-{p["telefono"][3:]}'
        elif variacion == 'mayusculas_y_puntuacion':
            texto = re.sub(r'\.(\s|$)', r'!!\1', texto.upper().replace(',', ''))
        elif variacion == 'sin_tildes':
            texto = ''.join(ch for ch in unicodedata.normalize('NFD', texto) if unicodedata.category(ch) != 'Mn')
        elif variacion == 'agrega_email':
            form['email'] = p['email']
        elif variacion == 'otro_canal':
            canal = 'whatsapp' if canal == 'web' else 'web'
            if canal == 'web':
                form.update(nombre=p['completo'], email=p['email'])
        elif variacion.startswith('reformulado'):
            texto = self.reformular(c, p, breve=variacion.endswith('breve'))
        return form, canal, texto

    def reformular(self, c, p, breve):
        if breve:
            zona = f' en {ZONAS[c["zona"]][0]}' if isinstance(c['zona'], str) and c['zona'] else ''
            return f'Hola, les escribí hace un rato por {SUSTANTIVO.get(c["tipo"], "una propiedad")}{zona}. ¿Me pueden responder?'
        if c.get('op') in FRASE_OP and c.get('tipo'):
            pedido = self.r.choice(FRASE_OP[c['op']]).format(t=self.r.choice(TIPOS[c['tipo']]))
        else:
            pedido = 'quería consultar por una propiedad'
        if isinstance(c.get('zona'), str) and c['zona']:
            pedido += f' por la zona de {ZONAS[c["zona"]][0]}'
        partes = [f'Les vuelvo a escribir: {pedido}.']
        if c.get('pres'):
            mon, m = c['pres']
            partes.append(f'El presupuesto sigue siendo {"USD" if mon == "USD" else "$"} {miles(m)}.')
        partes.append('¿Tienen algo?')
        return 'Hola de nuevo. ' + ' '.join(partes)


def fila_gt(id_, p, c):
    form = p['form']
    nombre = form['nombre'] or (p['pila'] if c.get('nombre_en_texto') else '')
    presentes = [bool(nombre), bool(form['telefono']), bool(form['email']), bool(c.get('zona')),
                 bool(c.get('op')), bool(c.get('pres'))]
    completitud = sum(presentes) / 6
    urg, inten = c['urg'], intencion(c)
    score = redondear2(0.40 * inten + 0.30 * urg + 0.30 * completitud)
    pres = f'{c["pres"][0]} {c["pres"][1]}' if c.get('pres') else ''
    return {'id': id_, 'nombre': nombre, 'zona': zona_gt(c.get('zona'), c.get('zona_extra', ())),
            'tipo_operacion': c.get('op', ''), 'presupuesto': pres,
            'urgencia': f'{urg:.1f}', 'intencion': f'{inten:.1f}', 'completitud': f'{completitud:.2f}',
            'prioridad': prioridad(score), 'tipo_propiedad': c.get('tipo', ''), 'nota': c.get('nota', '')}


def orden_presentacion(r, n_orig, padres):
    """Orden aleatorio de los originales; cada duplicado, en una posición posterior a su original."""
    orden = list(range(n_orig))
    r.shuffle(orden)
    for d, padre in padres:
        pos = orden.index(padre)
        orden.insert(r.randint(pos + 1, len(orden)), d)
    return orden


def generar(seed):
    g = Generador(seed)
    casos = ([('completo',) + g.completo(i) for i in range(30)] +
             [('parcial',) + g.parcial(i) for i in range(40)] +
             [('ambiguo',) + g.ambiguo(i) for i in range(20)])
    # Originales de los duplicados: con teléfono (identidad) y de las tres categorías
    candidatos = list(range(90))
    g.r.shuffle(candidatos)
    padres = sorted(candidatos[:10])
    dups = []
    for k, (padre, variacion) in enumerate(zip(padres, VARIACIONES)):
        _, p, c = casos[padre]
        if variacion == 'agrega_email' and p['form']['email']:
            # Necesita un original sin email: se busca uno de WhatsApp que no esté usado
            libres = [j for j in candidatos[10:] if not casos[j][1]['form']['email']]
            padre = libres[0]; candidatos.remove(padre); padres[k] = padre
            _, p, c = casos[padre]
        dups.append((padre, variacion) + g.duplicado((p, c), variacion))

    orden = orden_presentacion(g.r, 90, [(90 + k, padre) for k, (padre, *_) in enumerate(dups)])
    ids = {idx: f'L{n:03d}' for n, idx in enumerate(orden, 1)}
    grupo = {padre: ids[padre] for padre, *_ in dups}

    corpus, gt = [], []
    for idx in orden:
        if idx < 90:
            cat, p, c = casos[idx]
            corpus.append({'id': ids[idx], 'categoria': cat, **p['form'], 'mensaje': c['texto'],
                           'canal': p['canal'], 'grupo_duplicado': grupo.get(idx, ''), 'variacion_duplicado': ''})
            gt.append(fila_gt(ids[idx], p, c))
        else:
            padre, variacion, form, canal, texto = dups[idx - 90]
            corpus.append({'id': ids[idx], 'categoria': 'duplicado', **form, 'mensaje': texto, 'canal': canal,
                           'grupo_duplicado': ids[padre], 'variacion_duplicado': variacion})
    externos = sorted(g.r.sample([f['id'] for f in gt], 30))
    return corpus, gt, externos


def escribir(ruta, filas, campos):
    with open(ruta, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=campos); w.writeheader(); w.writerows(filas)


def sha256(ruta):
    with open(ruta, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--seed', type=int, default=20260927)
    ap.add_argument("--salida", default=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "corpus")))
    a = ap.parse_args(argv)
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    os.makedirs(a.salida, exist_ok=True)
    corpus, gt, externos = generar(a.seed)

    CORPUS = ['id', 'categoria', 'nombre', 'email', 'telefono', 'mensaje', 'canal', 'grupo_duplicado',
              'variacion_duplicado']
    GT = ['id', 'nombre', 'zona', 'tipo_operacion', 'presupuesto', 'urgencia', 'intencion', 'completitud',
          'prioridad', 'tipo_propiedad', 'nota']
    A = ['id', 'nombre_formulario', 'email_formulario', 'telefono_formulario', 'canal', 'mensaje',
         't0', 't1', 't_A_seg', 'nombre', 'zona', 'tipo_operacion', 'presupuesto', 'urgencia', 'intencion',
         'completitud', 'score', 'prioridad', 'duplicado', 'observaciones']
    EXT = ['id', 'nombre_formulario', 'email_formulario', 'telefono_formulario', 'canal', 'mensaje',
           'urgencia', 'intencion', 'prioridad']
    sin_respuesta = lambda c: {'id': c['id'], 'nombre_formulario': c['nombre'], 'email_formulario': c['email'],
                               'telefono_formulario': c['telefono'], 'canal': c['canal'], 'mensaje': c['mensaje']}
    archivos = {
        'corpus.csv': (corpus, CORPUS),
        'ground_truth.csv': (gt, GT),
        'escenario_A_plantilla.csv': ([sin_respuesta(c) for c in corpus], A),
        'anotacion_externa.csv': ([sin_respuesta(c) for c in corpus if c['id'] in externos], EXT),
    }
    for nombre, (filas, campos) in archivos.items():
        escribir(os.path.join(a.salida, nombre), filas, campos)
    with open(os.path.join(a.salida, 'huellas.txt'), 'w', encoding='utf-8') as f:
        f.write(f'Semilla: {a.seed}\n')
        for nombre in archivos:
            f.write(f'{sha256(os.path.join(a.salida, nombre))}  {nombre}\n')

    # Resumen
    print(f'Corpus generado en {os.path.abspath(a.salida)} (semilla {a.seed})')
    cats = {}
    for c in corpus:
        cats[c['categoria']] = cats.get(c['categoria'], 0) + 1
    print('Casos por categoría:', cats)
    cat_de = {c['id']: c['categoria'] for c in corpus}
    print('Prioridad de referencia por categoría (alta / media / baja):')
    for cat in ('completo', 'parcial', 'ambiguo'):
        ps = [f['prioridad'] for f in gt if cat_de[f['id']] == cat]
        print(f'  {cat:9s} {ps.count("alta"):3d} {ps.count("media"):3d} {ps.count("baja"):3d}')
    ps = [f['prioridad'] for f in gt]
    print(f'  {"total":9s} {ps.count("alta"):3d} {ps.count("media"):3d} {ps.count("baja"):3d}')
    print('Duplicados:', ', '.join(f'{c["id"]} -> {c["grupo_duplicado"]} ({c["variacion_duplicado"]})'
                                   for c in corpus if c['categoria'] == 'duplicado'))
    print(f'Submuestra del anotador externo: {", ".join(externos)}')
    print(f'Huellas SHA-256 en {os.path.join(a.salida, "huellas.txt")}')


if __name__ == '__main__':
    main()
