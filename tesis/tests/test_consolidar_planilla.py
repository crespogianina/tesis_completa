"""Pruebas de scripts/consolidar_planilla.py (solo biblioteca estándar).
Uso:  python tests/test_consolidar_planilla.py
"""
import csv, os, sys, tempfile, unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scripts'))
import consolidar_planilla as cp


def escribir(d, nombre, filas):
    ruta = os.path.join(d, nombre)
    with open(ruta, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(filas[0].keys())); w.writeheader(); w.writerows(filas)
    return ruta


class Reglas(unittest.TestCase):
    def test_texto(self):
        self.assertEqual(cp.correcto('nombre', 'Martín Ruiz', 'martin ruiz'), 1)          # tildes y mayúsculas
        self.assertEqual(cp.correcto('zona', 'Godoy Cruz', 'Godoy Cruz, Mendoza'), 1)     # equivalencia de zonas
        self.assertEqual(cp.correcto('zona', 'Las Heras|Guaymallén', 'Guaymallen'), 1)    # alternativas
        self.assertEqual(cp.correcto('zona', 'Godoy Cruz', 'Maipú'), 0)
        self.assertEqual(cp.correcto('zona', 'Godoy Cruz', ''), 0)

    def test_ausencia(self):
        self.assertEqual(cp.correcto('nombre', '', ''), 1)
        self.assertEqual(cp.correcto('zona', '', 'No especificado'), 1)                   # texto de "vacío"
        self.assertEqual(cp.correcto('zona', '', 'Maipú'), 0)                             # inventó un dato
        self.assertEqual(cp.correcto('presupuesto', '', ''), 1)

    def test_presupuesto(self):
        self.assertEqual(cp.presupuesto('USD 150.000'), ('USD', 150000))
        self.assertEqual(cp.presupuesto('$400.000 por mes'), ('ARS', 400000))
        self.assertEqual(cp.presupuesto('ARS 1.500.000'), ('ARS', 1500000))
        self.assertEqual(cp.presupuesto('80 lucas verdes'), ('USD', 80000))
        self.assertEqual(cp.presupuesto('u$s 60 mil'), ('USD', 60000))
        self.assertEqual(cp.presupuesto('1,5 millones'), ('ARS', 1500000))
        self.assertEqual(cp.presupuesto('texto', '90000.00', 'usd'), ('USD', 90000))      # columnas de la base
        self.assertEqual(cp.correcto('presupuesto', 'USD 150000', 'USD 150.000'), 1)
        self.assertEqual(cp.correcto('presupuesto', 'USD 150000', 'ARS 150.000'), 0)      # otra moneda
        self.assertEqual(cp.correcto('presupuesto', 'USD 150000', '', '150000', 'USD'), 1)

    def test_niveles(self):
        self.assertEqual(cp.correcto('urgencia', '0.7', '0.70'), 1)
        self.assertEqual(cp.correcto('urgencia', '0.7', '0,7'), 1)  # coma decimal de la planilla del evaluador
        self.assertEqual(cp.correcto('intencion', '1.0', '0.7'), 0)
        self.assertEqual(cp.correcto('urgencia', '0.4', ''), 0)
        self.assertEqual(cp.correcto('tipo_operacion', '', 'consulta_general'), 1)


