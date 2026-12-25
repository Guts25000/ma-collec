/** La navigation entre écrans, avec l'adresse après le # : #/collec, #/fiche/123… (le bouton Retour d'Android marche tout seul). */
import { boite, useBoite } from './donnees/etat'

export type Ecran = 'accueil' | 'collec' | 'ajouter' | 'fiche' | 'reglages' | 'tirage'
export interface Route { ecran: Ecran; detail: string; sens: 'avance' | 'recule' }

function lire(sens: Route['sens']): Route {
  const [ecran = '', ...reste] = location.hash.replace(/^#\/?/, '').split('/')
  const connus: Ecran[] = ['collec', 'ajouter', 'fiche', 'reglages', 'tirage']
  return { ecran: connus.includes(ecran as Ecran) ? (ecran as Ecran) : 'accueil', detail: decodeURIComponent(reste.join('/')), sens }
}

const route = boite<Route>(lire('avance'))
export const useRoute = () => useBoite(route)

/** nombre d'écrans ouverts depuis le lancement : sert à savoir si « Retour » a où aller */
let profondeur = 0

export function aller(adresse: string, remplacer = false) {
  if (remplacer) history.replaceState({ profondeur }, '', adresse)
  else history.pushState({ profondeur: ++profondeur }, '', adresse)
  route.changer(lire('avance'))
}

export function retour(sinon = '#/') {
  if (profondeur > 0) history.back()
  else aller(sinon, true)
}

addEventListener('popstate', (e) => {
  profondeur = (e.state as { profondeur?: number } | null)?.profondeur ?? 0
  route.changer(lire('recule'))
})

// Les liens <a href="#/…"> passent aussi par aller()
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return
  const lien = (e.target as Element).closest?.('a[href^="#/"]')
  if (!lien) return
  e.preventDefault()
  aller(lien.getAttribute('href')!)
})
