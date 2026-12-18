---
name: verify
description: Vérifier une modification d'Atelier Flipbook en faisant vraiment tourner l'application dans Chromium sans écran, comme un utilisateur, avec captures d'écran.
---

# Vérifier Atelier Flipbook en le faisant tourner

Marche depuis un clone neuf, en session cloud, sans écran. Chromium et Playwright sont déjà installés dans les sessions cloud ; ailleurs : `npm i -g playwright && npx playwright install --with-deps chromium`.

1. **Contrôles automatiques** : `CHECK_SHOTS=/tmp/af-shots bash scripts/check.sh`. Il doit finir par « tout est bon ». Captures dans `/tmp/af-shots`.
2. **La partie modifiée, comme un utilisateur.** Sers le dossier (`python3 -m http.server 8765 -d atelier-flipbook &`), puis un petit script Playwright qui :
   - ouvre `http://127.0.0.1:8765/index.html`, ferme l'écran d'accueil (Échap) ;
   - charge le preset concerné : `document.getElementById("preset").onchange({ target: { value: "<clé>" } })` (clés : `flame`, `tex:<nom>`, `mesh:<nom>`) ;
   - touche au réglage ou au nœud modifié, attend deux images (`requestAnimationFrame`), puis prend une capture (`deviceScaleFactor: 1`) et la regarde ;
   - relève les erreurs de console (`page.on("console")`, `page.on("pageerror")`).
   L'état interne est lisible avec `window.__atelier.P` (graphe) et `window.AF.app`.
3. **Un cas qui doit échouer** : par exemple un graphe sans rien branché sur l'Output (`window.__atelier.flushSheet()` doit lever « Nothing is plugged into… ») ou une valeur hors plage tapée dans un réglage. Vérifie que l'application le signale proprement au lieu de planter.
4. **Rapport** : montre la sortie de `check.sh`, les captures utiles et dis clairement ce qui n'a pas été vérifié (export ZIP, import dans Unreal, rendu à 512 px et plus).

Bon à savoir : la vérification compile chaque preset en planche réduite (2×2 cases de 64 px) avec un GPU logiciel ; un preset lourd (Fluid Sim, iceLayers) prend 1 à 3 s, l'ensemble environ une minute. Le WebGL est en SwiftShader : couleurs et performances ne sont pas celles d'une vraie carte graphique.
