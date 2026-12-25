/**
 * Dialogue avec Supabase, en simples requêtes web (API REST) :
 *   /auth/v1  → le compte (email + mot de passe)
 *   /rest/v1  → la table « titres »
 */
import { ErreurReseau, requete } from '../catalogues/http'
import { verifierObjet } from '../donnees/sauvegarde'
import type { Objet } from '../donnees/stockage'
import { verifierTitre, type Titre } from '../modele'

export interface Session {
  acces: string
  /** permet d'obtenir un nouvel accès sans redemander le mot de passe */
  renouvellement: string
  /** fin de validité de l'accès, en millisecondes */
  expire: number
  email: string
}

interface ReponseAuth {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  user?: { email?: string }
  identities?: unknown[]
}

/**
 * `genre` dit quoi faire : « reseau » = réessayer plus tard, « session » = l'accès n'est plus valable,
 * « script » = le script SQL n'est pas passé, « autre » = quelque chose est à corriger.
 */
export class ErreurSynchro extends Error {
  genre: 'reseau' | 'session' | 'script' | 'autre'
  constructor(message: string, genre: ErreurSynchro['genre'] = 'autre') {
    super(message)
    this.genre = genre
  }
}

export class Supabase {
  private url: string
  private cle: string
  constructor(url: string, cle: string) {
    this.url = url.replace(/\/+$/, '')
    this.cle = cle
  }