class Planilla(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        d = self.d
        corpus = [{'id': 'C1', 'categoria': 'completo'}, {'id': 'C2', 'categoria': 'parcial'},
                  {'id': 'C3', 'categoria': 'duplicado'}]
        gt = [{'id': 'C1', 'nombre': 'Ana', 'zona': 'Godoy Cruz', 'tipo_operacion': 'alquiler', 'presupuesto': 'ARS 400000',
               'urgencia': '0.7', 'intencion': '1.0', 'completitud': '1.00', 'prioridad': 'alta'},
              {'id': 'C2', 'nombre': '', 'zona': 'Maipú', 'tipo_operacion': 'compra', 'presupuesto': '',
               'urgencia': '0.4', 'intencion': '0.7', 'completitud': '0.50', 'prioridad': 'media'}]
        a = [{'id': 'C1', 't_A_seg': '120', 'nombre': 'Ana', 'zona': 'Godoy Cruz', 'tipo_operacion': 'alquiler',
              'presupuesto': '$400.000', 'urgencia': '0.7', 'intencion': '1.0', 'prioridad': 'alta', 'duplicado': '0'},
             {'id': 'C2', 't_A_seg': '90', 'nombre': '', 'zona': 'Maipu', 'tipo_operacion': 'compra',
              'presupuesto': '', 'urgencia': '0.4', 'intencion': '0.4', 'prioridad': 'media', 'duplicado': '0'},
             {'id': 'C3', 't_A_seg': '30', 'nombre': '', 'zona': '', 'tipo_operacion': '', 'presupuesto': '',
              'urgencia': '', 'intencion': '', 'prioridad': '', 'duplicado': '1'}]
        runB = [{'id': 'C1', 'resultado': 'clasificado', 'lead_id': '10'},
                {'id': 'C2', 'resultado': 'revision_manual', 'lead_id': '11'},
                {'id': 'C3', 'resultado': 'duplicado', 'lead_id': '10'}]
        db = [{'lead_id': '10', 'nombre_cliente': 'Ana', 'zona_interes': 'Godoy Cruz, Mendoza', 'tipo_operacion': 'alquiler',
               'presupuesto': 'ARS 400.000', 'presupuesto_monto': '400000.00', 'presupuesto_moneda': 'ARS',
               'urgencia': '0.70', 'intencion': '1.00', 'completitud': '1.00', 'score': '0.91', 'prioridad': 'alta',
               'seg_hasta_clasificar': '6.5', 'flujo_completo_b': '1', 'flujo_completo_b_estricto': '1'},
              {'lead_id': '11', 'nombre_cliente': '', 'zona_interes': '', 'tipo_operacion': '', 'presupuesto': '',
               'presupuesto_monto': '', 'presupuesto_moneda': '', 'urgencia': '', 'intencion': '', 'completitud': '',
               'score': '', 'prioridad': '', 'seg_hasta_clasificar': '', 'flujo_completo_b': '0', 'flujo_completo_b_estricto': '0'}]
        self.args = ['--corpus', escribir(d, 'corpus.csv', corpus), '--gt', escribir(d, 'gt.csv', gt),
                     '--a', escribir(d, 'a.csv', a), '--runB', escribir(d, 'runB.csv', runB),
                     '--dbB', escribir(d, 'db.csv', db)]

    def planilla(self, *extra):
        salida = os.path.join(self.d, 'planilla.csv')
        cp.main(['planilla', *self.args, '--salida', salida, *extra])
        return {r['id']: r for r in cp.filas_csv(salida)}

    def test_caso_clasificado(self):
        p = self.planilla()['C1']
        self.assertEqual([p[f'ok_B_{c}'] for c in cp.CAMPOS], ['1'] * 6)
        self.assertEqual((p['prio_B'], p['t_B_seg'], p['flujo_completo_B']), ('alta', '6.5', '1'))

    def test_caso_fallido(self):
        p = self.planilla()['C2']                     # revisión manual: incorrecto en todo, t_B = t_A (3.7)
        self.assertEqual([p[f'ok_B_{c}'] for c in cp.CAMPOS], ['0'] * 6)
        self.assertEqual((p['prio_B'], p['t_B_seg'], p['flujo_completo_B']), ('', '90.0', '0'))
        self.assertEqual(p['ok_A_zona'], '1')        # A con la misma regla: "Maipu" = "Maipú"
        self.assertEqual(p['ok_A_intencion'], '0')

    def test_duplicado(self):
        p = self.planilla()['C3']
        self.assertEqual((p['dup_A'], p['dup_B'], p['flujo_completo_B']), ('1', '1', '1'))

    def test_revision_ciega(self):
        rev, clave = os.path.join(self.d, 'rev.csv'), os.path.join(self.d, 'clave.csv')
        cp.main(['revision', *self.args, '--salida', rev, '--clave', clave])
        filas = cp.filas_csv(rev)
        self.assertNotIn('escenario', filas[0])                 # el escenario no se ve
        self.assertEqual(len(filas), 9)                         # A: 2 casos × 3 campos; B: solo C1 (C2 no clasificó)
        esc = {r['fila']: r['escenario'] for r in cp.filas_csv(clave)}
        for r in filas:                                         # el revisor decide que la zona de B está mal
            r['correcto'] = '0' if (esc[r['fila']], r['caso'], r['campo']) == ('B', 'C1', 'zona') else ''
        escribir(self.d, 'rev.csv', filas)
        p = self.planilla('--revision', rev, '--clave', clave)['C1']
        self.assertEqual((p['ok_B_zona'], p['ok_A_zona'], p['ok_B_nombre']), ('0', '1', '1'))


if __name__ == '__main__':
    unittest.main(verbosity=1)
