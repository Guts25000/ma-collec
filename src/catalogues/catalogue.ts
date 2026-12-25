/** Le catalogue à parcourir : des milliers de titres par type, rangés du plus connu au moins connu. Livré avec l'appli, il marche sans Internet. */
import { simplifier, type TypeOeuvre } from '../modele'
import type { Resultat } from './commun'
import film from './donnees/film.json?url'
import serie from './donnees/serie.json?url'
import jeu from './donnees/jeu.json?url'
import manga from './donnees/manga.json?url'
import anime from './donnees/anime.json?url'

/** [numéro ou page, titre, année, image, genres, note sur 100, autre titre, page anglaise si son nom est différent] : 0 quand on ne sait pas */
type Ligne = [string | number, string, number, string | 0, number[], number, (string | 0)?, string?]
interface Fichier { genres: string[]; lignes: Ligne[] }

export interface Fiche {
  cle: string
  type: TypeOeuvre
  source: string
  id: string
  titre: string
  autre: string | null
  annee: number
  image: string | null
  genres: number[]
  note: number
  /** sa page sur Wikipédia en anglais, où sont les affiches */
  page: string | null
  /** le nom et l'autre nom, prêts pour la recherche */
  noms: string
}
export interface Catalogue { genres: string[]; fiches: Fiche[] }

const ADRESSES: Record<TypeOeuvre, string> = { film, serie, jeu, manga, anime }
/** le début des adresses d'images, toujours le même : écrit une seule fois ici, ça allège beaucoup les fichiers */
const DEBUTS: Record<string, string> = {
  w: 'https://upload.wikimedia.org/wikipedia/', t: 'https://static.tvmaze.com/uploads/images/medium_portrait/',
  s: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/', a: 'https://s4.anilist.co/file/anilistcdn/media/',
}
export const adresseImage = (court: string | 0 | null) => (court ? (court.startsWith('https:') ? court : DEBUTS[court[0]] + court.slice(2)) : null)
const SOURCES: Record<TypeOeuvre, string> = { film: 'wikipedia', serie: 'tvmaze', jeu: 'steam', manga: 'anilist', anime: 'anilist' }

const prets = new Map<TypeOeuvre, Catalogue>()
export const cataloguePret = (type: TypeOeuvre) => prets.get(type) ?? null
const charges = new Map<TypeOeuvre, Promise<Catalogue>>()

export function catalogue(type: TypeOeuvre): Promise<Catalogue> {
  let p = charges.get(type)
  if (!p) {
    p = fetch(ADRESSES[type]).then(async (r) => {
      if (!r.ok) throw new Error('catalogue introuvable')
      const { genres, lignes } = (await r.json()) as Fichier
      const c: Catalogue = {
        genres,
        fiches: lignes.map(([id, titre, annee, image, g, note, autre, page]): Fiche => {
          // un jeu console n'a pas de numéro Steam : il vient de Wikipédia, comme un film
          const source = type === 'jeu' && typeof id === 'string' ? 'wikipedia' : SOURCES[type]
          const vrai = String(id || titre)
          return { cle: `${source}:${vrai}`, type, source, id: vrai, titre, autre: autre || null, page: source === 'wikipedia' ? (page ?? (autre || titre)) : null, annee, image: adresseImage(image), genres: g, note, noms: simplifier(autre ? `${titre} | ${autre}` : titre) }
        }),
      }
      prets.set(type, c)
      return c
    })
    charges.set(type, p)
    p.catch(() => charges.delete(type))
  }
  return p
}

const LIENS: Record<string, (f: Fiche) => string> = {
  wikipedia: (f) => `https://fr.wikipedia.org/wiki/${encodeURIComponent(f.id.replace(/ /g, '_'))}`,
  steam: (f) => `https://store.steampowered.com/app/${f.id}`,
  tvmaze: (f) => `https://www.tvmaze.com/shows/${f.id}`,
  anilist: (f) => `https://anilist.co/${f.type}/${f.id}`,
}
/** la grande image de TVmaze existe toujours ; celle d'AniList, pas toujours : elle arrive avec le reste des infos */
const enGrand = (source: string, image: string) => (source === 'tvmaze' ? image.replace('/medium_portrait/', '/original_untouched/') : image)

/** Une fiche du catalogue, comme si on l'avait trouvée par la recherche. */
export function versResultat(f: Fiche, choisie: string | null = null): Resultat {
  const annee = f.annee ? String(f.annee) : null
  return {
    cle: f.cle, type: f.type, titre: f.titre, annee, affiche: choisie ?? f.image, autresTitres: f.autre ? [f.autre] : [], classique: true,
    infos: { source_api: f.source, id_api: f.id, date_sortie: annee, affiche: choisie ?? (f.image && enGrand(f.source, f.image)), ...(choisie ? { affiche_origine: f.image } : {}), titre_original: f.autre, lien: LIENS[f.source](f) },
  }
}
