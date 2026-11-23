#!/usr/bin/env python3
"""Análisis estadístico pre-registrado del experimento (Cap. 3, sección 3.9).

Entrada: planilla consolidada, un caso por fila (CSV UTF-8, con encabezado).
Columnas obligatorias:
  id, categoria                 completo | parcial | ambiguo | duplicado
  t_A_seg, t_B_seg              tiempo de respuesta (s) en cada escenario (vacío en duplicados)
  prio_gt, prio_A, prio_B       alta | media | baja (vacío en duplicados)
  ok_A_<campo>, ok_B_<campo>    1/0 por campo: nombre, zona, tipo_operacion, presupuesto,
                                urgencia, intencion (vacío en duplicados)
  dup_A, dup_B                  1 si el escenario marcó el caso como duplicado, 0 si no (los 100)
  flujo_completo_B              1 si el caso terminó el flujo sin intervención humana (los 100)
Columnas opcionales:
  prio_B_r2, prio_B_r3, score_B_r1, score_B_r2, score_B_r3   estabilidad (3 corridas)
  prio_ext                      prioridad asignada por un anotador externo (submuestra)
  int_gt, urg_gt, comp_gt, int_B, urg_B, comp_B               descomposición de errores de H3
Corpus (opcional, --corpus; por defecto corpus/corpus.csv): la columna variacion_duplicado separa la
detección de duplicados entre variaciones de formato y reformulaciones.

Análisis agregados después del registro previo (descriptivos; no entran en la decisión ni en Holm):
  - H3: línea de base de clase mayoritaria, kappa de Cohen contra el ground truth y exactitud balanceada.
  - H4: proporción también sobre los casos originales (sin los duplicados, que ya cuentan en H5).
  - H5: sensibilidad por tipo de duplicado (formato / reformulado).

Uso:  python3 scripts/analisis_estadistico.py planilla.csv [--seed 20260927] [--boot 10000]
Requiere numpy y scipy. No usa statsmodels.
"""
import argparse, csv, math, pathlib, sys
import numpy as np
from scipy import stats

CAMPOS = ['nombre', 'zona', 'tipo_operacion', 'presupuesto', 'urgencia', 'intencion']
NIVELES = ['baja', 'media', 'alta']
ALFA = 0.05
Z = stats.norm.ppf(1 - ALFA / 2)
METAS = {'H1': 0.60, 'H2': 0.85, 'H3': 0.80, 'H4': 0.70, 'H5': 0.90}


# ---------------------------------------------------------------- intervalos y pruebas
def wilson(x, n, z=Z):
    """IC de Wilson (score) para una proporción x/n."""
    if n == 0:
        return (float('nan'), float('nan'))
    p = x / n
    den = 1 + z * z / n
    centro = (p + z * z / (2 * n)) / den
    semi = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
    return (max(0.0, centro - semi), min(1.0, centro + semi))


def newcombe_pareado(n11, n10, n01, n00, z=Z):
    """IC híbrido score de Newcombe (1998, método 10) para p_B - p_A con datos pareados.
    n11: ambos aciertan; n10: B acierta y A no; n01: A acierta y B no; n00: ninguno.
    Formulación de Fagerland, Lydersen y Laake (2014)."""
    n = n11 + n10 + n01 + n00
    pB = (n11 + n10) / n
    pA = (n11 + n01) / n
    lB, uB = wilson(n11 + n10, n, z)
    lA, uA = wilson(n11 + n01, n, z)
    den = (n11 + n10) * (n01 + n00) * (n11 + n01) * (n10 + n00)
    phi = 0.0 if den == 0 else (n11 * n00 - n10 * n01) / math.sqrt(den)
    d = pB - pA
    dl = math.sqrt(max(0.0, (pB - lB) ** 2 - 2 * phi * (pB - lB) * (uA - pA) + (uA - pA) ** 2))
    du = math.sqrt(max(0.0, (uB - pB) ** 2 - 2 * phi * (uB - pB) * (pA - lA) + (pA - lA) ** 2))
    return d, max(-1.0, d - dl), min(1.0, d + du)


def mcnemar_midp(n10, n01):
    """Prueba de McNemar mid-p bilateral (Fagerland et al., 2013)."""
    m = n10 + n01
    if m == 0:
        return 1.0
    k = min(n10, n01)
    p = 2 * (stats.binom.cdf(k, m, 0.5) - 0.5 * stats.binom.pmf(k, m, 0.5))
    return min(1.0, p)


