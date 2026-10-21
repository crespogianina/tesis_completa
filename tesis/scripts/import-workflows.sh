#!/bin/bash
# ──────────────────────────────────────────────
#  import-workflows.sh
#  Importa todos los workflows desde /n8n/workflows/ a n8n
#  Correr después de hacer git pull
# ──────────────────────────────────────────────

CONTAINER="tesis_n8n"
WORKFLOWS_DIR="./n8n/workflows"

if [ -z "$(ls -A $WORKFLOWS_DIR 2>/dev/null)" ]; then
  echo "⚠️  No hay workflows en $WORKFLOWS_DIR, nada que importar."
  exit 0
fi

echo "📥 Importando workflows al contenedor '$CONTAINER'..."

docker exec "$CONTAINER" \
  n8n import:workflow \
  --separate \
  --input=/home/node/.n8n/workflows/

echo "✅ Workflows importados correctamente."
echo "   Abrí http://localhost:5679 para verlos."
