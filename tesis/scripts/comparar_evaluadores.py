#!/usr/bin/env python3
"""Comparación entre los dos evaluadores manuales del Escenario A (Cap. 3, 3.9; Cap. 5, 5.8).

Acuerdo entre la persona externa (escenario_A.csv) y la integrante del equipo
(escenario_A_piloto_equipo.csv) en los 90 casos no duplicados del ground truth: proporción de
coincidencias con IC 95 % de Wilson, kappa de Cohen y kappa ponderado cuadrático (Cohen, 1968) en la
prioridad, la urgencia y la intención; además, la exactitud de cada evaluador frente al ground truth.

Uso:
  python scripts/comparar_evaluadores.py --gt corpus/ground_truth.csv \
      --externo experimento/escenario_A.csv --equipo experimento/escenario_A_piloto_equipo.csv
"""
import argparse, csv, math

NIVELES = {'prioridad': ['baja', 'media', 'alta'],
           'urgencia': ['0.1', '0.4', '0.7', '1.0'],
           'intencion': ['0.1', '0.4', '0.7', '1.0']}


def nivel(campo, v):
    v = str(v or '').strip().lower()
    if campo == 'prioridad':
        return v if v in NIVELES['prioridad'] else None
    try:
        return f'{float(v.replace(",", ".")):.1f}'
    except ValueError:
        return None


def leer(ruta):
    with open(ruta, encoding='utf-8-sig', newline='') as f:
        return {r['id']: r for r in csv.DictReader(f)}


def wilson(k, n, z=1.959964):
    if n == 0:
        return (float('nan'), float('nan'))
    p = k / n
    c = (p + z * z / (2 * n)) / (1 + z * z / n)
    m = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return (c - m, c + m)


def kappa(a, b, cats, ponderado=False):
    k = len(cats); n = len(a)
    idx = {c: i for i, c in enumerate(cats)}
    obs = [[0] * k for _ in range(k)]
    for x, y in zip(a, b):
        obs[idx[x]][idx[y]] += 1
    fa = [sum(obs[i]) / n for i in range(k)]
    fb = [sum(obs[i][j] for i in range(k)) / n for j in range(k)]
    w = [[((i - j) ** 2) / ((k - 1) ** 2) if ponderado else (0 if i == j else 1) for j in range(k)] for i in range(k)]
    do = sum(w[i][j] * obs[i][j] / n for i in range(k) for j in range(k))
    de = sum(w[i][j] * fa[i] * fb[j] for i in range(k) for j in range(k))
    return 1 - do / de if de else float('nan')


def comparar(gt, ext, eq):
    ids = [i for i in gt if i in ext and i in eq]
    filas = []
    for campo in ('prioridad', 'urgencia', 'intencion'):
        pares = [(nivel(campo, ext[i].get(campo)), nivel(campo, eq[i].get(campo)), nivel(campo, gt[i].get(campo)))
                 for i in ids]
        validos = [(x, y, g) for x, y, g in pares if x and y]
        a = [x for x, _, _ in validos]; b = [y for _, y, _ in validos]
        coinc = sum(x == y for x, y in zip(a, b))
        filas.append({
            'campo': campo, 'n': len(validos), 'coincidencias': coinc, 'ic': wilson(coinc, len(validos)),
            'kappa': kappa(a, b, NIVELES[campo]), 'kappa_pond': kappa(a, b, NIVELES[campo], True),
            'externo_vs_gt': sum(x == g for x, _, g in pares if x and g),
            'equipo_vs_gt': sum(y == g for _, y, g in pares if y and g),
            'n_gt': len(pares)})
    return filas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--gt', required=True); ap.add_argument('--externo', required=True)
    ap.add_argument('--equipo', required=True)
    args = ap.parse_args()
    filas = comparar(leer(args.gt), leer(args.externo), leer(args.equipo))
    print('Comparación entre evaluadores manuales (casos no duplicados del ground truth)')
    for f in filas:
        lo, hi = f['ic']
        print(f"  {f['campo']:<10} coincidencias {f['coincidencias']}/{f['n']} = {100 * f['coincidencias'] / f['n']:.1f} % "
              f"[{100 * lo:.1f} %; {100 * hi:.1f} %]  kappa = {f['kappa']:.3f}  kappa ponderado = {f['kappa_pond']:.3f}  |  "
              f"frente al ground truth: externo {f['externo_vs_gt']}/{f['n_gt']}, equipo {f['equipo_vs_gt']}/{f['n_gt']}")


if __name__ == '__main__':
    main()
