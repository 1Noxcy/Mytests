#!/bin/bash
# .claude/hooks/on-stop.sh : script de l'article « Rethinking Claude Code best practices ».
# Code 2 = contrôles en échec, Claude reprend le travail. Code 0 = Claude peut s'arrêter.

# Seulement en session cloud : sur une machine locale, les hooks tournent hors du bac à sable.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 2

# Rien de neuf depuis main ou depuis le dernier contrôle réussi : inutile de relancer (environ une minute).
if git diff --quiet HEAD -- . 2>/dev/null && [ -z "$(git ls-files --others --exclude-standard)" ]; then
  head=$(git rev-parse HEAD)
  [ "$head" = "$(cat /tmp/check.ok 2>/dev/null)" ] && exit 0
  [ "$head" = "$(git rev-parse origin/HEAD 2>/dev/null)" ] && exit 0
fi

# Contrôles réussis : Claude peut s'arrêter
if bash scripts/check.sh > /tmp/check.log 2>&1 < /dev/null; then
  rm -f /tmp/check.tries
  git diff --quiet HEAD -- . && [ -z "$(git ls-files --others --exclude-standard)" ] && git rev-parse HEAD > /tmp/check.ok
  exit 0
fi

# Toujours en échec après trois essais : on laisse Claude s'arrêter
echo try >> /tmp/check.tries
if [ "$(wc -l < /tmp/check.tries)" -gt 3 ]; then
  rm -f /tmp/check.tries
  echo '{"systemMessage": "scripts/check.sh échoue encore après trois essais"}'
  exit 0
fi

# Montrer à Claude ce qui a échoué, et le renvoyer au travail
echo "scripts/check.sh a échoué :" >&2
tail -n 80 /tmp/check.log | tail -c 8000 >&2
echo "Si un contrôle te semble faux ou si quelque chose est inaccessible, ne le contourne pas : dis ce qui te bloque." >&2
echo "Checks failed"
exit 2
