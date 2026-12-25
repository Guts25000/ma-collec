# Ma Collec'

Tes films, séries, jeux, mangas et animés, rangés sur de belles étagères. Appli pour Windows et Ubuntu, et version web à installer sur iPhone : <https://guts25000.github.io/ma-collec/>

## Ce qu'on peut faire

- **Une bibliothèque par type**, avec ses étagères à nommer, à trier et à ranger soi-même en glissant les livres. Au survol, le livre sort et pivote pour montrer sa couverture.
- **Fait pour les grosses collec'** : sélection multiple (rectangle à la souris, Ctrl+clic, Maj+clic, ou bouton Sélectionner), déplacement groupé, liste des étagères sous la main pendant qu'on déplace, étagères repliables, rangement à la volée par genre, note, décennie ou de A à Z, recherche rapide avec Ctrl+K, et Ctrl+Z pour annuler.
- **Tout personnaliser** : le bois et la lumière du meuble, les objets déco, la couleur et l'écriture d'une tranche, l'image de chaque œuvre.
- **Une fiche complète** : résumé, personnages, acteurs et voix françaises, note, avis, progression, dates.
- **Un catalogue à parcourir pour chaque type** : 12 000 films, 10 000 séries, 11 000 jeux, 4 800 mangas et 5 000 animés, avec genres, années, tri, recherche et ajout d'un clic.
- **Des boosters** : un toutes les 3 minutes, à ouvrir un par un ou tous d'un coup, 6 cartes parmi 1 800 (œuvres, personnages, objets, lieux), six raretés, un album, et des boosters dorés contre les doublons.
- **Les épisodes un par un**, repliés sur la fiche, et une alerte sur l'accueil quand un nouveau sort.
- **Où le regarder** en France (données JustWatch, avec une clé TMDB), et un filtre sur ses abonnements.
- **62 sagas dans l'ordre**, avec ce qui manque en gris ; certaines aussi dans l'ordre de l'histoire.
- **Revu, refait** : chaque fois garde sa date et sa note. Et 20 trophées, en bronze, argent et or.
- **Ta bibliothèque en 3D** : une pièce au coin du feu, tes étagères autour, ta vitrine au milieu. Un clic et la caméra t'emmène.
- **Un combat de cartes** : 5 contre 5, 40 niveaux, 154 combos (Negan et Lucille…), et des boosters à thème.
- **Une vraie collec' de cartes** : 101 sets à compléter avec chacun sa carte ultime, des cartes à fabriquer contre des éclats, une vitrine pour exposer les plus belles.
- **La collec' récompense** : un titre fini donne un booster, dix titres notés un doré. Un mini-jeu, « Plus ou moins », et trois défis par jour font gagner des éclats.
- **Ça devrait te plaire** : des idées du catalogue selon tes notes, avec la raison à chaque fois. Le calcul se fait sur l'appareil.
- **Import Steam** (appli installée) : tous ses jeux et ses heures d'un coup, avec sa propre clé, qui reste sur l'appareil.
- **Des images à partager** : top 5, carte ou vitrine, au format story.
- **Chaque image se change** : celle d'un titre, d'une carte ou du catalogue.
- **Des classiques à cocher** : 490 titres connus, pour remplir ses étagères en quelques clics.
- **Un calendrier** de ce qui a été commencé et fini, avec les prochaines sorties.
- **Un compte** : pseudo, photo, top 5, chiffres et activité récente.
- Synchro entre appareils (facultative), sauvegarde dans un fichier, mises à jour en un clic.

## Comment c'est fait

L'appli a deux moitiés :

- **l'interface**, en TypeScript avec React (dossier `src/`) : c'est une page web ;
- **la coque**, en Rust avec Tauri (dossier `src-tauri/`) : elle ouvre la fenêtre, tient la base SQLite et envoie les requêtes Internet. C'est elle qui transforme la page web en vraie appli.

Sur iPhone il n'y a pas de coque : la page tourne dans Safari, et la base est IndexedDB (celle du navigateur).

