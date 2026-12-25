/** Ce qu'on peut faire à plusieurs titres d'un coup : les déplacer, changer leur statut, les noter, les supprimer. */
import { FolderInput, Plus, Star, Trash2, CircleDashed, X } from 'lucide-react'
import { creerEtagere, modifierPlusieurs, poserPlusieurs, tousLesTitres, trouverEtagere, etageresDuType } from '../donnees/collection'
import { NOM_STATUT, NOM_TYPE, nomStatut, STATUTS, type Titre } from '../modele'
import type { Etagere } from '../rangement'
import { annoncer, retenirAnnulation } from './annonces'
import { ouvrirMenu, type Entree } from './menu'
import { ICONE_STATUT } from './menus'
import { arreterSelection } from './selection'

const lesTitres = (ids: string[]) => { const s = new Set(ids); return tousLesTitres().filter((t) => s.has(t.id)) }

/** « 12 films », ou « 12 titres » s'il y a de tout. */
export function combien(ids: string[]): string {
  const l = lesTitres(ids)
  const type = l.length && l.every((t) => t.type === l[0].type) ? l[0].type : null
  return `${ids.length} ${type ? (ids.length > 1 ? NOM_TYPE[type].plusieurs : NOM_TYPE[type].un).toLowerCase() : `titre${ids.length > 1 ? 's' : ''}`}`
}
const sujet = (l: Titre[], ids: string[]) => (l.length === 1 ? l[0].titre : combien(ids))
const accord = (l: Titre[], un: string, plusieurs: string) => (l.length > 1 ? plusieurs : un)

/** Pose des titres sur une étagère. `parler` : le dire même si le statut ne change pas. */
export async function deplacer(ids: string[], e: Etagere, avant?: string | null, parler = true) {
  const l = lesTitres(ids)
  if (!l.length) return
  const annuler = await poserPlusieurs(ids, e, avant)
  arreterSelection()
  if (parler || (e.statut && l.some((t) => t.statut !== e.statut))) annoncer(`${sujet(l, ids)} ${accord(l, 'passe', 'passent')} dans «\u00a0${e.nom}\u00a0».`, { nom: 'Annuler', faire: () => void annuler() })
  else retenirAnnulation(() => void annuler())
}

/** Crée une étagère avec ces titres dessus, prête à être nommée. */
export async function versNouvelleEtagere(ids: string[], nom?: string) {
  const type = lesTitres(ids)[0]?.type
  if (!type) return
  const id = await creerEtagere(type, nom ?? 'Nouvelle étagère')
  await deplacer(ids, trouverEtagere(type, id)!)
  if (!nom) requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelector(`[data-etagere="${id}"]`)?.scrollIntoView({ block: 'center' })
    dispatchEvent(new CustomEvent('renommer-etagere', { detail: id }))
  }))
}

async function changer(ids: string[], c: Partial<Titre>, dire: (l: Titre[]) => string) {
  const l = lesTitres(ids)
  const annuler = await modifierPlusieurs(ids, c)
  arreterSelection()
  annoncer(dire(l), { nom: 'Annuler', faire: () => void annuler() })
}

export const effacerPaquet = (ids: string[]) =>
  void changer(ids, { supprime: true }, (l) => `${sujet(l, ids)}\u00a0: ${accord(l, 'supprimé', 'supprimés')}.`)

const deplacements = (ids: string[]): Entree[] => {
  const type = lesTitres(ids)[0]?.type
  return type ? [
    ...etageresDuType(type).map((e) => ({ nom: e.nom, faire: () => void deplacer(ids, e) })),
    { nom: 'Nouvelle étagère…', Icone: Plus, faire: () => void versNouvelleEtagere(ids) },
  ] : []
}
const statuts = (ids: string[]): Entree[] => {
  const l = lesTitres(ids), memeType = l.every((t) => t.type === l[0]?.type)
  return STATUTS.map((s) => {
    const nom = memeType && l[0] ? nomStatut(s, l[0].type) : NOM_STATUT[s]
    return { nom, Icone: ICONE_STATUT[s], faire: () => void changer(ids, { statut: s }, (l) => `${sujet(l, ids)}\u00a0: ${nom.toLowerCase()}.`) }
  })
}
const notes = (ids: string[]): Entree[] => [
  ...[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => ({ nom: `${n}/10`, faire: () => void changer(ids, { note: n }, (l) => `${sujet(l, ids)}\u00a0: ${n}/10.`) })),
  { nom: 'Enlever la note', Icone: X, faire: () => void changer(ids, { note: null }, (l) => `${sujet(l, ids)}\u00a0: note enlevée.`) },
]

type Ou = Parameters<typeof ouvrirMenu>[0]
export const memeType = (ids: string[]) => new Set(lesTitres(ids).map((t) => t.type)).size === 1
export const menuDeplacer = (ou: Ou, ids: string[]) => ouvrirMenu(ou, deplacements(ids), 'Déplacer vers')
export const menuStatuts = (ou: Ou, ids: string[]) => ouvrirMenu(ou, statuts(ids), 'Statut')
export const menuNotes = (ou: Ou, ids: string[]) => ouvrirMenu(ou, notes(ids), 'Note')
/** Le clic droit sur un titre sélectionné : pour tout le paquet. */
export const menuPaquet = (ou: Ou, ids: string[]) => ouvrirMenu(ou, [
  memeType(ids) && { nom: 'Déplacer vers', Icone: FolderInput, sous: deplacements(ids) },
  { nom: 'Statut', Icone: CircleDashed, sous: statuts(ids) },
  { nom: 'Note', Icone: Star, sous: notes(ids) },
  null,
  { nom: 'Ne plus rien sélectionner', Icone: X, faire: arreterSelection },
  { nom: 'Supprimer', Icone: Trash2, danger: true, faire: () => effacerPaquet(ids) },
], combien(ids))
