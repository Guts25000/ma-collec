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
import { generateNKeysBetween } from 'fractional-indexing'
import { annee, cleDeTri, identifiant, nomStatut, simplifier, STATUTS, type Statut, type Titre, type TypeOeuvre } from './modele'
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
  /** seule sa première rangée se montre */
  repliee: boolean
  /** l'objet déco posé dessus ; null = celui de départ, « rien » = aucun */
  deco: string | null
}

const RANG_DE_DEPART: Record<Statut, string> = { en_cours: 'a0', a_faire: 'a1', fini: 'a2', abandonne: 'a3' }
export const idEtagereDeStatut = (type: TypeOeuvre, statut: Statut) => identifiant(type, 'etagere', statut)

function etagereDeDepart(type: TypeOeuvre, statut: Statut): Etagere {
  const nom = nomStatut(statut, type, statut !== 'en_cours' && statut !== 'a_faire')
  return { id: idEtagereDeStatut(type, statut), type, nom, statut, rang: RANG_DE_DEPART[statut], face: statut === 'en_cours', repliee: false, deco: null }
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
      repliee: d.repliee ?? false,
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
export const rangsPourPoser = (voisins: { id: string; rang: string | null }[], id: string, index: number) => rangsPourPoserGroupe(voisins, [id], index)

/** Pareil pour tout un paquet : ils se suivent, dans l'ordre donné. */
export function rangsPourPoserGroupe(voisins: { id: string; rang: string | null }[], ids: string[], index: number): Map<string, string> {
  const avant = voisins[index - 1]
  const apres = voisins[index]
  const prets = (!avant || avant.rang !== null) && (!apres || apres.rang !== null)
  if (prets) {
    try {
      const rangs = generateNKeysBetween(avant?.rang ?? null, apres?.rang ?? null, ids.length)
      return new Map(ids.map((id, i) => [id, rangs[i]]))
    } catch {
      // deux voisins ont le même rang (rangés en même temps sur deux appareils) : on renumérote
    }
  }
  const tous = voisins.map((v) => v.id)
  tous.splice(index, 0, ...ids)
  return renumeroter(tous)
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

// ——— ranger autrement, sans toucher à tes étagères ———

export type Regroupement = 'etageres' | 'statut' | 'genre' | 'note' | 'decennie' | 'lettre' | 'plateforme'
export const REGROUPEMENTS: Record<Regroupement, string> = {
  etageres: 'Mes étagères', statut: 'Statut', genre: 'Genre', note: 'Note', decennie: 'Décennie', lettre: 'A à Z', plateforme: 'Plateforme',
}

/** Une étagère calculée n'existe que le temps de l'affichage. */
export const estCalculee = (e: Etagere) => e.id.startsWith('calcul:')

/** Range les titres sur des étagères calculées : par genre, par note… Chaque titre est à un seul endroit. */
export function regrouper(type: TypeOeuvre, titres: Titre[], par: Exclude<Regroupement, 'etageres'>): { etageres: Etagere[]; contenu: Map<string, Titre[]> } {
  const groupes = new Map<string, { nom: string; ordre: number; titres: Titre[] }>()
  const mettre = (t: Titre, cle: string, nom: string, rang: number) => {
    const g = groupes.get(cle)
    if (g) g.titres.push(t)
    else groupes.set(cle, { nom, ordre: rang, titres: [t] })
  }
  const FIN = 1e6

  if (par === 'statut') for (const t of titres) mettre(t, t.statut, nomStatut(t.statut, type, t.statut !== 'en_cours' && t.statut !== 'a_faire'), ['en_cours', 'a_faire', 'fini', 'abandonne'].indexOf(t.statut))
  else if (par === 'note') for (const t of titres) {
    if (t.note === null) mettre(t, 'sans', 'Pas encore de note', FIN)
    else mettre(t, String(Math.floor(t.note)), `${Math.floor(t.note)}/10`, -Math.floor(t.note))
  }
  else if (par === 'decennie') for (const t of titres) {
    const d = Math.floor(Number(annee(t)) / 10) * 10
    if (d) mettre(t, String(d), `Années ${d}`, -d)
    else mettre(t, 'sans', 'Date inconnue', FIN)
  }
  else if (par === 'plateforme') for (const t of titres) {
    const p = t.plateforme?.split(/[,/]/)[0].trim()
    if (p) mettre(t, simplifier(p), p, 0)
    else mettre(t, 'sans', 'Non précisé', FIN)
  }
  else if (par === 'genre') {
    // un titre a souvent plusieurs genres : il va avec le plus courant de ta collec', ça évite les étagères d'un seul livre
    const nombre = new Map<string, number>()
    for (const t of titres) for (const g of new Set(t.genres.map(simplifier))) nombre.set(g, (nombre.get(g) ?? 0) + 1)
    for (const t of titres) {
      const g = [...t.genres].sort((a, b) => nombre.get(simplifier(b))! - nombre.get(simplifier(a))!)[0]
      if (g) mettre(t, simplifier(g), g[0].toUpperCase() + g.slice(1), 0)
      else mettre(t, 'sans', 'Sans genre', FIN)
    }
    if (groupes.size > 6) for (const [cle, g] of [...groupes]) if (cle !== 'sans' && g.titres.length === 1) {
      groupes.delete(cle)
      mettre(g.titres[0], 'autres', 'Autres genres', FIN - 1)
    }
  }
  else {
    // des lettres voisines partagent une étagère, pour qu'aucune ne soit presque vide
    const tries = [...titres].sort(TRIS.titre.comparer)
    const lettre = (t: Titre) => simplifier(cleDeTri(t.titre))[0]?.toUpperCase() ?? '#'
    const vise = Math.max(6, titres.length / 10)
    let de = '', liste: Titre[] = [], n = 0
    const fermer = (a: string) => { if (liste.length) for (const t of liste) mettre(t, String(n), de === a ? de : `${de} – ${a}`, n); liste = []; n++ }
    tries.forEach((t, i) => {
      const l = lettre(t)
      if (!liste.length) de = l
      liste.push(t)
      const suite = tries[i + 1]
      if (!suite || (lettre(suite) !== l && liste.length >= vise)) fermer(l)
    })
  }

  const tri = par === 'decennie' ? TRIS.sortie : par === 'genre' || par === 'plateforme' || par === 'statut' ? TRIS.note : TRIS.titre
  const contenu = new Map<string, Titre[]>()
  const etageres = [...groupes]
    .sort(([, a], [, b]) => a.ordre - b.ordre || b.titres.length - a.titres.length || a.nom.localeCompare(b.nom, 'fr'))
    .map(([cle, g]): Etagere => {
      const id = `calcul:${type}:${par}:${cle}`
      contenu.set(id, g.titres.sort(tri.comparer))
      return { id, type, nom: g.nom, statut: null, rang: '', face: false, repliee: false, deco: null }
    })
  return { etageres, contenu }
}
