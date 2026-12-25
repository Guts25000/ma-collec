/**
 * La synchro PC ↔ téléphone. Chaque appareil garde sa propre base et marche sans Internet.
 * Quand il y a du réseau :
 *   1. on récupère ce que l'autre appareil a changé ;
 *   2. on fusionne (la modification la plus récente gagne) ;
 *   3. on envoie ce qui a changé ici.
 */
import { boite } from '../donnees/etat'
import type { Objet, Table } from '../donnees/stockage'
import type { Titre } from '../modele'
import { changerReglage, quandCaChange, recevoir, recevoirObjets, reglages, stockage, tousLesObjets, tousLesTitres } from '../donnees/collection'
import { fusionner } from './fusion'
import { ErreurSynchro, Supabase, type Session } from './supabase'

type Phase = 'ok' | 'encours' | 'attente' | 'erreur' // attente = pas de réseau, ça repartira tout seul
export type EtatSynchro =
  | { phase: 'eteinte' }
  | { phase: Phase; email: string; derniere: string | null; message?: string; deconnecte?: boolean; script?: boolean }

export const etatSynchro = boite<EtatSynchro>({ phase: 'eteinte' })

const lireSession = (): Session | null => {
  try { return JSON.parse(reglages.lire().synchro_session ?? 'null') } catch { return null }
}
const client = () => {
  const { synchro_url, synchro_cle } = reglages.lire()
  return synchro_url && synchro_cle ? new Supabase(synchro_url, synchro_cle) : null
}

function annoncer(phase: Phase, plus: { message?: string; deconnecte?: boolean; script?: boolean } = {}) {
  etatSynchro.changer({ phase, email: lireSession()?.email ?? '', derniere: reglages.lire().synchro_derniere ?? null, ...plus })
}

/** À lancer une fois au démarrage de l'appli. */
export function demarrerSynchro() {
  if (lireSession()) annoncer('ok')
  quandCaChange(planifier)
  const siVisible = () => { if (document.visibilityState === 'visible') void synchroniser() }
  document.addEventListener('visibilitychange', siVisible) // retour sur l'appli
  addEventListener('focus', siVisible)
  addEventListener('online', siVisible) // Internet est revenu
  setInterval(siVisible, 60_000)
  void synchroniser()
}

let minuteur: ReturnType<typeof setTimeout> | undefined
/** Après un changement, on attend 2 secondes : si tu enchaînes les modifs, tout part d'un coup. */
function planifier() {
  clearTimeout(minuteur)
  minuteur = setTimeout(() => void synchroniser(), 2000)
}

let enCours: Promise<void> | null = null
let encoreUneFois = false

export function synchroniser(): Promise<void> {
  if (!lireSession() || !client()) return Promise.resolve()
  if (enCours) {
    encoreUneFois = true // un changement est arrivé pendant la synchro : on repassera
    return enCours
  }
  annoncer('encours')
  enCours = unPassage()
    .then(() => annoncer('ok'))
    .catch((e: unknown) => {
      if (!lireSession()) return // déconnecté entre-temps
      if (e instanceof ErreurSynchro) annoncer(e.genre === 'reseau' ? 'attente' : 'erreur', { message: e.message, deconnecte: e.genre === 'session', script: e.genre === 'script' })
      else annoncer('erreur', { message: `Synchro impossible : ${e instanceof Error ? e.message : String(e)}` })
    })
    .finally(() => {
      enCours = null
      if (encoreUneFois) {
        encoreUneFois = false
        void synchroniser()
      }
    })
  return enCours
}

async function renouveler(supabase: Supabase): Promise<Session> {
  const session = await supabase.renouveler(lireSession()!)
  await changerReglage('synchro_session', JSON.stringify(session))
  return session
}

