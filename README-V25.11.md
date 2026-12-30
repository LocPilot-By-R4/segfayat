# SEG FAYAT — V25.11 : deux visites virtuelles avec hotspots

Cette mise à jour part de la V25.10.1 publiée sur GitHub. Elle ajoute les 18 panoramas fournis en octobre et conserve les médias déjà présents.

## Visites

- **27 et 29 octobre 2026** : 17 vues du 27 octobre et une vue générale en hauteur du 29 octobre, soit 18 panoramas équirectangulaires WebP. Les dates proviennent des noms des fichiers fournis.
- **3 septembre 2026** : les 7 panoramas dual-fisheye existants, avec des titres descriptifs et des hotspots.
- Total : **25 panoramas, 50 hotspots de navigation et 25 repères informatifs**.

La visite d’octobre s’ouvre par défaut. Les deux visites restent disponibles dans le même module Immersion 360°. La vue complémentaire du 29 octobre indique sa date dans la liste, la visionneuse et les liens qui y conduisent.

Les hotspots relient les photographies d’un relevé. Les liens intitulés « Voir… » ne prétendent pas restituer un itinéraire physique exact. Aucun plan, coordonnées GPS ou usage futur des espaces n’est inventé.

## Utilisation

Glisser dans l’image pour regarder autour, cliquer sur un hotspot doré pour changer de vue et sur un repère bleu pour ouvrir une explication. Une liste de vues, des commandes précédent/suivant et des boutons équivalents sous l’image complètent la navigation. Les hotspots visibles sont accessibles au clavier, par Entrée ou Espace.

Le zoom, le plein écran, la sélection d’un panorama, la sélection d’une visite et le téléchargement sont conservés. « Sélectionner tous les médias » inclut les panoramas des deux visites. Chaque fichier conserve sa date propre pour l’export.

Les paramètres `visite` et `vue` dans l’URL permettent de partager un point de vue. Exemples :

- `?visite=octobre-2026&vue=octobre-002#immersion`
- `?visite=octobre-2026&vue=octobre-019#immersion`
- `?visite=septembre-2026&vue=point-vue-01#immersion`

## Implémentation

Photo Sphere Viewer et MarkersPlugin sont fixés à la version 5.15.1. Le lecteur est recréé au changement d’adaptateur : équirectangulaire pour octobre, DualFisheyeAdapter pour septembre. Les marqueurs d’octobre sont positionnés en pixels de texture ; ceux de septembre en yaw/pitch. Les changements de vue sont sérialisés et la dernière demande est conservée pendant un chargement.

Correctif de compatibilité : si Photo Sphere Viewer ne peut pas initialiser son rendu WebGL, un aperçu fixe explicitement identifié remplace le lecteur. Les liens entre vues, les informations et la sélection restent utilisables. Il ne s’agit pas d’un rendu 360°. La barre de commandes reste au-dessus des hotspots et le plein écran émulé sur iPhone au-dessus de l’en-tête du site.

La configuration se trouve dans `data/panoramas.json`, organisée en `tours[].scenes[]`. Chaque scène possède son fichier, sa date, son cadrage, ses liens et ses repères. Les textes HTML des hotspots sont échappés.

Les nouvelles images sont copiées sans retouche ni réencodage. Les 23 reportages, 138 photographies et deux timelapses existants restent présents. Le dernier relevé publié est indiqué au 29 octobre 2026. La version des fichiers CSS, JavaScript et JSON a été actualisée pour renouveler les caches.

## Contrôles de préparation

Syntaxe JavaScript, identifiants HTML, ressources locales, cibles des hotspots, réciprocité et connexité des liens vérifiés. Les coordonnées sont contrôlées selon l’adaptateur de chaque visite. Les médias d’origine sont conservés.

## Vérification de la publication

Le 30 décembre 2026, sur GitHub Pages : changement de visite, navigation entre points, navigation au clavier via les boutons équivalents, date de la vue du 29 octobre, ouverture des informations, mémorisation du point de vue et sélection commune aux deux visites vérifiés. Le ZIP des 25 panoramas a été téléchargé depuis le site et contrôlé : 25 fichiers, 13 649 631 octets, aucune erreur CRC.

Le navigateur de contrôle ne disposait pas de WebGL 2 : ces essais en ligne utilisent l’aperçu fixe de secours. Le rendu sphérique, les clics sur les marqueurs superposés et le plein écran 3D n’ont donc pas été vérifiés visuellement dans cet environnement. Leur intégration a été relue contre le code de Photo Sphere Viewer 5.15.1. Les hotspots sont réaffichés à chaque nouvelle vue et leur bouton est synchronisé avec cet état.

Pour une vérification locale, servir le dossier avec `python3 -m http.server 8080` puis ouvrir `http://localhost:8080/#immersion`. Les bibliothèques Photo Sphere Viewer sont chargées depuis jsDelivr et nécessitent une connexion Internet.
