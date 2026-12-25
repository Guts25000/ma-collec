/** Au calme, en arrière-plan : complète les titres qui n'ont pas encore leur résumé, leurs acteurs, leur logo ou leur grande image. */
import { completer, resumeFrancais, retrouver } from '../catalogues'
import { habiller } from '../catalogues/habillage'
import { couleursDeLAffiche } from '../composants/couleurs'
import { annee, type Titre } from '../modele'
import { completerSansBruit, reglages, stockage, tousLesTitres } from './collection'

const dodo = (ms: number) => new Promise((suite) => setTimeout(suite, ms))
const enAnglais = (t: Titre) => !!t.resume_source?.endsWith('en anglais')
/** un classique ajouté depuis la liste n'a encore que son nom et son image */
const sansDetails = (t: Titre) => !!t.id_api && t.resume === null && !t.genres.length
const MOIS = 30 * 864e5

/** Une question restée sans réponse n'est reposée que le mois prochain. */
async function unParMois(cle: string, f: () => Promise<boolean>): Promise<boolean> {
  if (Date.now() - Number((await stockage.lireReserve(cle)) ?? 0) < MOIS) return false
  if (!(await f())) await stockage.ecrireReserve(cle, String(Date.now()))
  return true
}

/** Va chercher le résumé, les genres, l'auteur, la durée… d'un titre dont on ne connaît que le nom. */
export async function detailler(t: Titre, signal?: AbortSignal): Promise<boolean> {
  if (!sansDetails(t)) return true
  const cleTmdb = reglages.lire().tmdb_cle ?? null
  const r = await retrouver({
    cle: `${t.source_api}:${t.id_api}`, type: t.type, titre: t.titre, annee: annee(t), affiche: t.affiche,
    autresTitres: t.titre_original ? [t.titre_original] : [], infos: { source_api: t.source_api, id_api: t.id_api },
  }, cleTmdb, signal)
  // un autre catalogue a répondu (clé TMDB ajoutée depuis) : ses infos iraient avec un autre numéro
  if (r.infos.source_api !== t.source_api || r.infos.id_api !== t.id_api) return false
  const { titre: _titre, titre_original: _original, ...infos } = { ...r.infos, ...(await completer(r, cleTmdb, signal)) }
  await completerSansBruit(t.id, infos)
  // la liste n'a que l'année et une petite image : on passe à la vraie date et à la grande image, sauf si tu l'as changée
  const precise = infos.date_sortie && t.date_sortie && infos.date_sortie.length > t.date_sortie.length && infos.date_sortie.startsWith(t.date_sortie)
  await completerSansBruit(t.id, {
    ...(precise ? { date_sortie: infos.date_sortie } : {}),
    ...(infos.affiche && !t.affiche_origine && !t.affiche?.startsWith('data:') ? { affiche: infos.affiche } : {}),
  }, true)
  return !!infos.resume || !!infos.genres?.length
}

export async function enrichirLaCollec() {
  await dodo(6000) // on laisse l'appli s'ouvrir tranquillement
  /** quand réessayer chaque titre, et combien de fois on l'a déjà fait */
  const suivi = new Map<string, { quand: number; fois: number }>()
  const aFaire = (x: Titre) => {
    const s = suivi.get(x.id)
    if (x.supprime || (s && (s.fois > 2 || s.quand > Date.now()))) return false
    return (x.distribution === null && x.id_api) || (x.couleurs === null && x.affiche) || enAnglais(x) || sansDetails(x)
  }
  for (;;) {
    const t = navigator.onLine && document.visibilityState === 'visible' ? tousLesTitres().find(aFaire) : null
    if (!t) { await dodo(2000); continue }
    let demande = false
    try {
      if (t.couleurs === null && t.affiche) await completerSansBruit(t.id, { couleurs: (await couleursDeLAffiche(t.affiche)) ?? undefined })
      if (sansDetails(t)) demande = await unParMois(`details|${t.id}`, () => detailler(t, AbortSignal.timeout(30_000)))
      if (t.distribution === null && t.id_api) {
        demande = true
        await completerSansBruit(t.id, await habiller(t, reglages.lire().tmdb_cle ?? null, AbortSignal.timeout(30_000)))
      }
      if (enAnglais(t)) demande = (await unParMois(`francais|${t.id}`, async () => {
        const fr = await resumeFrancais(t, AbortSignal.timeout(15_000))
        await completerSansBruit(t.id, fr, true)
        return !!fr.resume
      })) || demande
      suivi.set(t.id, { quand: Infinity, fois: 9 })
    } catch {
      // le site est débordé ou Internet est coupé : on réessaie un peu plus tard, trois fois au plus
      const fois = (suivi.get(t.id)?.fois ?? 0) + 1
      suivi.set(t.id, { quand: Date.now() + fois * 90_000, fois })
      demande = true
    }
    // AniList n'accepte que 30 questions par minute
    await dodo(!demande ? 20 : t.source_api === 'anilist' ? 4200 : 2200)
  }
}
