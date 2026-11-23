"""Pruebas del extractor por reglas (scripts/extractor_reglas.py) con ejemplos de la rúbrica del Anexo B y de
los casos de práctica, no del corpus.  Uso:  python tests/test_extractor_reglas.py
"""
import pathlib, sys, unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'scripts'))
import extractor_reglas as er  # noqa: E402


def caso(mensaje, nombre='', telefono='', email=''):
    return {'mensaje': mensaje, 'nombre': nombre, 'telefono': telefono, 'email': email}


class Urgencia(unittest.TestCase):
    def test_nivel_mayor(self):
        self.assertEqual(er.urgencia(er.plano('Estoy viendo opciones, pero lo necesito para este mes')), 1.0)

    def test_parafrasis_no_cuenta(self):
        self.assertEqual(er.urgencia(er.plano('Pensamos construir el año que viene.')), 0.1)

    def test_buscando_activamente(self):
        self.assertEqual(er.urgencia(er.plano('Estoy buscando activamente.')), 0.7)


class Intencion(unittest.TestCase):
    def test_pregunta_de_precio(self):
        v = er.extraer(caso('Vi la casa que publicaron en Maipú, cuánto sale? Solo quería saber.'))
        self.assertEqual(v['intencion'], 1.0)
        self.assertEqual(v['urgencia'], 0.1)

    def test_consultando_precios_no_es_pregunta_de_precio(self):
        v = er.extraer(caso('Hola, estoy consultando precios de departamentos en Godoy Cruz.'))
        self.assertEqual(v['urgencia'], 0.4)
        self.assertEqual(v['intencion'], 0.7)

    def test_solo_tipo_de_propiedad(self):
        self.assertEqual(er.extraer(caso('Hola, info de terrenos.'))['intencion'], 0.4)


class Campos(unittest.TestCase):
    def test_lucas_en_alquiler_rango_por_tope(self):
        v = er.extraer(caso('Quiero alquilar un departamento de 2 dormitorios en Godoy Cruz. '
                            'Puedo pagar entre 300 y 350 lucas por mes.'))
        self.assertEqual(v['presupuesto'], 'ARS 350000')
        self.assertEqual(v['tipo_operacion'], 'alquiler')
        self.assertEqual(v['zona'], 'Godoy Cruz')

    def test_dormitorios_no_es_presupuesto(self):
        self.assertEqual(er.extraer(caso('Busco depto de 3 dormitorios en Las Heras'))['presupuesto'], '')

    def test_dolares(self):
        self.assertEqual(er.extraer(caso('Quiero comprar un terreno. Mi presupuesto es de USD 30.000.'))['presupuesto'],
                         'USD 30000')

    def test_duda_entre_dos_operaciones(self):
        self.assertEqual(er.tipo_operacion(er.plano('No sé si alquilar o comprar')), 'consulta_general')

    def test_nombre_del_mensaje(self):
        self.assertEqual(er.extraer(caso('Buenas, soy Esteban. Vi la casa'))['nombre'], 'Esteban')


if __name__ == '__main__':
    unittest.main()
