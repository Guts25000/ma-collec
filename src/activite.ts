/** L'activité : ce que tu as commencé, fini, noté… raconté en français. */
import { NOM_TYPE, nomStatut, REFAIT, type Evenement, type Titre } from './modele'

/** « Fini », « Noté 9 »… Avec `complet`, la phrase entière : « Tu as fini » */
export function raconter(e: Evenement, t: Titre): string {
  const f = NOM_TYPE[t.type].feminin ? 'e' : ''
  switch (e.quoi) {
    case 'ajout': return `Ajouté${f} à ta collec'`
    case 'debut': return `Commencé${f}`
    case 'reprise': return `Repris${f}`
    case 'fin': return nomStatut('fini', t.type)
    case 'abandon': return nomStatut('abandonne', t.type)
    case 'note': return `Noté${f} ${e.valeur}/10`
    case 'refait': { const m = REFAIT[t.type]; return `${m[0].toUpperCase()}${m.slice(1)}${e.valeur ? `, ${e.valeur}/10` : ''}` }
    case 'progres': return e.valeur ?? 'Avancé'
  }
}

export interface Activite { e: Evenement; t: Titre }

/** Toute l'activité, la plus récente d'abord. */
export function activites(titres: Titre[]): Activite[] {
  return titres.flatMap((t) => t.historique.map((e) => ({ e, t }))).sort((a, b) => (a.e.le < b.e.le ? 1 : -1))
}

const JOUR = 86_400_000
/** « à l'instant », « il y a 3 h », « hier », « lundi », « 12 déc. » */
export function ilYA(iso: string, maintenant = new Date()): string {
  const d = new Date(iso)
  const minutes = Math.round((maintenant.getTime() - d.getTime()) / 60_000)
  if (minutes < 2) return "à l'instant"
  if (minutes < 60) return `il y a ${minutes} min`
  const jours = Math.round((minuit(maintenant) - minuit(d)) / JOUR)
  if (jours <= 0) return `il y a ${Math.round(minutes / 60)} h`
  if (jours === 1) return 'hier'
  if (jours < 7) return d.toLocaleDateString('fr-FR', { weekday: 'long' })
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: d.getFullYear() === maintenant.getFullYear() ? undefined : 'numeric' })
}
export const minuit = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
/** « 2026-12-25 », dans l'heure d'ici */
export const cleJour = (d: Date | string) => new Date(d).toLocaleDateString('sv-SE')
