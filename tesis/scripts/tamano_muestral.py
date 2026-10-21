#!/usr/bin/env python3
"""Tabla 4 del Cap. 3: tamaño muestral para McNemar (Connor, 1987) y diferencia mínima detectable.
n = [z_(1-a/2)·sqrt(psi) + z_(1-b)·sqrt(psi - delta^2)]^2 / delta^2
psi = proporción de pares discordantes; delta = diferencia de proporciones.
Uso: python3 scripts/tamano_muestral.py [--n 90]
"""
import argparse, math
from scipy.stats import norm
from scipy.optimize import brentq

ap = argparse.ArgumentParser(); ap.add_argument('--n', type=int, default=90)
ap.add_argument('--alfa', type=float, default=0.05); ap.add_argument('--potencia', type=float, default=0.80)
a = ap.parse_args()
za, zb = norm.ppf(1 - a.alfa / 2), norm.ppf(a.potencia)


def connor(psi, d):
    return (za * math.sqrt(psi) + zb * math.sqrt(psi - d * d)) ** 2 / (d * d)


print(f'alfa = {a.alfa} bilateral, potencia = {a.potencia}')
print('psi   n(d=.10) n(d=.15) n(d=.20)  dif. mínima detectable con n =', a.n)
for psi in (0.20, 0.30, 0.40):
    ns = [math.ceil(connor(psi, d)) for d in (0.10, 0.15, 0.20)]
    mdd = brentq(lambda d: connor(psi, d) - a.n, 1e-3, math.sqrt(psi) - 1e-9)
    print(f'{psi:.2f}  {ns[0]:8d} {ns[1]:8d} {ns[2]:8d}  {100 * mdd:.1f} pp')
print('\nEscenarios con errores independientes entre A y B:')
for pA, pB in ((0.65, 0.85), (0.70, 0.85), (0.70, 0.90)):
    psi = pA * (1 - pB) + pB * (1 - pA)
    print(f'  pA = {pA:.2f}, pB = {pB:.2f}: psi = {psi:.3f}, n = {math.ceil(connor(psi, pB - pA))}')
