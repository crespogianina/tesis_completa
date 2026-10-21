#!/usr/bin/env python3
"""Arma corpus/planilla_escenario_A.gs: la plantilla scripts/planilla_escenario_A.gs con los casos cargados.

Toma los datos que ve el evaluador (id, formulario y mensaje) de corpus/escenario_A_plantilla.csv y de
corpus/practica/practica_plantilla.csv. El resultado se pega en Google Sheets (Extensiones → Apps Script);
el paso a paso está en el encabezado de la plantilla.

Uso:  python scripts/generar_planilla_A.py
Solo biblioteca estándar.
"""
import csv, json, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CAMPOS = ['id', 'nombre_formulario', 'email_formulario', 'telefono_formulario', 'canal', 'mensaje']


def casos(path):
    with open(path, encoding='utf-8', newline='') as f:
        return [[fila[c] for c in CAMPOS] for fila in csv.DictReader(f)]


def main():
    plantilla = (RAIZ / 'scripts' / 'planilla_escenario_A.gs').read_text(encoding='utf-8')
    datos = {'PRACTICA': casos(RAIZ / 'corpus' / 'practica' / 'practica_plantilla.csv'),
             'CASOS': casos(RAIZ / 'corpus' / 'escenario_A_plantilla.csv')}
    for nombre, filas in datos.items():
        marca = f'const {nombre} = [];  // __{nombre}__'
        assert marca in plantilla, f'falta {marca!r} en la plantilla'
        valor = '[\n' + ''.join(f'  {json.dumps(f, ensure_ascii=False)},\n' for f in filas) + ']'
        plantilla = plantilla.replace(marca, f'const {nombre} = {valor};')
    salida = RAIZ / 'corpus' / 'planilla_escenario_A.gs'
    salida.write_text('// Generado por scripts/generar_planilla_A.py: no editar a mano.\n' + plantilla,
                      encoding='utf-8')
    print(f'{salida} ({len(datos["PRACTICA"])} casos de práctica, {len(datos["CASOS"])} casos)')


if __name__ == '__main__':
    main()