  private async appel(chemin: string, options: { method?: string; body?: unknown; acces?: string; headers?: Record<string, string> } = {}): Promise<unknown> {
    let r: Response
    try {
      r = await requete(this.url + chemin, {
        method: options.method ?? 'GET',
        delai: 20000,
        headers: {
          apikey: this.cle,
          'Content-Type': 'application/json',
          ...(options.acces ? { Authorization: `Bearer ${options.acces}` } : {}),
          ...options.headers,
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      })
    } catch (e) {
      if (e instanceof ErreurReseau) throw new ErreurSynchro("Supabase ne répond pas. Vérifie ta connexion, l'adresse du projet, et qu'il n'est pas en pause.", 'reseau')
      throw e
    }
    const texte = await r.text()
    let corps: Record<string, unknown> | unknown[] | null = null
    try { corps = texte ? JSON.parse(texte) : null } catch { /* réponse qui n'est pas du JSON */ }
    if (!r.ok) throw traduire(r.status, (corps ?? {}) as Record<string, unknown>)
    return corps
  }

  /** Crée le compte. Renvoie null si Supabase attend une confirmation par email. */
  async inscrire(email: string, motDePasse: string): Promise<Session | null> {
    const r = (await this.appel('/auth/v1/signup', { method: 'POST', body: { email, password: motDePasse } })) as ReponseAuth
    if (r.access_token) return versSession(r, email)
    // Email déjà inscrit : Supabase ne le dit pas franchement, il renvoie un compte sans aucune identité
    if (r.identities?.length === 0) throw new ErreurSynchro('Un compte existe déjà avec cet email. Utilise « Se connecter ».')
    return null
  }

  async connecter(email: string, motDePasse: string): Promise<Session> {
    const r = await this.appel('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: motDePasse } })
    return versSession(r as ReponseAuth, email)
  }

  async renouveler(session: Session): Promise<Session> {
    try {
      const r = await this.appel('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.renouvellement } })
      return versSession(r as ReponseAuth, session.email)
    } catch (e) {
      // Supabase refuse de prolonger la session : il faut redonner le mot de passe
      if (e instanceof ErreurSynchro && e.genre === 'autre' && !e.message.includes('clé') && !e.message.includes('en pause')) {
        throw new ErreurSynchro('Session terminée : reconnecte-toi.', 'session')
      }
      throw e
    }
  }

  /** Ce qui est arrivé sur le serveur après `depuis`, 500 lignes à la fois. */
  async recevoir(acces: string, depuis: string | null): Promise<{ titres: Titre[]; objets: Objet[]; jusqua: string | null; suite: boolean }> {
    const p = new URLSearchParams({ select: 'donnees,recu_le', order: 'recu_le.asc,id.asc', limit: '500' })
    if (depuis) p.set('recu_le', `gt.${depuis}`)
    const lignes = (await this.appel(`/rest/v1/titres?${p}`, { acces })) as { donnees: unknown; recu_le: string }[]
    return {
      titres: lignes.map((l) => verifierTitre(l.donnees)).filter((t) => t !== null),
      objets: lignes.map((l) => verifierObjet(l.donnees)).filter((o) => o !== null),
      jusqua: lignes.at(-1)?.recu_le ?? null,
      suite: lignes.length === 500,
    }
  }

  /** Envoie des lignes. Le serveur garde de toute façon la version la plus récente (voir schema.sql). */
  async envoyer(acces: string, lignes: (Titre | Objet)[]): Promise<void> {
    await this.appel('/rest/v1/titres?on_conflict=proprietaire,id', {
      method: 'POST',
      acces,
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: lignes.map((t) => ({ id: t.id, modifie_le: t.modifie_le, donnees: t })),
    })
  }
}

function versSession(r: ReponseAuth, email: string): Session {
  if (!r.access_token || !r.refresh_token) throw new ErreurSynchro("Supabase n'a pas renvoyé de session.")
  return {
    acces: r.access_token,
    renouvellement: r.refresh_token,
    expire: Date.now() + (r.expires_in ?? 3600) * 1000,
    email: r.user?.email ?? email,
  }
}

/** Les erreurs de Supabase sont en anglais : on explique plutôt quoi faire. */
export function traduire(statut: number, corps: Record<string, unknown>): ErreurSynchro {
  const code = String(corps.error_code ?? corps.code ?? '')
  const message = String(corps.msg ?? corps.message ?? corps.error_description ?? '')
  const messages: Record<string, string> = {
    invalid_credentials: 'Email ou mot de passe incorrect.',
    email_not_confirmed: 'Compte pas encore confirmé : clique sur le lien reçu par email, puis connecte-toi.',
    user_already_exists: 'Un compte existe déjà avec cet email. Utilise « Se connecter ».',
    email_exists: 'Un compte existe déjà avec cet email. Utilise « Se connecter ».',
    weak_password: 'Mot de passe trop faible : 6 caractères minimum.',
    validation_failed: 'Email ou mot de passe mal rempli.',
    email_address_invalid: "Cette adresse email n'est pas acceptée.",
    email_address_not_authorized: "Supabase n'envoie le mail de validation qu'à l'adresse de ton compte Supabase : utilise celle-là.",
    signup_disabled: 'Les inscriptions sont désactivées dans ton projet Supabase.',
    over_email_send_rate_limit: "Trop d'emails envoyés par Supabase. Réessaie dans une heure.",
    over_request_rate_limit: 'Trop de tentatives. Attends une minute.',
  }
  const COLLER = 'copie le script, colle-le dans « SQL Editor » sur Supabase et clique sur « Run ».'
  if (code === 'PGRST205' || code === '42P01') return new ErreurSynchro(`Ta base Supabase n'est pas encore prête : ${COLLER}`, 'script')
  if (code === '42501') return new ErreurSynchro(`Ta base Supabase refuse l'accès : ${COLLER}`, 'script')
  if (messages[code]) return new ErreurSynchro(messages[code])
  if (statut === 540) return new ErreurSynchro('Ton projet Supabase est en pause. Ouvre supabase.com et clique sur « Resume project ».')
  if (/refresh.token|session/i.test(code + message)) return new ErreurSynchro('Session terminée : reconnecte-toi.', 'session')
  if (/api key/i.test(message)) return new ErreurSynchro("La clé n'est pas la bonne. Copie la clé « publishable » de ton projet.")
  if (statut === 401) return new ErreurSynchro('Session terminée : reconnecte-toi.', 'session')
  return new ErreurSynchro(`Supabase a répondu ${statut}${message ? ` : ${message}` : ''}.`)
}
