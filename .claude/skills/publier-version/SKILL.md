---
name: publier-version
description: Sortir une nouvelle version d'Atelier Flipbook (vNN) - vérifier, mettre à jour le README, commiter, republier l'artefact claude.ai. À utiliser quand Julien demande de publier, sortir ou livrer une version.
---

# Publier une version d'Atelier Flipbook

Le dépôt et l'artefact publié doivent rester identiques octet pour octet.

1. `bash scripts/check.sh` doit passer. S'il échoue, corrige d'abord ; ne touche pas aux contrôles pour les faire passer.
2. Suis le Skill `verify` sur ce qui a changé depuis la version précédente (`git log`, `git diff` depuis le dernier commit « Atelier Flipbook v… »).
3. Numéro : dernier numéro du README + 1. En haut du README, mets à jour « Ce dépôt contient la version NN (date) » et ajoute « Nouveautés vNN » : ce qui change pour Julien, en français simple, puis ce qui a été vérifié (nombres de presets et de nœuds donnés par `check.sh`) et ce qui ne l'a pas été.
4. Si de nouveaux presets ou nœuds ont été ajoutés, relève les minimums `MIN` de `scripts/verifier-app.mjs` aux nouveaux nombres.
5. Commit : `Atelier Flipbook vNN: <résumé court>`, sur la branche de travail.
6. **Avant de republier l'artefact, montre à Julien le résumé de la version et demande son accord.** L'artefact est ce qu'il utilise et partage.
7. Republication : l'artefact à mettre à jour est noté dans CLAUDE.md (« Artefact publié »). S'il n'y est pas, cherche-le avec `list_artifacts` et demande à Julien lequel c'est, puis note son slug dans CLAUDE.md. Publie les fichiers de `atelier-flipbook/` avec `publish_files` (`index.html` et chaque `.js`, sous leurs noms), en lisant d'abord `list_files` de l'artefact pour garder les mêmes chemins.
8. Relis l'artefact publié (`read_artifact` ou `list_files`) et confirme que les fichiers correspondent. Donne le lien à Julien.
