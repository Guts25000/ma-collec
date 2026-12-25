/** Stockage dans une base SQLite (un seul fichier, macollec.db, dans le dossier de l'appli). */
import Database from '@tauri-apps/plugin-sql'
import { depuisLaV1, nouveauTitre, type Titre } from '../modele'
import type { Objet, Stockage, Table } from './stockage'

// Les colonnes de la première version. Les tables sont créées côté Rust, dans src-tauri/migrations/.
const COLONNES = [
  'id', 'type', 'titre', 'titre_original', 'affiche', 'couleurs', 'resume', 'resume_source', 'date_sortie', 'genres',
  'auteur', 'duree', 'plateforme', 'statut', 'note', 'avis', 'progression', 'total', 'saison', 'saisons', 'unite',
  'source_api', 'id_api', 'lien', 'fini_le', 'ajoute_le', 'modifie_le', 'supprime',
] as const satisfies readonly (keyof Titre)[]

/** Tout ce qui est arrivé depuis est rangé ensemble, en JSON, dans la colonne « plus ». */
const PLUS = [
  'commence_le', 'distribution', 'distribution_source', 'logo', 'fond', 'affiche_origine', 'etagere', 'rang', 'de_face', 'dos', 'historique', 'visions',
] as const satisfies readonly (keyof Titre)[]

/** SQLite ne connaît pas les listes : on les range en JSON. */
const LISTES = new Set<keyof Titre>(['couleurs', 'genres', 'saisons'])

const versLigne = (t: Titre) => [
  ...COLONNES.map((c) => {
    const v = t[c]
    if (LISTES.has(c)) return v ? JSON.stringify(v) : null
    if (typeof v === 'boolean') return v ? 1 : 0
    return v
  }),
  JSON.stringify(Object.fromEntries(PLUS.map((c) => [c, t[c]]))),
]

function depuisLigne(ligne: Record<string, unknown>): Titre {
  const t: Record<string, unknown> = {}
  for (const c of COLONNES) {
    const v = ligne[c]
    t[c] = LISTES.has(c) ? (typeof v === 'string' ? JSON.parse(v) : null) : (v ?? null)
  }
  t.genres ??= []
  t.supprime = !!ligne.supprime
  if (typeof ligne.plus !== 'string') return depuisLaV1(nouveauTitre(t as unknown as Titre))
  return nouveauTitre({ ...(t as unknown as Titre), ...(JSON.parse(ligne.plus) as Partial<Titre>) })
}

/** « INSERT … ON CONFLICT DO UPDATE » : crée la ligne, ou la remplace si l'id existe déjà.
 *  Les $1, $2… sont remplacés par SQLite lui-même : aucun risque d'injection SQL. */
const requeteEcrire = (table: string, colonnes: readonly string[]) => `
  INSERT INTO ${table} (${colonnes.join(', ')}, a_envoyer)
  VALUES (${colonnes.map((_, i) => `$${i + 1}`).join(', ')}, $${colonnes.length + 1})
  ON CONFLICT (id) DO UPDATE SET
    ${colonnes.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ')},
    a_envoyer = excluded.a_envoyer`

export async function ouvrirSqlite(): Promise<Stockage> {
  const db = await Database.load('sqlite:macollec.db')

  function table<T extends { id: string; modifie_le: string }>(
    nom: string,
    colonnes: readonly string[],
    vers: (x: T) => unknown[],
    depuis: (ligne: Record<string, unknown>) => T,
  ): Table<T> {
    const requete = requeteEcrire(nom, colonnes)
    const lire = async (suite = '') => (await db.select<Record<string, unknown>[]>(`SELECT * FROM ${nom}${suite}`)).map(depuis)
    return {
      tout: () => lire(),
      async ecrire(liste, aEnvoyer) {
        for (const x of liste) await db.execute(requete, [...vers(x), aEnvoyer ? 1 : 0])
      },
      aEnvoyer: () => lire(' WHERE a_envoyer = 1'),
      async marquerEnvoyes(liste) {
        for (const x of liste) await db.execute(`UPDATE ${nom} SET a_envoyer = 0 WHERE id = $1 AND modifie_le = $2`, [x.id, x.modifie_le])
      },
    }
  }

  return {
    titres: table<Titre>('titres', [...COLONNES, 'plus'], versLigne, depuisLigne),
    objets: table<Objet>(
      'objets',
      ['id', 'sorte', 'donnees', 'modifie_le', 'supprime'],
      (o) => [o.id, o.sorte, JSON.stringify(o.donnees), o.modifie_le, o.supprime ? 1 : 0],
      (l) => ({ id: String(l.id), sorte: l.sorte as Objet['sorte'], donnees: JSON.parse(String(l.donnees)), modifie_le: String(l.modifie_le), supprime: !!l.supprime }),
    ),
    async toutRenvoyer() {
      await db.execute('UPDATE titres SET a_envoyer = 1')
      await db.execute('UPDATE objets SET a_envoyer = 1')
    },
    async reglages() {
      const lignes = await db.select<{ cle: string; valeur: string }[]>('SELECT cle, valeur FROM reglages')
      return Object.fromEntries(lignes.map((l) => [l.cle, l.valeur]))
    },
    async ecrireReglage(cle, valeur) {
      if (valeur === null) await db.execute('DELETE FROM reglages WHERE cle = $1', [cle])
      else
        await db.execute(
          'INSERT INTO reglages (cle, valeur) VALUES ($1, $2) ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur',
          [cle, valeur],
        )
    },
    async lireReserve(cle) {
      return (await db.select<{ valeur: string }[]>('SELECT valeur FROM reserve WHERE cle = $1', [cle]))[0]?.valeur ?? null
    },
    async ecrireReserve(cle, valeur) {
      await db.execute('INSERT INTO reserve (cle, valeur) VALUES ($1, $2) ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur', [cle, valeur])
    },
  }
}
