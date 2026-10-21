#!/bin/bash
# ──────────────────────────────────────────────
#  export-workflows.sh
#  Exporta todos los workflows de n8n a /n8n/workflows/
#  Correr antes de hacer git commit
# ──────────────────────────────────────────────

CONTAINER="tesis_n8n"
OUTPUT_DIR="./n8n/workflows"

echo "📤 Exportando workflows desde el contenedor '$CONTAINER'..."

docker exec "$CONTAINER" \
  n8n export:workflow \
  --all \
  --pretty \
  --separate \
  --output=/home/node/.n8n/workflows/

# n8n agrega el bloque "shared" con el proyecto del usuario (nombre y email). No hace falta para
# importar (n8n asigna el workflow al dueño de la instancia) y no debe quedar en el repo.
docker exec "$CONTAINER" node -e '
const fs = require("fs"), dir = "/home/node/.n8n/workflows/";
for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".json"))) {
  const w = JSON.parse(fs.readFileSync(dir + f, "utf8"));
  if ("shared" in w) { delete w.shared; fs.writeFileSync(dir + f, JSON.stringify(w, null, 2)); }
}'

echo "✅ Workflows exportados en: $OUTPUT_DIR"
echo ""
echo "Archivos generados:"
ls -la "$OUTPUT_DIR"
