/** Ce qui sort bientôt : prochains épisodes de ce que tu regardes, et sorties de ta liste « À faire ». */
import { useEffect, useMemo } from 'react'
import { cleJour } from '../activite'
import { prochainEpisode } from '../catalogues/habillage'
import type { Titre } from '../modele'
import { stockage, useCollection } from './collection'
import { boite, useBoite } from './etat'

export interface AVenir { t: Titre; le: string; nom: string }
type Episode = { le: string; nom: string } | null

const episodes = boite<Record<string, Episode>>({})
let lance = ''

/** Une recherche par titre et par jour, l'une après l'autre. Sans Internet, on garde ce qu'on savait. */
async function chercherEpisodes(titres: Titre[]) {
  const jour = cleJour(new Date())
  for (const t of titres) {
    const cle = `episode|${t.id}`
    const connu = JSON.parse((await stockage.lireReserve(cle)) ?? 'null') as { jour: string; e: Episode } | null
    if (connu) episodes.changer({ ...episodes.lire(), [t.id]: connu.e })
    if (connu?.jour === jour) continue
    try {
      const e = await prochainEpisode(t, AbortSignal.timeout(12_000))
      await stockage.ecrireReserve(cle, JSON.stringify({ jour, e }))
      episodes.changer({ ...episodes.lire(), [t.id]: e })
      await new Promise((suite) => setTimeout(suite, 700))
    } catch { /* on réessaiera au prochain lancement */ }
  }
}

export function useAVenir(): AVenir[] {
  const titres = useCollection()
  const connus = useBoite(episodes)
  const suivis = useMemo(() => titres.filter((t) => (t.type === 'serie' || t.type === 'anime') && (t.statut === 'en_cours' || t.statut === 'a_faire') && t.id_api), [titres])
  const cle = suivis.map((t) => t.id).sort().join()
  useEffect(() => {
    if (cle === lance) return
    lance = cle
    void chercherEpisodes(suivis)
  }, [cle])

  return useMemo(() => {
    const aujourdhui = cleJour(new Date())
    const liste: AVenir[] = []
    for (const t of titres) {
      const e = connus[t.id]
      if (e && e.le >= aujourdhui && t.statut !== 'fini') liste.push({ t, ...e })
      else if (t.date_sortie && t.date_sortie.length === 10 && t.date_sortie > aujourdhui) liste.push({ t, le: t.date_sortie, nom: 'Sortie' })
    }
    return liste.sort((a, b) => (a.le < b.le ? -1 : 1))
  }, [titres, connus])
}
