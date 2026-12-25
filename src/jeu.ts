/** Les questions de « Plus ou moins ». Plus la série est longue, plus les réponses sont proches et les titres moins connus. */
import type { Fiche } from './catalogues/catalogue'
import { TYPES, type TypeOeuvre } from './modele'

export const POINTS = 2
/** en plus, toutes les cinq bonnes réponses */
export const PRIME = 8

export interface Manche { cle: string; question: string; fiches: [Fiche, Fiche]; valeurs: [string, string]; bonne: 0 | 1 }

export function nouvelleManche(jeu: Record<TypeOeuvre, Fiche[]>, type: TypeOeuvre | null, serie: number, vues: string[], hasard = Math.random): Manche {
  const au = <T,>(l: T[]) => l[Math.floor(hasard() * l.length)]
  const connus = 90 + serie * 14
  const deja = new Set(vues)
  // les notes ne se comparent qu'entre titres du même type : chaque site a les siennes
  const parNote = (t: TypeOeuvre) => jeu[t].slice(0, connus).filter((f) => f.note)
  const types = type ? [type] : TYPES
  const notables = types.filter((t) => parNote(t).length > 30)
  const note = notables.length > 0 && hasard() < 0.4
  const ecart = note ? Math.max(3, 14 - serie) : Math.max(1, 14 - serie * 1.3)
  const typeNote = note ? au(notables) : null
  const liste = (t: TypeOeuvre) => { const l = note ? parNote(t) : jeu[t].slice(0, connus), neufs = l.filter((f) => !deja.has(f.cle)); return neufs.length > 12 ? neufs : l }
  const valeur = (f: Fiche) => (note ? f.note : f.annee)

  let a!: Fiche, b!: Fiche
  for (let essai = 0; essai < 300; essai++) {
    a = au(liste(typeNote ?? au(types)))
    b = au(liste(typeNote ?? au(types)))
    // au bout d'un moment, on se contente de deux valeurs différentes
    const min = essai < 150 ? ecart : 1
    if (a.cle !== b.cle && a.titre !== b.titre && Math.abs(valeur(a) - valeur(b)) >= min) break
  }
  const vieux = !note && hasard() < 0.5
  const bonne = (vieux ? valeur(a) < valeur(b) : valeur(a) > valeur(b)) ? 0 : 1
  return {
    cle: `${a.cle}|${b.cle}|${note}|${vieux}`, fiches: [a, b], bonne,
    question: note ? 'Lequel est le mieux noté ?' : vieux ? 'Lequel est sorti en premier ?' : 'Lequel est le plus récent ?',
    valeurs: [a, b].map((f) => (note ? `${f.note} %` : String(f.annee))) as [string, string],
  }
}
