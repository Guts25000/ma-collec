/** Les titres sélectionnés, pour agir sur plusieurs d'un coup. `null` = pas de sélection en cours. */
import { boite } from '../donnees/etat'

export const selection = boite<ReadonlySet<string> | null>(null)

/** les titres affichés, dans l'ordre : sert à Maj+clic et à « Tout sélectionner » */
let ordre: string[] = []
let dernier: string | null = null
export const definirOrdre = (ids: string[]) => { ordre = ids }
export const lireOrdre = () => ordre

/** les titres choisis, dans l'ordre où on les voit à l'écran */
export const enOrdre = (s: ReadonlySet<string>) => { const vus = new Set(ordre); return [...ordre.filter((id) => s.has(id)), ...[...s].filter((id) => !vus.has(id))] }

export function selectionner(ids: Iterable<string>) {
  selection.changer(new Set(ids))
}
export function arreterSelection() {
  dernier = null
  if (selection.lire()) selection.changer(null)
}
export function basculer(id: string, force?: boolean) {
  const s = new Set(selection.lire())
  if (force ?? !s.has(id)) s.add(id)
  else s.delete(id)
  dernier = id
  selection.changer(s)
}
/** Maj+clic : tout ce qu'il y a entre le dernier choisi et celui-ci. */
export function etendreJusqua(id: string) {
  const a = dernier ? ordre.indexOf(dernier) : -1, b = ordre.indexOf(id)
  if (a < 0 || b < 0) return basculer(id, true)
  selection.changer(new Set([...(selection.lire() ?? []), ...ordre.slice(Math.min(a, b), Math.max(a, b) + 1)]))
}

/** Le clic sur un titre sélectionne-t-il au lieu d'ouvrir ? Si oui, c'est fait. */
export function clicDeSelection(e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; preventDefault(): void }, id: string): boolean {
  if (!selection.lire() && !e.ctrlKey && !e.metaKey && !e.shiftKey) return false
  e.preventDefault()
  if (e.shiftKey) etendreJusqua(id)
  else basculer(id)
  return true
}
