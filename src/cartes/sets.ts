/** Les sets : toutes les cartes d'un même univers. Complet, il donne une carte ultime qu'on n'obtient pas autrement. */
import { simplifier } from '../modele'
import { estOeuvre, type Carte } from './cartes'

export interface SetDeCartes { cle: string; nom: string; cartes: Carte[]; ultime: Carte }

/** le même univers sous deux noms */
const AUSSI: Record<string, string> = { 'demon slayer kimetsu no yaiba': 'demon slayer', 'dragon ball z': 'dragon ball', 'naruto shippuden': 'naruto', 'hunter x hunter': 'hunter hunter', 'jojo s bizarre adventure golden wind': 'jojo s bizarre adventure' }
/** un seul mot, mais assez clair pour rassembler « Avengers: Endgame » et les autres */
const SEULS = new Set(['avengers', 'batman', 'pokemon', 'shrek', 'halo', 'fallout'])
const MINIMUM = 5

let fait: { de: Carte[]; sets: SetDeCartes[] } | null = null

export function setsDe(cartes: Carte[]): SetDeCartes[] {
  if (fait?.de === cartes) return fait.sets
  const groupes = new Map<string, { nom: string; cartes: Carte[] }>()
  const cleDe = (c: Carte) => { const u = simplifier(c.univers); return AUSSI[u] ?? u }
  // d'abord les personnages, objets et lieux : ce sont eux qui disent quels univers existent
  for (const c of cartes) if (!estOeuvre(c.genre)) {
    const cle = cleDe(c), g = groupes.get(cle)
    if (g) g.cartes.push(c)
    else groupes.set(cle, { nom: c.univers, cartes: [c] })
  }
  const debuts = [...groupes.keys()].filter((k) => k.includes(' ') || SEULS.has(k))
  // puis les œuvres : « Harry Potter à l'école des sorciers » va avec Harry Potter
  for (const c of cartes) if (estOeuvre(c.genre)) {
    const cle = cleDe(c), g = groupes.get(cle) ?? groupes.get(debuts.find((d) => cle.startsWith(`${d} `)) ?? '')
    if (g) g.cartes.push(c)
  }
  const sets = [...groupes].filter(([, g]) => g.cartes.length >= MINIMUM).map(([cle, g]): SetDeCartes => {
    const belles = [...g.cartes].sort((a, b) => b.rarete - a.rarete || a.numero - b.numero)
    return {
      cle, nom: g.nom, cartes: belles,
      ultime: { cle: `set:${cle}`, numero: 0, genre: 'perso', rarete: 7, nom: g.nom, univers: 'Set complet', image: belles[0].image, cadre: 'plein', large: false, mosaique: belles.slice(0, 12), ...(belles[0].wiki ? { wiki: belles[0].wiki } : {}) },
    }
  }).sort((a, b) => b.cartes.length - a.cartes.length || a.nom.localeCompare(b.nom, 'fr'))
  fait = { de: cartes, sets }
  return sets
}
