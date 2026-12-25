/** Au calme, en arrière-plan : complète les titres qui n'ont pas encore leurs acteurs, leur logo et leur grande image. */
import { habiller } from '../catalogues/habillage'
import { couleursDeLAffiche } from '../composants/couleurs'
import { completerSansBruit, reglages, tousLesTitres } from './collection'

const dodo = (ms: number) => new Promise((suite) => setTimeout(suite, ms))

export async function enrichirLaCollec() {
  await dodo(6000) // on laisse l'appli s'ouvrir tranquillement
  const rates = new Set<string>()
  for (;;) {
    const t = navigator.onLine && document.visibilityState === 'visible'
      ? tousLesTitres().find((x) => !x.supprime && !rates.has(x.id) && ((x.distribution === null && x.id_api) || (x.couleurs === null && x.affiche)))
      : null
    if (!t) { await dodo(20_000); continue }
    try {
      if (t.couleurs === null && t.affiche) await completerSansBruit(t.id, { couleurs: await couleursDeLAffiche(t.affiche) ?? undefined })
      if (t.distribution === null && t.id_api) await completerSansBruit(t.id, await habiller(t, reglages.lire().tmdb_cle ?? null, AbortSignal.timeout(30_000)))
      if (tousLesTitres().find((x) => x.id === t.id)?.distribution === null) rates.add(t.id)
    } catch {
      rates.add(t.id) // réessayé à l'ouverture de sa fiche, ou au prochain lancement
    }
    await dodo(2200)
  }
}
