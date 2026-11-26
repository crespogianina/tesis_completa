import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'scripts'))
from comparar_evaluadores import kappa, nivel, comparar


def test_kappa_perfecto_y_azar():
    assert kappa(['a', 'b', 'a', 'b'], ['a', 'b', 'a', 'b'], ['a', 'b']) == 1
    assert abs(kappa(['a', 'a', 'b', 'b'], ['a', 'b', 'a', 'b'], ['a', 'b'])) < 1e-9


def test_nivel_acepta_coma_decimal():
    assert nivel('urgencia', '0,7') == '0.7' and nivel('urgencia', '1') == '1.0'
    assert nivel('prioridad', 'Alta ') == 'alta' and nivel('prioridad', '') is None


def test_comparar_cuenta_contra_gt():
    gt = {'L1': {'prioridad': 'alta', 'urgencia': '1.0', 'intencion': '1.0'},
          'L2': {'prioridad': 'baja', 'urgencia': '0.1', 'intencion': '0.1'}}
    ext = {'L1': {'prioridad': 'alta', 'urgencia': '1,0', 'intencion': '1,0'},
           'L2': {'prioridad': 'baja', 'urgencia': '0,1', 'intencion': '0,4'}}
    eq = {'L1': {'prioridad': 'media', 'urgencia': '1,0', 'intencion': '1,0'},
          'L2': {'prioridad': 'baja', 'urgencia': '0,1', 'intencion': '0,1'}}
    f = {x['campo']: x for x in comparar(gt, ext, eq)}
    assert f['prioridad']['coincidencias'] == 1 and f['prioridad']['externo_vs_gt'] == 2
    assert f['intencion']['equipo_vs_gt'] == 2 and f['intencion']['externo_vs_gt'] == 1
