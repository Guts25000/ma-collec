/** Importer sa bibliothèque Steam. La clé ne sert qu'à parler à Steam : elle reste sur cet appareil et ne part ni dans la synchro ni dans les sauvegardes. */
import type { Statut, Titre } from '../modele'
import { adresse, ErreurReseau, json, requete } from './http'

export interface JeuPossede { id: string; titre: string; heures: number; /** joué ces deux dernières semaines */ recent: boolean; affiche: string | null; date: string | null }

const API = 'https://api.steampowered.com'
export const cleValide = (c: string) => /^[0-9a-f]{32}$/i.test(c.trim())

/** La clé voyage dans un en-tête, pas dans l'adresse : elle ne finit dans aucun journal. */
async function demander<T>(chemin: string, cle: string, params: Record<string, string | number>): Promise<T> {
  const r = await requete(adresse(`${API}/${chemin}`, params), { headers: { 'x-webapi-key': cle.trim() } })
  if (r.status === 401 || r.status === 403) throw new ErreurReseau(r.status, "Steam refuse cette clé. Vérifie que tu l'as copiée en entier.")
  if (!r.ok) throw new ErreurReseau(r.status, `Steam a répondu par une erreur (${r.status}).`)
  return (await r.json()) as T
}

/** Accepte l'adresse du profil, le pseudo de l'adresse ou le numéro à 17 chiffres. */
export async function trouverProfil(saisie: string, cle: string): Promise<string> {
  const t = saisie.trim().replace(/\/+$/, '')
  const numero = t.match(/(?:^|\/profiles\/)(7656\d{13})(?:\/|$)/)?.[1]
  if (numero) return numero
  const nom = t.match(/\/id\/([^/?#]+)/)?.[1] ?? (/^[\w-]{2,64}$/.test(t) ? t : null)
  if (!nom) throw new Error("Je reconnais pas ce profil. Colle l'adresse de ta page Steam, elle commence par steamcommunity.com.")
  const r = await demander<{ response?: { steamid?: string } }>('ISteamUser/ResolveVanityURL/v1/', cle, { vanityurl: nom })
  if (!r.response?.steamid) throw new Error('Steam ne trouve pas ce profil.')
  return r.response.steamid
}

export async function jeuxPossedes(cle: string, profil: string): Promise<JeuPossede[]> {
  const id = await trouverProfil(profil, cle)
  const r = await demander<{ response?: { games?: { appid: number; name?: string; playtime_forever?: number; playtime_2weeks?: number }[] } }>('IPlayerService/GetOwnedGames/v1/', cle, { steamid: id, include_appinfo: 'true', include_played_free_games: 'true', language: 'french' })
  const jeux = r.response?.games
  if (!jeux) throw new Error('Steam cache la liste de tes jeux. Sur ton profil Steam, mets «\u00a0Détails des jeux\u00a0» en public le temps de l’import.')
  // le magasin dit ce qui est un vrai jeu (pas un logiciel ou une démo) et donne la bonne jaquette
  const infos = new Map<number, { jeu: boolean; affiche: string | null; date: string | null; nom?: string }>()
  for (let i = 0; i < jeux.length; i += 50) {
    const input = { ids: jeux.slice(i, i + 50).map((j) => ({ appid: j.appid })), context: { language: 'french', country_code: 'FR' }, data_request: { include_assets: true, include_release: true } }
    const m = await json<{ response?: { store_items?: Article[] } }>(adresse(`${API}/IStoreBrowseService/GetItems/v1/`, { input_json: JSON.stringify(input) })).catch(() => null)
    for (const a of m?.response?.store_items ?? []) if (a.success === 1) {
      const s = a.release?.original_release_date || a.release?.steam_release_date
      infos.set(a.appid, { jeu: a.type === 0, nom: a.name, date: s ? new Date(s * 1000).toISOString().slice(0, 10) : null, affiche: a.assets?.library_capsule && a.assets.asset_url_format ? `https://shared.akamai.steamstatic.com/store_item_assets/${a.assets.asset_url_format.replace('${FILENAME}', a.assets.library_capsule)}` : null })
    }
  }
  return jeux
    .filter((j) => infos.get(j.appid)?.jeu ?? !!j.name)
    .map((j) => { const x = infos.get(j.appid); return { id: String(j.appid), titre: (j.name ?? x?.nom ?? '?').replace(/[®™©]/g, '').replace(/\s+/g, ' ').trim(), heures: Math.round((j.playtime_forever ?? 0) / 60), recent: (j.playtime_2weeks ?? 0) > 0, affiche: x?.affiche ?? null, date: x?.date ?? null } })
    .sort((a, b) => b.heures - a.heures || a.titre.localeCompare(b.titre, 'fr'))
}
interface Article { appid: number; success: number; type?: number; name?: string; assets?: { asset_url_format?: string; library_capsule?: string }; release?: { original_release_date?: number; steam_release_date?: number } }

/** Steam ne sait pas si tu as fini un jeu : c'est une proposition, tu corriges avant d'importer. */
export const statutPropose = (j: JeuPossede): Statut => (j.recent ? 'en_cours' : j.heures >= 1 ? 'fini' : 'a_faire')

export const enTitre = (j: JeuPossede, statut: Statut): Partial<Titre> & Pick<Titre, 'type' | 'titre'> => ({
  type: 'jeu', titre: j.titre, source_api: 'steam', id_api: j.id, statut, affiche: j.affiche, date_sortie: j.date, progression: j.heures || null, plateforme: 'PC', lien: `https://store.steampowered.com/app/${j.id}`,
  // on ne sait pas quand : pas de fausse date dans le calendrier
  ...(statut === 'fini' ? { fini_le: null, commence_le: null } : {}),
})
