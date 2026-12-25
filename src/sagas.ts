/** Les sagas : une liste écrite à la main, dont chaque titre est retrouvé dans le catalogue. */
import source from './catalogues/donnees/sagas.json?url'
import { catalogue, type Fiche } from './catalogues/catalogue'
import { annee, simplifier, TYPES, type Titre, type TypeOeuvre } from './modele'

const TYPE: Record<string, TypeOeuvre> = { f: 'film', s: 'serie', j: 'jeu', a: 'anime' }
export interface Volet { f: Fiche; /** sa place dans l'histoire, quand elle n'est pas celle des sorties */ histoire: number | null }
export interface Saga { cle: string; nom: string; volets: Volet[]; deuxOrdres: boolean }

let charge: Promise<Saga[]> | null = null
export function sagas(): Promise<Saga[]> {
  charge ??= (async () => {
    const lignes = (await (await fetch(source)).json()) as [string, [string, string | number, number?][]][]
    const fiches = new Map((await Promise.all(TYPES.filter((t) => t !== 'manga').map(catalogue))).flatMap((c) => c.fiches).map((f) => [`${f.type}|${f.id}`, f]))
    return lignes.map(([nom, l]) => ({ cle: simplifier(nom), nom, volets: l.flatMap(([t, id, h]) => { const f = fiches.get(`${TYPE[t]}|${id}`); return f ? [{ f, histoire: h ?? null }] : [] }), deuxOrdres: l.some((x) => x[2] !== undefined) }))
  })()
  charge.catch(() => { charge = null })
  return charge
}

/** Les éditions d'un même jeu comptent pour ce jeu : « Dark Souls » vaut pour « DARK SOULS: REMASTERED ». */
const nu = (n: string) => simplifier(n).replace(/\b(remastered|remaster|goty|edition|version|originale|amelioree|definitive|enhanced|complete|deluxe|director s cut|game of the year|part i)\b/g, '').replace(/\b(19|20)\d\d\b/g, '').replace(/\s+/g, ' ').trim()

/** Retrouve chaque volet dans ta collec' : même numéro, ou même nom à un an près. */
export function chercheurDeVolets(titres: Titre[]): (f: Fiche) => Titre | undefined {
  const parCle = new Map<string, Titre>(), parNom = new Map<string, Titre[]>()
  for (const t of titres) {
    parCle.set(`${t.source_api}:${t.id_api}`, t)
    for (const n of [t.titre, t.titre_original]) if (n) { const k = `${t.type}|${nu(n)}`; parNom.set(k, [...(parNom.get(k) ?? []), t]) }
  }
  return (f) => parCle.get(f.cle) ?? [f.titre, f.autre].flatMap((n) => (n ? (parNom.get(`${f.type}|${nu(n)}`) ?? []) : [])).find((t) => f.type === 'jeu' || !annee(t) || !f.annee || Math.abs(Number(annee(t)) - f.annee) <= 1)
}
