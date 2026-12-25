import { simplifier, type Titre, type TypeOeuvre } from '../modele'

/** Un résultat de recherche, avant d'être ajouté à la collec'. */
export interface Resultat {
  /** identifiant unique : « steam:292030 » */
  cle: string
  type: TypeOeuvre
  titre: string
  annee: string | null
  affiche: string | null
  /** petite précision affichée sous le titre quand deux résultats se ressemblent */
  precision?: string
  /** ce qu'on sait déjà et qu'on enregistrera tel quel */
  infos: Partial<Titre>
  /** autres noms connus, pour classer les résultats et retrouver la page Wikipédia */
  autresTitres?: string[]
  /** la page de Wikipédia en français, quand on ne peut pas demander le résumé à Steam */
  page?: string
  /** sa fiche sur Wikidata, qui connaît son numéro Steam */
  wikidata?: string
  /** il vient de la liste toute faite : on n'a que son nom, son année et son image */
  classique?: boolean
}

export const resultat = (r: Omit<Resultat, 'cle'>): Resultat => ({
  ...r,
  cle: `${r.infos.source_api}:${r.infos.id_api}`,
})

/** Plus le titre ressemble à ce qui a été tapé, plus il remonte. */
export function pertinence(r: Pick<Resultat, 'titre' | 'autresTitres'>, recherche: string): number {
  const q = simplifier(recherche)
  let meilleur = 0
  for (const nom of [r.titre, ...(r.autresTitres ?? [])]) {
    const t = simplifier(nom)
    if (t === q) meilleur = Math.max(meilleur, 4)
    else if (t.startsWith(q + ' ')) meilleur = Math.max(meilleur, 3)
    else if (t.startsWith(q)) meilleur = Math.max(meilleur, 2.5)
    else if (` ${t} `.includes(` ${q} `)) meilleur = Math.max(meilleur, 2)
    else if (t.includes(q)) meilleur = Math.max(meilleur, 1.5)
    else {
      const mots = q.split(' ')
      const trouves = mots.filter((m) => t.includes(m)).length
      meilleur = Math.max(meilleur, trouves / mots.length)
    }
  }
  return meilleur
}

/** Trie par pertinence sans casser l'ordre du site pour les ex æquo. */
export function classer(liste: Resultat[], recherche: string): Resultat[] {
  const notes = liste.map((r, i) => ({ r, i, p: pertinence(r, recherche) }))
  // quand on a trouvé le bon, on écarte ce qui n'a rien à voir
  const seuil = notes.some((x) => x.p >= 1.5) ? 0.5 : 0
  return notes
    .filter((x) => x.p >= seuil)
    .sort((a, b) => b.p - a.p || a.i - b.i)
    .map((x) => x.r)
}

/** Enlève les balises HTML et les restes de mise en forme d'un résumé. */
export function texteSimple(html: string | null | undefined): string | null {
  if (!html) return null
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n'), 'text/html')
  const texte = (doc.body.textContent ?? '')
    .replace(/\(Source:[^)]*\)/gi, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*(\n\s*)*/g, '\n')
    .trim()
  return texte || null
}

const GENRES: Record<string, string> = {
  Action: 'Action', Adventure: 'Aventure', Comedy: 'Comédie', Drama: 'Drame', Crime: 'Policier',
  Horror: 'Horreur', Mystery: 'Mystère', Music: 'Musique', Psychological: 'Psychologique',
  Romance: 'Romance', 'Sci-Fi': 'Science-fiction', 'Science-Fiction': 'Science-fiction',
  'Slice of Life': 'Tranche de vie', Sports: 'Sport', Supernatural: 'Surnaturel', Fantasy: 'Fantasy',
  Family: 'Famille', History: 'Histoire', War: 'Guerre', Espionage: 'Espionnage', Medical: 'Médical',
  Legal: 'Judiciaire', Children: 'Jeunesse', Travel: 'Voyage', Nature: 'Nature', Food: 'Cuisine',
  'Mahou Shoujo': 'Magical girl',
}
export const genreFr = (g: string) => GENRES[g] ?? g

/** « 1745478027 » (secondes) → « 2025-04-24 » */
export const dateDepuisSecondes = (s: number | undefined) =>
  s ? new Date(s * 1000).toISOString().slice(0, 10) : null
