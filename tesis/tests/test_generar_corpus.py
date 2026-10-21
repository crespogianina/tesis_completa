"""Pruebas de scripts/generar_corpus.py (solo biblioteca estándar).
Uso:  python tests/test_generar_corpus.py
"""
import csv, os, re, sys, tempfile, unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scripts'))
import consolidar_planilla as cp
import generar_corpus as gc


def leer(d, nombre):
    with open(os.path.join(d, nombre), newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


class Corpus(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.mkdtemp()
        gc.main(['--salida', cls.dir])
        cls.corpus = leer(cls.dir, 'corpus.csv')
        cls.gt = {f['id']: f for f in leer(cls.dir, 'ground_truth.csv')}

    def test_composicion(self):
        cats = [c['categoria'] for c in self.corpus]
        self.assertEqual({k: cats.count(k) for k in set(cats)},
                         {'completo': 30, 'parcial': 40, 'ambiguo': 20, 'duplicado': 10})
        self.assertEqual(len({c['id'] for c in self.corpus}), 100)
        self.assertEqual(set(self.gt), {c['id'] for c in self.corpus if c['categoria'] != 'duplicado'})

    def test_misma_semilla_mismos_archivos(self):
        otro = tempfile.mkdtemp()
        gc.main(['--salida', otro])
        for nombre in ('corpus.csv', 'ground_truth.csv', 'escenario_A_plantilla.csv', 'anotacion_externa.csv'):
            self.assertEqual(gc.sha256(os.path.join(self.dir, nombre)), gc.sha256(os.path.join(otro, nombre)), nombre)

    def test_duplicados_despues_del_original(self):
        pos = {c['id']: i for i, c in enumerate(self.corpus)}
        dups = [c for c in self.corpus if c['categoria'] == 'duplicado']
        for d in dups:
            self.assertIn(d['grupo_duplicado'], self.gt)                     # el original no es otro duplicado
            self.assertLess(pos[d['grupo_duplicado']], pos[d['id']])
        self.assertEqual(sum(d['variacion_duplicado'].startswith('reformulado') for d in dups), 3)

    def test_pasan_la_validacion_de_wf1(self):
        # Validar_payload de WF-1: email válido o teléfono de 7 a 15 dígitos, y mensaje de 3+ caracteres
        for c in self.corpus:
            email_ok = re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', c['email'].strip())
            tel_ok = re.match(r'^\d{7,15}$', re.sub(r'[\s\-+()]', '', c['telefono']))
            self.assertTrue(email_ok or tel_ok, c['id'])
            self.assertGreaterEqual(len(c['mensaje'].strip()), 3, c['id'])
            if c['canal'] == 'web':                                          # la landing exige los tres
                self.assertTrue(c['nombre'] and c['telefono'] and email_ok, c['id'])

    def test_prioridad_sigue_la_regla_del_sistema(self):
        for f in self.gt.values():
            s = gc.redondear2(0.40 * float(f['intencion']) + 0.30 * float(f['urgencia']) + 0.30 * float(f['completitud']))
            self.assertEqual(f['prioridad'], gc.prioridad(s), f['id'])
            self.assertIn(float(f['urgencia']), gc.NIVELES)
            self.assertIn(float(f['intencion']), gc.NIVELES)

    def test_completos_tienen_todos_los_datos_de_interes(self):
        for c in self.corpus:
            if c['categoria'] == 'completo':
                g = self.gt[c['id']]
                self.assertTrue(g['nombre'] and g['zona'] and g['tipo_operacion'] and g['presupuesto'], c['id'])

    def test_ground_truth_legible_por_consolidar(self):
        # Un escenario que devolviera exactamente el ground truth tiene que dar todo correcto: detecta
        # formatos de zona o presupuesto que consolidar_planilla.py no sepa leer.
        for f in self.gt.values():
            for campo in cp.CAMPOS:
                valor = f[campo].split('|')[0] if campo == 'zona' else f[campo]
                self.assertEqual(cp.correcto(campo, f[campo], valor), 1, f'{f["id"]} {campo}')

    def test_redondeo_como_javascript(self):
        self.assertEqual(gc.redondear2(0.705), 0.71)   # Math.round(70.5) = 71; round() de Python daría 0.7
        self.assertEqual(gc.redondear2(0.6949), 0.69)

    def test_planillas_sin_respuestas(self):
        a = leer(self.dir, 'escenario_A_plantilla.csv')
        self.assertEqual([f['id'] for f in a], [c['id'] for c in self.corpus])   # mismo orden de presentación
        self.assertNotIn('categoria', a[0])
        ext = leer(self.dir, 'anotacion_externa.csv')
        self.assertEqual(len(ext), 30)
        self.assertTrue(all(f['id'] in self.gt for f in ext))                    # solo no duplicados
        self.assertTrue(all(f['prioridad'] == '' for f in ext))


if __name__ == '__main__':
    unittest.main()
