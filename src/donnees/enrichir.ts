/** Au calme, en arrière-plan : complète les titres qui n'ont pas encore leurs acteurs, leur logo, leur grande image ou un résumé en français. */
import { resumeFrancais } from '../catalogues'
import { habiller } from '../catalogues/habillage'
import { couleursDeLAffiche } from '../composants/couleurs'
import type { Titre } from '../modele'
import { completerSansBruit, reglages, stockage, tousLesTitres } from './collection'

const dodo = (ms: number) => new Promise((suite) => setTimeout(suite, ms))
const enAnglais = (t: Titre) => !!t.resume_source?.endsWith('en anglais')
const MOIS = 30 * 864e5

export async function enrichirLaCollec() {
  await dodo(6000) // on laisse l'appli s'ouvrir tranquillement
  const vus = new Set<string>() // un seul essai par titre à chaque lancement (et un autre à l'ouverture de sa fiche)
  for (;;) {
    const t = navigator.onLine && document.visibilityState === 'visible'
      ? tousLesTitres().find((x) => !x.supprime && !vus.has(x.id) && ((x.distribution === null && x.id_api) || (x.couleurs === null && x.affiche) || enAnglais(x)))
      : null
    if (!t) { await dodo(20_000); continue }
    vus.add(t.id)
    let demande = true
    try {
      if (t.couleurs === null && t.affiche) await completerSansBruit(t.id, { couleurs: (await couleursDeLAffiche(t.affiche)) ?? undefined })
      if (t.distribution === null && t.id_api) await completerSansBruit(t.id, await habiller(t, reglages.lire().tmdb_cle ?? null, AbortSignal.timeout(30_000)))
      if (enAnglais(t)) {
        // pas de page française ? On ne redemande que le mois prochain
        const cle = `francais|${t.id}`
        demande = Date.now() - Number((await stockage.lireReserve(cle)) ?? 0) > MOIS
        if (demande) {
          const fr = await resumeFrancais(t, AbortSignal.timeout(15_000))
          await completerSansBruit(t.id, fr, true)
          if (!fr.resume) await stockage.ecrireReserve(cle, String(Date.now()))
        }
      }
    } catch { /* on réessaiera au prochain lancement */ }
    await dodo(demande ? 2200 : 20)
  }
}
