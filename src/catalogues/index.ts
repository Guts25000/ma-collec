/** Point d'entrée des catalogues : quelle source pour quel type. */
import { simplifier, type Titre, type TypeOeuvre } from '../modele'
import { chercherAnilist } from './anilist'
import { classer, type Resultat } from './commun'
import { dansTauri } from './http'
import { chercherSteam, genresSteam, jaquetteSteam } from './steam'
import { chercherTmdb, detailsTmdb } from './tmdb'
import { chercherTvmaze, saisonsTvmaze } from './tvmaze'
import { chercherWikipedia, detailsWikipedia, numeroSteam, versionFrancaise } from './wikipedia'

export type { Resultat } from './commun'
export { classiques } from './classiques'

const memoire = new Map<string, Resultat[]>()

/** Steam ne répond qu'aux applis installées, pas aux pages web (l'iPhone). */
const steamRepond = dansTauri || import.meta.env.DEV

export async function chercher(type: TypeOeuvre, recherche: string, cleTmdb: string | null, signal?: AbortSignal): Promise<Resultat[]> {
  const cle = `${type}|${cleTmdb ? 'tmdb' : ''}|${simplifier(recherche)}`
  const connu = memoire.get(cle)
  if (connu) return connu
  const liste = await chercherSansMemoire(type, recherche, cleTmdb, signal)
  memoire.set(cle, liste)
  if (memoire.size > 80) memoire.delete(memoire.keys().next().value!)
  return liste
}

async function chercherSansMemoire(type: TypeOeuvre, q: string, cleTmdb: string | null, signal?: AbortSignal): Promise<Resultat[]> {
  switch (type) {
    case 'film':
      return cleTmdb ? chercherTmdb(cleTmdb, 'film', q, signal) : chercherWikipedia('film', q, signal)
    case 'serie':
      return cleTmdb ? chercherTmdb(cleTmdb, 'serie', q, signal) : chercherTvmaze(q, signal)
    case 'manga':
    case 'anime':
      return chercherAnilist(type, q, signal)
    case 'jeu': {
      if (!steamRepond) return chercherWikipedia('jeu', q, signal)
      // Steam pour les jeux PC, Wikipédia pour les exclusivités console (Zelda, Mario…)
      const [steam, wiki] = await Promise.allSettled([chercherSteam(q, signal), chercherWikipedia('jeu', q, signal)])
      if (steam.status === 'rejected' && wiki.status === 'rejected') throw steam.reason
      const jeux = steam.status === 'fulfilled' ? steam.value : []
      const dejaVus = new Set(jeux.map((j) => simplifier(j.titre)))
      const autres = (wiki.status === 'fulfilled' ? wiki.value : []).filter((j) => !dejaVus.has(simplifier(j.titre)))
      return classer([...jeux, ...autres], q).slice(0, 14)
    }
  }
}

const identifies = new Map<string, Promise<Resultat>>()

/**
 * Sur iPhone, les jeux viennent de Wikipédia. Avant d'en ajouter un, on cherche son numéro Steam : il porte alors
 * le même identifiant que depuis le PC (pas de doublon à la synchro), avec son vrai logo et sa grande image.
 */
export function identifier(r: Resultat): Promise<Resultat> {
  if (steamRepond || r.type !== 'jeu' || !r.wikidata || r.infos.source_api !== 'wikipedia') return Promise.resolve(r)
  let p = identifies.get(r.cle)
  if (!p) {
    p = numeroSteam(r.wikidata).then((numero) => numero
      ? { ...r, page: r.infos.id_api!, infos: { ...r.infos, source_api: 'steam', id_api: numero, lien: `https://store.steampowered.com/app/${numero}` } }
      : r, () => r)
    identifies.set(r.cle, p)
  }
  return p
}

/** Retrouve la fiche complète d'un titre dont on ne connaît que le nom, l'année et le numéro. */
export async function retrouver(r: Resultat, cleTmdb: string | null, signal?: AbortSignal): Promise<Resultat> {
  const noms = [r.titre, ...(r.autresTitres ?? [])].filter(Boolean)
  const memeAnnee = (x: Resultat) => !x.annee || !r.annee || Math.abs(Number(x.annee) - Number(r.annee)) <= 1
  const memeNom = (x: Resultat) => [x.titre, ...(x.autresTitres ?? [])].some((n) => noms.some((m) => simplifier(m) === simplifier(n)))
  let trouve: Resultat | undefined
  // le nom français d'abord, puis le nom d'origine
  for (const nom of noms.slice(0, 2)) {
    const liste = await chercher(r.type, nom, cleTmdb, signal)
    trouve = liste.find((x) => x.cle === r.cle) ?? liste.find((x) => memeAnnee(x) && memeNom(x))
    if (trouve) break
  }
  if (!trouve) return r
  // sur iPhone, un jeu Steam se retrouve sur Wikipédia : il garde son numéro Steam et son image
  if (r.infos.source_api === 'steam' && trouve.infos.source_api === 'wikipedia')
    return { ...r, page: trouve.infos.id_api!, infos: { ...trouve.infos, ...r.infos } }
  return trouve
}

/** Complète un résultat avant de l'enregistrer : résumé en français, durée, saisons, genres… */
export async function completer(r: Resultat, cleTmdb: string | null, signal?: AbortSignal): Promise<Partial<Titre>> {
  const id = r.infos.id_api!
  switch (r.infos.source_api) {
    case 'wikipedia':
      return detailsWikipedia(id, signal)
    case 'steam': {
      if (!r.page) return genresSteam(id, signal)
      const [infos, affiche] = await Promise.all([detailsWikipedia(r.page, signal), jaquetteSteam(id, signal)])
      return { ...infos, ...(affiche ? { affiche } : {}) }
    }
    case 'tmdb':
      return cleTmdb ? detailsTmdb(cleTmdb, r.type as 'film' | 'serie', id, signal) : {}
    case 'tvmaze': {
      const [saisons, fr] = await Promise.allSettled([saisonsTvmaze(id, signal), enFrancais(r, signal)])
      return { ...valeur(saisons), ...valeur(fr) }
    }
    case 'anilist':
      return enFrancais(r, signal)
    default:
      return {}
  }
}

/** Un résumé resté en anglais parce que Wikipédia ne répondait pas au moment de l'ajout : on retente en français. */
export async function resumeFrancais(t: Titre, signal?: AbortSignal): Promise<Partial<Titre>> {
  const rayon = t.type === 'anime' && t.total === 1 ? 'film' : t.type
  const fr = await versionFrancaise(rayon, [t.titre, t.titre_original ?? ''], signal)
  return fr?.resume ? { resume: fr.resume, resume_source: 'Wikipédia', lien: fr.lien } : {}
}

const valeur = <T extends object>(p: PromiseSettledResult<T>) => (p.status === 'fulfilled' ? p.value : {})

async function enFrancais(r: Resultat, signal?: AbortSignal): Promise<Partial<Titre>> {
  // un film d'animation japonais est rangé avec les films sur Wikipédia
  const rayon = r.type === 'anime' && r.precision === 'Film' ? 'film' : r.type
  const fr = await versionFrancaise(rayon, [r.titre, ...(r.autresTitres ?? [])], signal)
  if (!fr) return {}
  const infos: Partial<Titre> = {}
  if (fr.resume) Object.assign(infos, { resume: fr.resume, resume_source: 'Wikipédia', lien: fr.lien })
  if (simplifier(fr.titre) !== simplifier(r.titre)) Object.assign(infos, { titre: fr.titre, titre_original: r.titre })
  return infos
}
