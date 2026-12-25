/** TVmaze : séries, sans compte à créer. Les noms sont en version originale. */
import type { Titre } from '../modele'
import { classer, genreFr, resultat, texteSimple, type Resultat } from './commun'
import { adresse, json } from './http'

interface Serie {
  id: number
  url: string
  name: string
  genres: string[]
  premiered: string | null
  image: { medium: string; original: string } | null
  summary: string | null
  network: { name: string } | null
  webChannel: { name: string } | null
}

/** TVmaze range « The Boys » dans les séries pour adultes : on garde celles qui racontent vraiment quelque chose. */
const DE_L_ACTION = new Set(['Action', 'Adventure', 'Fantasy', 'Science-Fiction', 'Horror', 'Crime', 'Thriller', 'Mystery', 'Supernatural', 'War', 'History'])

export async function chercherTvmaze(recherche: string, signal?: AbortSignal): Promise<Resultat[]> {
  const rep = await json<{ show: Serie }[]>(adresse('https://api.tvmaze.com/search/shows', { q: recherche }), { signal })
  const liste = rep
    .map((r) => r.show)
    .filter((s) => !s.genres.includes('Anime') && (!s.genres.includes('Adult') || s.genres.some((g) => DE_L_ACTION.has(g)))) // les animés viennent d'AniList
    .map((s) =>
      resultat({
        type: 'serie',
        titre: s.name,
        annee: s.premiered?.slice(0, 4) ?? null,
        affiche: s.image?.medium ?? null,
        precision: s.network?.name ?? s.webChannel?.name,
        infos: {
          source_api: 'tvmaze',
          id_api: String(s.id),
          affiche: s.image?.original ?? null,
          date_sortie: s.premiered,
          genres: s.genres.map(genreFr),
          resume: texteSimple(s.summary),
          resume_source: s.summary ? 'TVmaze, en anglais' : null,
          lien: s.url,
        },
      }),
    )
  return classer(liste, recherche)
}

/** Le nombre d'épisodes de chaque saison, pour suivre où tu en es. */
export async function saisonsTvmaze(id: string, signal?: AbortSignal): Promise<Partial<Titre>> {
  const saisons = await json<{ number: number; episodeOrder: number | null; premiereDate: string | null }[]>(
    `https://api.tvmaze.com/shows/${id}/seasons`,
    { signal },
  )
  const sorties = saisons.filter((s) => s.premiereDate && s.premiereDate <= new Date().toISOString().slice(0, 10))
  if (!sorties.length) return {}
  return { saisons: sorties.map((s) => s.episodeOrder ?? 0) }
}
