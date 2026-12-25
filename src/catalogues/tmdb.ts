/**
 * TMDB : la meilleure source pour les films et les séries, en français et en haute définition.
 * Il faut une clé gratuite (à coller dans les réglages). Sans clé, l'appli utilise Wikipédia et TVmaze.
 */
import { simplifier, type Role, type Titre } from '../modele'
import { classer, resultat, type Resultat } from './commun'
import { adresse, json } from './http'

const API = 'https://api.themoviedb.org/3'
const image = (chemin: string | null | undefined, taille: 'w185' | 'w342' | 'w500' | 'w780' | 'w1280') =>
  chemin ? `https://image.tmdb.org/t/p/${taille}${chemin}` : null

/** TMDB donne deux sortes de clés : une courte (paramètre api_key) et un long jeton (en-tête Authorization). */
function appel<T>(cle: string, chemin: string, params: Record<string, string | number>, signal?: AbortSignal): Promise<T> {
  const jeton = cle.split('.').length === 3
  return json<T>(adresse(API + chemin, { language: 'fr-FR', ...params, ...(jeton ? {} : { api_key: cle }) }), {
    signal,
    headers: { Accept: 'application/json', ...(jeton ? { Authorization: `Bearer ${cle}` } : {}) },
  })
}

interface FilmOuSerie {
  id: number
  title?: string
  name?: string
  original_title?: string
  original_name?: string
  overview: string
  poster_path: string | null
  release_date?: string
  first_air_date?: string
  original_language?: string
  genre_ids?: number[]
}

export async function chercherTmdb(cle: string, type: 'film' | 'serie', recherche: string, signal?: AbortSignal): Promise<Resultat[]> {
  const rep = await appel<{ results: FilmOuSerie[] }>(cle, type === 'film' ? '/search/movie' : '/search/tv', { query: recherche, include_adult: 'false' }, signal)
  const ANIMATION = 16
  const liste = rep.results
    // les séries animées japonaises sont déjà dans les animés
    .filter((r) => !(type === 'serie' && r.original_language === 'ja' && r.genre_ids?.includes(ANIMATION)))
    .slice(0, 12)
    .map((r) => {
      const titre = r.title ?? r.name ?? '?'
      const original = r.original_title ?? r.original_name ?? null
      const date = r.release_date || r.first_air_date || null
      return resultat({
        type,
        titre,
        annee: date?.slice(0, 4) ?? null,
        affiche: image(r.poster_path, 'w342'),
        autresTitres: original ? [original] : [],
        infos: {
          source_api: 'tmdb',
          id_api: String(r.id),
          titre_original: original && original !== titre ? original : null,
          affiche: image(r.poster_path, 'w780'),
          date_sortie: date,
          resume: r.overview || null,
          resume_source: r.overview ? 'TMDB' : null,
          lien: `https://www.themoviedb.org/${type === 'film' ? 'movie' : 'tv'}/${r.id}?language=fr-FR`,
        },
      })
    })
  return classer(liste, recherche)
}

export async function detailsTmdb(cle: string, type: 'film' | 'serie', id: string, signal?: AbortSignal): Promise<Partial<Titre>> {
  if (type === 'film') {
    const d = await appel<{ runtime?: number; genres?: { name: string }[]; credits?: { crew: { job: string; name: string }[] } }>(
      cle, `/movie/${id}`, { append_to_response: 'credits' }, signal,
    )
    return {
      duree: d.runtime || null,
      genres: d.genres?.map((g) => g.name).slice(0, 4) ?? [],
      auteur: d.credits?.crew.find((c) => c.job === 'Director')?.name ?? null,
    }
  }
  const d = await appel<{ genres?: { name: string }[]; created_by?: { name: string }[]; seasons?: { season_number: number; episode_count: number; air_date: string | null }[] }>(
    cle, `/tv/${id}`, {}, signal,
  )
  const aujourdhui = new Date().toISOString().slice(0, 10)
  const saisons = d.seasons?.filter((s) => s.season_number > 0 && s.air_date && s.air_date <= aujourdhui).map((s) => s.episode_count)
  return {
    genres: d.genres?.map((g) => g.name).slice(0, 4) ?? [],
    auteur: d.created_by?.[0]?.name ?? null,
    saisons: saisons?.length ? saisons : null,
  }
}

