/**
 * Toutes les requêtes vers Internet passent par ici. Dans l'appli installée, il y a deux chemins :
 *  - par la partie Rust : elle peut parler à n'importe quel site autorisé (voir capabilities/default.json) ;
 *  - par la fenêtre, comme une page web : seulement si le site l'accepte (règle CORS).
 * Wikipédia passe par la fenêtre, parce qu'il accorde 200 requêtes par minute à un navigateur
 * mais seulement 10 à un programme qui ne donne pas de contact.
 */
export const dansTauri = '__TAURI_INTERNALS__' in globalThis

const PAR_LA_FENETRE = /^https:\/\/(fr|en)\.wikipedia\.org\//
/** Wikipédia et les autres demandent un contact dans le nom du programme : c'est la page du projet. */
const PROGRAMME = 'MaCollec/3.3 (https://github.com/Guts25000/ma-collec)'

export class ErreurReseau extends Error {
  statut: number
  constructor(statut: number, message: string) {
    super(message)
    this.statut = statut
  }
}

/** S'arrête dès que l'un des deux s'arrête (AbortSignal.any n'existe pas sur les vieux iPhone). */
function lePremier(a: AbortSignal, b: AbortSignal): AbortSignal {
  if (AbortSignal.any) return AbortSignal.any([a, b])
  const c = new AbortController()
  for (const s of [a, b]) if (s.aborted) c.abort(s.reason); else s.addEventListener('abort', () => c.abort(s.reason), { once: true })
  return c.signal
}

type Options = { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal; delai?: number }

export async function requete(url: string, options: Options = {}): Promise<Response> {
  const { delai = 15000, signal, ...init } = options
  // on coupe la requête si l'écran a changé, ou si le site met trop de temps
  const fin = AbortSignal.timeout(delai)
  const coupure = signal ? lePremier(signal, fin) : fin
  try {
    if (PAR_LA_FENETRE.test(url)) return await fetch(url, { ...init, signal: coupure })
    if (dansTauri) {
      const { fetch: fetchRust } = await import('@tauri-apps/plugin-http')
      return await fetchRust(url, {
        ...init,
        signal: coupure,
        connectTimeout: delai,
        headers: { 'User-Agent': PROGRAMME, ...init.headers },
      })
    }
    const adresse = import.meta.env.DEV ? `/relais?url=${encodeURIComponent(url)}` : url
    return await fetch(adresse, { ...init, signal: coupure })
  } catch (e) {
    if (signal?.aborted) throw new DOMException('Recherche annulée', 'AbortError')
    if (fin.aborted) throw new ErreurReseau(0, 'Le site met trop de temps à répondre.')
    throw new ErreurReseau(0, 'Vérifie ta connexion Internet.')
  }
}

export async function json<T>(url: string, options: Options = {}): Promise<T> {
  let r = await requete(url, options)
  if (r.status === 429) {
    // « trop de requêtes » : le site dit combien de secondes attendre
    const attente = Number(r.headers.get('retry-after')) || 60
    if (attente > 4) throw new ErreurReseau(429, `Il limite le nombre de recherches : réessaie dans ${attente} secondes.`)
    await new Promise((suite) => setTimeout(suite, attente * 1000))
    r = await requete(url, options)
  }
  if (!r.ok) throw new ErreurReseau(r.status, `Il a répondu par une erreur (${r.status}).`)
  return (await r.json()) as T
}

/** Télécharge une image. La fenêtre l'a souvent déjà affichée : elle la ressort alors de sa réserve. */
export async function image(url: string): Promise<Blob> {
  try {
    const r = await fetch(url)
    if (r.ok) return await r.blob()
  } catch {
    // site qui refuse les pages web : on passe par la partie Rust
  }
  const r = await requete(url)
  if (!r.ok) throw new ErreurReseau(r.status, 'Image introuvable.')
  return r.blob()
}

/** Construit une adresse avec ses paramètres, en sautant ceux qui sont vides. */
export function adresse(base: string, params: Record<string, string | number | undefined>): string {
  const u = new URL(base)
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') u.searchParams.set(k, String(v))
  return u.toString()
}
