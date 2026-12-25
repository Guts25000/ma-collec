# Ma Collec'

Une étagère pour tes films, séries, jeux, mangas et animés. Appli pour Windows, Ubuntu et Android.

## Comment c'est fait

L'appli a deux moitiés :

- **l'interface**, en TypeScript avec React (dossier `src/`) : c'est une page web ;
- **la coque**, en Rust avec Tauri (dossier `src-tauri/`) : elle ouvre la fenêtre, tient la base SQLite et envoie les requêtes Internet. C'est elle qui transforme la page web en vraie appli.

| Dossier | Ce qu'il y a dedans |
| --- | --- |
| `src/modele.ts` | à quoi ressemble un titre, et les règles (passer à l'épisode suivant…) |
| `src/ecrans/` | un fichier par écran : Accueil, Collec, Ajouter, Fiche, Tirage, Réglages |
| `src/composants/` | les morceaux réutilisés : tranches, boîtier 3D, note, statut… |
| `src/catalogues/` | un fichier par source : Wikipédia, TVmaze, Steam, AniList, TMDB |
| `src/donnees/` | la collec' en mémoire et dans la base |
| `src/synchro/` | l'échange PC ↔ téléphone avec Supabase |
| `src/styles/` | l'apparence (CSS) |
| `src-tauri/migrations/` | la création des tables SQLite |
| `src-tauri/capabilities/` | la liste de ce que l'interface a le droit de faire (sites autorisés, etc.) |
| `supabase/schema.sql` | la base de la synchro |
| `tests/` | les tests automatiques |

Le trajet d'un changement : tu cliques → `donnees/collection.ts` met l'écran à jour, écrit dans SQLite, puis prévient `synchro/moteur.ts`, qui envoie le changement 2 secondes plus tard.

## D'où viennent les infos

| Type | Sans rien faire | Avec une clé TMDB (Réglages) |
| --- | --- | --- |
| Films | Wikipédia | TMDB |
| Séries | TVmaze, résumé de Wikipédia | TMDB |
| Jeux | Steam, et Wikipédia pour les exclusivités console | pareil |
| Mangas, animés | AniList, résumé de Wikipédia | pareil |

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

## Fabriquer les applis

```sh
npm run tauri build                                    # l'installeur du système où tu es
npm run tauri android build -- --apk --target aarch64  # l'appli Android (il faut Android Studio)
```

Avant une nouvelle version, augmente le numéro `version` dans `src-tauri/tauri.conf.json`.

**La clé de signature Android** : `src-tauri/gen/android/ma-collec.jks` et `keystore.properties`. Garde-les bien : sans eux, tu ne pourras plus mettre l'appli à jour sur ton téléphone sans la désinstaller. Ne les publie jamais (Git les ignore déjà).

## Où sont mes données ?

- Windows : `%APPDATA%\fr.lucas.macollec\macollec.db`
- Ubuntu : `~/.config/fr.lucas.macollec/macollec.db`
- Android : dans l'espace privé de l'appli

Pour en garder une copie : Réglages → Sauvegarde → Exporter.

## Idées pour la V2

Statistiques, étagères personnalisées, rappel des sorties, mode hors ligne avec les affiches enregistrées.
