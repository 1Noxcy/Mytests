# VFX All-in-One

*(anciennement « Atelier Flipbook »)*

Éditeur de nodes dans le navigateur, façon Material Editor d'Unreal, qui fabrique des **flipbooks VFX**, des **textures** et des **meshes**, puis les exporte prêts pour Unreal Engine 5 (Niagara, matériaux).

Ce dépôt contient la **version 146** (1er janvier 2027), copiée octet pour octet de l'artefact publié, et l'application Windows (.exe) dans `desktop/`.

## Version en ligne (publique), sans les presets

`en-ligne/` fabrique une deuxième version de l'outil, à mettre sur un site : même code et mêmes nœuds, mais seulement des exemples basiques (6 flipbooks, 8 textures, 8 meshes, 5 effets). L'outil de Julien n'est pas modifié.

- `cd en-ligne && npm install && npm run construire` écrit le site dans `en-ligne/sortie/`. À refaire après chaque version.
- `npm run verifier` le fabrique puis contrôle dans Chromium : aucun nom ni aucune clé des presets de Julien dans les fichiers, tous les nœuds présents, chaque exemple compile, les exports PNG et Unreal se téléchargent, aucun appel à un autre site.
- `presets-base.js` contient les exemples publics. Après un changement : `node vignettes.mjs`.
- Pas testé dans Unreal depuis cette version, ni sur Firefox et Safari.

## Nouveautés v146 : une cascade plus réaliste, sans décor (1er janvier 2027)

- **Effet `Waterfall` refait** d'après les cascades de gamevfxdb.com, surtout celle de Ghost of Yōtei : une chute de 16 m vue d'un peu plus loin, trois nappes d'eau épaisses et douces, des paquets d'eau qui tombent avec elles, un sommet bombé et un pied noyé dans la brume.
- **Le décor est retiré** : plus de falaise, de rochers, de bassin ni de ciel dans l'effet. Ces meshes et textures restent dans la bibliothèque. Le sol quadrillé se cache tout seul (bouton `Floor` pour le remettre).
- **Nouveau nœud de texture `Aerated Water`** : l'eau blanche pleine d'air d'une grande chute, sans couture, à faire défiler avec `Speed Y`.
- **`Falling Water Sheet`** : nouveau réglage `Soft start`, l'eau apparaît en douceur avant le bord.
- **Bibliothèque** : 2 flipbooks, 3 textures et 3 meshes de plus.

- Vérifié dans Chromium : 168 flipbooks, 589 textures, 284 meshes et 258 types de nœuds compilent.
- **Rien n'a été testé dans Unreal**. La vitesse sur une vraie carte graphique n'est pas mesurée.
- L'exe Windows 1.56.0 (v146) est construit mais pas lancé ici.

## Nouveautés v145 : une cascade d'eau réaliste (1er janvier 2027)

