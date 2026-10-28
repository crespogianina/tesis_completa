"""Carga las propiedades de ejemplo y sus fotos a través de la API del panel (WF-9).

Para qué: el catálogo de la demo tiene que verse como el de una inmobiliaria (fotos, mapa, datos completos),
y la base se recrea antes de cada corrida del Escenario B (Cap. 3). Este script lo deja todo de nuevo en un paso.

  - Crea las propiedades de db/ejemplos/propiedades_nuevas.json que todavía no existan (por título).
    Entran en estado «pausada»: así no aparecen en los emails de seguimiento de WF-4 ni en las sugeridas
    mientras corre el experimento. Se activan después desde el panel.
  - A cada propiedad sin fotos (también a las 16 del seed) le sube fotos de db/ejemplos/fotos_ejemplo.json,
    elegidas según el tipo de propiedad. Las fotos tienen licencia libre; los créditos están en
    db/ejemplos/CREDITOS_FOTOS.md (se regeneran con --creditos).

No llama a Gemini ni toca leads. Es idempotente: se puede correr más de una vez.

Uso (desde tesis/, con Docker levantado):
  python scripts/cargar_propiedades_ejemplo.py [--api http://localhost:5679] [--creditos]
Requiere Pillow (pip install pillow) para achicar las fotos antes de subirlas, igual que hace el panel.
"""
import argparse
import base64
import io
import json
import os
import sys
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
EJEMPLOS = RAIZ / "db" / "ejemplos"
UA = "MarketFlowTesis/1.0 (carga de ejemplos)"

# Qué fotos lleva cada tipo, en orden (la primera es la portada).
FOTOS_POR_TIPO = {
    "departamento": ["edificio", "living", "cocina", "dormitorio"],
    "casa": ["fachada", "living", "cocina", "dormitorio", "patio"],
    "local": ["local", "edificio"],
    "terreno": ["terreno"],
    "cochera": ["edificio"],
    "otro": ["fachada"],
}


def clave_panel() -> str:
    """PANEL_API_KEY del entorno o, si no está, la última definida en tesis/.env."""
    if os.environ.get("PANEL_API_KEY"):
        return os.environ["PANEL_API_KEY"].strip()
    clave = ""
    for linea in (RAIZ / ".env").read_text(encoding="utf8").splitlines():
        if linea.startswith("PANEL_API_KEY="):
            clave = linea.split("=", 1)[1].strip()
    if not clave:
        sys.exit("Falta PANEL_API_KEY (en el entorno o en tesis/.env).")
    return clave


def pedir(api: str, clave: str, ruta: str, cuerpo: dict | None = None) -> dict:
    req = urllib.request.Request(
        f"{api}/webhook/{ruta}",
        data=json.dumps(cuerpo).encode("utf8") if cuerpo is not None else None,
        headers={"X-API-Key": clave, "Content-Type": "application/json"},
        method="POST" if cuerpo is not None else "GET",
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read())


def foto_como_data_url(url: str) -> str:
    from PIL import Image  # solo hace falta si hay fotos para subir

    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        im = Image.open(io.BytesIO(r.read())).convert("RGB")
    im.thumbnail((1600, 1600))  # mismo tamaño máximo que usa el panel
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=82, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def escribir_creditos(catalogo: dict) -> None:
    lineas = [
        "# Créditos de las fotos de ejemplo",
        "",
        "Fotos usadas solo para la demostración del catálogo de propiedades del panel. Ninguna corresponde a",
        "las propiedades descritas: son ilustrativas. Todas tienen licencia CC0 (dominio público, sin obligación de atribución)",
        "y provienen de StockSnap, a través de Openverse. Las carga `scripts/cargar_propiedades_ejemplo.py`.",
        "",
        "| Categoría | Foto | Autor | Licencia |",
        "|---|---|---|---|",
    ]
    for cat, fotos in catalogo.items():
        for f in fotos:
            titulo = (f.get("titulo") or "sin título").replace("|", "/")
            lic = f["licencia"].upper() + (f" {f['version']}" if f.get("version") else "")
            lineas.append(f"| {cat} | [{titulo}]({f['fuente']}) | {(f.get('autor') or 'desconocido').replace('|', '/')} | {lic} |")
    (EJEMPLOS / "CREDITOS_FOTOS.md").write_text("\n".join(lineas) + "\n", encoding="utf8")
    print("Créditos escritos en", EJEMPLOS / "CREDITOS_FOTOS.md")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--api", default="http://localhost:5679")
    ap.add_argument("--creditos", action="store_true", help="solo regenera CREDITOS_FOTOS.md")
    args = ap.parse_args()

    catalogo = json.loads((EJEMPLOS / "fotos_ejemplo.json").read_text(encoding="utf8"))
    if args.creditos:
        return escribir_creditos(catalogo)

    clave = clave_panel()
    nuevas = json.loads((EJEMPLOS / "propiedades_nuevas.json").read_text(encoding="utf8"))
    existentes = {p["titulo"]: p for p in pedir(args.api, clave, "propiedades")["propiedades"]}

    for p in nuevas:
        if p["titulo"] in existentes:
            continue
        datos = {k: v for k, v in p.items() if k != "fotos"}
        creada = pedir(args.api, clave, "propiedades/guardar", {**datos, "estado": "pausada"})["propiedad"]
        creada["fotos"] = []
        existentes[creada["titulo"]] = creada
        print("Creada (pausada):", creada["titulo"])

    fotos_de = {p["titulo"]: p["fotos"] for p in nuevas}
    usadas = {cat: 0 for cat in catalogo}  # va rotando las fotos de cada categoría
    for titulo, p in sorted(existentes.items(), key=lambda x: int(x[1]["id"])):
        if p.get("fotos"):
            continue
        cats = fotos_de.get(titulo) or FOTOS_POR_TIPO.get(p["tipo_propiedad"], ["fachada"])
        subidas = 0
        for cat in cats:
            lista = catalogo.get(cat) or []
            if not lista:
                continue
            foto = lista[usadas[cat] % len(lista)]
            usadas[cat] += 1
            try:
                pedir(args.api, clave, "propiedades/fotos/subir",
                      {"propiedad_id": int(p["id"]), "imagen": foto_como_data_url(foto["url"])})
                subidas += 1
            except Exception as e:  # una foto caída no frena al resto
                print(f"  No se pudo subir {foto['url']}: {e}")
        print(f"{titulo}: {subidas} fotos")


if __name__ == "__main__":
    main()