interface ImagesTmdb { logos: { file_path: string }[]; posters: { file_path: string }[]; backdrops: { file_path: string }[] }
interface ActeurTmdb { name: string; character?: string; roles?: { character: string }[]; profile_path: string | null }

/** Acteurs avec photo, vrai logo du film et grande image de fond. */
export async function habillageTmdb(cle: string, type: 'film' | 'serie', id: string, signal?: AbortSignal): Promise<Partial<Titre>> {
  const casting = type === 'film' ? 'credits' : 'aggregate_credits'
  const d = await appel<{ backdrop_path: string | null; images: ImagesTmdb } & Record<'credits' | 'aggregate_credits', { cast: ActeurTmdb[] } | undefined>>(
    cle, `/${type === 'film' ? 'movie' : 'tv'}/${id}`, { append_to_response: `${casting},images`, include_image_language: 'fr,en,null' }, signal,
  )
  return {
    distribution: (d[casting]?.cast ?? []).slice(0, 24).map((a): Role => ({
      personnage: (a.character ?? a.roles?.[0]?.character)?.replace(/\s*\(voice\)/i, '') || null,
      image: null,
      acteur: a.name,
      photo: image(a.profile_path, 'w185'),
      vf: null,
    })),
    distribution_source: 'TMDB',
    logo: image(d.images.logos.find((l) => l.file_path.endsWith('.png'))?.file_path, 'w500'),
    fond: image(d.backdrop_path, 'w1280'),
  }
}

export async function alternativesTmdb(cle: string, type: 'film' | 'serie', id: string, signal?: AbortSignal): Promise<string[]> {
  const d = await appel<ImagesTmdb>(cle, `/${type === 'film' ? 'movie' : 'tv'}/${id}/images`, { include_image_language: 'fr,en,null' }, signal)
  return d.posters.slice(0, 24).map((p) => image(p.file_path, 'w780')!)
}

// ——— retrouver un titre venu d'ailleurs ———

/** Le numéro TMDB d'un titre trouvé sur Wikipédia, TVmaze ou AniList. */
export async function numeroTmdb(cle: string, t: Titre, signal?: AbortSignal): Promise<{ sorte: 'movie' | 'tv'; id: number } | null> {
  if (t.source_api === 'tmdb') return { sorte: t.type === 'film' ? 'movie' : 'tv', id: Number(t.id_api) }
  if (t.source_api === 'tvmaze') {
    const s = await json<{ externals?: { imdb: string | null; thetvdb: number | null } }>(`https://api.tvmaze.com/shows/${t.id_api}`, { signal }).catch(() => null)
    for (const [id, source] of [[s?.externals?.imdb, 'imdb_id'], [s?.externals?.thetvdb, 'tvdb_id']] as const) if (id) {
      const r = await appel<{ tv_results: { id: number }[] }>(cle, `/find/${id}`, { external_source: source }, signal)
      if (r.tv_results[0]) return { sorte: 'tv', id: r.tv_results[0].id }
    }
  }
  // un animé est découpé en saisons chez AniList, pas chez TMDB
  const nom = (n: string) => (t.type === 'anime' ? n.replace(/[,:]?\s*(saison|season|partie|part|cour)\s*(\d+|finale).*$/i, '').replace(/\s+(II|III|IV)$/, '') : n)
  const an = Number(t.date_sortie?.slice(0, 4)) || 0
  for (const n of new Set([t.titre, t.titre_original].flatMap((x) => (x ? [nom(x)] : [])))) for (const sorte of t.type === 'film' ? (['movie'] as const) : t.type === 'serie' ? (['tv'] as const) : (['tv', 'movie'] as const)) {
    const r = await appel<{ results: FilmOuSerie[] }>(cle, `/search/${sorte}`, { query: n, include_adult: 'false' }, signal)
    const bons = r.results.filter((x) => {
      if (![x.title, x.name, x.original_title, x.original_name].some((y) => y && simplifier(y) === simplifier(n))) return false
      if (t.type === 'anime') return x.original_language === 'ja'
      return !an || Math.abs((Number((x.release_date || x.first_air_date || '').slice(0, 4)) || an) - an) <= 1
    })
    if (bons[0]) return { sorte, id: bons[0].id }
  }
  return null
}

