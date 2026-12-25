/**
 * Tout ce qui rend une fiche belle et complète, cherché après l'ajout :
 * acteurs et personnages, vrai logo, grande image de fond, autres affiches, prochaine sortie.
 */
import type { Role, Titre } from '../modele'
import { json } from './http'
import { alternativesTmdb, habillageTmdb } from './tmdb'
import { distributionFilm, distributionJeu, jaquetteWikipedia } from './wikipedia'

const role = (r: Partial<Role>): Role => ({ personnage: null, image: null, acteur: null, photo: null, vf: null, ...r })
const ANILIST = 'https://graphql.anilist.co'
const anilist = <T,>(query: string, id: string, signal?: AbortSignal) =>
  json<{ data?: { Media?: T } }>(ANILIST, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables: { id: Number(id) } }),
    signal,
  }).then((r) => r.data?.Media)

export type Habillage = Partial<Pick<Titre, 'distribution' | 'distribution_source' | 'logo' | 'fond'>>

interface ImageTvmaze { type: string | null; resolutions: { original?: { url: string }; medium?: { url: string } } }
interface CastTvmaze { person: { name: string; image: { medium: string } | null }; character: { name: string; image: { medium: string } | null } }

const steam = (id: string, fichier: string) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/${fichier}`

/** Wikipédia ne répond pas ? On garde quand même le logo et le fond ; les acteurs seront redemandés plus tard. */
const rolesDeWikipedia = (p: Promise<Role[]>): Promise<Habillage> => p.then((distribution) => ({ distribution, distribution_source: 'Wikipédia' }), () => ({}))

/** Quand le catalogue répond, la distribution est toujours remplie (vide s'il n'en a pas), pour ne pas redemander à chaque ouverture. */
export async function habiller(t: Titre, cleTmdb: string | null, signal?: AbortSignal): Promise<Habillage> {
  const id = t.id_api
  if (!id) return { distribution: [] }
  switch (t.source_api) {
    case 'tmdb':
      return cleTmdb ? habillageTmdb(cleTmdb, t.type as 'film' | 'serie', id, signal) : {}
    case 'tvmaze': {
      const s = await json<{ _embedded: { cast: CastTvmaze[]; images: ImageTvmaze[] } }>(`https://api.tvmaze.com/shows/${id}?embed[]=cast&embed[]=images`, { signal })
      const image = (type: string) => s._embedded.images.find((i) => i.type === type)?.resolutions.original?.url ?? null
      const vus = new Set<string>()
      return {
        distribution: s._embedded.cast
          .filter((c) => !vus.has(c.person.name) && vus.add(c.person.name))
          .slice(0, 24)
          .map((c) => role({ personnage: c.character.name, image: c.character.image?.medium ?? null, acteur: c.person.name, photo: c.person.image?.medium ?? null })),
        distribution_source: 'TVmaze',
        logo: image('typography'),
        fond: image('background'),
      }
    }
    case 'anilist': {
      interface Personne { name: { full: string }; image: { large: string } }
      const m = await anilist<{ bannerImage: string | null; characters: { edges: { node: Personne; fr: Personne[]; jp: Personne[] }[] } }>(
        `query ($id: Int) { Media(id: $id) { bannerImage characters(sort: [ROLE, RELEVANCE], perPage: 24) { edges {
          node { name { full } image { large } }
          fr: voiceActors(language: FRENCH) { name { full } image { large } }
          jp: voiceActors(language: JAPANESE) { name { full } image { large } } } } } }`,
        id, signal,
      )
      const photo = (p?: Personne) => (p && !p.image.large.endsWith('default.jpg') ? p.image.large : null)
      return {
        distribution: (m?.characters.edges ?? []).map((e) =>
          role({ personnage: e.node.name.full.trim(), image: photo(e.node), acteur: e.jp[0]?.name.full ?? null, photo: photo(e.jp[0]), vf: e.fr[0]?.name.full ?? null })),
        distribution_source: 'AniList',
        fond: m?.bannerImage ?? null,
      }
    }
    case 'steam':
      return {
        logo: steam(id, 'logo.png'),
        fond: steam(id, 'library_hero.jpg'),
        ...(await rolesDeWikipedia(distributionJeu([t.titre, t.titre_original ?? ''].filter(Boolean), null, signal))),
      }
    case 'wikipedia':
      return rolesDeWikipedia(t.type === 'film' ? distributionFilm(id, signal) : distributionJeu([t.titre, t.titre_original ?? ''].filter(Boolean), id, signal))
    default:
      return { distribution: [] }
  }
}

