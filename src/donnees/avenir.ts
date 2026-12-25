/** Ce qui sort bientôt : prochains épisodes de ce que tu regardes, et sorties de ta liste « À faire ». */
import { useEffect, useMemo } from 'react'
import { cleJour } from '../activite'
import { sortiesEpisodes, type Sorties } from '../catalogues/habillage'
import { positionSerie, type Titre } from '../modele'
import { stockage, useCollection, useProfil } from './collection'
import { boite, useBoite } from './etat'

export interface AVenir { t: Titre; le: string; nom: string }

const episodes = boite<Record<string, Sorties>>({})
let lance = ''

/** Une recherche par titre et par jour (par semaine pour ce qui est fini), l'une après l'autre. Sans Internet, on garde ce qu'on savait. */
async function chercherEpisodes(titres: Titre[]) {
  const jour = cleJour(new Date())
  for (const t of titres) {
    const cle = `sorties|${t.id}`
    const connu = JSON.parse((await stockage.lireReserve(cle)) ?? 'null') as { jour: string; e: Sorties } | null
    if (connu) episodes.changer({ ...episodes.lire(), [t.id]: connu.e })
    if (connu && (connu.jour === jour || (t.statut === 'fini' && Date.parse(jour) - Date.parse(connu.jour) < 7 * 864e5))) continue
    try {
      const e = await sortiesEpisodes(t, AbortSignal.timeout(12_000))
      await stockage.ecrireReserve(cle, JSON.stringify({ jour, e }))
      episodes.changer({ ...episodes.lire(), [t.id]: e })
      await new Promise((suite) => setTimeout(suite, 700))
    } catch { /* on réessaiera au prochain lancement */ }
  }
}

function useSorties() {
  const titres = useCollection()
  const connus = useBoite(episodes)
  // d'abord ce que tu regardes, puis ta liste, puis ce que tu as fini : une nouvelle saison peut arriver
  const suivis = useMemo(() => (['en_cours', 'a_faire', 'fini'] as const).flatMap((s) => titres.filter((t) => t.statut === s && t.id_api && ((t.type === 'serie' && t.source_api === 'tvmaze') || (s !== 'fini' && t.type === 'anime')))), [titres])
  const cle = suivis.map((t) => t.id).sort().join()
  useEffect(() => {
    if (cle === lance) return
    lance = cle
    void chercherEpisodes(suivis)
  }, [cle])
  return { titres, connus }
}

export interface Nouveau { t: Titre; s: number; n: number; titre: string | null; le: string; cle: string; /** une saison entière que tu n'as pas vue */ saison: boolean }
/** Ce qui vient de sortir et que tu n'as pas vu, pour les séries où tu es à jour (ou presque). */
export function nouveauxEpisodes(titres: Titre[], connus: Record<string, Sorties>, alertes: Record<string, string>, jour = cleJour(new Date())): Nouveau[] {
  const liste: Nouveau[] = []
  for (const t of titres) {
    const d = connus[t.id]?.dernier
    if (!d || t.statut === 'a_faire' || t.statut === 'abandonne' || d.le > jour || d.s > 200) continue
    const age = (Date.parse(jour) - Date.parse(d.le)) / 864e5, cle = `${d.s}-${d.n}`
    if (alertes[t.id] === cle || age > (t.statut === 'fini' ? 60 : 21)) continue
    if (t.type === 'anime') {
      const p = t.progression ?? 0
      if (d.n > p && d.n - p <= 3) liste.push({ t, ...d, cle, saison: false })
      continue
    }
    const [s, n] = positionSerie(t)
    if (s === Infinity) { if (t.fini_le && t.fini_le.slice(0, 10) < d.le) liste.push({ t, ...d, cle, saison: true }); continue }
    const max = t.saisons?.[s - 1] ?? 0
    // deux épisodes de retard au plus, ou la saison d'après quand la précédente est finie
    if ((d.s === s && d.n > n && d.n - n <= 3) || (d.s === s + 1 && n >= max)) liste.push({ t, ...d, cle, saison: d.s > s })
  }
  return liste.sort((a, b) => (a.le < b.le ? 1 : -1))
}
export function useNouveauxEpisodes(): Nouveau[] {
  const { titres, connus } = useSorties(), { alertes } = useProfil()
  return useMemo(() => nouveauxEpisodes(titres, connus, alertes), [titres, connus, alertes])
}

export function useAVenir(): AVenir[] {
  const { titres, connus } = useSorties()
  return useMemo(() => {
    const aujourdhui = cleJour(new Date())
    const liste: AVenir[] = []
    for (const t of titres) {
      const e = connus[t.id]?.prochain
      if (e && e.le >= aujourdhui && t.statut !== 'fini') liste.push({ t, ...e })
      else if (t.date_sortie && t.date_sortie.length === 10 && t.date_sortie > aujourdhui) liste.push({ t, le: t.date_sortie, nom: 'Sortie' })
    }
    return liste.sort((a, b) => (a.le < b.le ? -1 : 1))
  }, [titres, connus])
}
