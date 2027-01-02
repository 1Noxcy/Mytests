# Atelier Flipbook

Julien est tech artist VFX, pas programmeur : réponds en français, simplement, avec les noms exacts des boutons et des nœuds.

- Vérifier une modification : `bash scripts/check.sh` (syntaxe, puis l'application dans Chromium : chaque preset doit compiler). Le hook de fin de tâche le lance tout seul en session cloud. Pour voir le résultat comme un utilisateur, suis le Skill `verify`.
- Le dépôt est la copie octet pour octet de l'artefact publié sur claude.ai : un fichier modifié ici doit être republié tel quel, sinon les deux divergent. Le Skill `publier-version` décrit la procédure.
- Une version = un numéro (vNN), une section « Nouveautés » en haut du README et un commit « Atelier Flipbook vNN: … ». Le README dit ce qui a été vérifié et ce qui ne l'a pas été (par exemple « pas encore testé dans Unreal ») : garde cette honnêteté, Julien s'en sert pour savoir quoi tester.
- Les exports visent Unreal Engine 5.8 (Niagara, matériaux). Ce qui n'a pas été essayé dans Unreal se dit, Julien teste lui-même.
- `scripts/check.sh`, `scripts/verifier-app.mjs` et `.claude/` décident de ce qui passe : si un contrôle te semble faux, dis-le au lieu de le modifier. Les minimums de `verifier-app.mjs` se relèvent quand on ajoute des presets ; on ne les baisse qu'avec l'accord de Julien.
- Version publique (sans les presets de Julien) : fabriquée par `en-ligne/construire.mjs`, contrôlée par `cd en-ligne && npm run verifier`. Ne jamais y mettre un preset de la bibliothèque ; tout nouvel exemple public s'écrit dans `en-ligne/presets-base.js`.
