---
name: "blueprint-propre"
description: "Use when creating, editing or tidying an Unreal Engine Blueprint, Material or Niagara graph, so the graph stays readable by a human: straight exec lines, no wire crossings, duplicated data nodes, comments, reroutes."
---

# Blueprint propre

Julien doit pouvoir lire chaque graphe (Blueprint, Material, module Niagara) d'un coup d'œil et le modifier seul. Ces règles s'appliquent à chaque nœud créé ou déplacé, pas seulement en fin de tâche : un graphe rangé à la fin a souvent déjà des fils cachés qu'on ne retrouve plus.

## 1. Fils visibles
- Aucun fil derrière un nœud ou un commentaire : décale le nœud ou contourne avec un reroute.
- Pas de long retour de droite à gauche : le flux se lit de gauche à droite.
- 1 à 2 cases de grille entre les nœuds, pour distinguer chaque fil.

## 2. Pas de croisements
- Avant de relier, regarde si le nouveau fil en croiserait un autre ; si oui, réordonne verticalement ou passe par un reroute.
- Place les nœuds sources dans le même ordre vertical que les entrées qu'ils alimentent : les fils restent parallèles.

## 3. Dupliquer plutôt que tirer loin
- Nœuds purs et simples (Get d'une variable, Self, Get Player Character, Get Actor Location, constantes) : duplique-les près de chaque usage.
- Ne duplique pas un nœud impur ou coûteux (pin d'exécution, Cast, Line Trace, Get All Actors) ni un nœud aléatoire pur, qui renvoie une nouvelle valeur à chaque lecture : stocke le résultat dans une variable locale, puis un Get près de chaque usage.

## 4. Exécution en ligne droite
- Chaîne principale sur une seule ligne horizontale, pins exec alignés.
- Nœuds de données au-dessus ou en dessous de cette ligne, jamais dessus.
- Branch, Sequence et Switch descendent en escalier régulier ; chaque sortie reprend sa ligne droite.
- Straighten Connections / Align après chaque ajout.

## 5. Commentaires
- Une boîte par bloc logique, titre court qui dit ce que fait le bloc (ex. « Calcul de la direction du dash »).
- Une couleur par type de bloc, la même dans tout le projet (entrées/événements, gameplay, VFX/feedback, debug).
- Bulle de nœud seulement pour un choix non évident (valeur magique, contournement).
- Logique plus grande qu'un écran : fonction, macro ou Material Function.
- Par les outils MCP, les commentaires de Blueprint sont difficiles à déplacer ou supprimer : pose-les une seule fois, à la fin de la mise en page.

## 6. Reroutes et Materials
- Material en colonnes de gauche à droite : paramètres et textures → calculs (UV, masques) → combinaison → sorties.
- Named Reroutes (Declaration / Usage) pour un calcul réutilisé loin de sa source (UV, masques, temps, couleur de base) : déclaration près de la source, un usage près de chaque consommateur. Une texture se branche directement là où elle sert.
- Reroutes simples pour casser un fil long en angles droits et contourner un bloc, dans les Materials comme dans les Blueprints et Niagara.

## Vérification finale
- [ ] Aucun fil caché derrière un nœud ni croisement évitable
- [ ] Ligne d'exécution principale droite
- [ ] Nœuds purs dupliqués près de leurs usages ; impurs et aléatoires stockés en variable
- [ ] Chaque bloc a sa boîte de commentaire titrée
- [ ] Materials : colonnes et named reroutes en place
- [ ] Aucun nœud mort laissé par une réécriture

Si une règle ne peut pas être respectée (contrainte technique), dis-le à Julien au lieu de l'ignorer.
