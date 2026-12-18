# Configuration Claude de Julien

Mise à jour le 18 décembre 2026 d'après « Rethinking Claude Code best practices » (claude.dev, 16/12/2026).

## Les Skills Unreal (`skills/`)

Ces deux Skills sont ceux de ton compte claude.ai, revus. Pour les utiliser, réimporte-les sur claude.ai (Customize, Skills), en remplaçant les anciens. Je ne peux pas modifier ton compte depuis une session.

| Changement | Pourquoi |
|---|---|
| La section 4 de `unreal-workflow` renvoie à `blueprint-propre` au lieu de recopier ses règles | Les deux textes chargeaient les mêmes règles deux fois et avaient déjà divergé (règle du nœud aléatoire, reroutes) |
| Majuscules et gras d'insistance retirés, une raison ajoutée aux règles qui n'en avaient pas | Les modèles récents appliquent trop largement une règle criée. La raison leur dit aussi où elle ne s'applique pas |
| Débogage : on continue seul tant qu'un signal objectif répond, on s'arrête après deux hypothèses sans preuve nouvelle | « Après 2 tentatives ratées, s'arrêter » coupait court même quand une compilation ou un log disaient quoi corriger |
| Check-list de fin : capture du viewport prise et regardée avant de te passer la main | Claude corrige lui-même ce qui est visiblement cassé. Tu restes seul juge du look |
| « Blueprint plutôt que C++ » l'emporte explicitement sur le plugin Unreal | Le hook du plugin Unreal ajoute « Prefer C++/UObject » à chaque session |
| `references/pieges-unreal.md` inchangé | Ce sont des faits propres à ta version, impossibles à deviner. C'est exactement ce qu'il faut garder |

Après l'import, lance `/doctor prompt-audit` dans Claude Code sur ton ordinateur. Relance-le à chaque changement de modèle.

## Tes projets Unreal : `CLAUDE-unreal-modele.md`

Copie-le à la racine de chaque projet, à côté du `.uproject`, et remplis les parties entre chevrons.

## Ce que je n'ai pas pu faire depuis ici

1. **Protéger `main` sur GitHub** (Settings, Rules ou Branches) :
   - PR obligatoire ;
   - job `check` exigé par son nom ;
   - règles appliquées aux admins.
   Sur un dépôt privé, ces règles demandent un abonnement GitHub payant. Sans elles, rien n'empêche une fusion.
2. **Tes instructions personnelles claude.ai** : je ne les vois pas. Colle-les dans une session si tu veux que je les relise avec les mêmes critères.
3. **Sur ton ordinateur** : `/permissions` pour supprimer les anciennes règles « Yes, don't ask again ». Elles court-circuitent le mode auto (par exemple `Bash(git push *)` autorise aussi `git push --force`).
4. **Bac à sable local** : sans objet si ton ordinateur Unreal est sous Windows natif.
