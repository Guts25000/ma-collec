/**
 * Le rangement des étagères.
 *
 * Chaque type a sa bibliothèque, avec des étagères :
 *  - celles de départ suivent le statut (« En cours », « À faire »…) : un titre y va tout seul ;
 *  - celles que tu crées ne contiennent que ce que tu y mets.
 *
 * La place d'un titre est un texte (« a0 », « a0V », « a1 »…) qu'on trie par ordre alphabétique.
 * Pour glisser un livre entre deux autres, on fabrique un texte entre les leurs : un seul titre
 * change, donc deux appareils peuvent ranger en même temps sans se marcher dessus.
 */
import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing'
import { cleDeTri, identifiant, NOM_TYPE, STATUTS, type Statut, type Titre, type TypeOeuvre } from './modele'
import type { Objet } from './donnees/stockage'

export interface Etagere {
  id: string
  type: TypeOeuvre
  nom: string
  /** les étagères de départ suivent un statut ; null = étagère créée à la main */
  statut: Statut | null
  rang: string
  /** couvertures visibles, ou rangées par la tranche */
  face: boolean
  /** l'objet déco posé dessus ; null = celui de départ, « rien » = aucun */
  deco: string | null
}

const RANG_DE_DEPART: Record<Statut, string> = { en_cours: 'a0', a_faire: 'a1', fini: 'a2', abandonne: 'a3' }
export const idEtagereDeStatut = (type: TypeOeuvre, statut: Statut) => identifiant(type, 'etagere', statut)

function etagereDeDepart(type: TypeOeuvre, statut: Statut): Etagere {
  const e = NOM_TYPE[type].feminin ? 'es' : 's'
  const nom = { en_cours: 'En cours', a_faire: 'À faire', fini: `Fini${e}`, abandonne: `Abandonné${e}` }[statut]
  return { id: idEtagereDeStatut(type, statut), type, nom, statut, rang: RANG_DE_DEPART[statut], face: statut === 'en_cours', deco: null }
}

/** Les étagères d'une bibliothèque, dans l'ordre : celles de départ, plus tes changements. */
export function etageresDe(type: TypeOeuvre, objets: Objet[]): Etagere[] {
  const parId = new Map(STATUTS.map((s) => etagereDeDepart(type, s)).map((e) => [e.id, e]))
  for (const o of objets) {
    if (o.sorte !== 'etagere' || o.donnees.type !== type) continue
    const depart = parId.get(o.id)
    if (o.supprime && !depart) continue
    const d = o.donnees as Partial<Etagere>
    parId.set(o.id, {
      id: o.id,
      type,
      nom: d.nom?.trim() || depart?.nom || 'Étagère',
      statut: depart?.statut ?? null,
      rang: d.rang || depart?.rang || 'a4',
      face: d.face ?? depart?.face ?? false,
      deco: d.deco ?? null,
    })
  }
  return [...parId.values()].sort((a, b) => ordre(a.rang, b.rang) || ordre(a.id, b.id))
}

/** l'ordre des caractères, pas celui du dictionnaire : c'est ce qu'attendent les rangs */
const ordre = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

export function etagereDuTitre(t: Titre, etageres: Etagere[]): Etagere {
  return etageres.find((e) => e.id === t.etagere) ?? etageres.find((e) => e.statut === t.statut)!
}

/** Les pas encore rangés d'abord (les derniers arrivés en tête), puis l'ordre choisi à la main. */
export function comparerPlaces(a: Titre, b: Titre): number {
  if (a.rang === null || b.rang === null) return a.rang === b.rang ? ordre(b.ajoute_le, a.ajoute_le) || ordre(a.id, b.id) : a.rang === null ? -1 : 1
  return ordre(a.rang, b.rang) || ordre(a.id, b.id)
}

export function contenuDesEtageres(etageres: Etagere[], titres: Titre[]): Map<string, Titre[]> {
  const parEtagere = new Map<string, Titre[]>(etageres.map((e) => [e.id, []]))
  for (const t of titres) parEtagere.get(etagereDuTitre(t, etageres).id)?.push(t)
  for (const liste of parEtagere.values()) liste.sort(comparerPlaces)
  return parEtagere
}

/**
 * Calcule les nouveaux rangs quand on pose `id` à la place `index` parmi `voisins` (sans lui).
 * En général un seul titre change ; si les voisins n'ont pas encore de rang, on les numérote tous.
 */
export function rangsPourPoser(voisins: { id: string; rang: string | null }[], id: string, index: number): Map<string, string> {
  const avant = voisins[index - 1]
  const apres = voisins[index]
  const prets = (!avant || avant.rang !== null) && (!apres || apres.rang !== null)
  if (prets) {
    try {
      return new Map([[id, generateKeyBetween(avant?.rang ?? null, apres?.rang ?? null)]])
    } catch {
      // deux voisins ont le même rang (rangés en même temps sur deux appareils) : on renumérote
    }
  }
  const ids = voisins.map((v) => v.id)
  ids.splice(index, 0, id)
  return renumeroter(ids)
}

export const renumeroter = (ids: string[]) => {
  const rangs = generateNKeysBetween(null, null, ids.length)
  return new Map(ids.map((id, i) => [id, rangs[i]]))
}

export type Tri = 'titre' | 'note' | 'sortie' | 'ajout' | 'couleur'
export const TRIS: Record<Tri, { nom: string; comparer: (a: Titre, b: Titre) => number }> = {
  titre: { nom: 'Par titre', comparer: (a, b) => cleDeTri(a.titre).localeCompare(cleDeTri(b.titre), 'fr', { numeric: true }) },
  note: { nom: 'Par note', comparer: (a, b) => (b.note ?? -1) - (a.note ?? -1) || cleDeTri(a.titre).localeCompare(cleDeTri(b.titre), 'fr') },
  sortie: { nom: 'Par date de sortie', comparer: (a, b) => ordre(a.date_sortie ?? '9', b.date_sortie ?? '9') },
  ajout: { nom: "Par date d'ajout", comparer: (a, b) => ordre(b.ajoute_le, a.ajoute_le) },
  couleur: { nom: 'Par couleur', comparer: (a, b) => teinte(a) - teinte(b) },
}

/** De 0 à 360 pour les couleurs, puis les gris du plus clair au plus foncé : fait un joli arc-en-ciel. */
function teinte(t: Titre): number {
  const c = t.couleurs?.[0]
  if (!c) return 1000
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, v, b), min = Math.min(r, v, b), d = max - min
  if (d < 0.12) return 500 - (max + min) * 50
  const h = max === r ? ((v - b) / d + 6) % 6 : max === v ? (b - r) / d + 2 : (r - v) / d + 4
  return (h * 60 + 20) % 360
}
