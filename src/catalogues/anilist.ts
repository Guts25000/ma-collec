/** AniList : mangas et animés, sans compte à créer. API GraphQL : on demande exactement les champs voulus. */
import { classer, genreFr, resultat, texteSimple, type Resultat } from './commun'
import { json } from './http'

interface Media {
  id: number
  siteUrl: string
  title: { romaji: string | null; english: string | null; native: string | null }
  synonyms: string[]
  startDate: { year: number | null; month: number | null; day: number | null }
  format: string | null
  episodes: number | null
  chapters: number | null
  volumes: number | null
  genres: string[]
  description: string | null
  coverImage: { extraLarge: string; large: string; color: string | null }
  studios: { nodes: { name: string }[] }
  staff: { edges: { role: string; node: { name: { full: string } } }[] }
}

const REQUETE = `
query ($q: String, $type: MediaType) {
  Page(perPage: 12) {
    media(search: $q, type: $type, isAdult: false, sort: SEARCH_MATCH) {
      id siteUrl format episodes chapters volumes genres synonyms
      title { romaji english native }
      startDate { year month day }
      description(asHtml: false)
      coverImage { extraLarge large color }
      studios(isMain: true) { nodes { name } }
      staff(perPage: 4, sort: RELEVANCE) { edges { role node { name { full } } } }
    }
  }
}`

const FORMATS: Record<string, string> = {
  MOVIE: 'Film', TV: 'Série', TV_SHORT: 'Série courte', OVA: 'OAV', ONA: 'Série web', SPECIAL: 'Épisode spécial',
  MANGA: 'Manga', ONE_SHOT: 'One-shot',
}

/** AniList ne connaît que « Pokemon », sans accent. */
const sansAccents = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '')

export async function chercherAnilist(type: 'manga' | 'anime', recherche: string, signal?: AbortSignal): Promise<Resultat[]> {
  const rep = await json<{ data?: { Page?: { media?: Media[] } } }>('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: REQUETE, variables: { q: sansAccents(recherche), type: type.toUpperCase() } }),
    signal,
  })
  const liste = (rep.data?.Page?.media ?? [])
    .filter((m) => m.format !== 'NOVEL' && m.format !== 'MUSIC') // pas de romans, pas de clips
    .map((m) => {
      const { romaji, english, native } = m.title
      const titre = english ?? romaji ?? native ?? '?'
      const d = m.startDate
      const date = d.year ? [d.year, d.month, d.day].filter(Boolean).map((n) => String(n).padStart(2, '0')).join('-') : null
      const auteur = type === 'anime' ? m.studios.nodes[0]?.name : m.staff.edges.find((e) => /story|art/i.test(e.role))?.node.name.full
      const resume = texteSimple(m.description)
      return resultat({
        type,
        titre,
        annee: d.year ? String(d.year) : null,
        affiche: m.coverImage.large,
        precision: m.format ? FORMATS[m.format] : undefined,
        autresTitres: [romaji, english, ...m.synonyms].filter((t): t is string => !!t),
        infos: {
          source_api: 'anilist',
          id_api: String(m.id),
          titre_original: romaji && romaji !== titre ? romaji : null,
          affiche: m.coverImage.extraLarge,
          date_sortie: date,
          genres: m.genres.map(genreFr).slice(0, 4),
          auteur: auteur ?? null,
          total: type === 'anime' ? m.episodes : m.volumes,
          resume,
          resume_source: resume ? 'AniList, en anglais' : null,
          lien: m.siteUrl,
        },
      })
    })
  return classer(liste, recherche)
}
