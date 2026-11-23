"""Corre scripts/analisis_estadistico.py de punta a punta sobre planillas chicas armadas acá.

Cubre el caso que hizo fallar el ensayo con la primera tanda del Escenario B (22/10/2026): una planilla sin
duplicados cortaba el análisis en H5 con una división por cero. Uso:  python tests/test_analisis_estadistico.py
"""
import csv, pathlib, subprocess, sys, tempfile, unittest

SCRIPT = pathlib.Path(__file__).resolve().parent.parent / 'scripts' / 'analisis_estadistico.py'
CAMPOS = ['nombre', 'zona', 'tipo_operacion', 'presupuesto', 'urgencia', 'intencion']


def fila(i, dup=False):
    f = {'id': f'C{i}', 'categoria': 'duplicado' if dup else ('completo', 'parcial', 'ambiguo')[i % 3],
         'dup_A': '1' if dup else '0', 'dup_B': '1' if dup else '0', 'flujo_completo_B': '1'}
    if not dup:
        prio = ('alta', 'media', 'baja')[i % 3]
        f.update(t_A_seg=str(100 + 7 * i), t_B_seg=str(5 + i % 4), prio_gt=prio,
                 prio_A=prio if i % 4 else 'media', prio_B=prio if i % 5 else 'alta')
        for c in CAMPOS:
            f[f'ok_A_{c}'] = '1' if (i + len(c)) % 6 else '0'
            f[f'ok_B_{c}'] = '1' if (i + len(c)) % 7 else '0'
    return f


def correr(filas):
    cab = sorted({k for f in filas for k in f})
    with tempfile.TemporaryDirectory() as d:
        p = pathlib.Path(d) / 'planilla.csv'
        with open(p, 'w', newline='', encoding='utf-8') as fh:
            w = csv.DictWriter(fh, fieldnames=cab); w.writeheader()
            w.writerows([{k: f.get(k, '') for k in cab} for f in filas])
        return subprocess.run([sys.executable, str(SCRIPT), str(p), '--boot', '200'],
                              capture_output=True, text=True, encoding='utf-8',
                              env={'PYTHONIOENCODING': 'utf-8', **__import__('os').environ})


class Analisis(unittest.TestCase):
    def test_sin_duplicados_no_se_corta(self):
        r = correr([fila(i) for i in range(12)])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn('H5 no se evalúa', r.stdout)
        self.assertIn('H4:', r.stdout)                   # llega a la decisión final

    def test_con_duplicados_evalua_h5(self):
        r = correr([fila(i) for i in range(12)] + [fila(100 + i, dup=True) for i in range(3)])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn('sensibilidad 3/3', r.stdout)
        self.assertIn('H5:', r.stdout)
        self.assertIn('HG → ', r.stdout)

    def test_sin_duplicados_hg_no_evaluable(self):
        r = correr([fila(i) for i in range(12)])
        self.assertIn('HG → No evaluable', r.stdout)


class ReglaHG(unittest.TestCase):
    """Regla por dimensiones de la hipótesis general (Cap. 3, 3.2)."""
    def setUp(self):
        sys.path.insert(0, str(SCRIPT.parent))
        import analisis_estadistico
        self.hg = analisis_estadistico.decision_hg

    def d(self, **k):
        base = dict(H1='Respaldada', H2='Respaldada', H3='Respaldada', H4='Respaldada',
                    H5='Compatible con la meta (precisión insuficiente)')
        base.update(k); return base

    def test_todas_respaldadas_h5_compatible(self):
        self.assertEqual(self.hg(self.d())[0], 'Respaldada')

    def test_piloto_parcial_con_precision_desfavorable(self):
        r, dims = self.hg(self.d(H2='No respaldada', H3='No respaldada', H5='No respaldada'), {'H2', 'H3'})
        self.assertEqual(r, 'Parcialmente respaldada')
        self.assertEqual(dims['Precisión del procesamiento'], (False, True))
        self.assertEqual(dims['Tiempo de respuesta'], (True, False))

    def test_h3_compatible_no_alcanza(self):
        self.assertEqual(self.hg(self.d(H3='Compatible con la meta (precisión insuficiente)'))[0],
                         'Parcialmente respaldada')

    def test_ninguna_dimension(self):
        self.assertEqual(self.hg(self.d(H1='No respaldada', H4='No respaldada', H2='No respaldada'))[0],
                         'No respaldada')


if __name__ == '__main__':
    unittest.main()
