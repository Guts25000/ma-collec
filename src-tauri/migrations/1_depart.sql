-- Un titre de la collec', quel que soit son type (voir src/modele.ts pour le détail des champs).
CREATE TABLE titres (
  id             TEXT PRIMARY KEY,
  type           TEXT NOT NULL,
  titre          TEXT NOT NULL,
  titre_original TEXT,
  affiche        TEXT,
  couleurs       TEXT, -- liste en JSON
  resume         TEXT,
  resume_source  TEXT,
  date_sortie    TEXT,
  genres         TEXT, -- liste en JSON
  auteur         TEXT,
  duree          INTEGER,
  plateforme     TEXT,
  statut         TEXT NOT NULL,
  note           REAL,
  avis           TEXT,
  progression    REAL,
  total          INTEGER,
  saison         INTEGER,
  saisons        TEXT, -- liste en JSON
  unite          TEXT,
  source_api     TEXT,
  id_api         TEXT,
  lien           TEXT,
  fini_le        TEXT,
  ajoute_le      TEXT NOT NULL,
  modifie_le     TEXT NOT NULL,
  supprime       INTEGER NOT NULL DEFAULT 0,
  a_envoyer      INTEGER NOT NULL DEFAULT 1 -- 1 = pas encore transmis à l'autre appareil
);

CREATE TABLE reglages (
  cle    TEXT PRIMARY KEY,
  valeur TEXT NOT NULL
);
