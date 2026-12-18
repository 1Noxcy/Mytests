#!/bin/bash
# Contrôles à passer avant une PR. Lancé par le hook de fin de tâche (cloud) et par la CI.
# Fonctionne depuis un clone neuf sous Ubuntu. Sort en erreur si un contrôle échoue.
cd "$(dirname "$0")/.." || exit 1
fails=()

# 1. Syntaxe de chaque fichier JavaScript
for f in atelier-flipbook/*.js scripts/*.mjs; do
  node --check "$f" 2>&1 || fails+=("syntaxe $f")
done

# 2. L'application dans Chromium : chargement, presets, nombre de presets et de nœuds
port=$((20000 + RANDOM % 20000))
python3 -m http.server "$port" -d atelier-flipbook >/dev/null 2>&1 &
srv=$!
trap 'kill $srv 2>/dev/null' EXIT
for _ in $(seq 50); do curl -s -o /dev/null "http://127.0.0.1:$port/index.html" && break; sleep 0.1; done
node scripts/verifier-app.mjs "http://127.0.0.1:$port/index.html" "${CHECK_SHOTS:-}" || fails+=("application (voir ci-dessus)")

echo
if [ ${#fails[@]} -eq 0 ]; then echo "check.sh : tout est bon."; exit 0; fi
echo "check.sh : ${#fails[@]} échec(s) :"; printf ' - %s\n' "${fails[@]}"
exit 1
