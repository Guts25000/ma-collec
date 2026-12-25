/** Stockage dans une base SQLite (un seul fichier, macollec.db, dans le dossier de l'appli). */
import Database from '@tauri-apps/plugin-sql'
import type { Titre } from '../modele'
import type { Stockage } from './stockage'

// L'ordre des colonnes. La table est créée côté Rust, dans src-tauri/src/lib.rs.
const COLONNES = [
  'id', 'type', 'titre', 'titre_original', 'affiche', 'couleurs', 'resume', 'resume_source', 'date_sortie', 'genres',
  'auteur', 'duree', 'plateforme', 'statut', 'note', 'avis', 'progression', 'total', 'saison', 'saisons', 'unite',
  'source_api', 'id_api', 'lien', 'fini_le', 'ajoute_le', 'modifie_le', 'supprime',
] as const satisfies readonly (keyof Titre)[]

/** SQLite ne connaît pas les listes : on les range en JSON. */
const LISTES = new Set<keyof Titre>(['couleurs', 'genres', 'saisons'])

const versLigne = (t: Titre) =>
  COLONNES.map((c) => {
    const v = t[c]
    if (LISTES.has(c)) return v ? JSON.stringify(v) : null
    if (typeof v === 'boolean') return v ? 1 : 0
    return v
  })

function depuisLigne(ligne: Record<string, unknown>): Titre {
  const t: Record<string, unknown> = {}
  for (const c of COLONNES) {
    const v = ligne[c]
    t[c] = LISTES.has(c) ? (typeof v === 'string' ? JSON.parse(v) : null) : (v ?? null)
  }
  t.genres ??= []
  t.supprime = !!ligne.supprime
  return t as unknown as Titre
}

export async function ouvrirSqlite(): Promise<Stockage> {
  const db = await Database.load('sqlite:macollec.db')

  // « INSERT … ON CONFLICT DO UPDATE » : crée la ligne, ou la remplace si l'id existe déjà.
  // Les $1, $2… sont remplacés par SQLite lui-même : aucun risque d'injection SQL.
  const requeteEcrire = `
    INSERT INTO titres (${COLONNES.join(', ')}, a_envoyer)
    VALUES (${COLONNES.map((_, i) => `$${i + 1}`).join(', ')}, $${COLONNES.length + 1})
    ON CONFLICT (id) DO UPDATE SET
      ${COLONNES.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ')},
      a_envoyer = excluded.a_envoyer`

  return {
    async tout() {
      return (await db.select<Record<string, unknown>[]>('SELECT * FROM titres')).map(depuisLigne)
    },
    async ecrire(titres, aEnvoyer) {
      for (const t of titres) await db.execute(requeteEcrire, [...versLigne(t), aEnvoyer ? 1 : 0])
    },
    async aEnvoyer() {
      return (await db.select<Record<string, unknown>[]>('SELECT * FROM titres WHERE a_envoyer = 1')).map(depuisLigne)
    },
    async marquerEnvoyes(titres) {
      for (const t of titres) {
        await db.execute('UPDATE titres SET a_envoyer = 0 WHERE id = $1 AND modifie_le = $2', [t.id, t.modifie_le])
      }
    },
    async toutRenvoyer() {
      await db.execute('UPDATE titres SET a_envoyer = 1')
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
  }
}
