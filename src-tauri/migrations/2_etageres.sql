-- Version 2 : étagères à ranger soi-même, profil, acteurs, images gardées sur l'appareil.

-- les nouveaux champs d'un titre, rangés ensemble en JSON (voir PLUS dans src/donnees/sqlite.ts)
ALTER TABLE titres ADD COLUMN plus TEXT;

-- étagères, profil et décor des bibliothèques
CREATE TABLE objets (
  id         TEXT PRIMARY KEY,
  sorte      TEXT NOT NULL,
  donnees    TEXT NOT NULL, -- JSON
  modifie_le TEXT NOT NULL,
  supprime   INTEGER NOT NULL DEFAULT 0,
  a_envoyer  INTEGER NOT NULL DEFAULT 1
);

-- copies d'images et infos qu'on peut retrouver sur Internet : jamais synchronisées
CREATE TABLE reserve (
  cle    TEXT PRIMARY KEY,
  valeur TEXT NOT NULL
);