/** Lance une requête avec un accès valable ; s'il a expiré, on en demande un nouveau et on réessaie une fois. */
async function avecAcces<T>(supabase: Supabase, action: (acces: string) => Promise<T>): Promise<T> {
  let session = lireSession()!
  if (session.expire < Date.now() + 60_000) session = await renouveler(supabase)
  try {
    return await action(session.acces)
  } catch (e) {
    if (!(e instanceof ErreurSynchro) || e.genre !== 'session') throw e
    return action((await renouveler(supabase)).acces)
  }
}

async function unPassage() {
  const supabase = client()!

  // 1 et 2. recevoir et fusionner. On repart 5 minutes en arrière pour ne rien rater :
  // relire un titre déjà connu ne change rien.
  const repere = reglages.lire().synchro_repere
  let depuis = repere ? new Date(Date.parse(repere) - 5 * 60_000).toISOString() : null
  for (let suite = true; suite; ) {
    const paquet = await avecAcces(supabase, (acces) => supabase.recevoir(acces, depuis))
    await recevoir(fusionner(tousLesTitres(), paquet.titres), false)
    await recevoirObjets(fusionner(tousLesObjets(), paquet.objets), false)
    if (paquet.jusqua) {
      depuis = paquet.jusqua
      await changerReglage('synchro_repere', paquet.jusqua)
    }
    suite = paquet.suite
  }

  // 3. envoyer, par paquets
  for (const table of [stockage.titres, stockage.objets] as Table<Titre | Objet>[]) {
    const aEnvoyer = await table.aEnvoyer()
    for (let i = 0; i < aEnvoyer.length; i += 50) {
      const paquet = aEnvoyer.slice(i, i + 50)
      await avecAcces(supabase, (acces) => supabase.envoyer(acces, paquet))
      await table.marquerEnvoyes(paquet)
    }
  }
  await changerReglage('synchro_derniere', new Date().toISOString())
}

/** Connexion (ou création de compte). Renvoie « a_confirmer » si Supabase a envoyé un email. */
export async function seConnecter(url: string, cle: string, email: string, motDePasse: string, creer: boolean): Promise<'ok' | 'a_confirmer'> {
  const supabase = new Supabase(url, cle)
  const session = creer ? await supabase.inscrire(email, motDePasse) : await supabase.connecter(email, motDePasse)
  await changerReglage('synchro_url', url.replace(/\/+$/, ''))
  await changerReglage('synchro_cle', cle)
  if (!session) return 'a_confirmer'
  await changerReglage('synchro_repere', null)
  await stockage.toutRenvoyer() // tout ce qui est déjà ici doit partir aussi
  await changerReglage('synchro_session', JSON.stringify(session))
  await synchroniser()
  return 'ok'
}

export async function seDeconnecter() {
  await changerReglage('synchro_session', null)
  await changerReglage('synchro_repere', null)
  await changerReglage('synchro_derniere', null)
  etatSynchro.changer({ phase: 'eteinte' })
}

// ——— Le code de liaison : évite de retaper l'adresse et la clé sur le téléphone ———

const PREFIXE = 'MACOLLEC1.'
export interface Liaison { url?: string; cle?: string; tmdb?: string }

export function codeDeLiaison(l: Liaison): string {
  const octets = new TextEncoder().encode(JSON.stringify(l))
  return PREFIXE + btoa(String.fromCharCode(...octets)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function lireCodeDeLiaison(code: string): Liaison {
  const propre = code.trim()
  if (!propre.startsWith(PREFIXE)) throw new Error("Ce n'est pas un code de liaison Ma Collec'.")
  try {
    const b64 = propre.slice(PREFIXE.length).replace(/-/g, '+').replace(/_/g, '/')
    const x = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))) as Record<string, unknown>
    const texte = (v: unknown) => (typeof v === 'string' ? v : undefined)
    return { url: texte(x.url), cle: texte(x.cle), tmdb: texte(x.tmdb) }
  } catch {
    throw new Error('Code incomplet : copie-le en entier.')
  }
}