def wilcoxon_pareado(d):
    """Wilcoxon de rangos con signo (ceros por el método de Pratt) + r biserial de rangos."""
    d = np.asarray(d, float)
    if np.all(d == 0):
        return float('nan'), 1.0, 0.0
    res = stats.wilcoxon(d, zero_method='pratt', correction=True, method='approx')
    nz = d[d != 0]
    rk = stats.rankdata(np.abs(nz))
    tpos, tneg = rk[nz > 0].sum(), rk[nz < 0].sum()
    r_rb = (tpos - tneg) / (tpos + tneg)  # Kerby (2014)
    return res.statistic, res.pvalue, r_rb


def holm(pvals):
    """Ajuste de Holm-Bonferroni. Devuelve p ajustados en el orden original."""
    orden = np.argsort(pvals)
    m = len(pvals)
    adj = np.empty(m)
    acum = 0.0
    for rango, i in enumerate(orden):
        acum = max(acum, min(1.0, (m - rango) * pvals[i]))
        adj[i] = acum
    return adj


def boot_ci(fn, n, rng, B):
    """IC percentil por bootstrap remuestreando casos (unidad de análisis = caso)."""
    vals = np.array([fn(rng.integers(0, n, n)) for _ in range(B)])
    return np.nanpercentile(vals, [2.5, 97.5])


def fleiss_kappa(tabla):
    """tabla: sujetos x categorías con el conteo de 'evaluadores' (corridas) por categoría."""
    tabla = np.asarray(tabla, float)
    N, _ = tabla.shape
    r = tabla.sum(1)[0]
    p_j = tabla.sum(0) / (N * r)
    P_i = ((tabla ** 2).sum(1) - r) / (r * (r - 1))
    Pbar, Pe = P_i.mean(), (p_j ** 2).sum()
    return float('nan') if Pe == 1 else (Pbar - Pe) / (1 - Pe)


def cohen_kappa(a, b, cats=NIVELES):
    idx = {c: i for i, c in enumerate(cats)}
    m = np.zeros((len(cats), len(cats)))
    for x, y in zip(a, b):
        m[idx[x], idx[y]] += 1
    n = m.sum()
    po = np.trace(m) / n
    pe = (m.sum(0) * m.sum(1)).sum() / n ** 2
    return float('nan') if pe == 1 else (po - pe) / (1 - pe)


def exactitud_balanceada(gt, pred, cats=NIVELES):
    """Promedio de la sensibilidad por clase del ground truth (las clases vacías no cuentan)."""
    rec = [np.mean([p == c for g, p in zip(gt, pred) if g == c]) for c in cats if c in gt]
    return float(np.mean(rec))


def prioridad(score):
    return 'alta' if score >= 0.70 else ('media' if score >= 0.40 else 'baja')


def decision(est, li, meta, contraste_ok=True):
    if not (est >= meta):
        return 'No respaldada'
    if li >= meta and contraste_ok:
        return 'Respaldada'
    return 'Compatible con la meta (precisión insuficiente)' if contraste_ok else \
        'Compatible con la meta, sin diferencia significativa frente a A'


# Dimensiones de la hipótesis general (Cap. 3, 3.2). Se fijó después de las corridas piloto y antes de las
# definitivas. H5 entra con «compatible con la meta», que es lo máximo que puede alcanzar con n = 10 (3.3.2).
DIMENSIONES_HG = {
    'Tiempo de respuesta': ['H1'],
    'Eficiencia operativa': ['H4'],
    'Precisión del procesamiento': ['H2', 'H3', 'H5'],
}


def decision_hg(decisiones, desfavorables=()):
    """decisiones: {'H1': 'Respaldada', ...} (textos de decision()); desfavorables: hipótesis cuyo contraste
    es significativo a favor de A. Devuelve (decisión de la HG, {dimensión: (respaldada, desfavorable)})."""
    dims = {}
    for dim, hs in DIMENSIONES_HG.items():
        if any(h not in decisiones for h in hs):
            return 'No evaluable (faltan hipótesis específicas)', dims
        ok = all(decisiones[h] == 'Respaldada' or (h == 'H5' and decisiones[h].startswith('Compatible'))
                 for h in hs)
        dims[dim] = (ok, any(h in desfavorables for h in hs))
    n_ok = sum(ok for ok, _ in dims.values())
    if n_ok == len(dims):
        return 'Respaldada', dims
    return ('Parcialmente respaldada' if n_ok else 'No respaldada'), dims