| Dossier | Ce qu'il y a dedans |
| --- | --- |
| `src/modele.ts` | à quoi ressemble un titre, et les règles (passer à l'épisode suivant…) |
| `src/catalogues/donnees/` | les catalogues et les cartes : des noms, des numéros et des adresses d'images, aucune image |
| `src/cartes/` | les boosters : tirage, cartes, ouverture, sons, sets, vitrine, images à partager |
| `src/piece/`, `src/ecrans/Piece.tsx` | la pièce en 3D (three.js) : textures, meubles, caméra, gestes |
| `src/combat.ts`, `src/cartes/combos.ts` | les règles du combat et la liste des combos |
| `src/sagas.ts`, `src/trophees.ts` | les sagas et les trophées |
| `src/catalogues/idees.ts` | « Ça devrait te plaire » |
| `src/rangement.ts` | les étagères et la place de chaque livre |
| `src/ecrans/` | un fichier par écran : Accueil, Bibliotheque, Fiche, Calendrier, Compte… |
| `src/composants/` | les morceaux réutilisés : `Meuble`, `Objets` (la déco), menus, fenêtres… |
| `src/composants/livre/` | le livre : ses mesures, sa tranche, ses écritures, sa version en grand |
| `src/catalogues/` | un fichier par source : Wikipédia, TVmaze, Steam, AniList, TMDB |
| `src/donnees/` | la collec' en mémoire et dans la base |
| `src/synchro/` | l'échange entre appareils avec Supabase |
| `src/styles/` | l'apparence (CSS) |
| `src-tauri/migrations/` | la création des tables SQLite |
| `src-tauri/capabilities/` | la liste de ce que l'interface a le droit de faire (sites autorisés, etc.) |
| `supabase/schema.sql` | la base de la synchro |
| `tests/` | les tests automatiques |

Le trajet d'un changement : tu cliques → `donnees/collection.ts` met l'écran à jour, écrit dans SQLite, puis prévient `synchro/moteur.ts`, qui envoie le changement 2 secondes plus tard.

**Comment un livre garde sa place.** Chaque livre a un `rang` : un petit texte (« a0 », « a1 »…) qu'on trie par ordre alphabétique. Pour poser un livre entre « a0 » et « a1 », on lui donne « a0V ». Un seul livre change, donc deux appareils peuvent ranger en même temps sans se marcher dessus.

## D'où viennent les infos

| Type | Sans rien faire | Avec une clé TMDB (Réglages) |
| --- | --- | --- |
| Films | Wikipédia (affiche, résumé, acteurs, VF) | TMDB, avec logos et grandes images |
| Séries | TVmaze, résumé de Wikipédia | TMDB |
| Jeux | Steam, et Wikipédia pour les personnages et les exclusivités console | pareil |
| Mangas, animés | AniList, autres couvertures de MyAnimeList, résumé de Wikipédia | pareil |

## Activer la synchro

1. Crée un projet gratuit sur [supabase.com](https://supabase.com/dashboard/new).
2. Dans Supabase, « SQL Editor » : colle le contenu de `supabase/schema.sql`, puis « Run ».
3. Dans l'appli, Réglages → « Activer la synchro » : colle l'adresse du projet et la clé « publishable » (bouton « Connect » dans Supabase), puis crée ton compte avec **l'email de ton compte Supabase** et un mot de passe de ton choix.
4. Sur l'autre appareil, Réglages → « J'ai un code de liaison », puis connecte-toi avec le même compte.

Bon à savoir :

- Supabase t'envoie un email de confirmation à la création du compte, mais seulement à l'adresse de ton compte Supabase. Le lien ouvre une page qui n'existe pas (`localhost`), c'est normal : le compte est quand même confirmé.
- Un projet gratuit se met en pause après une semaine sans activité. Rien n'est perdu : ouvre supabase.com et clique sur « Resume project ».
- Ne mets jamais la clé `sb_secret_…` dans l'appli.

## Travailler sur le code

Il faut [Node.js](https://nodejs.org), [Rust](https://rustup.rs) et les [prérequis de Tauri](https://tauri.app/start/prerequisites/).

```sh
npm install          # une seule fois
npm run tauri dev    # lance l'appli, qui se met à jour quand tu modifies le code
npm run dev          # ou juste l'interface, dans un navigateur : http://localhost:1420
npm test             # les tests automatiques
```

À chaque envoi sur GitHub, deux tâches se lancent toutes seules (`.github/workflows/`) : « Vérifier » lance les tests, « Version web » met en ligne la version iPhone.

## Sortir une nouvelle version

1. Augmente `version` dans `package.json`, `src-tauri/tauri.conf.json` et `src-tauri/Cargo.toml`.
2. Fabrique les installeurs avec la clé de signature (le fichier `ma-collec.key`, à garder pour toi) :
   ```sh
   export TAURI_SIGNING_PRIVATE_KEY="$(cat ma-collec.key)" TAURI_SIGNING_PRIVATE_KEY_PASSWORD=""
   npm run tauri build    # l'installeur du système où tu es, et sa signature (.sig)
   ```
3. Sur GitHub, « Releases » → « Draft a new release » : dépose les installeurs et le fichier `latest.json`, puis « Publish release ». Les applis déjà installées proposeront la mise à jour.

`latest.json` dit aux applis quelle est la dernière version :

```json
{
  "version": "2.1.0",
  "notes": "Ce qui change.",
  "platforms": {
    "windows-x86_64": { "signature": "le contenu du fichier .exe.sig", "url": "https://github.com/Guts25000/ma-collec/releases/download/v2.1.0/ma-collec-windows.exe" },
    "linux-x86_64": { "signature": "le contenu du fichier .deb.sig", "url": "https://github.com/Guts25000/ma-collec/releases/download/v2.1.0/ma-collec-ubuntu.deb" }
  }
}
```

La clé ne doit jamais aller sur GitHub (Git l'ignore déjà). Si tu la perds, les applis installées refuseront les mises à jour, et il faudra réinstaller à la main.

## Où sont mes données ?

- Windows : `%APPDATA%\fr.lucas.macollec\macollec.db`
- Ubuntu : `~/.config/fr.lucas.macollec/macollec.db`
- iPhone : dans la mémoire de l'appli installée sur l'écran d'accueil (la supprimer efface tout : active la synchro ou fais une sauvegarde)

Pour en garder une copie : Réglages → Sauvegarde → Exporter.
