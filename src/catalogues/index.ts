/** Point d'entrée des catalogues : quelle source pour quel type. */
import { simplifier, type Titre, type TypeOeuvre } from '../modele'
import { chercherAnilist } from './anilist'
import { classer, type Resultat } from './commun'
import { chercherSteam, genresSteam } from './steam'
import { chercherTmdb, detailsTmdb } from './tmdb'
import { chercherTvmaze, saisonsTvmaze } from './tvmaze'
import { chercherWikipedia, detailsWikipedia, versionFrancaise } from './wikipedia'

export type { Resultat } from './commun'

const memoire = new Map<string, Resultat[]>()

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

/** Complète un résultat avant de l'enregistrer : résumé en français, durée, saisons, genres… */
export async function completer(r: Resultat, cleTmdb: string | null, signal?: AbortSignal): Promise<Partial<Titre>> {
  const id = r.infos.id_api!
  switch (r.infos.source_api) {
    case 'wikipedia':
      return detailsWikipedia(id, signal)
    case 'steam':
      return genresSteam(id, signal)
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
