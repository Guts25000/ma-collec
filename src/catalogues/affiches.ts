/**
 * Les affiches qui ne sont pas livrées avec le catalogue : on les demande à Wikipédia quand elles arrivent à l'écran,
 * par paquets de 50 pour ne pas le déranger, et on garde la réponse.
 */
import { stockage } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import type { Fiche } from './catalogue'
import { ErreurReseau } from './http'
import { affichesAnglaises } from './wikipedia'

const trouvees = boite<ReadonlyMap<string, string | null>>(new Map())
const attente = new Map<string, Fiche>()
let enCours = false
let pasAvant = 0

/** À appeler quand une fiche sans image est à l'écran ; `partie` quand elle n'y est plus. */
export function demanderAffiche(f: Fiche) {
  if (f.image || !f.page || trouvees.lire().has(f.cle)) return () => {}
  attente.set(f.cle, f)
  setTimeout(() => void envoyer(), 160)
  return () => { attente.delete(f.cle) }
}

async function envoyer() {
  if (enCours || !attente.size || Date.now() < pasAvant || !navigator.onLine) return
  enCours = true
  const lot = [...attente.values()].slice(0, 50)
  try {
    const ici = new Map<string, string | null>()
    await Promise.all(lot.map(async (f) => { const g = await stockage.lireReserve(`affiche-de|${f.cle}`); if (g !== null && g !== undefined) ici.set(f.cle, g || null) }))
    const manque = lot.filter((f) => !ici.has(f.cle))
    if (manque.length) {
      const images = await affichesAnglaises(manque.map((f) => f.page!))
      for (const f of manque) {
        const image = images.get(f.page!) ?? null
        ici.set(f.cle, image)
        void stockage.ecrireReserve(`affiche-de|${f.cle}`, image ?? '')
      }
    }
    for (const f of lot) attente.delete(f.cle)
    trouvees.changer(new Map([...trouvees.lire(), ...ici]))
  } catch (e) {
    // « trop de demandes » : on patiente, les affiches viendront plus tard
    pasAvant = Date.now() + (e instanceof ErreurReseau && e.statut === 429 ? 65_000 : 8_000)
    setTimeout(() => void envoyer(), pasAvant - Date.now() + 50)
  } finally {
    enCours = false
    if (attente.size) setTimeout(() => void envoyer(), 700)
  }
}

export const useAffichesTrouvees = () => useBoite(trouvees)
export const afficheTrouvee = (cle: string) => trouvees.lire().get(cle) ?? null
