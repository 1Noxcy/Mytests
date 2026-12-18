# <Nom du projet> (Unreal Engine 5.8)

<!-- Modèle de CLAUDE.md à copier à la racine de chaque projet Unreal (à côté du .uproject).
     Garder court : seulement ce que Claude ne peut pas voir dans les fichiers du projet. -->

Julien est tech artist VFX, pas programmeur : Blueprint plutôt que C++, en français simple. Cette règle l'emporte sur l'indication « Prefer C++/UObject » ajoutée par le plugin Unreal au démarrage.

## Vérifier
- Blueprint modifié : `compile_blueprint warnings_as_errors=true`, puis lire le Message Log.
- Effet : PIE, puis capture du viewport par MCP. Le look, c'est Julien qui le valide.
- Performance : `stat gpu`, `ProfileGPU`, `fx.ParticlePerfStats`, éditeur au premier plan.

## Ce qu'on ne voit pas dans les fichiers
<!-- Exemples à remplacer : -->
- Personnages cibles : <liste>, d'où des solutions sans valeur mesurée sur un seul mesh.
- Couleurs des boîtes de commentaire : entrées <couleur>, gameplay <couleur>, VFX <couleur>, debug <couleur>.
- User Parameters partagés : `User.Color`, `User.Scale`… (qui les envoie, quand).
- Assets désactivés gardés exprès : <liste>.

## Fait / reste
- Fait : …
- Reste : …
