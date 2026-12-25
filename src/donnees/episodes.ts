/** Les épisodes d'une série ou d'un animé, gardés sur l'appareil pour s'ouvrir d'un coup et sans Internet. */
import { useEffect, useState } from 'react'
import { cleJour } from '../activite'
import { episodesAnilist } from '../catalogues/habillage'
import { json } from '../catalogues/http'
import { episodesTmdb } from '../catalogues/tmdb'
import type { Titre } from '../modele'
import { reglages, stockage } from './collection'

export interface Episode { s: number; n: number; titre: string | null; /** date de sortie, ou null si on ne la connaît pas */ le: string | null }

const memoire = new Map<string, Episode[]>()

async function chercher(t: Titre, signal: AbortSignal): Promise<Episode[] | null> {
  if (t.type === 'anime') return t.source_api === 'anilist' ? ((await episodesAnilist(t, signal))?.map((e) => ({ s: 1, ...e })) ?? null) : null
  const cle = reglages.lire().tmdb_cle
  // avec TMDB, les épisodes ont leur nom français
  if (cle) { const l = await episodesTmdb(cle, t, signal).catch(() => null); if (l) return l }
  if (t.source_api !== 'tvmaze') return null
  const l = await json<{ season: number; number: number | null; name: string; airdate: string }[]>(`https://api.tvmaze.com/shows/${t.id_api}/episodes`, { signal })
  // quelques séries numérotent leurs saisons par année : on compte 1, 2, 3
  const saisons = [...new Set(l.map((e) => e.season))].sort((a, b) => a - b)
  return l.filter((e) => e.number).map((e) => ({ s: saisons.indexOf(e.season) + 1, n: e.number!, titre: /^episode \d+$/i.test(e.name) ? null : e.name, le: e.airdate || null }))
}

export const aDesEpisodes = (t: Titre) => (t.type === 'serie' && (t.source_api === 'tvmaze' || t.source_api === 'tmdb')) || (t.type === 'anime' && t.source_api === 'anilist' && t.total !== 1)

export function useEpisodes(t: Titre): { liste: Episode[] | null; etat: 'charge' | 'fini' | 'rate' } {
  const cle = `episodes|${t.source_api}:${t.id_api}`
  const [liste, setListe] = useState<Episode[] | null>(memoire.get(cle) ?? null)
  const [etat, setEtat] = useState<'charge' | 'fini' | 'rate'>(liste ? 'fini' : 'charge')
  useEffect(() => {
    if (!aDesEpisodes(t)) return
    const coupure = new AbortController()
    void (async () => {
      const garde = JSON.parse((await stockage.lireReserve(cle)) ?? 'null') as { jour: string; liste: Episode[] } | null
      if (coupure.signal.aborted) return
      if (garde) { memoire.set(cle, garde.liste); setListe(garde.liste); setEtat('fini') }
      // une vieille série ne bouge plus : on ne redemande qu'une fois par jour, et seulement s'il peut y avoir du neuf
      if (garde?.jour === cleJour(new Date())) return
      const l = await chercher(t, coupure.signal)
      if (l) { memoire.set(cle, l); setListe(l); void stockage.ecrireReserve(cle, JSON.stringify({ jour: cleJour(new Date()), liste: l })) }
      setEtat('fini')
    })().catch(() => { if (!coupure.signal.aborted) setEtat(memoire.has(cle) ? 'fini' : 'rate') })
    return () => coupure.abort()
  }, [cle])
  return { liste, etat }
}
