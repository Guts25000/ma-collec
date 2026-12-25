/** Des titres connus à proposer quand on ne sait pas quoi taper. La liste est dans l'appli : elle s'affiche tout de suite. */
import type { TypeOeuvre } from '../modele'
import type { Resultat } from './commun'

/** [catalogue, numéro, titre, année, image, autre titre, logo] */
type Ligne = [string, string, string, string | null, string | null, (string | null)?, string?]

const LIENS: Record<string, (id: string) => string> = {
  wikipedia: (id) => `https://fr.wikipedia.org/wiki/${encodeURIComponent(id.replace(/ /g, '_'))}`,
  steam: (id) => `https://store.steampowered.com/app/${id}`,
  tvmaze: (id) => `https://www.tvmaze.com/shows/${id}`,
}

/** la version en grand de la même image */
const enGrand = (source: string, image: string) =>
  source === 'steam' ? image.replace('/library_600x900.jpg', '/library_600x900_2x.jpg')
    : source === 'tvmaze' ? image.replace('/medium_portrait/', '/original_untouched/')
      : source === 'anilist' ? image.replace('/cover/medium/', '/cover/large/') : image

export async function classiques(): Promise<Record<TypeOeuvre, Resultat[]>> {
  const listes = (await import('./classiques.json')).default as unknown as Record<TypeOeuvre, Ligne[]>
  return Object.fromEntries(Object.entries(listes).map(([type, lignes]) => [type, lignes.map(([source, id, titre, annee, image, autre, logo]): Resultat => ({
    cle: `${source}:${id}`,
    type: type as TypeOeuvre,
    titre,
    annee,
    affiche: image,
    autresTitres: autre ? [autre] : [],
    classique: true,
    infos: {
      source_api: source, id_api: id, date_sortie: annee, affiche: image && enGrand(source, image), titre_original: autre ?? null, ...(logo ? { logo } : {}),
      lien: LIENS[source]?.(id) ?? `https://anilist.co/${type}/${id}`,
    },
  }))])) as Record<TypeOeuvre, Resultat[]>
}