# ---------------------------------------------------------------- carga
def cargar(path):
    with open(path, newline='', encoding='utf-8') as f:
        filas = list(csv.DictReader(f))
    if not filas:
        sys.exit('Planilla vacía')
    return filas


def num(v):
    return float(v) if v not in (None, '') else float('nan')


def pct(x):
    return f'{100 * x:.1f} %'


def ic(lo, hi, p=True):
    return f'[{pct(lo)}; {pct(hi)}]' if p else f'[{lo:.2f}; {hi:.2f}]'


# ---------------------------------------------------------------- análisis
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('planilla')
    ap.add_argument('--seed', type=int, default=20260927)
    ap.add_argument('--boot', type=int, default=10000)
    ap.add_argument('--corpus', default=str(pathlib.Path(__file__).resolve().parent.parent / 'corpus' / 'corpus.csv'))
    a = ap.parse_args()
    rng = np.random.default_rng(a.seed)
    F = cargar(a.planilla)
    cols = F[0].keys()
    orig = [f for f in F if f['categoria'] != 'duplicado']
    dups = [f for f in F if f['categoria'] == 'duplicado']
    n90 = len(orig)
    print(f'Casos: {len(F)} (no duplicados: {n90}, duplicados: {len(dups)})')
    print(f'Semilla bootstrap: {a.seed}; remuestreos: {a.boot}\n')
    pvals, resultados = {}, {}

    # H1 — tiempo de respuesta (Wilcoxon pareado; reducción relativa mediana)
    tA = np.array([num(f['t_A_seg']) for f in orig])
    tB = np.array([num(f['t_B_seg']) for f in orig])
    ok = ~(np.isnan(tA) | np.isnan(tB))
    if (~ok).any():
        print(f'AVISO H1: {(~ok).sum()} casos sin tiempo en algún escenario; revisar antes de reportar.')
    tA, tB = tA[ok], tB[ok]
    red = 1 - tB / tA
    W, p1, r1 = wilcoxon_pareado(tA - tB)
    med_red = float(np.median(red))
    lo, hi = boot_ci(lambda i: np.median(red[i]), len(red), rng, a.boot)
    pvals['H1'] = p1
    resultados['H1'] = (med_red, lo, hi, np.median(tA - tB) > 0)
    print('H1 · Tiempo de respuesta (s)')
    print(f'  A: mediana {np.median(tA):.1f} (RIC {np.percentile(tA,25):.1f}–{np.percentile(tA,75):.1f})')
    print(f'  B: mediana {np.median(tB):.1f} (RIC {np.percentile(tB,25):.1f}–{np.percentile(tB,75):.1f})')
    print(f'  Reducción relativa mediana por caso: {pct(med_red)}  IC95% bootstrap {ic(lo, hi)}')
    print(f'  Wilcoxon: W = {W:.1f}, p = {p1:.2g}, r biserial = {r1:.2f}\n')

    # H2 — precisión de extracción (por caso; Wilcoxon pareado sobre la exactitud por caso)
    okA = np.array([[num(f[f'ok_A_{c}']) for c in CAMPOS] for f in orig])
    okB = np.array([[num(f[f'ok_B_{c}']) for c in CAMPOS] for f in orig])
    accA, accB = np.nanmean(okA, 1), np.nanmean(okB, 1)
    microB = np.nansum(okB) / np.sum(~np.isnan(okB))
    microA = np.nansum(okA) / np.sum(~np.isnan(okA))
    lo, hi = boot_ci(lambda i: np.nansum(okB[i]) / np.sum(~np.isnan(okB[i])), n90, rng, a.boot)
    W, p2, r2 = wilcoxon_pareado(accB - accA)
    pvals['H2'] = p2
    resultados['H2'] = (microB, lo, hi, microB > microA)
    print('H2 · Precisión de extracción (campos correctos / campos evaluados)')
    print(f'  A: {pct(microA)}   B: {pct(microB)}  IC95% bootstrap por caso {ic(lo, hi)}')
    print(f'  Wilcoxon sobre exactitud por caso: W = {W:.1f}, p = {p2:.2g}, r biserial = {r2:.2f}')
    print('  Por campo (exploratorio, McNemar mid-p con Holm):')
    pc_ = []
    for j, c in enumerate(CAMPOS):
        m = ~(np.isnan(okA[:, j]) | np.isnan(okB[:, j]))
        xa, xb = okA[m, j].astype(int), okB[m, j].astype(int)
        n10, n01 = int(((xb == 1) & (xa == 0)).sum()), int(((xb == 0) & (xa == 1)).sum())
        pc_.append((c, xa.mean(), xb.mean(), mcnemar_midp(n10, n01), n10, n01))
    adj = holm([x[3] for x in pc_])
    for (c, ma, mb, p, n10, n01), pa in zip(pc_, adj):
        print(f'    {c:15s} A {pct(ma):>7s}  B {pct(mb):>7s}  discordantes B+/A- {n10}, A+/B- {n01}  p_Holm = {pa:.2g}')
    print()

    # H3 — precisión de clasificación (McNemar mid-p + IC de Newcombe pareado)
    gt = [f['prio_gt'] for f in orig]
    cA = np.array([f['prio_A'] == g for f, g in zip(orig, gt)])
    cB = np.array([f['prio_B'] == g for f, g in zip(orig, gt)])
    n11, n10 = int((cB & cA).sum()), int((cB & ~cA).sum())
    n01, n00 = int((~cB & cA).sum()), int((~cB & ~cA).sum())
    p3 = mcnemar_midp(n10, n01)
    d, dlo, dhi = newcombe_pareado(n11, n10, n01, n00)
    pB3 = cB.mean()
    lo, hi = wilson(int(cB.sum()), n90)
    pvals['H3'] = p3
    resultados['H3'] = (pB3, lo, hi, d > 0)
    print('H3 · Precisión de clasificación')
    print(f'  A: {pct(cA.mean())} {ic(*wilson(int(cA.sum()), n90))}   B: {pct(pB3)} {ic(lo, hi)}')
    print(f'  Tabla pareada: ambos {n11}, solo B {n10}, solo A {n01}, ninguno {n00}')
    print(f'  Diferencia B − A: {d*100:+.1f} pp  IC95% Newcombe {ic(dlo, dhi)};  McNemar mid-p p = {p3:.2g}')
    # Línea de base de clase mayoritaria (agregada después del registro previo; descriptiva, no entra en
    # la decisión ni en el ajuste de Holm). Asigna a todos los casos la prioridad más frecuente del ground
    # truth, lo que supone conocer esa distribución: es un piso, no un competidor realista. Un clasificador
    # que no la supera no aporta información sobre la prioridad más allá de la composición del corpus.
    mayoritaria = max(NIVELES, key=gt.count)
    cM = np.array([g == mayoritaria for g in gt])
    print(f'  Línea de base (todos «{mayoritaria}», clase mayoritaria del ground truth; descriptiva): '
          f'{pct(cM.mean())} {ic(*wilson(int(cM.sum()), n90))}')
    for nombre, c in (('A', cA), ('B', cB)):
        b10, b01 = int((c & ~cM).sum()), int((~c & cM).sum())
        dd, dlo_, dhi_ = newcombe_pareado(int((c & cM).sum()), b10, b01, int((~c & ~cM).sum()))
        print(f'    {nombre} − línea de base: {dd*100:+.1f} pp  IC95% Newcombe {ic(dlo_, dhi_)};'
              f'  McNemar mid-p p = {mcnemar_midp(b10, b01):.2g}')
    # Medidas que no dependen de la proporción de cada clase (agregadas después del registro previo).
    # Los casos de B sin prioridad (fallidos) cuentan como una categoría más, siempre en desacuerdo.
    cats4 = NIVELES + ['sin prioridad']
    print('  Medidas corregidas por el desbalance de clases (descriptivas):')
    for nombre, pr in (('A', 'prio_A'), ('B', 'prio_B')):
        pred = [f[pr] if f[pr] in NIVELES else 'sin prioridad' for f in orig]
        print(f'    {nombre}: kappa de Cohen vs. ground truth = {cohen_kappa(gt, pred, cats4):.2f};'
              f'  exactitud balanceada = {pct(exactitud_balanceada(gt, pred))}')
    print(f'    Línea de base: kappa = 0.00; exactitud balanceada = '
          f'{pct(exactitud_balanceada(gt, [mayoritaria] * n90))}')
    for nombre, pr in (('A', 'prio_A'), ('B', 'prio_B')):
        # Cuarta columna: casos sin prioridad (fallidos: revisión manual, error o sin terminar; Cap. 3, 3.7).
        m = np.zeros((3, 4), int)
        for f in orig:
            m[NIVELES.index(f['prio_gt']), NIVELES.index(f[pr]) if f[pr] in NIVELES else 3] += 1
        print(f'  Matriz de confusión {nombre} (filas = ground truth baja/media/alta; '
              f'columnas = asignada baja/media/alta/sin prioridad):')
        for fila, niv in zip(m, NIVELES):
            print(f'    {niv:6s} {fila}')
    if all(c in cols for c in ('int_gt', 'urg_gt', 'comp_gt', 'int_B', 'urg_B', 'comp_B')):
        # Los casos sin prioridad no tienen componentes que sustituir: se informan aparte.
        sin_prio = sum(1 for f in orig if f['prio_B'] not in NIVELES)
        if sin_prio:
            print(f'  Casos de B sin prioridad (fallidos, fuera de la descomposición): {sin_prio}')
        err = [f for f, c in zip(orig, cB) if not c and f['prio_B'] in NIVELES]
        atrib = {'intencion': 0, 'urgencia': 0, 'completitud': 0}
        for f in err:
            v = {k: num(f[f'{k[:3] if k != "completitud" else "comp"}_B']) for k in atrib}
            g = {k: num(f[f'{k[:3] if k != "completitud" else "comp"}_gt']) for k in atrib}
            for k in atrib:
                w = dict(v); w[k] = g[k]
                s = 0.40 * w['intencion'] + 0.30 * w['urgencia'] + 0.30 * w['completitud']
                atrib[k] += prioridad(round(s, 2)) == f['prio_gt']
        print(f'  Errores de B: {len(err)}. Se corrigen al sustituir por el valor de referencia: {atrib}')
    print()

    # H4 — eficiencia operativa (indicador descriptivo de B)
    x4 = int(sum(int(f['flujo_completo_B']) for f in F))
    lo, hi = wilson(x4, len(F))
    resultados['H4'] = (x4 / len(F), lo, hi, True)
    print('H4 · Casos completados sin intervención humana (escenario B)')
    print(f'  {x4}/{len(F)} = {pct(x4/len(F))}  IC95% Wilson {ic(lo, hi)}')
    # Un duplicado no detectado cuenta como no completado acá y como falla en H5: sobre los originales
    # se ve la eficiencia sin ese doble conteo (descriptivo, agregado después del registro previo).
    x4o = int(sum(int(f['flujo_completo_B']) for f in orig))
    print(f'  Solo casos originales (descriptivo): {x4o}/{n90} = {pct(x4o/n90)}'
          f'  IC95% Wilson {ic(*wilson(x4o, n90))}\n')

    # H5 — detección de duplicados (sensibilidad) y falsos positivos
    print('H5 · Detección de duplicados')
    if not dups:   # análisis parcial (p. ej., una tanda sin duplicados todavía): H5 queda sin evaluar
        print('  Sin casos duplicados en la planilla: H5 no se evalúa.')
    for esc in ('A', 'B') if dups else ():
        tp = sum(int(f[f'dup_{esc}']) for f in dups)
        fp = sum(int(f[f'dup_{esc}']) for f in orig)
        s_lo, s_hi = wilson(tp, len(dups))
        f_lo, f_hi = wilson(fp, n90)
        print(f'  {esc}: sensibilidad {tp}/{len(dups)} = {pct(tp/len(dups))} {ic(s_lo, s_hi)};'
              f' falsos positivos {fp}/{n90} = {pct(fp/n90)} {ic(f_lo, f_hi)}')
        if esc == 'B':
            resultados['H5'] = (tp / len(dups), s_lo, s_hi, True)
    # Por tipo de duplicado, según variacion_duplicado del corpus (descriptivo; n muy chico).
    variacion = {}
    try:
        with open(a.corpus, newline='', encoding='utf-8') as fh:
            variacion = {r['id']: r.get('variacion_duplicado', '') for r in csv.DictReader(fh)}
    except OSError:
        pass
    if dups and all(variacion.get(f['id']) for f in dups):
        tipo = lambda f: 'reformulados' if variacion[f['id']].startswith('reformulado') else 'de formato'
        for t_ in ('de formato', 'reformulados'):
            sub = [f for f in dups if tipo(f) == t_]
            if sub:
                det = '; '.join(f"{esc} {sum(int(f[f'dup_{esc}']) for f in sub)}/{len(sub)}" for esc in ('A', 'B'))
                no_b = ', '.join(f['id'] for f in sub if not int(f['dup_B'])) or 'ninguno'
                print(f'  Duplicados {t_} (n = {len(sub)}): {det}   no detectados por B: {no_b}')
    elif dups:
        print('  (Sin variacion_duplicado del corpus para todos los duplicados: no se separa por tipo.)')
    print()

    # Ajuste por comparaciones múltiples (contrastes comparativos H1–H3)
    claves = ['H1', 'H2', 'H3']
    adj = dict(zip(claves, holm([pvals[k] for k in claves])))
    print('Decisión (criterio de la sección 3.9)')
    decisiones, desfavorables = {}, set()
    for k in [k for k in ['H1', 'H2', 'H3', 'H4', 'H5'] if k in resultados]:
        est, lo, hi, direccion = resultados[k]
        contraste = (adj[k] < ALFA and direccion) if k in adj else True
        if k in adj and adj[k] < ALFA and not direccion:
            desfavorables.add(k)
        decisiones[k] = decision(est, lo, METAS[k], contraste)
        extra = f'  p_Holm = {adj[k]:.2g}' if k in adj else ''
        print(f'  {k}: estimación {pct(est)} IC95% {ic(lo, hi)} meta ≥ {pct(METAS[k])}{extra}'
              f' → {decisiones[k]}' + ('  (significativa a favor de A)' if k in desfavorables else ''))
    hg, dims = decision_hg(decisiones, desfavorables)
    print('  Hipótesis general (regla por dimensiones, sección 3.2):')
    for dim, (ok, desf) in dims.items():
        print(f'    {dim}: {"respaldada" if ok else "no respaldada"}'
              + (', con contraste significativo a favor de A' if desf else ''))
    print(f'  HG → {hg}')
    print()

    # Estabilidad del escenario B entre corridas (si hay datos)
    if all(c in cols for c in ('prio_B_r2', 'prio_B_r3')):
        filas = [f for f in orig if f['prio_B_r2'] and f['prio_B_r3']]
        tabla = [[sum(f[c] == niv for c in ('prio_B', 'prio_B_r2', 'prio_B_r3')) for niv in NIVELES]
                 for f in filas]
        iguales = sum(max(t) == 3 for t in tabla)
        print('Estabilidad entre 3 corridas del escenario B')
        print(f'  Casos con la misma prioridad en las 3 corridas: {iguales}/{len(filas)} = {pct(iguales/len(filas))}'
              f' {ic(*wilson(iguales, len(filas)))}')
        print(f'  Kappa de Fleiss (corridas como evaluadores): {fleiss_kappa(tabla):.2f}')
        if all(c in cols for c in ('score_B_r1', 'score_B_r2', 'score_B_r3')):
            de = [np.std([num(f[f'score_B_r{i}']) for i in (1, 2, 3)], ddof=1) for f in filas]
            print(f'  DE del score por caso: mediana {np.median(de):.3f}, máximo {np.max(de):.3f}')
        print()

    # Acuerdo del ground truth con un anotador externo (si hay submuestra)
    if 'prio_ext' in cols:
        sub = [f for f in orig if f['prio_ext']]
        if sub:
            k = cohen_kappa([f['prio_gt'] for f in sub], [f['prio_ext'] for f in sub])
            acu = np.mean([f['prio_gt'] == f['prio_ext'] for f in sub])
            print(f'Acuerdo ground truth vs. anotador externo (n = {len(sub)}): {pct(acu)}, kappa de Cohen = {k:.2f}\n')

    # Subgrupos (descriptivo, sin inferencia)
    print('Precisión de clasificación por categoría (descriptivo)')
    for cat in ('completo', 'parcial', 'ambiguo'):
        s = [f for f in orig if f['categoria'] == cat]
        if not s:
            continue
        xa = sum(f['prio_A'] == f['prio_gt'] for f in s)
        xb = sum(f['prio_B'] == f['prio_gt'] for f in s)
        print(f'  {cat:9s} n={len(s):3d}  A {pct(xa/len(s))} {ic(*wilson(xa, len(s)))}'
              f'  B {pct(xb/len(s))} {ic(*wilson(xb, len(s)))}')


if __name__ == '__main__':
    # En Windows, al redirigir la salida a un archivo se usa cp1252 y falla con «−» o «≥»
    sys.stdout.reconfigure(encoding='utf-8')
    main()
