# Pièges rencontrés (UE 5.8, fin 2026)

Tirés des projets de Julien. Valables à cette version : revérifier après une mise à jour d'Unreal ou du plugin MCP.

## Piloter l'éditeur
- Démarrer le MCP : `ModelContextProtocol.StartServer` dans la console, puis `http://127.0.0.1:8000/mcp`. Une fenêtre modale ouverte bloque le MCP.
- **Ne jamais fermer une fenêtre par son numéro** avec SlateInspector : l'ordre change, l'éditeur entier peut se fermer.
- **Ne jamais modifier ni compiler un Blueprint pendant le PIE** : plantage. Arrêter le PIE d'abord.
- `execute_tool_script` fige le jeu : observer les effets du PIE dans un appel séparé.
- Éditeur en arrière-plan = environ 3 images/s, captures et mesures faussées. En Python, mettre `bThrottleCPUWhenNotForeground` à False sur `/Script/UnrealEd.Default__EditorPerformanceSettings`, puis le remettre à True.
- Saccades vues par Julien : vérifier d'abord que la fenêtre a le focus.
- Acteur du niveau modifié en Python : `modify()` sur l'acteur et le composant, puis `save_dirty_packages(True, True)`, sinon rien n'est écrit (World Partition).
- `save_asset` peut échouer sans erreur : vérifier le fichier sur le disque.
- Mode sans fenêtre (`-RenderOffscreen`) : les particules GPU ne s'affichent pas.

## Blueprints par le DSL (`write_graph_dsl`)
- Il **laisse les anciens nœuds** dans le graphe : nettoyer les nœuds morts et refaire la mise en page après chaque réécriture.
- Appel impur écrit dans un `(return ...)` : exécution non reliée, valeurs par défaut lues sans erreur. Faire un `bind` avant.
- Fonctions maison : arguments nommés (`:Row r`), sinon ils vont dans `self`.
- L'identifiant d'un Get contient la catégorie de la variable, sans espaces. Chercher l'identifiant exact avec `find_node_types`.
- Changer les paramètres d'une fonction (ou les entrées d'une Material Function) casse ses appels : les recréer et rebrancher.
- Ne pas réécrire un EventGraph qui contient des events Run on Server : les options peuvent se perdre. Mettre la logique dans des fonctions.
- Vérifier avec `compile_blueprint warnings_as_errors=true`.
- Commentaires de Blueprint : difficiles à déplacer ou supprimer par les outils. Les poser une seule fois, à la fin.
- Pas de copie d'un Blueprint dans le projet comme sauvegarde s'il se référence lui-même : il ne compile plus.

## Blueprints en général
- Nœud aléatoire pur : nouvelle valeur à chaque lecture. Stocker avant de réutiliser.
- Boucles lourdes : mettre positions et distances en cache ; la limite par défaut est d'un million d'itérations par image.
- Multijoueur : un déplacement lancé seulement par le serveur n'est pas vu par le client qui contrôle le pion. Passer par un RepNotify.

## Materials
- Éditeur de matériau ouvert = copie de travail. Apply, sauver et fermer avant une modif par MCP, sinon l'une écrase l'autre.
- Changer le Blend Mode par script n'a pas d'effet visible : le faire dans l'éditeur de matériau, puis Apply.
- Entrée racine qui ignore le nœud branché (`UseConstant=True` dans l'export T3D) : cocher puis décocher Two Sided, Apply, Save.
- Particules qui utilisent la collision GPU par profondeur : pas de Masked, il écrit dans la profondeur et les grains traversent le sol. DepthFade ne marche pas en Masked.
- Surface qui bouge avec WPO : l'image précédente doit lire la hauteur à l'ancienne position, sinon fausses vitesses.

## Niagara
- `AddModule` insère APRÈS le module cité. Collision AVANT Solve Forces and Velocity.
- Dans un même Set Parameters, toutes les lignes lisent les anciennes valeurs : séparer en plusieurs blocs si l'une dépend de l'autre.
- Presque rien ne s'affiche en GPU : vérifier **Kill Occluded Particles** dans Collision (les grains nés sur la peau meurent).
- Naître sur un mesh : Skeletal Mesh Location en triangles, Sampling Region et **Allow CPU Access** activé sur le mesh. Pour relire la même position en Update : Direct (All Triangles), pas Direct (Sampling Regions).
- Spawn Rate sans effet : regarder la Loop Duration héritée d'un burst.
- Entrée « static switch » changée par script : mettre l'autre valeur puis la bonne, sinon elle ne s'applique pas.
- `AddUserVariables` avec un mauvais format fait planter Unreal : sauver avant.
- « Object has warnings » sur un Skeletal Mesh : souvent juste l'absence de mesh d'aperçu.
- Atlas : un index tiré au spawn suffit, pas besoin de SubUV Animation.

## Render targets
- `read_render_target_raw_uv` renvoie toujours 1 sur du R16F : recopier d'abord dans une RGBA16F. `read_render_target_raw_pixel` : `normalize=False`.
- Traces au sol : aligner le déplacement sur les pixels, sinon la trace bave.

## Performance, ordres de grandeur déjà mesurés
- Surface dense déformée : les ombres VSM coûtent souvent plus que la surface. Essayer Cast Shadow et Affect Distance Field Lighting décochés.
- Poudre sur la peau : 7 ms par image en CPU, presque rien en GPU.
- Lumen peut dominer l'image. À mesurer avant d'optimiser les effets.