- **Nouvel effet `Waterfall`** : espace Effect, `Ready-made`, famille `Water`. Une falaise mouillée et moussue, l'eau qui bascule et tombe, les gerbes au pied, la brume, l'écume qui dérive et un bassin qui reflète la scène. Tout est fabriqué avec les nœuds de l'outil, sans image importée. L'eau est une texture fixe sans couture qui défile (`Speed Y`), pas un flipbook.
- **3 nœuds de texture** : `Falling Water` (l'eau qui tombe), `Water Spray` (les gouttes qui sautent), `Broken Rock` (la pierre cassée).
- **3 nœuds de mesh** : `Falling Water Sheet` (la nappe d'eau, qui accélère selon la gravité), `Rock Cliff` (la falaise) et `Boulders` (les rochers).
- **Nouveaux réglages des calques mesh en `Lit`** : une texture (bouton `+ Texture on the lit mesh`), `Relief of the texture`, `Wet shine`, `Mirror` (reflet de tout l'effet), `Texture from the sides` (pas d'étirement sur la roche) et `Vertex colors`.
- **Nouveaux réglages des sprites** : `Soft against meshes` (la brume ne se coupe plus net contre la roche) et la forme de départ `Box`.
- **Bibliothèque** : 4 flipbooks, 9 textures et 9 meshes de plus.

- Vérifié dans Chromium : 166 flipbooks, 586 textures, 281 meshes et 257 types de nœuds compilent. Comme l'affichage commun aux effets a changé, `Waterfall` et 26 autres effets sur 74 ont été contrôlés ; les 47 restants non.
- **Seulement dans l'application** : la texture, le relief, le brillant, le miroir et la projection des meshes en `Lit` ne partent pas dans Unreal. Rien n'a été testé dans Unreal.
- L'application Windows n'est pas refaite : elle reste en 1.55.0 (v144).
- Pas mesuré : la vitesse sur une vraie carte graphique (le contrôle se fait sans carte graphique).

## Nouveautés v144 : l'effet « Water that erodes » est retiré (29 décembre 2026)

- **Retiré** : l'effet `Water that erodes`, ajouté en v143. L'espace Effect retrouve ses 73 effets.
- **Gardés** : le nœud `Erosion Map`, l'aperçu `Erosion` de `Texture Output`, les 9 textures `Erosion maps` et l'export du matériau.

- Vérifié dans Chromium : 162 flipbooks, 577 textures, 272 meshes et 251 types de nœuds compilent.
- **Pas encore testé dans Unreal** : le matériau d'érosion.
- L'exe Windows 1.55.0 est construit mais pas lancé ici.

## Nouveautés v143 : textures d'érosion à effet liquide (28 décembre 2026)

- **Nouveau nœud `Erosion Map`** (espace Texture). Il fabrique une texture en niveaux de gris : quand le matériau monte son seuil, l'image se perce, s'étire en filets puis finit en gouttes, comme de l'eau. Le noir part en premier, le blanc en dernier. Trois types : `Liquid`, `Smoke` et `Shards`.
- **Réglages** : nombre de trous, étirement, coulure, gouttes, détail fin, ondulation, et le côté par où l'érosion commence. `Even speed` donne une disparition régulière : à 50 %, la moitié de l'image est partie. L'entrée `Shape` limite l'érosion à une forme (éclaboussure, slash, flaque).
- **Voir l'érosion dans l'app** : nœud `Texture Output`, ligne `Erosion` (`Off`, `Plays in a loop`, `By hand`), puis `Amount`, `Softness`, `Edge width` et `Colors`. C'est seulement un aperçu : la texture exportée ne change pas.
- **9 textures** dans la bibliothèque, catégorie `Erosion maps`. Six sont sans couture (liquide, filets, coulures, mousse, fumée, éclats) et trois ont une forme (éclaboussure, slash, flaque).
- **1 effet** dans Ready-made : `Water that erodes`, une éclaboussure et une flaque qui disparaissent par érosion, sans nouveau flipbook.
- **Export Unreal** : quand l'aperçu `Erosion` est allumé, le script fabrique un matériau avec l'érosion, le bord coloré et ses réglages (`ErosionSoftness`, `EdgeSharpness`, `LiquidColor`, `EdgeColor`). L'érosion est pilotée par `Param1` du `Dynamic Parameter`. Si la texture défile, un `Panner` est ajouté.

- Vérifié dans Chromium : 162 flipbooks, 577 textures, 272 meshes et 251 types de nœuds compilent ; `tests/erosion-check.js` mesure la vitesse régulière et les raccords. Les scripts Unreal passent sur un faux module `unreal`.
- **Pas encore testé dans Unreal** : le matériau d'érosion et l'effet `Water that erodes`.
- Le test téléphone signale une barre `Subgraph` absente ; la v142 donne le même résultat.
- L'exe Windows 1.54.0 est construit mais pas lancé ici.

## Nouveautés v142 : 7 effets corrigés après essai dans Unreal (24 décembre 2026)

- `Signal cage` : le cylindre gris opaque devient un hologramme bleu transparent, avec des barres et une ligne de lecture.
- `Volt corridor` : de vrais éclairs le long des murs et d'un mur à l'autre, à la place des flammes bleues.
- `Molten rift` : l'éruption arrive vers 0,65 s (avant, 1,2 s), avec de la lave plus haute et des fissures qui brillent plus longtemps.
- `Rolling bombardment` : des obus tombent, les zigzags fins ont disparu, et chaque colonne est faite de grandes facettes avec une seule pointe.
- `Lantern spirit` : les boules bleues juste avant l'impact sont remplacées par des éclats aspirés et une lumière qui se rassemble.
- `Sky laser` : le rayon a un cœur doré plus étroit, il se referme sur lui-même à la fin (sans flipbook), et la petite barre orange de la charge a disparu.
- `Geyser circle` : un vrai geyser, avec un jet d'eau, de l'écume, des gouttes et l'eau qui retombe.
- **Ajoutés** : 10 flipbooks, 10 textures et 3 meshes. Aucun nouveau nœud. Les anciens restent dans la bibliothèque.
- **Script Niagara corrigé** : il s'arrêtait sur un effet dont un sprite lit son flipbook avec Time (`Volt corridor`).
- **Vote à l'aveugle** (trois juges neufs, images fixes, v141 contre v142) : les 7 gagnent, 3 voix sur 3. Pour `Sky laser`, les juges ont trouvé les deux versions presque à égalité. Des retouches ont été faites après ce vote sur `Lantern spirit`, `Molten rift`, `Volt corridor`, `Geyser circle` et `Rolling bombardment`.
- **Deuxième passe après un premier essai dans Unreal**, sur `Sky laser`, `Lantern spirit` et `Rolling bombardment` : un deuxième vote (trois juges, images fixes) donne 3 voix sur 3 aux trois. Une petite retouche a été faite après, sur le choc de `Sky laser`.
- **Reste faible** : `Volt corridor` et `Signal cage` bougent peu pendant la tenue ; les colonnes de `Rolling bombardment` sont raides ; la fin de `Lantern spirit` est sombre et peu lisible.

- Vérifié dans Chromium : 162 flipbooks, 568 textures, 272 meshes et 250 types de nœuds compilent ; l'export des 7 effets passe, et leur script Niagara aussi sur un faux module `unreal`.
- **Testé dans Unreal 5.8.4** : les 7 effets, dans ces versions, se montent sans erreur et les corrections se voient à l'image. Ils sont dans la vitrine à la place des anciens.
- **Défaut vu dans Unreal, pas corrigé** : le tout début du rayon de `Sky laser` reste très blanc.
- L'exe Windows 1.53.0 est construit mais pas lancé ici.

## Nouveautés v141 : retouches des fleurs en VAT, vues dans Unreal (24 décembre 2026)

- `Giant rose VAT` : à la fin, les grands pétales et les feuilles orange rapetissent jusqu'à disparaître (avant, ils disparaissaient d'un coup).
- `Crimson bloom VAT` : le bourgeon est fermé et finit en pointe (avant, le haut était ouvert, en dents de scie).
- `Crimson bloom VAT` : à la fin, les pétales partent ensemble (avant, l'un d'eux avait l'air détaché sous la fleur).
- **2 réglages de plus dans le nœud Blooming Flower** : **Bud, pointed tip** (les pointes des pétales se rejoignent) et **Bends in the air** (combien les pétales se plient en volant).
- La vitesse d'ouverture des fleurs n'a pas changé.

- Vérifié dans Chromium : `scripts/check.sh`, l'export des deux effets, et l'animation relue depuis les fichiers exportés (moins de 0,01 cm d'écart).
- **Pas encore testé dans Unreal** : ces retouches. Restent aussi à regarder : la fleur en tournant la caméra, et **In front of everything**.
- L'exe Windows 1.52.0 est construit mais pas lancé ici.

## Nouveautés v140 : des fleurs qui s'ouvrent pour de vrai, en VAT (24 décembre 2026)

- **2 variantes, à côté des effets d'origine, qui ne changent pas** : `Giant rose VAT` et `Crimson bloom VAT`. Il y a maintenant 73 effets.
  - `Giant rose VAT` : les tiges poussent, les feuilles se déplient, le bourgeon s'ouvre pétale par pétale, toute la plante bouge un peu au vent, la fleur se resserre, puis ses propres pétales sont arrachés et s'envolent. Les tiges rentrent dans le sol. Leur vert est plus profond.
  - `Crimson bloom VAT` : le bourgeon s'ouvre en un seul mouvement (avant, un bourgeon disparaissait et trois rangées de pétales grandissaient).
- **L'espace Effect sait jouer un mesh animé** : une étiquette VAT dans la liste des calques, et le réglage **Plays, times per life** dans le groupe **Mesh animation (VAT)**. Entre deux images, le mouvement est interpolé.
- **L'export fait la VAT tout seul** : le mesh en .fbx, une texture de positions (16 bits), une texture de normales, et le matériau avec son World Position Offset. Pas de bones. Il faut que le mesh garde les mêmes points sur toutes les images (8192 au plus) ; sinon il s'exporte immobile, comme avant.
- **3 nouveaux nœuds dans Mesh** : **Blooming Flower** (un bourgeon qui s'ouvre, puis perd ses pétales si on veut), **Sway (wind and shock)** (le vent, et la secousse d'un choc), **Appear Piece by Piece** (des feuilles, des épines ou des cristaux qui sortent l'un après l'autre).
- **3 réglages de calque** : **Blend** a un choix **Masked, cut out**, plus propre pour des pétales ou des feuilles qui se croisent ; **Other color inside** donne une autre couleur à l'intérieur d'un pétale ; **In front of everything** garde un flash visible même au milieu d'un mesh.
- **Ajoutés** : 1 texture et 8 meshes animés.
- **Reste faible** : `Crimson bloom VAT` a un bourgeon un peu plus large et moins pointu que l'original. Un mesh **Lit** animé s'exporte encore avec sa première image seulement.

- Vérifié dans Chromium : 152 flipbooks, 558 textures, 269 meshes et 250 types de nœuds compilent ; les 73 effets s'exportent, leurs matériaux et leurs scripts passent sur un faux module `unreal`.
- Vérifié sur les fichiers exportés : l'animation relue depuis le .fbx et la texture, comme Unreal doit le faire, tombe à moins de 0,01 cm de ce que montre l'outil (8 meshes, 5 images chacun).
- **Testé dans Unreal 5.8.4** (après la publication) : les deux scripts vont au bout sans erreur, les plantes poussent et s'ouvrent, les tiges ne sont plus pâles. Trois défauts vus, corrigés en v141.
- L'exe Windows 1.51.0 est construit mais pas lancé ici.

## Nouveautés v139 : 10 effets de plus, et une deuxième passe (24 décembre 2026)

- **10 nouveaux effets**, faits en regardant des clips de gamevfxdb.com (Granblue, Genshin Impact, Wuthering Waves, Marvel Rivals). Aucune image de jeu n'est dans l'outil, et les noms sont à nous. Il y a maintenant 71 effets.
  - `Giant rose`, `Tornado of light`, `Gale pillar`, `Snow dance`, `Thunder seal`.
  - `Feather crown`, `Sunfire halo`, `Crimson bloom`, `Crystal tide`, `Floating force field`.
- **7 effets améliorés**, gardés parce qu'ils gagnent un vote à l'aveugle (trois juges neufs, images fixes, v138 contre v139) : `Orbital strike` (3 voix sur 3), `Star blessing` (3), `Soul siphon` (3), `Lantern spirit` (3), `Axe slam` (2), `Holy verdict` (2), `Sky laser` (2, presque une égalité d'après les juges).
- **Refusés par le vote, donc restés comme en v138** : `Explosion` (0 voix), `Volt corridor` (0), `Molten rift` (1), `Spinning axe` (1).
- **Great wave** : l'écume de la crête disparaît maintenant avec l'eau (vu dans Unreal, corrigé sans vote).
- **11 nouveaux nœuds** : **Petal / Leaf**, **Grass Blades**, **Wind Strokes**, **Contour Lines**, **Torn Brush Strokes**, **Brush Stroke**, **Burning Feather**, **Needle Star**, **Pointed Petal**, **Water Blob** et **Flat Star Burst**.
- **Ajoutés** : 14 flipbooks, 97 textures et 47 meshes, tous faits avec les nœuds de l'outil.
- **Les images de la bibliothèque sont réparties dans des fichiers plus petits**, pour que la page s'ouvre aussi chez les personnes hors de l'organisation.
- **Notes d'un regard neuf** sur les 15 effets les plus récents (les 10 nouveaux et 5 de la v138), avant leur deuxième passe : de 5 à 7,5 sur 10. Ils n'ont pas été notés de nouveau après.
- **Reste faible** : les croissants de `Gale pillar` ont l'air coupés vers 1,2 s, les tiges de `Giant rose` ressemblent à des tubes.
- **Reste faible, vu dans Unreal sur la v138** : `Signal cage` (cylindre gris opaque pendant environ 3 s), `Volt corridor` (ressemble à des flammes bleues, peu d'arcs), `Molten rift` (presque rien avant 1 s, couleurs uniformes), `Rolling bombardment` (zigzags jaunes trop fins), `Curtain of flame` (bout de la ligne de feu carré vers 0,3 s), `Decay bloom` (rien à 0,5 s, étoile coupée au sol), `Ice burst` (éclats tous pareils), `Poison dome` (éclat coupé net au sol), `Explosion` (fumée sombre perdue sur fond noir), `Field of metal thorns` (presque immobile au milieu).

- Vérifié dans Chromium : 152 flipbooks, 557 textures, 261 meshes et 247 types de nœuds compilent ; les 71 effets s'exportent, leurs matériaux et leurs scripts passent sur un faux module `unreal`.
- **Dans Unreal 5.8.4** : 14 effets de la **v138** ont été importés et montés par script sans problème signalé. **Les effets et changements de la v139 n'ont pas encore été testés dans Unreal.**
- L'exe Windows 1.50.0 est construit mais pas lancé ici.

## Nouveautés v138 : 20 effets d'après des clips de jeux, une galerie d'images (24 décembre 2026)

- **20 nouveaux effets**, faits en regardant des clips de gamevfxdb.com image par image (Valorant et 2XKO). Aucune image de jeu n'est dans l'outil, et les noms sont à nous. Il y a maintenant 61 effets.
  - **Feu et pierre** : `Curtain of flame`, `Rolling bombardment`, `Molten rift`, `Axe slam`.
  - **Énergie et lumière** : `Blinding flare`, `Piercing beam`, `Signal cage`, `Volt corridor`, `Prism wall`.
  - **Ombre et magie** : `Shadow sphere`, `Shadow rush`, `Decay bloom`, `Mirror rift`, `Lantern spirit`, `Soul siphon`.
  - **Vent, eau, nature** : `Mist orb`, `Wind lift`, `Geyser circle`, `Field of metal thorns`, `Spirit bird`.
- **Le bouton Ready-made ouvre une galerie** : une image par effet, qui s'anime quand la souris passe dessus, une recherche et des familles (Ice, Water, Lightning…). Elle remplace la liste de noms.
- **16 effets déjà là sont améliorés.** Trois juges neufs ont comparé avant et après, à l'aveugle, sur des images fixes : on garde seulement ce qui gagne.
  - D'après des captures dans Unreal : `Great wave` (l'écume tient sur la crête et au pied, les bords se déchirent), `Poison dome` (un seul contour, plus d'étoile pincée devant), `Ice burst` (reflet, brume, puis les cristaux éclatent), `Lightning strike` (fumée violette éclairée), `Soul wisps` (trois fantômes différents).
  - Autres : `Explosion`, `Giant sword`, `Black hole`, `Water swirl`, `Crystal comet`, `Sword slash`, `Golden cleave`, `Ground slam`, `Orbital strike`, `Moon strike`, `Water tide`.
  - Refusés par le vote, donc restés comme avant : `Nova pulse`, `Spinning axe`, `Holy verdict`, `Sky laser`, `Star blessing`.
- **Le montage du Niagara System est environ 5 fois plus rapide**, avec une barre de progression. Il pose aussi **Rotate Around Point** avec le bon centre (ligne **Center** dans la notice), et ne perd plus les émetteurs dont le nom finit par un chiffre.
- **Ajoutés** : 16 types de nœuds, 30 flipbooks, 150 textures et 69 meshes, tous faits avec les nœuds de l'outil.
- **Inventé, faute de le voir dans les clips** : la fin de `Shadow sphere`, l'éruption vue de près de `Molten rift`, le lien entre la lanterne et l'explosion de `Lantern spirit`, les flammes côté lanceur de `Soul siphon`.
- **Reste faible** : les gouttes de `Mirror rift` ressemblent un peu à des saucisses, les bords de `Prism wall` sont droits, le fantôme de `Lantern spirit` est une image plate (fin quand on le voit de face), `Spirit bird` et `Spinning axe` ont 24 émetteurs, donc longs à monter dans Unreal.

- Vérifié dans Chromium : 138 flipbooks, 460 textures, 214 meshes et 236 types de nœuds compilent ; les 61 effets s'exportent, leurs matériaux et leurs scripts passent sur un faux module `unreal`.
- **Dans Unreal 5.8.4** : 13 effets de la **v137** ont été importés et montés par script sans erreur. **Les effets de la v138 n'ont pas encore été testés dans Unreal.** Dans Unreal, sur fond noir, `Sky laser` et le rayon d'`Orbital strike` deviennent des aplats trop clairs, et la fumée sombre d'`Explosion` disparaît : c'est la prochaine correction.
- L'exe Windows 1.49.0 est construit mais pas lancé ici.

## Nouveautés v137 : 36 effets refaits, et le Niagara System se monte tout seul (23 décembre 2026)

- **36 effets sur 41 sont refaits.** Restent comme avant : `Nova pulse`, `Water tide`, `Arcane portal`, `Torch` et `Campfire`.
  - **Impacts et lumière** : `Spinning axe` (une vraie hache tourne, avec sa traînée), `Prism laser`, `Moon strike`, `Falling star`, `Sunburst`, `Explosion` (boule de feu, traînées de débris, champignon de fumée), `Orbital strike`, `Ground slam`, `Sky laser`.
  - **Magie** : `Blade forest`, `Star blessing` (la Grande Ourse et Cassiopée se dessinent), `Thorn ring` (de vraies ronces), `Soul wisps`, `Holy verdict`, `Void circle`, `Heal aura`, `Giant sword`, `Cursed ground`, `Spirit orb`, `Black hole`, `Crystal comet`, `Ink dash`.
  - **Glace, eau, foudre, poison** : `Ice burst`, `Ice arrow`, `Ice storm`, `Frozen tomb`, `Crystal wall`, `Water swirl`, `Water cove`, `Great wave`, `Thunder cleave`, `Lightning strike`, `Snake bite`, `Poison dome`.
  - **Coups d'épée** : `Sword slash`, `Golden cleave`.
- **Vote à l'aveugle** : trois juges neufs par lot, images fixes, v136 contre v137. La nouvelle version gagne à 3 voix sur 3 pour les 36 effets. Rien n'a été retouché après le vote, sauf deux textures de `Sunburst` qui étaient remplacées par erreur par celles d'un autre effet.
- **Le Niagara System se monte tout seul.** Le .zip d'un effet contient maintenant `vfx_niagara_build.py`. Quand les plugins **Niagara Toolsets** et **Toolset Registry** sont activés (Edit > Plugins, livrés avec Unreal 5.8, expérimentaux), le script d'import crée aussi `NS_<nom de l'effet>`. Sans eux, la notice .txt marche comme avant.
- **Corrigé après essai dans Unreal** : **Local Space** est coché (l'effet tourne avec son acteur), les **Mesh Renderer** ont un **Sort Order Hint**, et une texture restée en 32 px est relancée toute seule.
- **8 nouveaux nœuds** : **Sharp Rays**, **Moon Phases**, **Soul (ghost)**, **Leaf**, **Thrown Liquid**, **Lightning Star**, **Frost Ferns** et **Painted Puff**.
- **Deux effets ne bouclent plus** : `Water swirl` (2,8 s) et `Black hole` (3,6 s) ont maintenant un début et une fin.
- **Reste faible, d'après les juges** : la vague est coupée net sur ses côtés, la fumée d'`Explosion` flotte à la fin, la lame de `Giant sword` est trop blanche, la boule de `Black hole` semble posée au-dessus du disque, les fantômes de `Soul wisps` se ressemblent, les bouffées de poussière sont trop séparées.
- **Inventé** : les fins de plusieurs effets, absentes des clips de référence.

- Vérifié dans Chromium : 108 flipbooks, 310 textures, 145 meshes et 220 types de nœuds compilent ; les 41 effets s'exportent, leurs scripts passent sur un faux module `unreal`.
- **Dans Unreal 5.8.4** : 9 effets de la v136 ont été importés et montés par script sans erreur (Great wave, Arcane portal, Heal aura, Sword slash, Crystal wall, Explosion, Orbital strike, Crystal comet, Lightning strike). **Les effets de la v137 n'ont pas encore été testés dans Unreal.** Le module **Rotate Around Point** n'est pas encore posé par le script : il l'écrit dans l'Output Log, à ajouter à la main.
- L'exe Windows 1.48.0 est construit mais pas lancé ici.

## Nouveautés v136 : Great wave refaite, huit effets polis (23 décembre 2026)

- **Great wave** est refaite : une vraie vague creuse, avec une lèvre qui retombe, de l'écume et des filets de lumière qui montent (textures qui défilent, sans flipbook). Le mesh `Rolling wave` se fabrique dans l'outil avec le nœud **Revolve (Lathe)**.
- **Cursed ground** : un tourbillon violet tourne sous les fissures, à la place du centre noir.
- **Ice arrow** : les cristaux de l'impact sont plus grands, plus clairs, avec un bord lumineux (Fresnel).
- **Orbital strike** : des braises restent dans la fumée, qui dure plus longtemps. **Ice burst** : cristaux plus bleus.
- **Moins de blanc brûlé** : `Prism laser`, `Spirit orb` et `Crystal comet`.
- **Vote à l'aveugle** (3 juges neufs, images fixes, v135 contre v136) : ces 8 effets gagnent à 3 voix sur 3. La nouvelle `Explosion` a perdu (1 sur 3), elle reste comme avant. Retouchés après le vote : les côtés de `Great wave` et le bord lumineux d'`Ice arrow`.
- **Reste faible, d'après les juges** : la vague ressemble encore à une feuille coupée sur les côtés, l'impact d'`Orbital strike` est trop blanc, la fumée d'`Explosion` devient brune trop vite, la tache de givre d'`Ice burst` est plate.
- **Ajoutés** : 3 textures et 1 mesh.

- Vérifié dans Chromium : 97 flipbooks, 147 textures, 87 meshes et 212 types de nœuds compilent ; les 41 effets s'exportent et leurs scripts passent sur un faux module `unreal`.
- **Pas encore testé dans Unreal.** L'exe Windows 1.47.0 est construit mais pas lancé ici.

## Nouveautés v135 : plus de Custom Code dans les effets (23 décembre 2026)

- **Les 41 effets n'utilisent plus aucun nœud Custom Code.** Chaque morceau de code est devenu un nœud avec un nom et des réglages. Custom Code existe toujours dans l'outil, et il reste dans quelques anciens flipbooks de la bibliothèque que les effets n'utilisent plus.
- **18 nouveaux nœuds** : **Prism Rays**, **Painted Arrow**, **Trail Threads**, **Orbit Ribbons**, **Splash Tongues**, **Opening Ring**, **Cartoon Beam**, **Curling Splash**, **Growing Lobes**, **Torn Sheets**, **Splash Crown**, **Energy Pillar**, **Opening Arch**, **Thin Star**, **Spikes from the Ground**, **Water Blades**, **Slanted Threads** et **Jagged Line**.
- **Effets repris** : `Prism laser` (impacts en rayons colorés, bouts de rayon peints), `Spirit orb` (fils qui sortent et rentrent, rubans), et des retouches sur `Frozen tomb`, `Explosion`, `Comet` et `Cursed ground`.
- **Vote à l'aveugle sur 10 effets** (3 juges neufs, images fixes, version précédente contre nouvelle). Gardés : `Prism laser`, `Spirit orb`, `Frozen tomb` et `Explosion` (3 voix sur 3), `Comet` et `Cursed ground` (2 sur 3). Perdus : `Great wave` (1 sur 3) et `Ice arrow` (0 sur 3), revenus à la v134 ; `Heal aura` (0 sur 3) et `Ice burst` (1 sur 3), adoucis après le vote. La traînée de `Comet` a aussi été retouchée après le vote.
- **Reste faible, d'après les juges** : cœurs trop blancs (laser, orbe, comète), `Great wave` qui ressemble à un dôme posé, cristaux ternes d'`Ice arrow`, fumée brune et plate d'`Explosion`, centre noir et vide de `Cursed ground`.
- **Petites différences** : les effets Valorant (`Poison dome`, `Snake bite`, `Nova pulse`, `Sky laser`, `Water cove`) sont presque identiques à la v134. Le nuage de `Poison dome` a perdu ses fils fins à la fin, et les barres de fin de `Sky laser` sont moins nombreuses. Cette comparaison a été faite à l'œil, sans vote.
- **Ajoutés** : 4 flipbooks, 9 textures et 2 meshes.

- Vérifié dans Chromium : 97 flipbooks, 144 textures, 86 meshes et 212 types de nœuds compilent ; les 41 effets s'exportent et leurs scripts passent sur un faux module `unreal`.
- **Pas encore testé dans Unreal.** L'exe Windows 1.46.0 est construit mais pas lancé ici.

## Nouveautés v134 : les autres effets passent aux textures qui défilent (23 décembre 2026)

- **34 effets sur 41** ont maintenant au moins une texture qui défile (**Panner**). Les 7 autres n'en ont pas besoin : `Torch`, `Campfire`, `Explosion`, `Ground slam`, l'encre et les deux coups d'épée simples.
- **Torch et Campfire reprennent leur flipbook de flamme** : c'est lui qui rend le mieux pour un petit feu, la version qui défilait était moins propre.
- **Refaits sans flipbook en boucle** : `Poison dome` (les pétales et leur lumière), `Snake bite` (la flaque d'acide), `Sky laser` (la colonne, les barres, le pied en feu et les branches brûlées).
- **Lumière qui coule** : `Heal aura`, les colonnes de lumière du soleil, de la lune et du verdict, les runes au sol, les fissures, les feux au pied des effets, les traînées des comètes et des projectiles, l'eau et les tourbillons.
- **Polissage** : les cristaux d'`Ice burst` et de `Frozen tomb` ont des arêtes claires et une lumière à l'intérieur (Fresnel) ; la boule de feu d'`Explosion` s'efface plus tôt sous la fumée et ne fait plus de croûte brune.
- Dans la liste des calques, **Panner** s'affiche aussi quand seule la seconde texture défile.
- **Ajoutées** : 12 textures, dont `Streaks of light` et `Fade upward` pour fabriquer une colonne de lumière. Les anciens flipbooks restent dans la bibliothèque.
- **Pas encore fait** : `Great wave`, `Ice arrow`, `Spirit orb` et `Prism laser` seront repris plus en profondeur ; beaucoup de préréglages utilisent encore Custom Code. Ces versions n'ont pas encore passé de vote à l'aveugle.

- Vérifié dans Chromium : 93 flipbooks, 135 textures, 84 meshes et 194 types de nœuds compilent ; les 41 effets s'exportent et leurs scripts passent sur un faux module `unreal`.
- **Pas encore testé dans Unreal.** L'exe Windows 1.45.0 est construit mais pas lancé ici.

## Nouveautés v133 : des textures qui défilent (Panner) à la place des flipbooks (23 décembre 2026)

- **Panner dans l'espace Effect.** Un calque avec une texture fixe a un groupe **Texture that flows (Panner)** : `Speed X`, `Speed Y`, `Tiling U`, `Tiling V`, `Layout` (à plat, ou **Around the center** pour un portail ou un tourbillon) et `Twist`. Dans la liste des calques, **Panner** est écrit en doré sous le nom des calques qui défilent, et **Flipbook** sous ceux qui jouent encore des images.
- **Trois textures en plus, facultatives** : **+ Second texture** (multiplie, ajoute ou coupe), **+ Distortion** (de l'eau ou du feu qui ondule) et **+ Mask** (la forme générale). Chacune, sauf le masque, a ses vitesses. **+ Dissolve** marche maintenant aussi sur les sprites, et peut défiler.
- **Sans couture** : si la texture ne se répète pas bien, l'outil le signale et le bouton **Make it seamless** corrige les bords.
- **Pendant la fabrication d'une texture** : le nœud **Texture Output** a `Scroll X`, `Scroll Y` et `Live nodes`, pour voir la texture défiler sans en faire un flipbook.
- **Script Unreal** : le matériau reçoit un vrai nœud **Panner** avec des paramètres `SpeedX` et `SpeedY`, modifiables dans une Material Instance. La texture est importée en image fixe, réglée sur Wrap ou Clamp.
- **Effets refaits sans flipbook** : `Water tide` (bords blancs en Fresnel, eau qui coule), `Water cove` (le dôme et l'écume ; sa fermeture et sa rupture restent des flipbooks), `Arcane portal`, `Campfire`, `Torch` (la flamme ; la fumée reste un atlas).
- **4 nouveaux nœuds** à la place de Custom Code : **Wave Crest**, **Curved Strokes**, **Random Bars** et **Tongues**. **Voronoi Cells** a une sortie **Light on water**.
- **Ajoutés** : 14 textures et 2 meshes. Les anciens flipbooks restent dans la bibliothèque, pour les effets déjà enregistrés.
- **Pas encore fait** : les autres effets jouent encore des flipbooks, et beaucoup de préréglages utilisent encore Custom Code.

- Vérifié dans Chromium : 93 flipbooks, 123 textures, 84 meshes et 194 types de nœuds compilent ; les 41 effets s'exportent et leurs scripts passent sur un faux module `unreal`.
- **Pas encore testé dans Unreal.** L'exe Windows 1.44.0 est construit mais pas lancé ici.

## Nouveautés v132 : Poison dome et Sky laser refaits (23 décembre 2026)

- **Poison dome** est refait d'après le clip de Viper (Valorant), avec la méthode de la v130 : une éclaboussure dont les bras s'enroulent, un nuage plein de lumière, une étoile de gaz, un dôme bosselé qui naît d'un coup, puis des lignes sombres qui dessinent les pétales. Le dôme est plus haut, avec des côtés droits et un sommet rond. À la fin, chaque pétale rétrécit : cette disparition est inventée, le clip ne la montre pas.
- **Sky laser** est refait d'après deux clips de Brimstone (Valorant) : un premier rayon, huit rayons qui s'écartent, un anneau holographique qui monte, des pointes de lumière au sol, un éclair blanc avec des éclats, une colonne à cœur blanc et barres orange, des flammes fines et des branches brûlées au pied, puis des rubans rouges et un dernier rayon qui s'éteint. Il dure maintenant 6,6 s au lieu de 5 s, comme dans le clip ; `Poison dome` dure 6 s.
- Les deux nouvelles versions ont gagné **3 votes sur 3** à l'aveugle contre celles de la v131. De petites retouches (taille du nuage, largeur du cœur du laser, braises) ont été faites après ces votes.
- **Ajoutés** : 9 flipbooks, 2 textures et 6 meshes, tous modifiables par **Edit its graph**. Les graphes `Toxic petals`, `Beam bars` et `Aiming beams` ont changé de dessin.
- **Ce qui reste plus faible que les clips** : dans `Poison dome`, les cellules sont plus régulières et la coque moins transparente ; dans `Sky laser`, les branches brûlées sont plus lisses et les flammes du pied plus raides. Le laser n'éclaire pas le décor.
- Le test d'export `tests/effect-check.js` regarde maintenant un effet toutes les 0,04 s au lieu de 24 fois en tout : il ratait les calques très courts.

- Vérifié dans Chromium : 93 flipbooks, 109 textures, 82 meshes et 190 types de nœuds compilent ; les 41 effets s'exportent et leurs scripts passent sur un faux module `unreal`.
- **Pas encore testé dans Unreal.** L'exe Windows 1.43.0 est construit mais pas lancé ici.

## Nouveautés v131 : les smokes de Harbor, Snake bite refait (23 décembre 2026)

- **Deux nouveaux effets** étudiés image par image sur des clips de Harbor (Valorant) vus sur gamevfxdb.com (41 en tout) :
  - `Water cove` (la sphère d'eau, Cove) : fils dorés, lames d'eau qui ferment le dôme, bouclier blanc et or, fissure, dôme d'eau au bord blanc, puis le dôme se déchire en longs rubans ;
  - `Water tide` (le mur d'eau, High Tide) : un mur courbe avec une crête d'écume, des reflets, du sable et des fils dorés. Le clip ne montre ni la naissance ni la fin du mur : elles sont inventées.
- **Snake bite** est refait avec la méthode de la v130 : couronnes plus fines et plus nombreuses, bonne chronologie, flaque au bord déchiré qui sèche par trous. La nouvelle version a gagné 3 votes sur 3 à l'aveugle contre la v130. Les dernières petites retouches (couleurs, bulles, hauteur des pointes) ont été faites après ce vote.
- **Deux nouvelles options des calques mesh** (espace **Effect**, groupe **Look**) :
  - `Rim hardness` : le bord d'une forme ronde devient un trait net, dessiné, au lieu d'un dégradé ;
  - `Frames without blending` : montre une image du flipbook à la fois, pour des contours nets sur un mouvement rapide.
- `X forward cm` et `Y right cm` vont maintenant de -1000 à 1000. Un flipbook qui tourne en boucle sur un mesh avec un `Tiling U`, un `Scroll U` ou le MatCap suit maintenant le temps de l'effet, comme le nœud `Time` du matériau exporté.
- **Ajoutés** : 8 flipbooks, 4 textures et 3 meshes, tous modifiables par **Edit its graph**.
- **Ce qui reste plus faible que les clips** : dans `Snake bite`, les éclaboussures sont plus découpées et moins transparentes que dans le clip ; dans `Water cove`, la fissure est plus régulière et les lames montent déjà trop haut au début ; dans `Water tide`, les fils dorés se ressemblent et le motif se répète. La lumière des effets n'éclaire pas le décor.

- Vérifié dans Chromium : 84 flipbooks, 107 textures, 76 meshes et 190 types de nœuds compilent ; les 41 effets s'exportent et leurs scripts passent sur un faux module `unreal` ; les deux options ont leur test (`tests/look-check.js`).
- **Pas encore testé dans Unreal**, surtout les matériaux avec `Rim hardness` et `Frames without blending`. L'exe Windows 1.42.0 est construit mais pas lancé ici.

## Nouveautés v130 : Nova pulse refait et jugé à l'aveugle (22 décembre 2026)

- **Nova pulse** est entièrement refait, avec une nouvelle méthode : le clip est mesuré image par image, un regard neuf critique la version, l'effet est refait, puis des juges qui n'ont pas fait le travail comparent l'ancienne et la nouvelle version au clip sans savoir laquelle est laquelle. La nouvelle version a gagné 3 votes sur 3.
- **Ce qui change** : l'explosion arrive au bon moment (elle avait environ 0,3 s de retard), le faux dôme violet a disparu, la vague violette s'ouvre et laisse le sol libre, le pilier passe d'une jupe sombre à un ruban puis à un entonnoir suspendu, et les croissants violets virent au corail en s'amincissant.
- **Ajoutés** : le flipbook `Nova burst`, cinq textures (`Thin star`, `Nova band`, `Pink light wall`, `Brush stroke`, `Thin out`) et quatre meshes (`Golden halo`, `Golden loops`, `Crescent, right side`, `Shards`), tous modifiables par **Edit its graph**.
- **Ce qui reste plus faible que le clip** : le pilier est plus simple et plus étroit, sans replis ni bord violet foncé ; l'explosion manque de boules de feu autour ; les éclairs jaunes restent un peu géométriques. Les croissants et les éclairs sont plats, donc très fins vus de côté. La main d'Astra n'est pas refaite et la lumière n'éclaire pas le décor.

- Vérifié dans Chromium : 76 flipbooks, 103 textures, 73 meshes et 190 types de nœuds compilent ; `Nova pulse` s'exporte et son script passe sur un faux module `unreal` (16 matériaux, 24 calques).
- **Pas encore testé dans Unreal.** L'exe Windows 1.41.0 est construit mais pas lancé ici.

## Nouveautés v129 : Snake bite et Nova pulse plus proches de leur clip (22 décembre 2026)

- **Snake bite** : les éclaboussures sont des couronnes de liquide qui s'ouvrent vers l'extérieur, gonflent, puis se défont en filets qui s'enroulent. À la fin, la flaque sèche : des trous s'ouvrent partout, comme dans le clip (avant, elle disparaissait d'un coup).
- **Nova pulse** : le pilier passe du cône à l'entonnoir puis au ballon, avec de larges rubans violet sombre aux bords nets. De grandes boucles dorées restent autour de lui. L'explosion finale manquait : elle est ajoutée (étoiles, lignes brisées dorées, feu, croissants violets et roses).
- **Ajoutés** : le flipbook `Acid pool drying` et quatre meshes, `Golden hoops`, `Golden knot`, `Golden broken lines` et `Crescents`, tous modifiables par **Edit its graph**.
- **Ce qui diffère encore des clips** : toutes les couronnes de Snake bite viennent du même flipbook, donc leurs pointes se répètent quand on regarde de près ; le feu de l'explosion de Nova pulse est plus rond ; la main d'Astra n'est pas refaite ; la lumière des effets n'éclaire pas le décor.

- Vérifié dans Chromium : 75 flipbooks, 98 textures, 69 meshes et 190 types de nœuds compilent ; les deux effets s'exportent et leurs scripts passent sur un faux module `unreal`.
- **Pas encore testé dans Unreal.** L'exe Windows 1.40.0 est construit mais pas lancé ici.

## Nouveautés v128 : quatre effets dans le style de Valorant (22 décembre 2026)

- **Quatre nouveaux effets** étudiés image par image sur des clips de Valorant vus sur gamevfxdb.com (39 en tout) : `Poison dome` et `Snake bite` (Viper), `Nova pulse` (Astra), `Sky laser` (la frappe orbitale de Brimstone). Peu d'effets, mais proches du clip : mêmes étapes, mêmes couleurs, même rythme. Tout est refait avec les nœuds de l'outil, aucune image du site ni du jeu n'est reprise.
- **Nouvelles options des calques mesh** (espace **Effect**, groupe **Look**) :
  - `Rim (Fresnel)` : le bord d'une forme ronde s'allume, avec `Rim thinness`, `Opacity at the center` et `Rim color` ;
  - `Texture follows the view (MatCap)` : la texture reste face à la caméra et se courbe avec la forme (l'intérieur du dôme) ;
  - `Front faces only` : l'arrière d'un dôme ne se voit plus à travers l'avant.
- **Size curve** a un nouveau choix, `Pop, then hold` : la taille finale arrive très vite, puis elle ne bouge plus.
- **Export Unreal** : le script construit ces matériaux (nœuds `Fresnel`, `PixelNormalWS`, `TransformVector`). Un flipbook posé sur un mesh avec un `Tiling U`, un `Scroll U` ou le MatCap est lu par le matériau avec `Time` (paramètre `FramesPerSecond`), sans module Sub UV Animation.
- **6 flipbooks**, **9 textures** et **6 meshes** ajoutés, tous modifiables par **Edit its graph**.
- **Ce qui diffère encore des clips** : les éclaboussures de `Snake bite` s'enroulent moins en fils, le pilier de `Nova pulse` a des rubans moins nets, et la lumière des effets n'éclaire pas le décor.

- Vérifié dans Chromium : 74 flipbooks, 98 textures, 65 meshes et 190 types de nœuds compilent ; les 39 effets s'exportent et leurs scripts passent sur un faux module `unreal` ; les nouvelles options ont leur test (`tests/look-check.js`).
- **Pas encore testé dans Unreal** : les quatre effets et les matériaux avec Fresnel, MatCap et flipbook lu avec Time. **Pas testé non plus** : un vrai téléphone, une vraie carte graphique, et l'exe Windows 1.39.0, construit mais pas lancé ici.

## Nouveautés v127 : effets plus fidèles, nœud Revolve (22 décembre 2026)

- **Nouveau nœud `Revolve (Lathe)`** dans l'espace **Mesh** : il fait tourner autour de Z un profil dessiné avec `Curve (editable)`. Avec 4 à 6 côtés et **Shading** = `Flat (faceted)`, on obtient une pointe de flèche, une lame ou un cristal taillé ; avec beaucoup de côtés, un bol ou un vase. Sa fiche est dans le guide des nœuds.
- **Cinq nouveaux effets** d'après des clips de League of Legends vus sur gamevfxdb.com (35 en tout) : `Frozen tomb` (Lissandra), `Holy verdict` (Kayle), `Void circle` (Malzahar), `Ice storm` (Anivia), `Spirit orb` (Ahri). Tout est refait avec les nœuds de l'outil, aucune image du site ni du jeu n'est reprise.
- **Six effets de la v126 repris** en les comparant à leur clip : `Ice arrow` (vraie flèche, faite avec Revolve), `Prism laser` (plus jaune, éclats aux points touchés), `Spinning axe` (rose et orange), `Moon strike` (deux traînées, rayon plus doux), `Giant sword` (grande épée au moment de l'impact), `Sunburst` (éclat plus plein, fumée violette).
- **8 textures** et **2 meshes** (`Tomb of ice`, `Ring of eight swords`) ajoutés.
- **Speed** d'un calque peut être négatif : l'orbe de `Spirit orb` revient ainsi vers son point de départ.

- Vérifié dans Chromium : 68 flipbooks, 89 textures, 59 meshes et 190 types de nœuds compilent ; les 35 effets s'exportent et leurs scripts passent sur un faux module `unreal` ; Revolve donne un volume fermé dont les faces regardent dehors, avec la hauteur sur Z (`mesh-nodes-check.js`).
- **Pas encore testé dans Unreal** : les cinq nouveaux effets, les six repris et les meshes de Revolve. **Pas testé non plus** : un vrai téléphone, une vraie carte graphique, et l'exe Windows 1.38.0, construit mais pas lancé ici.

## Nouveautés v126 : dix effets inspirés de League of Legends (22 décembre 2026)

- **Dix nouveaux effets** dans **Ready-made** (30 en tout), d'après des clips vus sur gamevfxdb.com : `Prism laser` (Lux), `Sunburst` (Leona), `Giant sword` (Garen), `Spinning axe` (Darius), `Moon strike` (Diana), `Black hole` et `Falling star` (Aurelion Sol), `Great wave` (Nami), `Ice arrow` (Ashe), `Cursed ground` (Morgana). Ce sont des versions simplifiées : formes, rythme et couleurs. Tout est refait avec les nœuds de l'outil, aucune image du site ni du jeu n'est reprise.
- **15 textures** (anneaux, soleil, sol en hexagones, galaxie, épée de lumière, vague, laser…) et **5 meshes** (`Spinning blade`, `Laser cards`, `Laser aim line`, `Great wave`, `Ice arrow`) ajoutés à la Library.
- **Case Unreal look**, dans la vue Effect, à côté de **Bloom** : halo plus faible et tons moyens plus sombres, pour se rapprocher de ce que montre Unreal. Réglée à l'œil sur des captures d'UE 5.8.4. Elle ne change que la vue, pas l'export.
- **Notice Niagara corrigée** après l'essai de la v125 dans UE 5.8.4 :
  - le manche de la torche et les bûches n'apparaissaient qu'au bout de 2 s : les calques en boucle de quelques particules passent de **Spawn Rate** à **Spawn Burst Instantaneous**, et un mesh permanent vit 0,1 s de plus que la boucle ;
  - un **seul** module **Dynamic Material Parameters** suffit : **Write Parameter Index 1** sur `Float`, puis **Index 1 Param 1** pour le dissolve ;
  - `Scale : Z × 0` n'existe pas dans **Add Velocity** : c'est un **Set Parameters** sur `Particles.Velocity`, juste après.
- **Script d'import** : il décoche **Recompute Normals** (LOD 0), qui lissait les facettes des rochers et des cristaux.

- Vérifié dans Chromium : 68 flipbooks, 81 textures, 57 meshes et 189 types de nœuds compilent ; les 30 effets s'exportent et leurs scripts passent sur un faux module `unreal`, sans fils croisés ; VFX Check ne signale rien sur les 15 textures ajoutées. `effect-material-check.py` contrôle aussi que **Recompute Normals** est décoché.
- **Pas encore testé dans Unreal** : les dix nouveaux effets, le script qui décoche **Recompute Normals**, et la notice corrigée relue en entier. **Pas testé non plus** : un vrai téléphone, une vraie carte graphique, et l'exe Windows 1.37.0, construit mais pas lancé ici.

## Nouveautés v125 : des effets bien plus beaux (22 décembre 2026)

- **Sword slash** refait : une traînée fine (`Slash Trail` et `Slash Smear`), un **Lerp** entre deux couleurs et une texture de **dissolve** qui déchire la lame de la queue vers la tête. Le mesh n'est plus rempli en entier.
- **Campfire** refait : feu bas et compact, avec bûches, pierres et braises. Les flammes étroites sont passées dans un nouvel effet, **Torch**.
- **Explosion, Heal aura, Lightning strike, Ground slam, Ice burst, Arcane portal, Ink dash** repris, chacun avec sa caméra.
- **Dix nouveaux effets** dans **Ready-made** : `Blade forest`, `Orbital strike`, `Crystal wall`, `Crystal comet`, `Soul wisps`, `Thorn ring`, `Water swirl`, `Thunder cleave`, `Star blessing`, `Golden cleave`. Ils s'inspirent de clips vus sur gamevfxdb.com (Honkai: Star Rail et Granblue Fantasy: Relink) : formes, rythme et couleurs. Tout est refait avec les nœuds de l'outil, aucune image du site ni des jeux n'est reprise.
- **Nouveau nœud Volume Smoke** : un vrai nuage en 3D, éclairé d'un côté, qui sert à l'explosion, à la poussière et à la fumée. Sa fiche est dans le guide des nœuds.
- **Calques mesh de l'espace Effect** : une case **Dissolve texture (optional)** et un groupe **Colors and dissolve** (deuxième couleur, seuil au début et à la fin, douceur, départ par la queue, bord lumineux). Le script d'import crée les mêmes nœuds dans le matériau Unreal.
- **Vue Effect** : un vrai sol, et des sprites qui s'y fondent comme avec Depth Fade.
- **Notice Niagara** corrigée : **Playback Mode** = `Loops Per Second` et **Play Rate** = images par seconde / (images - 1), plus une ligne sur le Bloom, plus faible par défaut dans Unreal.
- 14 textures, 12 meshes et 1 flipbook ajoutés. `Flame · drop minus circles` n'a pas bougé.

- Vérifié dans Chromium : 68 flipbooks, 66 textures, 52 meshes et 189 types de nœuds compilent ; les 20 effets s'exportent et leurs scripts passent sur un faux module `unreal`, sans fils croisés ; VFX Check ne signale rien sur les textures ajoutées. `Frost spread` reste visible sur sa dernière image, c'est voulu : le givre reste au sol. Le test `v111-check.js` attendait 4 calques dans Sword slash, il lit maintenant le nombre réel (5).
- **Pas encore testé dans Unreal** : les 20 effets, le matériau avec dissolve et Lerp, et son **deuxième Dynamic Material Parameters** (Parameter Index 1), à régler à la main dans Niagara. **Pas testé non plus** : un vrai téléphone, une vraie carte graphique, et l'exe Windows 1.36.0, construit mais pas lancé ici.

## Nouveautés v124 : un nœud ne suit plus la souris (22 décembre 2026)

- **Le bug** : un clic sur un nœud ouvre l'**Inspector**, qui prend une partie du graphe. Quand il s'ouvrait avant la fin du clic, le graphe ne voyait pas le bouton se relâcher. Après un réglage, le nœud suivait alors la souris. Cela arrivait surtout au nœud **Output**, tout à droite, mais aussi aux autres.
- **Corrigé partout** (Flipbook, Texture, Mesh) : l'**Inspector** attend la fin du clic pour s'ouvrir, et un relâchement manqué arrête toujours le déplacement.
- **Le nœud cliqué reste visible** : si l'**Inspector** s'ouvre par-dessus, le graphe se décale juste assez pour le montrer. Un double-clic sur un nœud de droite n'est plus coupé en deux par le panneau.

- Vérifié dans Chromium : le bug est reproduit sur la v123 dans les trois espaces et a disparu dans la v124 (nouveau test `tests/drag-release-check.js`), plus les tests d'interface sur PC et téléphone.
- **Pas encore testé** : l'exe Windows 1.35.0, construit mais pas lancé ici.

## Nouveautés v123 : la bonne couleur pour les Rocks (22 décembre 2026)

Seul l'export d'un effet change. Tout vient des essais de la v121 et de la v122 dans UE 5.8.4.

- **Rocks, Crystals** : dans Unreal, ils s'affichaient violets et rouges. Le matériau `MI_<effet>_Lit` multipliait la couleur par les **Vertex Colors** du mesh, qui sont des masques. Il n'utilise plus que **Particle Color**, comme l'app.
- **Notice, Update Mesh Orientation** : l'axe s'appelle **Rotation Vector**, et sa valeur donne maintenant la bonne vitesse (les Rocks tournaient 28 % trop vite).
- **Notice, Rotate Around Point** : **Rotation Rate** en tours par seconde.
- **Notice, fumée sombre** : elle paraît plus sombre dans Unreal que dans l'app, à cause du **Tone Mapper**. La notice dit quoi monter.

- Confirmé dans UE 5.8.4 sur la v121 et la v122 : `Sword slash` orienté et déroulé comme dans l'app, fumée et feu adoucis au sol, **DepthFadeDistance**, érosion du Packed VFX mask, orientation au hasard des Rocks. La couleur des Rocks y a été essayée sur une copie du matériau.
- **Pas encore testé** : les fichiers sortis de la v123 dans Unreal, `Heal aura` complet, un vrai téléphone. L'exe Windows 1.34.0 est construit mais n'a pas été lancé ici.

## Nouveautés v122 : rotations des meshs justes dans les notices Niagara (22 décembre 2026)

Seule la notice `_Niagara.txt` d'un effet change. Les unités ont été mesurées dans UE 5.8.4.

- **Mesh orienté** (la lame de `Sword slash`) : l'angle se saisit maintenant dans **Mesh Renderer > Meshes > Rotation**, en degrés. Avant, la notice le mettait dans **Initial Mesh Orientation**, qui compte en tours : la lame partait de travers.
- **Mesh au hasard** (`Rocks`, `Crystals`) : **Initial Mesh Orientation** avec **Use Rotation Vector** coché, et des valeurs en tours.
- **Update Mesh Orientation** : **Rotation Rate** est donné en tours par seconde (420 °/s = 1.167).

- Vérifié dans Unreal par saisie directe : l'angle de la lame et l'unité de **Rotation Rate**. Vérifié ici : les notices des 9 effets prêts.
- **Pas encore testé** : le tirage au hasard de l'orientation, et l'unité de **Rotate Around Point** (la notice donne les degrés et les tours). L'exe Windows 1.33.0 est construit mais n'a pas été lancé ici.

## Nouveautés v121 : effets plus proches de l'app dans Unreal, encre sans liseré (22 décembre 2026)

- **Fumée et feu au sol** : dans l'export d'un effet, les matériaux de sprites ont un **Depth Fade**. Le sprite s'adoucit au contact du sol au lieu d'être coupé net. La distance se règle dans l'instance de matériau avec **DepthFadeDistance** (en centimètres). Les calques à plat sur le sol n'en ont pas, sinon ils disparaîtraient : leur matériau finit par `_Ground`.
- **Rocks, Crystals et autres meshs opaques** : le script crée `MI_<effet>_Lit`, un matériau **Default Lit** prévu pour les particules mesh, avec la couleur donnée par **Particle Color**. Avant, il fallait en fabriquer un. La notice donne son nom.
- **Encre** : plus de liseré bleuté sur fond sombre. La couleur des exemples d'encre est maintenant le même noir jusqu'aux bords transparents (avant, les bords étaient plus clairs et bleutés). Un projet déjà enregistré garde ses anciennes couleurs : recharge l'exemple, ou mets la première couleur de la rampe de **Flipbook Output** aussi sombre que la dernière.

- Vérifié dans Chromium : `scripts/check.sh`, `tests/ink-check.js`, et les scripts des 9 effets prêts avec un **faux** module `unreal`.
- **Pas encore testé** : ces trois changements dans Unreal, un vrai téléphone. L'exe Windows 1.32.0 est construit mais n'a pas été lancé ici.

## Nouveautés v120 : scripts d'import Unreal plus sûrs (22 décembre 2026)

Rien ne change dans les images ni dans les meshs. Seuls les scripts et les notices exportés changent.

- **Matériaux des meshs dans Effect** (`Sword slash` : `M_Soft_Glow_Mesh`, `M_Trail_Gradient_Mesh`) : ils ne compilaient pas dans UE 5.8.4, car le fil **Param1** du **Dynamic Parameter** n'était pas branché. Corrigé.
- **Texture Packed avec un canal Erosion** : même défaut, trouvé en relisant le script. L'érosion n'était donc pas reliée à **Param1**, sans aucun message. Corrigé. (Déduit du même défaut, pas constaté dans Unreal.)
- **Plus d'échec muet** : chaque fil est vérifié. S'il ne se branche pas, le script réessaie, puis l'écrit dans l'**Output Log**. À la fin, l'export d'un effet affiche « ready » seulement si tout est branché, sinon la liste des problèmes.
- **Nanite** : Unreal l'active tout seul sur un mesh importé, or il ne dessine pas les matériaux translucides ou additifs. Le script d'un effet le désactive sur ses meshs. Pour un FBX exporté seul, désactive-le à la main.
- **Notices Niagara** : pour **Sub UV Animation**, elles demandent maintenant de cocher **Use Start Frame** et **Use End Frame** (sinon End Frame reste à 63), et de passer **Define SubUV Setup Manually** sur **Manual** avec **Manual SubImage Size** (sinon l'animation peut rester sur la première image).

- Vérifié avec un **faux** module `unreal`, qui refuse maintenant le nom **Param1** comme le vrai : les 9 effets prêts, un flipbook et la texture Packed, sans aucun avertissement.
- Essayé dans UE 5.8.4 sur une copie du script : la correction de **Param1** fait compiler les 2 matériaux de `Sword slash`.
- **Pas encore testé** : les fichiers sortis de la v120 dans Unreal, le déplacement de la texture par **Param1** à l'image, la désactivation de **Nanite** par le script, un vrai téléphone. L'exe Windows 1.31.0 est construit mais n'a pas été lancé ici.

## Nouveautés v119 : Mesh, Effect et Lightning plus légers (22 décembre 2026)

Aucun réglage ne change. Ce qui est plus rapide :

- **Lightning** : le nœud le plus lourd de l'outil. Chaque pixel recalculait tout le tracé de l'éclair ; il est maintenant calculé une seule fois par éclair. Environ 10 fois moins de travail pour la carte graphique.
- **Espace Effect** : les textures des calques se calculent par petits morceaux. La page ne se fige plus pendant ce temps (0,4 s au lieu de 3,5 s au pire sur l'exemple `Portal`, mesuré sans carte graphique), et changer d'effet arrête le calcul de l'ancien. Un téléphone ne reçoit plus une planche entière d'un coup.
- **Espace Mesh** : pendant la lecture, le mesh, les images des nœuds et la vue des UVs déjà calculés sont gardés et rejoués aux tours suivants. Le fil de fer (**Wire**) d'un mesh animé n'est plus reconstruit à chaque image.
- **Au repos** : quand rien ne joue et que rien ne bouge, l'outil passe de 60 à 8 vérifications par seconde, et se réveille au premier geste. Environ 3 fois moins de processeur en pause (7 fois dans Effect) : moins de batterie sur téléphone.
- **GIF preview** : fichier identique, écrit 2 à 3 fois plus vite. **Écran d'accueil** : cartes à 30 images par seconde au lieu de 60.

Deux exports corrigés, trouvés en testant la v118 dans **UE 5.8.4** :

- **Script `_import_unreal.py`** : il s'arrêtait avant de créer les matériaux (la taille des boîtes de commentaire n'est pas accessible en Python). Il n'y a plus de boîtes : l'explication est dans le champ **Desc** des nœuds de fin de chaque groupe.
- **FBX** : Unreal refusait le fichier (« Cannot open FBX file »). La date écrite dans le fichier ne correspondait pas à son identifiant. C'est corrigé.

- Vérifié dans Chromium, sans carte graphique : 118 exemples Flipbook et Texture comparés à la v117, aucune différence ; 40 exemples Mesh (géométrie, UVs, normales, FBX, OBJ, VAT), aucune différence. Pour **Lightning**, comparé à la v118, le tracé est le même ; quelques pixels au bord des traits diffèrent, de 2 niveaux sur 255 au plus sur les exemples et de 5 avec des réglages extrêmes (arrondis). Nouveau test : `tests/v119-check.js`.
- **Pas encore testé** : une vraie carte graphique, un vrai téléphone. Les deux corrections ont été essayées dans UE 5.8.4 sur des fichiers de la v118 modifiés à la main ; les fichiers sortis de la v119 (avec **Desc**) y restent à tester. L'exe Windows 1.30.0 est construit mais n'a pas été lancé ici.

## Nouveautés v118 : une encre propre jusqu'à la dernière image (22 décembre 2026)

- **Ink Smoke** : en fin de vie, les filaments se repliaient jusqu'à devenir du grain. Maintenant ils s'élargissent, s'adoucissent et pâlissent, comme de l'encre qui fond dans l'eau. Nouveau réglage **Soft end** (groupe **Ink**) : 0 = filaments fins et nets jusqu'au bout, 1 = très doux. Il vaut 0.7 par défaut, donc un projet fait en v117 change un peu d'aspect à la fin ; mets-le à 0 pour garder des filaments nets.
- `Ink puff` et `Ink shockwave` ont moins de petits plis.
- Nouvel exemple `Ink wisps atlas 4×4` : 16 volutes d'encre toutes différentes dans une seule texture de 2048 px, à tirer au hasard par particule.

**Dans Niagara, une seule texture suffit** : la planche exportée, un matériau **Translucent**, et **Sub Image Size** égal à la grille dans le **Sprite Renderer** (8 et 4 pour `Ink dash`, 4 et 4 pour l'atlas). Pour un flipbook, ajoute le module **Sub UV Animation**. Pour l'atlas, donne à **SubImage Index** un nombre au hasard entre 0 et 15 à la naissance de la particule.

- Vérifié dans Chromium, sans carte graphique : `scripts/check.sh` (67 flipbooks, 52 textures, 40 meshes, 188 types de nœuds), `tests/ink-check.js` (réglages, boucles, axes, **VFX Check** sans remarque sur les exemples d'encre), `tests/perf-check.js`, `tests/effect-check.js` sur `Ink dash` (script Python contrôlé avec un **faux** module `unreal`), `tests/ui-v108.js`, `tests/phone-check.js` (un seul échec, le double toucher sur le Subgraph déjà noté en v117). Les dernières images de chaque encre ont été comparées à l'œil avec la v117.
- **Pas encore testé** : Unreal, un vrai téléphone, une vraie carte graphique. L'exe Windows 1.29.0 est construit mais n'a pas été lancé.

## Nouveautés v117 : l'encre, en fumée, en taches et au pinceau (22 décembre 2026)

Quatre nouveaux nœuds (espaces Flipbook et Texture), chacun avec sa fiche dans le guide **Nodes** :

- **Ink Smoke** : de l'encre qui se comporte comme une fumée fine. Elle est épaisse là où elle est fraîche, puis se déchire en filaments. **Form** : Dash, Burst, Ring, ou n'importe quelle forme branchée dans **Shape** (une rune, un slash). **Life** : apparaît puis se dissout (One-shot), ou coule sans fin (Loop, pour une traînée). Réglages principaux : **Curl**, **Stretch**, **Wispy**, **Threads**. Les sorties **Body** et **Threads** permettent de colorer séparément la masse et les filaments.
- **Ink Splat** : taches d'encre, avec pointes, gouttes, coulures (**Drips**) et jet dans une direction (**Throw**). Change **Seed** pour une autre tache. Le nœud **Splash** reste là pour la peinture, le sang et l'eau.
- **Brush Stroke** : un coup de pinceau, chargé d'encre au départ et sec à la fin, droit ou courbe (**Bend**), qui peut se dessiner tout seul.
- **Ink Bleed** : n'importe quel masque bu par du papier mouillé.

Prêts à charger dans la **Library** :

- 9 flipbooks : `Ink dash`, `Ink trail, flows forever`, `Ink rising like smoke`, `Ink puff`, `Ink shockwave`, `Ink slash that turns to smoke`, `Rune dissolving into ink`, `Ink stains atlas 2×2`, `Ink stain that hits a wall and drips`.
- 3 textures : `Ink stain with drips`, `Dry brush stroke`, `Ensō circle on wet paper`.
- 1 mesh : `Dash cards along X`, deux plans croisés vers +X pour porter un dash visible de tous les côtés.
- Espace **Effect**, bouton **Ready-made** : `Ink dash`, un effet complet (dash, filaments, explosion d'encre au départ, tache au sol).

Voir l'encre noire : l'aperçu passe tout seul sur un damier clair quand l'image est sombre, le menu de fond a un choix **White**, et l'espace Effect un fond **Paper**.

**Dans Unreal, l'encre noire demande un matériau Translucent** : en Additive, le noir est invisible. L'export choisit déjà Translucent pour ces exemples.

- Vérifié dans Chromium, sans carte graphique : `scripts/check.sh` (66 flipbooks, 52 textures, 40 meshes, 188 types de nœuds), `tests/ink-check.js` (chaque réglage dessine quelque chose, les boucles se ferment, axes et angles, **VFX Check** sans remarque sur les exemples), `tests/perf-check.js`, `tests/effect-check.js` sur `Ink dash`, `tests/phone-check.js`, `tests/ui-v108.js`, `tests/layouts-check.js`. Le script Python exporté pour l'effet `Ink dash` passe son contrôle avec un **faux** module `unreal`.
- Un contrôle de `tests/phone-check.js` échoue, déjà en v116 : juste après le chargement de `Campfire`, la carte graphique simulée est trop lente et le double toucher qui ouvre le Subgraph n'est pas vu. Une fois la planche dessinée, il marche.
- **Pas encore testé** : Unreal, un vrai téléphone, une vraie carte graphique. L'exe Windows 1.28.0 (v116 et v117 réunies) est construit mais n'a pas été lancé.

## Nouveautés v116 : un outil plus rapide et un aperçu plus grand (22 décembre 2026)

**Vitesse** (les images ne changent pas) :

- **Shaders allégés** : chaque nœud envoyait toute la bibliothèque de fonctions à la carte graphique (80 Ko à chaque fois). Il n'envoie plus que ce qu'il utilise. Sur 4 exemples mesurés : environ 30 fois moins de code, préparé 7 à 13 fois plus vite.
- **Curseurs** : pendant qu'on tire un réglage, seule l'image affichée est calculée, en pleine qualité. Le reste de la planche suit dès qu'on s'arrête.
- **Lecture** : les aperçus des nœuds déjà dessinés sont gardés et rejoués, au lieu d'être recalculés à chaque tour. Les étapes de filtres qui ne bougent pas (le flou d'une forme fixe, par exemple) ne sont calculées qu'une fois.
- **Écran d'accueil** : le projet ne se calcule plus derrière. Les miniatures de la Library et les polices se chargent après l'outil.
- Les flous derrière les barres et les fenêtres sont remplacés par des fonds sombres unis.

**Interface** (mêmes couleurs) :

- **Aperçu et planche agrandis sur PC** : dans une fenêtre de 1600 × 900, Result passe d'environ 170 à 310 pixels de côté et Sheet d'environ 60 à 150. La lecture passe sous le graphe. Output settings, Timeline et Export tiennent sur une bande fine : on les déplace par la poignée en pointillés à gauche.
- **Bouton Panel layouts** (en haut, à côté de History, ou clic droit sur un onglet) : **Standard**, **Big preview**, **Big graph**, **Classic** (l'ancienne disposition), et les tiennes avec un nom et **Save**. Une disposition déjà personnalisée n'est pas touchée : choisir **Standard** pour voir la nouvelle.
- Ref, Snap, Emitter, Blend et les canaux R G B A apparaissent quand la souris est sur l'aperçu, au lieu de le couvrir. Une barre dorée et « Rendering 12 / 64 » montrent où en est la planche. Le zoom du graphe est dans la barre du bas.
- **Sur téléphone, la disposition ne change pas.**

- Vérifié dans Chromium, sans carte graphique : `tests/perf-check.js` (105 exemples, 4 réglages chacun : planche identique à 1 niveau sur 255 près, avec et sans les étapes gardées), comparaison avec la v115 sur 106 exemples, `tests/layouts-check.js`, `scripts/check.sh` (57 flipbooks, 49 textures, 39 meshes, 184 types de nœuds), `tests/phone-check.js`, `ui-v108.js`, `path-guard-check.js`, `subgraph-check.js`, `v111-check.js`, `nodes-check.js`, `effect-check.js`, `export-simple.js`. Mesuré sur 2 exemples en 4 × 4 cases de 128 px : curseur de 8 à 33 et de 1 à 12 images par seconde ; processeur pendant la lecture, 3 et 5 fois moins sollicité.
- **Pas encore testé** : un vrai téléphone et une vraie carte graphique (les gains y seront différents). L'espace Mesh n'a pas été optimisé. Les exports n'ont pas changé. L'exe Windows de cette version n'est pas construit : il viendra avec la version suivante (encre).

## Nouveautés v115 : Path Stroke ne doit plus faire planter le téléphone (22 décembre 2026)

Sur le téléphone de Julien, ouvrir un exemple avec le nœud **Path Stroke** fermait l'application, et l'outil ne s'ouvrait plus ensuite, car il rouvre tout seul le dernier projet.

- **Path Stroke** : la courbe est calculée une seule fois par l'outil, puis envoyée à la carte graphique sous forme de petit tableau. Avant, chaque pixel la recalculait, avec le shader de loin le plus lourd de l'outil. Les réglages et les images ne changent pas.
- **Démarrage protégé** : si l'outil s'est fermé pendant un dessin, il repart sur la petite flamme et met le projet de côté, sans l'effacer. Une fenêtre propose **Open**, **Save a file**, **Delete** ou **Later** ; on la retrouve sur l'écran d'accueil avec **Projects set aside**. Sur téléphone, la première ouverture de la v115 met aussi le dernier projet de côté, par précaution.

- Vérifié dans Chromium : `tests/path-guard-check.js` (14 cas de Path Stroke comparés à la v114 : images identiques à 1 niveau sur 255 près ; démarrage après un plantage simulé, projet conservé en entier puis rouvert), `tests/phone-check.js`, `tests/ui-v108.js`, `tests/subgraph-check.js`, `scripts/check.sh` (57 flipbooks, 49 textures, 39 meshes, 184 types de nœuds). Préparation et premier rendu du shader le plus lourd de chaque exemple Path Stroke : 7 à 24 fois plus rapides (processeur, sans carte graphique).
- **Pas encore testé** : un vrai téléphone. Le plantage n'a pas pu être reproduit ici ; la cause est déduite des mesures. L'exe Windows 1.27.0 n'a pas été lancé.

## Nouveautés v114 : l'outil sur téléphone (22 décembre 2026)

Sur un petit écran, les panneaux déplaçables gardaient leurs colonnes de PC et se chevauchaient. Le téléphone a maintenant sa propre disposition :

- **En haut**, l'aperçu : onglets **Result / Sheet**, ou **3D view / UV layout** en Mesh. **En dessous**, un panneau à la fois : **Graph**, **Inspector**, **Output settings**, **Export**. Puis la lecture, et les espaces de travail tout en bas. Téléphone couché : l'aperçu passe à gauche du graphe.
- **Toucher un nœud** ouvre ses réglages dans **Inspector**. Le toucher deux fois affiche son aperçu, ou ouvre un Subgraph. Le glisser le déplace.
- **Débrancher un fil au doigt** : tirer depuis l'entrée branchée et lâcher dans le vide (il fallait Ctrl ou Alt avant).
- **Assets** : toucher une carte ajoute le nœud (glisser une carte ne marche pas au doigt).
- Bouton **⋯** en haut : New, Save, Open, History, Nodes guide, Shortcuts. Bouton **⋯** de la lecture : FPS, vitesse, image par image.
- **Sur PC, rien ne change**, et la disposition des panneaux enregistrée sur PC n'est jamais modifiée par un petit écran. Une fenêtre de moins de 900 px de large prend aussi la disposition téléphone.

- Vérifié dans Chromium : `tests/phone-check.js` (Pixel 7 debout et couché, écran de 360 × 600, tablette : rien ne se chevauche ni ne sort de l'écran ; gestes au doigt, fenêtres, clavier, rotation), `scripts/check.sh`, `tests/ui-v108.js`, `tests/subgraph-check.js`, `tests/v111-check.js`. Position des éléments de l'interface PC identique à la v113 (1600 × 900 et 1200 × 720).
- **Pas encore testé** : un vrai téléphone (l'essai est une simulation), Safari sur iPhone, l'exe Windows 1.26.0. Les exports n'ont pas changé.

## Nouveautés v113 : dix nouveaux nœuds, dont les Subgraphs (22 décembre 2026)

Chaque nœud a sa fiche dans le guide **Nodes** (Maj+G) et un exemple prêt à charger dans la **Library**.

**Subgraph** (menu + Node, ou **Ctrl+G** sur les nœuds sélectionnés) : range plusieurs nœuds dans un seul, comme une Material Function. Un double-clic l'ouvre, Échap en ressort. On choisit ses entrées, ses sorties et les réglages visibles de l'extérieur, et on peut le garder pour ses autres projets. Une modification s'applique à toutes ses copies ; **Make a separate copy** en détache une. Exemple : `Campfire`.

Flipbook et Texture :

- **Animated Scatter** : lance des dizaines de copies d'une forme, avec naissance, vitesse, gravité et rotation. Exemple : étincelles d'impact.
- **Feedback** : garde l'image précédente et la fait dériver, tourner ou s'effacer (traînées, fumée). La boucle se referme. Exemple : feux follets.
- **Height to Normal** et **Normal Blend** : fabriquent et mélangent des normal maps dans le graphe, au format DirectX d'Unreal. À brancher sur l'entrée Packed RGBA, avec Mode = Normal. Exemple : glace fissurée avec sa normal map en deuxième Output.
- **Custom Code** : une formule HLSL, comme le nœud Custom d'Unreal. Une erreur s'affiche sous le code avec sa ligne, et l'image garde la dernière formule qui marchait. Exemple : bouclier hexagonal.
- **Text / Glyph** : texte, runes ou police chargée depuis un fichier, en ligne, en cercle ou une lettre par case. Exemple : cercle de runes.

Mesh :

- **Fracture** : casse un mesh en morceaux fermés et peut les faire voler (export VAT). Exemple : vitre brisée, 952 triangles.
- **Displace by Texture** : creuse ou soulève un mesh avec une texture de la Library ou du graphe ouvert. Exemple : sol fissuré.
- **Scatter on Surface** : pose des copies d'un mesh sur un autre et peut les faire pousser. Exemple : cristaux sur un rocher.

Corrigé :

- **Beam / Trail Strip** sautait en fin de boucle quand Scroll speed n'était pas un multiple de Detail. La vitesse est maintenant arrondie au multiple supérieur.
- **Magic Circle** sautait dès que Spin n'était pas 0. La bande de glyphes fait maintenant de vrais tours complets : **dans un projet déjà enregistré avec Spin différent de 0, elle tourne donc plus vite**.

- Vérifié dans Chromium (rendu logiciel) : `scripts/check.sh` (57 flipbook, 49 texture, 39 mesh, 184 nœuds), `tests/nodes-check.js` (toutes les options des nœuds, boucles), `tests/subgraph-check.js`, `tests/mesh-nodes-check.js` (morceaux fermés, volume conservé, axes Unreal), et les anciens tests d'interface, d'export, d'effets et d'axes. Les minimums de `verifier-app.mjs` ont été relevés.
- **Pas encore testé dans Unreal** : le VAT de Fracture et de Scatter on Surface, les normal maps des nouveaux nœuds. L'exe Windows 1.25.0 n'a pas été lancé.
- Feedback recalcule le passé de l'effet : c'est le nœud le plus lourd. Baisser **Steps** ou **Resolution** s'il ralentit l'aperçu.

## Nouveautés v112 : tous les préréglages redessinés (22 décembre 2026)

Tous les exemples fournis avec l'outil ont été refaits pour être plus beaux, **sauf la petite flamme de Julien** (« Flame · drop minus circles »), qui n'a pas changé d'un pixel.

- **50 flipbooks** : fumées et poussières avec du volume et de la lumière, feu et explosions avec des croûtes sombres et un cœur chaud, éclairs ramifiés, portails, impacts, slashes, boucliers, glace, pétales. La plupart passent en **8×4 cases de 256 px** (planche 2048×1024, puissance de deux).
- **47 textures** en 1024 px : flashs, traînées, éclaboussures, glace, lave, pavés, pierres, eau, cercles magiques. Les masques restent en gris, et les textures qui se répètent se répètent toujours. `Ice floor layers` garde ses canaux (R fissures de surface, G fractures profondes, B bulles, A hauteur) pour le matériau parallax.
- **35 meshes** : slashes en deux ou trois couches, onde de choc avec une couronne, dômes avec un anneau, éclair avec des branches, débris plus variés. **Les formes qui partent vers l'avant (Muzzle Cone, X-Cards, Beam, Beam double helix, Lightning Bolt, Trail Ribbon) sont maintenant orientées vers +X**, l'avant d'Unreal ; elles partaient sur l'axe Y. Le papillon garde ses 50 sommets.
- **Les 8 effets prêts** de l'espace Effect utilisent ces nouvelles images ; trois calques ont été réglés de nouveau (Fireball, Slash, Arcs).
- Les nœuds de chaque exemple sont rangés en colonnes, comme avec le bouton **Tidy**. Les vignettes de la **Library** sont refaites.
- Un projet déjà enregistré ne change pas : seuls les exemples chargés à partir de maintenant sont nouveaux.
- Restent simples exprès, parce que ce sont des points de départ : « Texture », « Empty project » et « Mesh ».
- Dans le code : les exemples sont regroupés dans `presets-flipbook.js`, `presets-texture.js` et `presets-mesh.js` ; `presets-layout.js` (position des nœuds) est écrit par `tests/layout-presets.js`.

- Vérifié dans Chromium (rendu logiciel) : `scripts/check.sh` (52 flipbook, 48 texture, 36 mesh, 165 nœuds), **VFX Check** sur tous les flipbooks et textures, `tests/effect-check.js` sur les 8 effets, `tests/ui-v108.js`, `tests/v111-check.js`, `tests/axes-check.js` (47/47), `tests/debris-check.js`, `tests/export-simple.js`. Les scripts Python exportés passent leurs contrôles avec un **faux** module `unreal`.
- **Pas encore testé dans Unreal** : aucun de ces nouveaux exemples n'y a été importé. L'exe Windows 1.24.0 n'a pas été lancé.
- Il reste quelques croisements de fils dans les graphes les plus chargés (7 dans les deux exemples de feuilles, 4 au maximum ailleurs).
- Repéré, pas corrigé ici : le nœud Beam / Trail ne boucle proprement que si Speed est un multiple de Detail, et Magic Circle seulement si Spin = 0.

## Nouveautés v111 : l'espace Effect, pour voir l'effet entier avant Unreal (21 décembre 2026)

**Effect** est un quatrième espace dans la barre de gauche (touche 4 sur l'accueil). On y empile des calques, et chaque calque correspond à un emitter Niagara.

- **Un calque** = un flipbook, une texture ou un mesh (de la Library ou du projet ouvert) avec ses réglages : Spawn (Burst ou Rate), Lifetime, Size, vitesse, gravité, couleur, mélange (Additive, Translucent, mesh éclairé). Boutons **+ Sprite** et **+ Mesh**, S = solo, œil = masquer, glisser = changer l'ordre.
- **8 effets prêts** (bouton **Ready-made**) : explosion, coup d'épée, feu de camp, soin, éclair, frappe au sol, portail, glace.
- **La vue** montre l'effet en 3D aux axes Unreal (X avant, Y droite, Z haut), avec un personnage de 180 cm pour l'échelle, le bloom, et **Overdraw** pour repérer les zones où trop de sprites se superposent.
- **La timeline** : on tire une barre pour changer le Delay, et son bord droit pour changer la durée.
- **Edit its graph** ouvre le graphe du calque dans son espace ; **Back to the effect** ramène à l'effet avec la modification.
- **Export...** donne un .zip : toutes les textures, les meshes en FBX, `_import_unreal.py` (importe tout et crée les matériaux) et `_Niagara.txt` (valeurs de chaque emitter, module par module). L'onglet **Niagara** du panneau de droite montre les mêmes valeurs. **Le Niagara System lui-même reste à assembler à la main dans Unreal.** Bouton **GIF** pour partager un aperçu.

Dans les trois autres espaces :

- **VFX Check** (dans la carte Export, espaces Flipbook et Texture) : cherche les défauts courants d'une planche (image coupée au bord de la case, saut de boucle, dernière image qui ne disparaît pas, image trop faible...) et propose un bouton de réparation quand il y en a un.
- **Tidy** (barre du graphe, **Maj+Q**) : range les nœuds en colonnes avec le moins de fils croisés possible. Avec plusieurs nœuds sélectionnés, il ne range que ceux-là.
- **Plage de boucle** : deux poignées sous le curseur de la timeline pour ne lire qu'une partie de l'animation. Double-clic = toute l'animation. C'est seulement pour l'aperçu, l'export ne change pas.
- **Aperçu Result environ deux fois plus grand** dans la disposition par défaut. Si une disposition des panneaux est déjà enregistrée, elle est gardée : Ctrl+K puis « Reset panel layout » pour voir la nouvelle.
- **Correction dans l'export Unreal** : le matériau Additive créé par le script ne branchait pas l'alpha de Particle Color. Une disparition en fondu réglée dans Niagara n'avait donc aucun effet. L'Opacity est maintenant branchée. Les matériaux exportés avant la v111 sont à réexporter pour en profiter.

- Vérifié dans Chromium (rendu logiciel) : `scripts/check.sh` (52 flipbook, 48 texture, 36 mesh, 165 nœuds), `tests/v111-check.js`, `tests/effect-check.js` sur les 8 effets, `tests/ui-v108.js` (26 contrôles), `tests/axes-check.js` (47/47), `tests/export-simple.js`, et le GIF d'un effet.
- La version bureau (Electron, lancée sous Linux) ouvre l'accueil et l'espace Effect sans erreur. L'exe Windows 1.23.0 lui-même n'a pas été lancé.
- Les scripts Python générés passent `tests/effect-material-check.py` et `tests/basic-material-check.py`, qui les exécutent avec un **faux** module `unreal` (fils branchés, aucun croisement).
- **Pas encore testé dans Unreal** : l'import du .zip d'un effet, les matériaux des calques mesh (défilement de la texture) et l'Opacity du matériau Additive. Les noms des modules dans `_Niagara.txt` peuvent différer un peu selon la version. La vue est une approximation : le rendu final dépend du post-process du projet.

## Nouveautés v110 : panneaux déplaçables façon Substance Designer (21 décembre 2026)

- **Toute l'interface est modulable.** Chaque panneau a un onglet : Graph, Inspector, Output settings, Result, Sheet, 3D view, UV layout, Timeline, Export. On prend un onglet et on le lâche :
  - au milieu d'un autre panneau ou sur sa barre d'onglets : les deux panneaux s'empilent en onglets ;
  - sur un bord d'un panneau (gauche, droite, haut, bas) : il se place à côté, la zone dorée montre où ;
  - sur le bord gauche, droit ou bas de toute la zone : il prend une colonne ou une rangée entière.
- On tire les espaces entre les panneaux pour les redimensionner (double-clic = parts égales). La disposition est gardée d'une session à l'autre. Pour revenir à celle par défaut : clic droit sur un onglet, ou Ctrl+K « Reset panel layout ».
- Les panneaux qui n'ont rien à montrer se replient et laissent la place aux autres : l'**Inspector disparaît quand aucun nœud n'est sélectionné** et revient au clic sur un nœud ; Result et Sheet en Mesh, 3D view et UV layout en Flipbook / Texture. Par défaut, Result et 3D view partagent un emplacement, comme Sheet et UV layout.
- Exe : l'écran d'accueil a une bande en haut pour les boutons Windows (réduire, agrandir, fermer). Ils ne passent plus par-dessus « Open a project file… », et on déplace la fenêtre en tirant cette bande.
- Vérifié dans Chromium : `scripts/check.sh` et `tests/ui-v108.js` (26 contrôles, dont : pas d'Inspector sans sélection, redimensionner Result / Sheet, Sheet tiré à gauche du Graph, Result empilé sur Sheet, Reset layout). Pas encore vu dans l'exe 1.22.0 (bande de l'accueil sous Windows).

## Nouveautés v109 : nouvelle icône « Étincelle » (21 décembre 2026)

- Julien a choisi l'icône **E. Étincelle** parmi les propositions : une étoile or à quatre branches dans un anneau fin, sur fond noir. Elle remplace le cube dans la barre du haut, sur l'écran d'accueil (l'étoile tourne en apparaissant, l'anneau s'agrandit) et comme icône de l'exe (`desktop/build/icon.png` et `icon.ico`, de 16 à 256 px). Au survol du logo, l'étoile tourne d'un huitième de tour.
- Vérifié : `scripts/check.sh` et captures dans Chromium. Pas encore vu dans l'exe 1.21.0 (icône de la fenêtre et de la barre des tâches Windows).

## Nouveautés v108 : export en deux boutons et interface complète (21 décembre 2026)

**Export simplifié** (demande de Julien : « un bouton ou deux grand max »). La fenêtre Export ne garde que le nom et la taille, puis deux gros boutons :
- **Export for Unreal Engine** : Texture / Flipbook = un .zip avec le PNG (et les autres sorties du graphe, la planche de motion vectors si elle existe), `_import_unreal.py` et `_Unreal.txt` (valeurs Niagara). Le script importe les textures avec les bons réglages **et construit le matériau `M_<nom>` + son instance `MI_<nom>`** : Particle SubUV (planche) ou Texture Sample × Particle Color → Emissive (avec `EmissiveStrength`), alpha × Particle Color.A → Opacity (Translucent ; Additive quand l'Output est en mode noir = transparent ; masque en niveaux de gris = Linear Grayscale). Masque empaqueté : le matériau de la v107. Normal map et motion vectors : textures seules. Mesh statique = FBX + notes d'import ; mesh animé = VAT (mesh + 2 textures + valeurs à taper).
- **Export PNG** / **Export .fbx** (ou .glb, .obj) : le fichier seul.
- Choisis tout seuls d'après le graphe : profil, lissage (4× si la planche fait 2048 px ou moins, sinon 2×), extras. Gardés : nom, taille, « + 4 seed variations » quand le graphe a un Seed, GIF preview, et pour un mesh en plusieurs morceaux « One file per piece ». Retirés de l'interface : profils, cases d'extras, nom par motifs, axes / échelle / cases du mesh (réglages Unreal par défaut : cm, Z haut, avant +X, normales, UV, UV 2, couleurs de sommets).

**Interface** (les 12 propositions) :
1. Inspecteur fixe à droite du graphe, onglets **Settings** / **Info** (type, catégorie, entrées, sorties, lien vers le guide) ; message quand rien n'est sélectionné.
2. Panneau **Assets** (rail à gauche, Maj+A) : nœuds par catégorie et exemples avec vignettes, à glisser dans le graphe (ou double-clic).
3. Palette de commandes **Ctrl+K** : actions, nœuds, exemples par leur nom. **Ctrl+E** ouvre l'Export.
4. Carte **Export** toujours visible sous l'aperçu : Unreal Engine / PNG en un clic.
5. Exe : barre de titre sur mesure (la barre du haut sert à déplacer la fenêtre, Windows y dessine ses boutons réduire / agrandir / fermer).
6. Transport : première / précédente / suivante / dernière image (← → Fin), numéro d'image à taper, vitesse de lecture 0,25× à 2× (aperçu seulement). La plage en boucle n'a pas été faite.
7. Mini-barre au-dessus du nœud sélectionné : aperçu, bypass, dupliquer, guide, supprimer.
8. **Historique** (bouton horloge à côté d'Annuler) : chaque modification, clic = revenir juste avant.
9. Point or sur un réglage modifié ; **double-clic sur son nom** = valeur par défaut.
10. Séparateur entre les deux vues de droite (double-clic = moitié-moitié).
11. Barre d'état : rendu en cours, temps par image, taille de la planche, nombre de nœuds, enregistré ou non.
12. Visite guidée en 7 étapes au premier lancement (remplace Quick start ; relançable par Ctrl+K « Guided tour »).

Vérifié dans Chromium : `scripts/check.sh` (52 flipbook, 48 texture, 36 mesh, 165 nœuds), `tests/axes-check.js` (47/47), `tests/ui-v108.js` (22 contrôles au clic : visite, inspecteur, remise à zéro, historique, mini-barre, glisser depuis Assets, Ctrl+K, transport, séparateur, barre d'état, carte Export, export VAT et fichier seul du mesh), `tests/export-simple.js` puis `tests/basic-material-check.py` et `tests/packed-material-check.py` (scripts Python lancés contre un faux module `unreal` : M_ et MI_ créés, Emissive / Opacity branchés, aucun fil croisé). **Pas encore testé dans Unreal** (le nouveau matériau couleur / masque) **ni dans l'exe 1.20.0** (barre de titre : à confirmer sous Windows, en particulier que la fenêtre se déplace et que les trois boutons sont à droite sans cacher Export).

## Nouveautés v107 : canaux empaquetés prêts pour Unreal (21 décembre 2026)

- Le nœud **Channel Pack (RGBA)** (Texture, branché sur l'entrée **Packed RGBA** de l'Output) range toujours quatre masques noir et blanc dans R, G, B et A, exportés sans sRGB (Masks). Nouveau : pour chaque canal, un menu **Use** dit à quoi il sert dans le matériau : **Opacity**, **Emissive**, **Erosion**, **Distortion** ou **Other** (pas branché). **Auto** devine d'après le nom du canal (Shape = Opacity, Hot core = Emissive, Erosion = Erosion, Distortion = Distortion) : les anciens projets marchent tels quels.
- Export avec le profil **UE Packed mask** et la case **Unreal import sheet** cochée : le script `_import_unreal.py` importe la texture (sRGB off, Masks, groupe Effects) **et construit le matériau `M_<nom>` et son instance `MI_<nom>`** : Translucent, Unlit, Used with Niagara Sprites ; un seul Texture Sample (Particle SubUV pour une planche) en Sampler Type Masks ; une Named Reroute par canal juste à côté (R, G, B, A de haut en bas) ; puis un cadre de commentaire par sortie, dans l'ordre des pins :
  - Emissive Color = masque Emissive × `EmissiveStrength` (4) × Particle Color ;
  - Opacity = masque Opacity × Saturate((masque Erosion − Dynamic Parameter Param1) / `ErosionSoftness`) × Particle Color.A (Param1 piloté dans Niagara par Dynamic Material Parameters, 0 = entier, 1 = disparu) ;
  - Refraction = Lerp(1, `RefractionIOR` (1,15), masque Distortion).
  Sans aucun canal Opacity / Emissive / Erosion (par exemple Ice floor layers), le script importe seulement la texture, comme avant. La même recette est écrite dans `_Unreal.txt` ; la liste CHANNELS donne maintenant le nom, le nœud source et l'usage de chaque canal.
- L'exemple **Packed VFX mask (RGBA)** a ses quatre usages réglés (R Opacity, G Erosion, B Emissive, A Distortion) ; guide du nœud complété.
- Vérifié : `scripts/check.sh` (52 flipbook, 48 texture, 36 mesh, 165 nœuds) ; export réel dans Chromium (`atelier-flipbook/tests/packed-material-check.js`) : PNG RGBA 8 bits sans profil de couleur, quatre canaux bien distincts ; le script Python de l'export lancé contre un faux module `unreal` (`tests/packed-material-check.py`) : texture en Masks sans sRGB, 27 nœuds, 19 fils, Emissive / Opacity / Refraction branchés, tous les fils vont de gauche à droite et aucun ne croise un autre. **Pas encore testé dans Unreal** : les noms de l'API Python (Named Reroute surtout, avec repli sur un fil direct si elle manque) et la réfraction sur un matériau Unlit sont à confirmer dans UE 5.8.

## Nouveautés v106 : exemple « Glowing arcs atlas 2×2 » (21 décembre 2026)

- Nouvel exemple Flipbook **Glowing arcs atlas 2×2 (Random atlas, Path Stroke)**, d'après les références de Julien (cadre gothique, traits blancs avec glow) : quatre variantes d'arcs pour Niagara (Sub UV Random), en Random atlas 2×2, cases de 512 px (planche de 1024 px), sortie Grayscale (mask) à colorer dans le matériau ou par la couleur de particule.
- Le graphe : **Path Stroke** (une arche gothique en miroir, une arche intérieure et un losange) → **Multiply** par un **Noise** lu le long du trait (Along → Append → Noise → Levels : le trait se coupe par endroits) → **Distort by Map** avec un second **Noise** fin (le trait devient électrique) → **Glow (Bloom)** réglable (Radius, Intensity) → **Output**.
- Chaque case est différente : avec le bouton ± du Random atlas, la hauteur de la pointe, la largeur des arches, la place du losange, l'épaisseur du trait et la force de la distorsion sont tirées au hasard ; les deux Noise changent de seed à chaque case. Distorsion faible = rune propre, forte = arc électrique. Le menu Shape du Path Stroke ou ses points permettent de partir d'un autre dessin en gardant toute la chaîne.
- Vérifié : `scripts/check.sh` (52 flipbook, 48 texture, 36 mesh, 165 nœuds, tous compilent ; minimum flipbook relevé à 52) et rendu de la planche 1024 px dans Chromium (quatre arches différentes, traits brisés et électriques, glow). Pas encore vérifié dans l'exe 1.18.0 ni dans Unreal (import de la planche et Sub UV Random dans Niagara).

## Nouveautés v105 : aperçus nets, Splash en groupes, guide des nœuds (18 décembre 2026)

- Aperçus des nœuds aussi nets que l'écran : ils suivent la taille du nœud affiché (zoom) jusqu'à la taille de frame (Frame 1024 px → jusqu'à 1024 px dans le nœud). Les filtres d'un nœud (flous…) sont calculés à la taille de frame, comme l'aperçu principal.
- **Splash** : réglages en groupes repliables (General form, Spikes, Tip orbs, Droplets, Animation), un wobble par groupe, épaisseur de la pointe et variation de longueur des spikes, orbes au bout des spikes réglables (part, largeur, longueur, distance, wobble), gouttes (variation de taille, longueur, wobble). Les anciens projets gardent le même rendu.
- **Path Stroke** : clic molette dans l'éditeur = ajoute un point (bouton gardé enfoncé pour le placer), comme le Curve Editor d'Unreal.
- **Guide des nœuds** : bouton « Nodes » sous Library (Maj+G, ou « ? » dans le panneau d'un nœud) : chaque nœud avec ce qu'il fait, un cas pratique, ses entrées/sorties, ses réglages et les exemples qui l'utilisent (clic = charger), plus « Add to my graph ».
- 12 nouveaux exemples pour les nœuds de la v104 (barre d'énergie, anneaux qui pulsent, nuage et fumée toon, ornement en miroir, glace profonde, feuilles sans répétition, splat et burst d'encre, barre qui se remplit, atlas de feuilles, débris avec une case d'atlas par morceau).
- Doublons retirés : Ice floor normal (déjà une 2e sortie de Ice floor layers) ; les normal maps des pavés, de la glace rayée et des gouttes de pluie deviennent une 2e sortie de leur exemple ; caustiques et cercle magique en Texture retirés (ils existent en Flipbook).
- Vérifié : `scripts/check.sh` (tous les presets compilent), guide, clic molette et groupes du Splash dans Chromium. Pas encore vérifié dans l'exe ni dans Unreal.
- Retours de Julien (18 décembre, exe 1.17.1) : dans l'éditeur du **Path Stroke**, Ctrl+Z / Ctrl+Y annulent et refont l'ajout d'un point (avant, le Ctrl+Z était avalé par l'éditeur), aussi dans le grand éditeur ⤢ ; bouton **Delete point** (ou touche Suppr) pour retirer le point sélectionné. Shader du Path Stroke allégé (longueurs calculées avec moins d'échantillons, segments éloignés sautés aussi pour les tracés fermés), rendu identique. Vérifié dans Chromium (ajout, Ctrl+Z, Ctrl+Y, Delete point, grand éditeur) ; le gain de vitesse sur une vraie carte graphique n'a pas été mesuré.
- Retours de Julien (21 décembre, exe 1.17.2) : un aperçu de nœud qui restait parfois vide se redessine tout seul. Trois causes corrigées : un rendu que la carte graphique a laissé tomber (image entièrement vide) est refait au lieu d'effacer l'aperçu, l'ancienne image restant affichée en attendant ; si Windows réinitialise la carte graphique, les aperçus récupèrent leur contexte au lieu de rester vides ; avec Frame 2048, un nœud très zoomé demandait une vignette plus grande que l'atlas et bloquait tous les aperçus (maintenant 1024 px au plus dans un nœud). Vérifié dans Chromium (check.sh : 51 flipbook, 48 texture, 36 mesh, 165 nœuds ; perte puis retour du contexte simulés : les aperçus reviennent). Le bug exact vu par Julien n'a pas pu être reproduit ici (pas de vraie carte graphique) : à confirmer sur son PC.

## Nouveautés v104 : recherche façon Unreal, Path Stroke, sauvegarde à la fermeture (17 décembre 2026)

- Recherche de nœuds comme dans Unreal : `*` Multiply, `/` Divide, `-` Subtract, `+` Add, `^` Power, `1-` One Minus, `%` Fmod… Taper un nombre pose une Constant à cette valeur.
- **Path Stroke (Spline)** : trait dessiné à la main (glisser, double-clic, coin vif, miroir, glow, Draw on / Travelling dash), formes prêtes (flèche, cadre gothique, rune…) ; **Outline (Stroke)** autour d'un masque.
- Nœuds Math (Fmod, Sine, If, Step, Round, Sqrt, Distance), UV (Arc Bend, UV Wrap Mode, Bump Offset, Random Tile) et Mesh (UV Atlas per Piece).
- Fermer avec des changements non enregistrés propose de les enregistrer ; Ctrl+S réenregistre le même fichier dans l'exe.
- Passer de Flipbook à Texture demande : garder le même graphe, le copier ou partir d'un graphe vide (bouton chaîne pour relier / séparer).

## Nouveautés v103 : listes déroulantes lisibles (17 décembre 2026)

- Sous Windows, la liste « Load an example… » (et toutes les listes) s'ouvrait en blanc avec un texte blanc. Les listes ont maintenant un fond sombre opaque, texte blanc, choix courant en or.

## Nouveautés v102 : vrai plein écran et graphe redimensionnable (17 décembre 2026)

- Le bouton ⤢ d'une vue (3D, UV, résultat, planche) l'ouvre sur tout l'écran (avant, elle restait bloquée dans sa colonne). Échap ou clic autour pour revenir.
- Le bord entre le graphe et la colonne de droite se tire à la souris : graphe plus grand ou plus petit (la largeur est gardée). Double-clic : taille par défaut.

## Nouveautés v101 : DA « Noir » (17 décembre 2026)

- Noir profond, texte blanc, accent or champagne, police Inter (incluse dans l'exe), boutons en pilule, menus et panneau de réglages en verre fumé.
- Réorganisation : les réglages de la planche (Grid, Frame, Type, Smoothing) passent au-dessus de l'aperçu ; + Node / Frame all / Map / Shortcuts deviennent une barre flottante centrée en haut du graphe ; la barre de titre ne garde que le logo, les exemples et les actions.
- Accueil : grand titre, cartes noires au liseré or ; l'animation Texture est un shader WebGL2 en pleine résolution (plus de pixels).
- Le nœud Fluid Sim (simulation de fumée / feu, `fx-fluid.js`) et ses 6 exemples sont retirés, à la demande de Julien. Un ancien projet qui en contient s'ouvre quand même : le nœud est simplement ignoré.

## Nouveautés v100 : DA « Frost » (17 décembre 2026)

- D'après la référence de Julien : gris argent graphite, nœuds en verre dépoli (dégradé gris clair, reflet en haut), fils argentés, grille fine, accent bleu glacé, bouton Export clair.
- Barre verticale à gauche, icône au-dessus du nom : Flipbook, Texture, Mesh (chaque espace garde sa couleur, orange, bleu ou vert, sur son icône et sur l'accueil), puis Library et Keys.
- Titre « VFX / All-in-One » et logo cube argent (aussi l'icône de l'exe).

## Nouveautés v99 : nouvelle DA « Forge » (17 décembre 2026)

- Interface graphite neutre (façon DaVinci Resolve / Blender) à la place du lavande : panneaux plats, bordures fines, petits arrondis, grille du graphe en points.
- Une couleur par espace de travail : **Flipbook orange**, **Texture bleu**, **Mesh vert**. La couleur d'accent (boutons, sélection, curseurs, courbes) glisse vers celle de l'onglet actif ; l'onglet actif a un indicateur qui coulisse.
- Nouveau logo : un cube dont les trois faces sont les trois espaces (aussi l'icône de l'exe).
- Nouvel écran d'accueil : seulement trois grandes cartes animées en direct (planche de flammes, bruit qui coule, ruban en fil de fer), touches 1 / 2 / 3, survol qui agrandit la carte. Les exemples restent dans la Library (Maj+L).
- Petites animations partout : entrée des panneaux, menus qui apparaissent, reflet sur Export, nœud sélectionné qui brille. Désactivées si le système demande moins d'animations.

## Nouveautés v98 : export FBX, un fichier par morceau (14 décembre 2026)

- Export Mesh : nouveau format **FBX (binaire 7.4)**, en cm, avec normales, UV, UV 2, couleurs de sommets et un slot de matériau (module `mesh-fbx.js`).
- Quand le mesh est fait de plusieurs morceaux (les chunks de Debris Burst / Pile, ou les entrées d'un Merge), le dialogue propose **Pieces : One file per piece** : le .zip contient un fichier par morceau (SM_Nom_01, _02…), chacun avec son pivot (centre du morceau, bas du morceau ou position gardée). Pratique pour la liste Meshes d'un Mesh Renderer Niagara. Marche aussi en GLB et OBJ.
- Vérifié par `tests/fbx-export.js` + `tests/fbx-check.py` : chaque .fbx est lu par ufbx et Blender 5.3 et atterrit exactement comme le .glb (même taille, place et orientation, mêmes UV, normales et couleurs). Les axes du .glb ont été vérifiés dans UE 5.8.

## Nouveautés v97 : débris de pierre, de neige et de glace dans l'onglet Mesh (14 décembre 2026)

- Nouvelle catégorie **Debris** (module `mesh-debris.js`), deux nodes :
  - **Debris Chunk (stone / snow / ice)** : un seul morceau, pour les particules mesh de Niagara. Pierre : un bloc taillé par des plans au hasard, comme un morceau de roche fracturée (grandes faces plates, peu de triangles). Neige : une motte molle et bosselée, avec des côtés tassés aux bords arrondis. Glace : un éclat hexagonal allongé, pointu aux deux bouts. Proportions en axes Unreal (Length X, Width Y, Height Z), Seed pour une autre variante, pivot au centre (rotation propre) ou en bas (posé sur Z = 0).
  - **Debris Burst / Pile** : beaucoup de morceaux d'un coup. Burst = gerbe animée : les morceaux partent du point d'impact dans un cône (Direction en axes Unreal, Spread), retombent avec la gravité (réglée par Height et Air time), rebondissent, tournent, puis restent au sol, rétrécissent (neige qui fond) ou s'enfoncent. Mêmes sommets à chaque image, donc Export > Export VAT. Pile = tas posé au sol (les morceaux s'empilent). Row = toutes les variantes côte à côte le long de Y pour en choisir une. On peut brancher son propre mesh dans Chunk.
- Toutes les sorties ont des normales, des UV projetées en boîte (en cm, comme un World Aligned Texture : rien ne s'étire) et des couleurs de sommets : R = valeur au hasard par morceau, G = numéro du morceau (0 à 1), B = faces tournées vers le haut (pour mettre de la neige sur les pierres dans le matériau).
- 7 exemples dans la Library : Rock debris burst (VAT), Snow impact debris (VAT), Ice shards burst (VAT), Rubble pile, Rock chunk, Snow clump, Debris variations (row). Test : `atelier-flipbook/tests/debris-check.js` (faces vers l'extérieur, taille, axes Unreal, jamais sous le sol, mêmes sommets à chaque image).

## Nouveautés v96 : courbes Profile et Tip shape réparées (12 décembre 2026)

- Dans Travelling Bulge (Profile) et Grow Along (Tip shape), une clé ajoutée ou déplacée ne modifiait ni la courbe affichée ni le mesh : la courbe était gardée en cache par tableau, et l'éditeur modifiait le tableau sur place. L'éditeur crée maintenant un nouveau tableau à chaque modification : la courbe passe par les clés, et le mesh suit. Test : `atelier-flipbook/tests/profile-curve-check.js`.

## Nouveautés v95 : aperçus des nodes Mesh fluides (12 décembre 2026)

- Les vignettes des nodes du graphe Mesh n'étaient redessinées que tous les 400 ms (environ 2,5 images par seconde) dès que le mesh était animé. Maintenant une vignette est redessinée dès que son mesh change, toutes les vignettes d'une image sont rendues ensemble dans un atlas et relues en une fois sans bloquer (comme les vignettes texture depuis la v94). Mesuré : 2,4 → 22 images par seconde par node (rendu logiciel, exemple « Pipe with water bulge »).

## Nouveautés v94 : aperçus des nodes en temps réel, Library prête dès l'ouverture (12 décembre 2026)

- **Vignettes des nodes** : avant, chaque vignette animée était recopiée du GPU vers sa case une par une, avec une attente à chaque copie, et pas plus de 15 fois par seconde : sur un grand graphe, les aperçus sautaient des images. Maintenant toutes les vignettes d'une image sont dessinées ensemble dans un atlas, relues en une seule fois sans faire attendre l'interface (pixel buffer + fence), et suivent chaque image de la lecture, comme l'aperçu principal.
- **Library (Maj+L)** : le nouveau fichier `lib-thumbs.js` contient une miniature de chaque exemple (122, onglets Flipbook, Texture et Mesh) : elles s'affichent dès l'ouverture. Générées par `atelier-flipbook/tests/make-lib-thumbs.js` puis `tests/pack-lib-thumbs.py` (à relancer quand des exemples s'ajoutent).

## Nouveautés v93 : Curve Editor réparé, variations contrôlées dans l'atlas aléatoire (12 décembre 2026)

- **Curve Editor (bouton ⤢)** : dans l'application Windows, le double-clic et le clic molette n'ajoutaient aucune clé (la vue n'était initialisée qu'à l'image suivante, qui n'arrivait pas toujours). Corrigé et testé dans l'exe (`atelier-flipbook/tests/curve-editor-electron.js`).
- Nouveau bouton **+ Key** (touche K) : clé à l'image courante. Nouvel outil **✎ Draw** (touche D) : on dessine la courbe à main levée, des clés sont posées le long du trait.
- Les boutons Auto / User / Break / Flat / Linear / Constant marchent toujours : sur les clés sélectionnées, ou sur toutes les clés si aucune ne l'est.
- Ligne **Curves of this node** : passer d'une courbe du node à l'autre sans fermer l'éditeur ; un paramètre pas encore animé s'anime au clic.
- **Atlas aléatoire** : bouton **±** devant chaque réglage d'un node (onglets Flipbook et Texture, Type = Random atlas). On choisit Min, Max et la façon de répartir les valeurs (au hasard, régulier dans l'ordre des cases, régulier mélangé). Chaque case de l'atlas prend sa propre valeur. La liste des réglages qui varient est dans le panneau de sortie, section Random atlas. Test : `atelier-flipbook/tests/atlas-vary-check.js`.

## Nouveautés v92 : croissance, bulle qui voyage, mesh témoin, Skew (12 décembre 2026)

Nouveau module `mesh-grow.js` (tests : `atelier-flipbook/tests/grow-check.js`).

- **Skew UV** (graphe texture, catégorie Coordinates) : cisaille les UV. Skew X positif = le haut du motif penche vers la droite (+X), Skew Y positif = le côté droit monte. Entrée Strength pour moduler.
- **UV Skew** (onglet Mesh, catégorie UV) : la même chose sur les UV du mesh (canal 0 ou 1).
- **Travelling Bulge (scale wave)** : un gonflement (ou un pincement) qui parcourt le mesh, comme une boule d'eau dans un tuyau. Seule la section sous la bulle est mise à l'échelle autour de son centre. Profil dessiné dans un éditeur de courbe façon Unreal (bouton ⤢). Se déplace tout seul (Cycles, boucle propre) ou par la Position animée au chronomètre.
- **Grow Along (vines / roots)** : fait pousser un mesh le long de sa longueur. Au-delà de la pointe, le mesh est écrasé dans la pointe, et la pointe est effilée par la courbe Tip shape. Modes : pousser, pousser puis rentrer, pousser puis lâcher (la base se retire), serpent qui voyage, manuel (Head / Tail). Option « Thicken behind » pour que la liane s'épaississe derrière la pointe.
- Les deux nœuds gardent le même nombre de sommets à chaque image : **Export VAT** fonctionne directement. « Along » : la courbe branchée sur Path (exact sur un Sweep de cette courbe), l'U des UV, ou un axe Unreal.
- **Vine Wrap (curve around)** : une racine qui rampe au sol puis monte en spirale organique autour d'un point (un personnage). **Curve Noise (organic)** : rend n'importe quelle courbe organique.
- **Witness Mesh (reference)**, nouvelle catégorie Scene : mannequin 180 cm tourné vers +X, capsule de Character, cube 100 cm, sphère, mesh branché ou fichier OBJ / GLB importé. Affiché en fantôme dans la vue 3D, jamais exporté.
- Exemples : « Pipe with water bulge (VAT) », « Vines growing around a character (VAT) », « Root crawling toward a target (VAT) ».
- Vue 3D : un mesh qui part de rien (croissance) est cadré sur ce qu'il devient, et le mesh témoin entre dans le cadrage.

## Nouveautés v88 : VFX All-in-One et application Windows (10 décembre 2026)

- L'outil s'appelle maintenant **VFX All-in-One** (titre, interface, fiches et scripts d'export Unreal). Les projets et réglages enregistrés restent compatibles.
- Application Windows autonome, hors ligne : voir « Application Windows (.exe) » plus bas.

## Nouveautés v83 : deux sortes de flipbooks (9 décembre 2026)

- Le menu **Type** de la barre du haut sépare clairement :
  - **Séquence** (Loop ou One-shot) : les cases sont les images d'une animation, l'ordre compte.
  - **Atlas aléatoire** : chaque case est une variante indépendante (2×2, 4×4…), le moteur en pioche une au hasard pour chaque particule (fumée, électricité, étincelles).
- Réglages de l'atlas (panneau de la sortie) : Moment, décalage de moment par case, rotation / miroir aléatoire par case, seed d'atlas.
- L'aperçu joue l'atlas dans un ordre aléatoire, comme dans le moteur. L'aide Unreal donne le mode Random du Sub UV et la version matériau (Particle Random).
- Exemples : « Smoke puffs atlas 2×2 » et « Electric arcs atlas 2×2 ».
- Correction : la vitesse (FPS) d'un projet chargé n'était plus vérifiée.

## Nouveautés v66 à v82 (9 décembre 2026)

- **Nouveaux générateurs** (`fx-tools.js`) :
  - Speed Lines (anime), Dust Ring (atterrissage), Impact Star (coup façon anime).
  - Tornado, Frost Spread (givre qui s'étend), Ripples (gouttes de pluie, en hauteur tileable).
  - Ice Shards (éclats), Plasma Orb, Rising Symbols (plus, cœurs, chevrons).
  - Scorch Mark (trace de brûlure en decal), Falling Leaves / Petals.
- **Outils façon Substance** : Height Blend, Bricks / Tiles, Scratches, Curvature, Highpass, Edge Wear.
- **Fluid Sim** : direction de la poussée, source décalée, entrée Obstacle, preset lance-flammes.
- **Textures** : set complet « Frozen lake floor » (BaseColor, N, R, H dans un seul graphe), normal maps tileables (dalles, rayures de glace, ondes de pluie), lave, caustiques, cercle magique, dalles usées.
- **Meshes** : cône tordu pour la tornade, pilier d'aura, dôme de bouclier, anneau d'énergie.
- **Ergonomie** :
  - Variations (Maj+V) : 8 versions du nœud sélectionné côte à côte, un clic pour garder. « Keep counts » garde les nombres entiers (rangées, pointes…) pour ne changer que le rendu.
  - Nouveau seed (Maj+R), nœuds récents en haut de la recherche (Tab).
  - Library : favoris (★), catégories Anime & UI et Surfaces.
  - Ref : bouton Snap pour comparer avec le rendu actuel. Sept nouveaux dégradés et un bouton pour inverser une rampe.
- Vérifié dans Chromium : 117 presets (49 flipbook, 43 texture, 25 mesh) et 119 types de nœuds compilent sans erreur. Pas encore testé dans Unreal.

## Nouveautés v46 à v65 (9 décembre 2026)

- **Simulation de fluide** (`fx-fluid.js`) : nœud Fluid Sim (Smoke / Fire), une vraie simulation 2D (poussée du chaud, tourbillons, pression) calculée dans un worker puis rejouée. Sorties Density et Heat, source dessinée par le graphe, mode boucle infinie.
- **Générateurs en un nœud** : Stylized Flame, Smoke Puff, Sparkles, Caustics, Vortex, Fireball, Beam / Trail Strip, Shockwave Ring, Magic Circle, Embers, Rising Aura, Slash Arc, Rain / Snow, Bubbles, Shield Impact (Hex), Clock Wipe (Cooldown), Dissolve (Burn Edge).
- **Outils façon Substance** : Make It Tile, Flood Fill to Random Grayscale, Ambient Occlusion.
- **Ergonomie** : Library des exemples avec aperçus (Maj+L), minimap (Maj+M), Reroute (double-clic sur un fil), chercher dans le graphe (Ctrl+F), aligner les nœuds (Maj+W/A/S/D), vue Blend (Sub UV blending).
- **Partage** : aperçu GIF animé dans la fenêtre Export.
- Vérifié dans Chromium : 88 presets et 100 types de nœuds compilent sans erreur. Pas encore testé dans Unreal : VAT, 6-way, script Python.

## Nouveautés v32 à v45 (9 décembre 2026)

- **Nouveaux nœuds** (`fx-tools.js`) :
  - More Shapes (slash, croissant, polygone, croix, spirale, cœur), Lighting, Glow (Bloom), Pixelate, Smooth Union, Wave (Sine).
  - Colorize (gradient map) et Color Blend : la couleur dans le graphe, branchée sur Packed RGBA.
  - 6-Way Lightmaps : le 6-way lighting d'UE5 pour la fumée.
  - Cracks (fissures d'impact au sol) et Radial Repeat.
- **Flipbook** :
  - Mode Variations : une variation par case, pour un Sub UV en Random.
  - Export « Seed variations » (5 versions en un clic) et clic droit « New random seed ».
- **Ergonomie** :
  - Mes préréglages (enregistrés dans le navigateur).
  - Bypass d'un nœud (Ctrl+B).
  - Quick controls : clic droit sur le nom d'un réglage pour l'épingler en haut à gauche du graphe.
- **Vues** :
  - Ref : une image ou un GIF de référence par-dessus le rendu, en Overlay, Split ou Difference (`fx-ref.js`).
  - Emitter : le flipbook joué sur des particules, comme Niagara (`fx-emit.js`).
- **Export** :
  - Rampe 256×1 pour le gradient mapping.
  - Script Python d'import Unreal (`…_import_unreal.py`) dans le zip.
  - Export VAT (Vertex Animation Texture) depuis l'onglet Mesh, avec l'exemple du papillon.
- **Exemples** : Sword slash, Lit smoke, Liquid blobs, Energy rings, Magic orb, 6-way smoke, Shockwave distortion, Ground cracks, Heat haze, Petals.

## Nouveautés v31

- **Sliders façon Substance** : la case de valeur accepte n'importe quel nombre ; si la valeur tapée dépasse la plage, le slider s'élargit (0–1, on tape 50 → slider 0–100). Entrée garde la nouvelle valeur sélectionnée. Glisser sur le nom d'un réglage l'ajuste (Shift = fin). Plages plus serrées pour Gaussian Blur, Directional Blur, Edge Detect, Distance Field, Slope Blur et Curl Flow (on peut toujours taper plus).
- **Lightning** : éclair avec branches, cœur, halo, effilement et Flicker (un nouvel éclair plusieurs fois par animation).
- **Curve** : courbe éditable à la souris (Ease in/out, S-curve, Invert, Bump).
- **Echo (Time Trail)** : l'entrée redessinée plus tôt dans le temps, en s'estompant (traînées, fantômes) ; les passes peuvent maintenant être rendues à un autre temps.
- Exemples Flipbook : « Lightning strike 4×4 », « Comet trail 4×4 ».

## Nouveautés v30 (outils de texture façon Substance / IlluGen, fichier `fx-tools.js`)

- **Slope Blur** : étale une texture le long des pentes d'une autre (fumée en volutes, flammes, encre, fissures qui fondent). Modes Blur / Min / Max.
- **Curl Flow** : la même chose tournée à 90°, qui fait tourbillonner autour des bosses d'un bruit (l'astuce curl noise d'IlluGen).
- **Tile Sampler** : répartit une forme sur une grille avec position, taille, rotation, valeur et trous aléatoires ; toujours tileable.
- **Round Corners** : arrondit les coins d'un masque (Edge Rounding d'IlluGen).
- **Flow Map** : transforme un bruit en flowmap pour Unreal (RG, 0,5 = immobile, vert inversé pour Unreal).
- **Mirror UV** et **Histogram Scan** (Position + Contrast, comme Substance).
- 3 exemples Texture : « Wispy smoke (Slope Blur) », « Flowmap (curl noise, tileable) », « Bubbles (Tile Sampler) ».

## Nouveautés v29 (ergonomie façon Substance Designer / IlluGen)

- **Bibliothèque rangée** : la recherche de nodes suit l'ordre des catégories ; Splash, Voronoi, Grid, Twirl… sont avec les autres générateurs au lieu de catégories en double en bas de la liste.
- **Sortie claire** : le node de sortie s'appelle « Flipbook Output » dans l'onglet Flipbook et « Texture Output » dans l'onglet Texture.
- **Plusieurs sorties par graphe** (comme Substance) : ajoute un autre Output (clic droit → Output), donne-lui un nom (N, M, Layers…). Cliquer sur un Output l'affiche dans les vues ; l'export enregistre le principal + les autres dans un .zip (`T_Nom_Layers.png`, `T_Nom_N.png`). L'exemple « Ice floor layers » sort maintenant le RGBA **et** la normal map.
- **Cadres** (frames) : sélectionne des nodes et appuie sur **C**. La barre de titre déplace le cadre et son contenu, double-clic pour renommer, pastille pour la couleur, coin pour redimensionner.
- **Lâcher un node sur un fil** : un node sans lien est inséré sur le fil (le fil s'éclaire pendant le glisser).
- **Tab** ouvre la recherche de nodes sous la souris (en plus du clic droit).

![Onglet Flipbook avec l'exemple Flame](docs/captures/onglet-flipbook-flamme.png)

## Liens

| Ressource | Lien |
| --- | --- |
| L'outil en ligne (artefact) | https://claude.ai/artifact/WyKr9rLG1ECJHXLrp5UP5y |
| Synthèse complète (historique, décisions, idées) | https://claude.ai/artifact/BEd271bF2SWGLtqKKY52La |
| Journal du projet (Notion) | https://app.notion.com/p/41b05934a21a81e1a73ef8bbb5f6c947 |
| Tutoriel parallax « Un ciel en profondeur » | https://claude.ai/artifact/YTZpFKW883Qjpv3sBnQrFr |

## Application Windows (.exe)

Le dossier `desktop/` emballe l'outil dans une application Windows avec [Electron](https://www.electronjs.org/) (Chromium + Node). Tout le code et les polices sont inclus : aucune connexion Internet n'est nécessaire. Les exports ouvrent la fenêtre « Enregistrer sous » de Windows, qui se souvient du dernier dossier utilisé. Les projets et réglages sont gardés dans `%APPDATA%\vfx-all-in-one`.

Deux formats sont produits :
- `VFX-All-in-One-<version>-portable.exe` : un seul fichier, à lancer directement (démarrage un peu plus lent, il se décompresse à chaque lancement).
- `VFX-All-in-One-<version>-win64.zip` : le dossier de l'application ; dézipper puis lancer `VFX All-in-One.exe` (démarrage plus rapide).

L'exe n'est pas signé : au premier lancement, Windows SmartScreen peut afficher « Windows a protégé votre ordinateur » → **Informations complémentaires** → **Exécuter quand même**.

Reconstruire l'exe (Node 22) :

```bash
cd desktop
npm install
npm run start   # lance l'app pour tester
npm run dist    # produit dist/VFX-All-in-One-<version>-portable.exe et dist/win-unpacked/
```

`npm run sync` recopie `atelier-flipbook/` dans `desktop/web/` et remplace le lien Google Fonts par les polices locales de `desktop/fonts/`. Sous Linux, l'icône et les infos de version de l'exe sont posées par `after-pack.js` (sans wine).

## Lancer l'outil en local

Les modules sont chargés par `index.html` : il faut un petit serveur web (ouvrir le fichier directement ne suffit pas).

```bash
cd atelier-flipbook
python3 -m http.server 8000
# puis ouvrir http://localhost:8000 dans Chrome ou Edge (WebGL2 requis)
```

En local, l'export de fichiers passe par le navigateur ; certaines fonctions prévues pour l'artefact (téléchargements) peuvent se comporter un peu différemment.

## Contenu

| Fichier | Rôle |
| --- | --- |
| `atelier-flipbook/index.html` | Application principale : graphe compilé en un seul shader WebGL2, filtres multi-passes, onglets, accueil, export, seamless |
| `mesh-core.js`, `mesh-geo.js`, `mesh-uv.js`, `mesh-view.js` | Onglet Mesh : formes, curves, sweep, modificateurs, UV (dont polaires), vue 3D, export OBJ / GLB |
| `nodes-extra.js` | 14 nodes de texture (Voronoi, Warped Noise, Streaks, Twirl…) |
| `presets-texture.js`, `presets-mesh.js` | Les exemples (dont la glace de sol RGBA pour le parallax) |
| `fx-pack.js` | Channel Pack RGBA |
| `fx-matprev.js` | Aperçu façon matériau Unreal (Gradient Map, emissive, Translucent/Additive) |
| `fx-unreal.js` | Fiche d'import Unreal et profils d'export |
| `fx-motionvec.js` | Motion vectors du flipbook |
| `fx-erosion.js`, `fx-curves.js`, `fx-splash.js` | Node Erosion, courbes « valeur dans le temps », node Splash |
| `fx-tools.js` | Outils façon Substance / IlluGen (v30 à v43) : Slope Blur, Curl Flow, Tile Sampler, Lightning, Curve, Echo, Glow, Colorize, 6-Way, Cracks… |
| `fx-ref.js`, `fx-emit.js` | Image de référence et aperçu Emitter dans la vue du résultat |
| `fx-fluid.js` | Nœud Fluid Sim (simulation de fumée et de feu) |
| `docs/captures/` | Captures de l'outil v28 (accueil, flamme, glace RGBA, normal map de glace) |

## Fonctionnalités principales

- Quatre espaces : **Effect** (assembler un effet complet), **Flipbook** (planche animée, Loop / One-shot, lissage 2×/4×), **Texture** (image seule jusqu'à 4096 px), **Mesh**.
- Plus de 90 nodes : générateurs, UV, maths, temps, filtres (flous, Dilate/Erode, Distance Field…), Erosion, Splash, Channel Pack.
- Animation de n'importe quel réglage (◇), courbes sur les nodes, aperçu d'un node au double-clic.
- **Seamless** : Off / Tileable graph / Blend edges, avec Preview 2×2.
- Export PNG jusqu'à 8192 px avec fiche d'import Unreal (compression, sRGB, valeurs Niagara SubUV, recette du matériau), motion vectors, export OBJ / GLB.
- Une bulle d'aide sur chaque réglage ; raccourcis du Material Editor d'Unreal (Alt+clic sur un fil, Q, double-clic…).

## Glace de sol (v28)

![Exemple Ice floor layers](docs/captures/glace-calques-rgba.png)

L'exemple « Ice floor layers (RGBA, parallax) » range un calque par canal : R = fissures de surface (profondeur ≈ 0,02), G = fractures profondes (≈ 0,08), B = bulles et voile gelé (≈ 0,2), A = hauteur. Dans Unreal : import en Masks (no sRGB) et Wrap, trois appels à `MF_ParallaxUV`, occlusion G × (1 − R) puis B × (1 − R) × (1 − G), résultat dans Base Color, normal map « Ice floor normal » dans Normal, Roughness 0,05 à 0,15.

## Ce qui n'est pas dans ce dépôt

Les tests Playwright, les sauvegardes intermédiaires et les rapports de travail de la session d'origine n'ont jamais été poussés et sont perdus. Les anciennes versions restent dans l'historique des versions de l'artefact.
