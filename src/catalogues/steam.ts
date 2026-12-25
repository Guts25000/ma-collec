/** Steam : jeux PC, avec jaquettes et résumés en français, sans compte à créer. */
import type { Titre } from '../modele'
import { classer, dateDepuisSecondes, resultat, type Resultat } from './commun'
import { adresse, json } from './http'

interface JeuSteam {
  appid: number
  name: string
  type: number
  visible?: boolean
  content_descriptorids?: number[]
  store_url_path?: string
  basic_info?: { short_description?: string; developers?: { name: string }[] }
  assets?: { asset_url_format?: string; library_capsule?: string; library_capsule_2x?: string; header?: string }
  release?: { steam_release_date?: number; original_release_date?: number; is_coming_soon?: boolean }
}

/** 3 = contenu « réservé aux adultes » dans la classification de Steam */
const ADULTE = 3

export async function chercherSteam(recherche: string, signal?: AbortSignal): Promise<Resultat[]> {
  const input = {
    query_name: 'ma-collec',
    context: { language: 'french', country_code: 'FR' },
    search_term: recherche,
    max_results: 12,
    filters: { type_filters: { include_games: true } },
    data_request: { include_assets: true, include_basic_info: true, include_release: true },
  }
  const rep = await json<{ response?: { store_items?: JeuSteam[] } }>(
    adresse('https://api.steampowered.com/IStoreQueryService/SearchSuggestions/v1/', { input_json: JSON.stringify(input) }),
    { signal },
  )
  const liste = (rep.response?.store_items ?? [])
    .filter((j) => j.type === 0 && j.visible !== false && j.name && !j.content_descriptorids?.includes(ADULTE))
    .map((j) => {
      const image = (fichier?: string) =>
        fichier && j.assets?.asset_url_format
          ? `https://shared.akamai.steamstatic.com/store_item_assets/${j.assets.asset_url_format.replace('${FILENAME}', fichier)}`
          : null
      const date = dateDepuisSecondes(j.release?.original_release_date || j.release?.steam_release_date)
      const resume = j.basic_info?.short_description?.trim() || null
      return resultat({
        type: 'jeu',
        titre: j.name.replace(/[®™©]/g, '').replace(/\s+/g, ' ').trim(),
        annee: date?.slice(0, 4) ?? null,
        affiche: image(j.assets?.library_capsule),
        precision: j.basic_info?.developers?.[0]?.name,
        infos: {
          source_api: 'steam',
          id_api: String(j.appid),
          affiche: image(j.assets?.library_capsule_2x) ?? image(j.assets?.library_capsule),
          date_sortie: date,
          auteur: j.basic_info?.developers?.[0]?.name ?? null,
          resume,
          resume_source: resume ? 'Steam' : null,
          lien: `https://store.steampowered.com/app/${j.appid}`,
        },
      })
    })
  return classer(liste, recherche)
}

const image = (id: string, fichier: string) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/${fichier}`

/** Dans un navigateur, Steam refuse les recherches mais laisse lire ses images : on vérifie que la jaquette existe. */
export async function jaquetteSteam(id: string, signal?: AbortSignal): Promise<string | null> {
  const url = image(id, 'library_600x900_2x.jpg')
  return fetch(url, { method: 'HEAD', signal }).then((r) => (r.ok ? url : null), () => null)
}

export async function genresSteam(id: string, signal?: AbortSignal): Promise<Partial<Titre>> {
  const rep = await json<Record<string, { success: boolean; data?: { genres?: { description: string }[] } }>>(
    adresse('https://store.steampowered.com/api/appdetails', { appids: id, l: 'french', cc: 'FR', filters: 'genres' }),
    { signal },
  )
  const genres = rep[id]?.data?.genres?.map((g) => g.description).slice(0, 4)
  return genres?.length ? { genres } : {}
}
