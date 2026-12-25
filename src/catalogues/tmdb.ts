/**
 * TMDB : la meilleure source pour les films et les séries, en français et en haute définition.
 * Il faut une clé gratuite (à coller dans les réglages). Sans clé, l'appli utilise Wikipédia et TVmaze.
 */
import type { Role, Titre } from '../modele'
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
