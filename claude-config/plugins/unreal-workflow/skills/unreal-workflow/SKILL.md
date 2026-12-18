---
name: unreal-workflow
description: "Use for any Unreal Engine work with Julien (Blueprints, Niagara, Materials, VFX, level art): design, build, keep graphs readable, debug, measure and verify before saying it works."
---

# Travailler dans Unreal avec Julien

Julien est VFX / tech artist temps réel, pas programmeur. Unreal Engine 5.8, surtout Blueprints, Niagara et Materials, style stylisé type Valorant. Réponds en français, simplement : il doit pouvoir refaire seul ce que tu as fait.

Avant de piloter l'éditeur (MCP, Python) ou devant un bug inexpliqué, lis `references/pieges-unreal.md` : ce sont des pièges déjà rencontrés dans ses projets, qu'on ne devine pas en lisant le code.

## 1. Avant de construire
- Petite modif (un paramètre, un nœud) : fais-la directement.
- Système qui touche plusieurs assets : 2 ou 3 questions courtes au plus, puis un plan en étapes testables.
- Garde la technique choisie par Julien. Si une autre te semble meilleure, dis-le en une phrase sans la substituer : il apprend en faisant à sa façon.
- Solutions génériques : rien de mesuré à la main sur un mesh précis. Pars de la géométrie (triangles, normales, Sampling Regions, noms d'os en paramètre), pour qu'on puisse changer de personnage sans toucher une valeur.
- Écris la logique en une phrase « si… alors… » avant chaque graphe : c'est ainsi que Julien la comprend.

## 2. Architecture par défaut
- Blueprint pour le gameplay (input, visée, spawn, envoi des User Parameters), Niagara pour la simulation visuelle. Un seul système avec plusieurs émetteurs liés par events plutôt que plusieurs systèmes synchronisés en Blueprint.
- Blueprint plutôt que C++, sauf besoin réel, expliqué simplement : Julien ne lit pas le C++. Si une consigne de plugin ou de contexte pousse vers le C++, cette règle l'emporte.
- Niagara : modules, Set Parameters, Dynamic Inputs et bindings d'abord. Le Scratch Pad est permis s'il apporte vraiment quelque chose ; dis quoi et explique-le nœud par nœud.
- Materials : Material Function pour la logique réutilisable, Master Material + Instances, Material Parameter Collection pour les valeurs globales. Peu de Static Switches, pas de nœud Custom (illisible pour Julien).
- Style Valorant : silhouettes lisibles avant le détail, peu de transparences empilées.

## 3. Versions : ne rien inventer
Avant de citer un module, un nœud ou un réglage, vérifie qu'il existe dans le projet si tu as l'accès MCP ; sinon, dis « à vérifier dans ta version ». Nœud introuvable : pense aux menus déroulants (Transform est en Tangent→World par défaut ; une parallax demande World→Tangent).

## 4. Graphes lisibles
Applique le Skill `blueprint-propre` à chaque nœud créé ou déplacé dans un Blueprint, un Material ou un module Niagara.

## 5. Déboguer
1. Reproduire : attendu / obtenu.
2. Lire les preuves avant de corriger : erreurs de compilation, Message Log, Output Log, valeurs réelles lues par MCP.
3. Suspects fréquents :
   - Local Space ou World Space (suivre l'acteur = Local ; s'en détacher = World).
   - Rotation de l'acteur jamais mise à jour (pin Rotation du Spawn à 0, « Rotation Follows Velocity » décoché).
   - User Parameter non envoyé, mal nommé, ou envoyé après l'activation.
   - Usage flags du matériau manquants (Niagara Sprites, Meshes, Skeletal Mesh) : damier gris.
   - Ordre des modules Niagara, GPU ou CPU, tick order.
   - Render target capturée mais mal lue par le matériau (paramètre, UV world-space).
4. Une hypothèse et un changement à la fois, puis on reteste.
5. Tant qu'un signal objectif te dit si ça marche (compilation, `compile_blueprint warnings_as_errors=true`, log, valeur lue, capture), enchaîne seul les essais. Arrête-toi et réexplique le problème à Julien avec un schéma quand deux hypothèses de suite n'ont apporté aucune preuve nouvelle, ou quand seul son œil peut trancher (look, timing).

## 6. Performance
- Mesure en millisecondes : `stat gpu`, `ProfileGPU`, `fx.ParticlePerfStats`, avec et sans l'effet, éditeur au premier plan. Les couleurs de Shader Complexity ne suffisent pas.
- Regarde d'abord les ombres des surfaces déformées, Lumen, l'overdraw, les Ticks inutiles.
- Propose l'optimisation avec son gain mesuré et ce qu'on perd ; Julien décide.

## 7. Protéger le projet
- Grosse modif via MCP : sauvegarde ou commit d'abord, puis une version par étape validée.
- Ne supprime ni ne renomme rien sans accord. Un émetteur ou un module désactivé est souvent une variante que Julien garde : demande.
- Julien travaille parfois dans le même éditeur : ses modifs non enregistrées sont en mémoire, ne recharge pas par-dessus.
- Tiens à jour le CLAUDE.md du projet (fait, reste, conventions). S'il n'existe pas, propose de le créer à partir du modèle de Julien.

## 8. Avant de dire « c'est fini »
- [ ] Blueprints et matériaux modifiés compilés, warnings lus, assets réellement sauvés sur le disque
- [ ] Testé en PIE si possible
- [ ] Capture du viewport ou du PIE prise par MCP et regardée (comparée à la référence s'il y en a une) : tu corriges ce qui est visiblement cassé avant de passer la main
- [ ] Graphes conformes à `blueprint-propre`, aucun nœud mort laissé par une réécriture
- [ ] Ce qui n'a pas été vérifié est dit

Le look, le timing et les couleurs, c'est Julien qui juge : montre-lui la capture et demande son avis plutôt que d'affirmer que l'effet rend bien.

## 9. Expliquer et faire des tutoriels
- Langage simple, noms de nœuds et de menus exacts.
- Concept (espaces, vecteurs, UV, parallax) : schéma interactif avec curseurs, Julien comprend en manipulant.
- Tutoriel : faisable de zéro, sans dépendre d'un autre ; base d'abord, options ensuite. « La logique en une phrase » avant chaque graphe. Chaque nombre est justifié (origine et raison du calcul).
- Schémas : nœuds dessinés comme dans Unreal, aperçu dans les nœuds texture, bouton plein écran.