/** D'autres affiches pour la même œuvre, à choisir dans « Changer l'image ». */
export async function autresImages(t: Titre, cleTmdb: string | null, signal?: AbortSignal): Promise<string[]> {
  const id = t.id_api
  if (!id) return []
  switch (t.source_api) {
    case 'tmdb':
      return cleTmdb ? alternativesTmdb(cleTmdb, t.type as 'film' | 'serie', id, signal) : []
    case 'tvmaze': {
      const images = await json<ImageTvmaze[]>(`https://api.tvmaze.com/shows/${id}/images`, { signal })
      return images.filter((i) => i.type === 'poster').flatMap((i) => i.resolutions.original?.url ?? []).slice(0, 18)
    }
    case 'anilist': {
      const m = await anilist<{ idMal: number | null; coverImage: { extraLarge: string }; relations: { nodes: { type: string; coverImage: { extraLarge: string } }[] } }>('query ($id: Int) { Media(id: $id) { idMal coverImage { extraLarge } relations { nodes { type coverImage { extraLarge } } } } }', id, signal)
      const mal = m?.idMal
        ? await json<{ data: { jpg: { large_image_url: string } }[] }>(`https://api.jikan.moe/v4/${t.type === 'manga' ? 'manga' : 'anime'}/${m.idMal}/pictures`, { signal, delai: 7000 }).catch(() => ({ data: [] }))
        : { data: [] }
      return [...(m ? [m.coverImage.extraLarge] : []), ...mal.data.map((i) => i.jpg.large_image_url), ...(m?.relations.nodes ?? []).map((n) => n.coverImage.extraLarge)].filter((u, i, l) => l.indexOf(u) === i).slice(0, 24)
    }
    case 'steam':
      return [steam(id, 'library_600x900_2x.jpg'), ...(await jaquetteWikipedia([t.titre], signal).catch(() => []))]
    case 'wikipedia':
      return t.titre_original || t.titre ? jaquetteWikipedia([t.titre, t.titre_original ?? t.titre, `${t.titre_original ?? t.titre} (film)`], signal) : []
    default:
      return []
  }
}

export interface Sorties { prochain: { le: string; nom: string } | null; /** le dernier épisode sorti */ dernier: { le: string; s: number; n: number; titre: string | null } | null }

/** Le prochain épisode d'une série ou d'un animé, et le dernier sorti. */
export async function sortiesEpisodes(t: Titre, signal?: AbortSignal): Promise<Sorties> {
  if (t.source_api === 'tvmaze') {
    type E = { airdate: string; season: number; number: number | null; name: string }
    const s = await json<{ _embedded?: { nextepisode?: E; previousepisode?: E } }>(`https://api.tvmaze.com/shows/${t.id_api}?embed[]=nextepisode&embed[]=previousepisode`, { signal })
    const e = s._embedded?.nextepisode, p = s._embedded?.previousepisode
    return { prochain: e ? { le: e.airdate, nom: `Saison ${e.season}${e.number ? `, épisode ${e.number}` : ''}` } : null, dernier: p?.number ? { le: p.airdate, s: p.season, n: p.number, titre: /^episode \d+$/i.test(p.name) ? null : p.name } : null }
  }
  if (t.source_api === 'anilist' && t.type === 'anime') {
    const m = await anilist<{ nextAiringEpisode: { airingAt: number; episode: number } | null }>('query ($id: Int) { Media(id: $id) { nextAiringEpisode { airingAt episode } } }', t.id_api!, signal)
    const e = m?.nextAiringEpisode, jour = (s: number) => new Date(s * 1000).toISOString().slice(0, 10)
    // un épisode par semaine : le précédent est sorti sept jours avant
    return e ? { prochain: { le: jour(e.airingAt), nom: `Épisode ${e.episode}` }, dernier: e.episode > 1 ? { le: jour(e.airingAt - 7 * 86400), s: 1, n: e.episode - 1, titre: null } : null } : { prochain: null, dernier: null }
  }
  return { prochain: null, dernier: null }
}

/** Les épisodes d'un animé : AniList ne connaît leur nom que s'ils sont chez Crunchyroll. */
export async function episodesAnilist(t: Titre, signal?: AbortSignal): Promise<{ n: number; titre: string | null; le: string | null }[] | null> {
  const m = await anilist<{ episodes: number | null; streamingEpisodes: { title: string }[]; nextAiringEpisode: { episode: number } | null; airingSchedule: { nodes: { episode: number; airingAt: number }[] } }>(
    'query ($id: Int) { Media(id: $id) { episodes streamingEpisodes { title } nextAiringEpisode { episode } airingSchedule(notYetAired: true, perPage: 25) { nodes { episode airingAt } } } }', t.id_api!, signal)
  const total = m?.episodes ?? t.total ?? (m?.nextAiringEpisode ? m.nextAiringEpisode.episode + (m.airingSchedule.nodes.length || 1) - 1 : 0)
  if (!m || total < 2) return null
  const noms = new Map(m.streamingEpisodes.flatMap((e) => { const x = e.title.match(/^Episode (\d+)(?:\.0)?\s*[-–:]\s*(.+)$/i); return x ? [[Number(x[1]), x[2].trim()] as const] : [] }))
  const dates = new Map(m.airingSchedule.nodes.map((n) => [n.episode, new Date(n.airingAt * 1000).toISOString().slice(0, 10)]))
  return Array.from({ length: total }, (_, i) => ({ n: i + 1, titre: noms.get(i + 1) ?? null, le: dates.get(i + 1) ?? null }))
}