export interface Service { nom: string; logo: string | null }
export interface Dispo { /** compris dans un abonnement, ou gratuit */ inclus: Service[]; /** à louer ou à acheter */ payant: string[]; lien: string | null }
interface Offre { provider_name: string; logo_path: string | null }

/** Le même service a plusieurs noms : « Netflix Standard with Ads » reste Netflix. */
const SERVICES: [RegExp, string][] = [
  [/^netflix/i, 'Netflix'], [/^(amazon )?prime video/i, 'Prime Video'], [/^disney/i, 'Disney+'], [/^canal\+/i, 'Canal+'], [/^(hbo )?max\b/i, 'HBO Max'], [/^apple tv/i, 'Apple TV+'],
  [/^paramount/i, 'Paramount+'], [/^crunchyroll/i, 'Crunchyroll'], [/^(adn|animation digital)/i, 'ADN'], [/^ocs/i, 'OCS'], [/^france\.?\s?tv/i, 'France.tv'], [/^arte/i, 'Arte'], [/^tf1/i, 'TF1+'], [/^(m6|6play)/i, 'M6+'], [/^universal/i, 'Universal+'], [/^mubi/i, 'MUBI'],
]
export const ABONNEMENTS = ['Netflix', 'Prime Video', 'Disney+', 'Canal+', 'HBO Max', 'Apple TV+', 'Paramount+', 'Crunchyroll', 'ADN', 'OCS', 'Universal+', 'MUBI']
export const nomDuService = (n: string) => SERVICES.find(([r]) => r.test(n))?.[1] ?? n

/** Où le voir en France, selon JustWatch (les données que TMDB redistribue). */
export async function ouRegarder(cle: string, t: Titre, signal?: AbortSignal): Promise<Dispo> {
  const n = await numeroTmdb(cle, t, signal)
  if (!n) return { inclus: [], payant: [], lien: null }
  const r = await appel<{ results?: Record<string, { link?: string } & Partial<Record<'flatrate' | 'free' | 'ads' | 'rent' | 'buy', Offre[]>>> }>(cle, `/${n.sorte}/${n.id}/watch/providers`, {}, signal)
  const fr = r.results?.FR
  const inclus = new Map<string, Service>()
  for (const o of [...(fr?.flatrate ?? []), ...(fr?.free ?? []), ...(fr?.ads ?? [])]) {
    // « Crunchyroll Amazon Channel » demande un abonnement en plus : on ne le confond pas avec Crunchyroll
    if (/channel/i.test(o.provider_name)) continue
    const nom = nomDuService(o.provider_name)
    if (!inclus.has(nom)) inclus.set(nom, { nom, logo: image(o.logo_path, 'w185') })
  }
  return { inclus: [...inclus.values()], payant: [...new Set([...(fr?.rent ?? []), ...(fr?.buy ?? [])].map((o) => o.provider_name))].slice(0, 6), lien: fr?.link ?? null }
}

/** Les épisodes avec leur nom français. TMDB accepte vingt saisons par demande. */
export async function episodesTmdb(cle: string, t: Titre, signal?: AbortSignal): Promise<{ s: number; n: number; titre: string | null; le: string | null }[] | null> {
  const num = await numeroTmdb(cle, t, signal)
  if (num?.sorte !== 'tv') return null
  const nombre = t.saisons?.length ?? 1, sortie: { s: number; n: number; titre: string | null; le: string | null }[] = []
  for (let debut = 1; debut <= nombre + 1; debut += 20) {
    const cles = Array.from({ length: Math.min(20, nombre + 2 - debut) }, (_, i) => `season/${debut + i}`)
    const d = await appel<Record<string, { episodes?: { episode_number: number; name: string; air_date: string | null }[] } | undefined>>(cle, `/tv/${num.id}`, { append_to_response: cles.join() }, signal)
    for (const c of cles) for (const e of d[c]?.episodes ?? []) sortie.push({ s: Number(c.slice(7)), n: e.episode_number, titre: /^[ée]pisode \d+$/i.test(e.name) ? null : e.name, le: e.air_date })
  }
  return sortie.length ? sortie : null
}

/** Vérifie une clé collée dans les réglages. */
export async function cleTmdbValide(cle: string): Promise<boolean> {
  try {
    await appel(cle, '/configuration', {})
    return true
  } catch (e) {
    if (e instanceof Error && 'statut' in e && (e.statut === 401 || e.statut === 403)) return false
    throw e
  }
}
