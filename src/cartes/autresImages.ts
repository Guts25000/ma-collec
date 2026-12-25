/** Changer l'image d'une carte ou d'une affiche du catalogue, avec d'autres images proposées. */
import { afficheTrouvee } from '../catalogues/affiches'
import { adresse, json } from '../catalogues/http'
import { autresImages } from '../catalogues/habillage'
import type { Resultat } from '../catalogues'
import type { Fiche } from '../catalogues/catalogue'
import { ouvrirFeuille } from '../composants/fenetre'
import { reglages } from '../donnees/collection'
import { imageChoisie } from '../donnees/imagesChoisies'
import { nouveauTitre, type TypeOeuvre } from '../modele'
import { cleImage } from './Carte'
import { estOeuvre, type Carte } from './cartes'

const deLOeuvre = (type: TypeOeuvre, titre: string, autre: string | null, source_api: string, id_api: string, signal: AbortSignal) =>
  autresImages(nouveauTitre({ type, titre, titre_original: autre, source_api, id_api }), reglages.lire().tmdb_cle ?? null, signal)

interface PageWiki { index?: number; title: string; imageinfo?: { url: string; thumburl?: string; width: number; height: number; mime?: string }[] }
const wiki = (nom: string, params: Record<string, string | number>, signal: AbortSignal) =>
  json<{ query?: { pages?: PageWiki[] } }>(adresse(`https://${nom}.fandom.com/api.php`, { action: 'query', format: 'json', formatversion: 2, origin: '*', ...params }), { signal }).then((r) => r.query?.pages ?? [])

/** Les images de sa page sur le wiki de son univers, puis celles qui portent son nom. */
async function duWiki(nom: string, page: string, signal: AbortSignal): Promise<string[]> {
  const infos = { prop: 'imageinfo', iiprop: 'url|size|mime', iiurlwidth: 640 }
  const [dedans, nommees] = await Promise.allSettled([
    wiki(nom, { generator: 'images', titles: page, gimlimit: 40, redirects: 1, ...infos }, signal),
    wiki(nom, { generator: 'search', gsrsearch: page.replace(/\s*\([^)]*\)/g, ''), gsrnamespace: 6, gsrlimit: 24, ...infos }, signal),
  ])
  const bonnes = [dedans, nommees].flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .flatMap((p) => p.imageinfo ?? [])
    // ni les icônes, ni les bannières, ni les sons et vidéos
    .filter((i) => /^image\/(jpeg|png|webp)/.test(i.mime ?? 'image/png') && i.width >= 220 && i.height >= 220 && i.width / i.height < 2.4)
  return [...new Set(bonnes.map((i) => i.thumburl ?? i.url))].slice(0, 24)
}

/** Les autres portraits d'un personnage d'animé, chez MyAnimeList. */
async function deMyAnimeList(nom: string, signal: AbortSignal): Promise<string[]> {
  const r = await json<{ data: { mal_id: number; favorites: number }[] }>(adresse('https://api.jikan.moe/v4/characters', { q: nom, order_by: 'favorites', sort: 'desc', limit: 3 }), { signal, delai: 7000 })
  if (!r.data[0]) return []
  const p = await json<{ data: { jpg: { image_url: string } }[] }>(`https://api.jikan.moe/v4/characters/${r.data[0].mal_id}/pictures`, { signal })
  return p.data.map((i) => i.jpg.image_url).slice(0, 24)
}

/** Faute de mieux : les affiches des œuvres où il apparaît. */
async function deAniList(id: string, signal: AbortSignal): Promise<string[]> {
  const r = await json<{ data?: { Character?: { image: { large: string }; media: { nodes: { coverImage: { extraLarge: string } }[] } } } }>('https://graphql.anilist.co', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal,
    body: JSON.stringify({ query: 'query ($id: Int) { Character(id: $id) { image { large } media(sort: POPULARITY_DESC, perPage: 12) { nodes { coverImage { extraLarge } } } } }', variables: { id: Number(id) } }),
  })
  return (r.data?.Character?.media.nodes ?? []).map((m) => m.coverImage.extraLarge)
}

/** Demande à plusieurs endroits à la fois : si l'un ne répond pas, les autres suffisent. */
async function dePartout(c: Carte, signal: AbortSignal): Promise<string[]> {
  const listes = await Promise.allSettled([
    c.wiki ? duWiki(c.wiki.nom, c.wiki.page, signal) : [],
    c.cle.startsWith('a:') ? deMyAnimeList(c.nom, signal) : [],
    c.cle.startsWith('a:') ? deAniList(c.cle.slice(2), signal) : [],
  ])
  return [...new Set(listes.flatMap((l) => (l.status === 'fulfilled' ? l.value : [])))]
}

export function changerImageCarte(c: Carte) {
  const cle = cleImage(c)
  ouvrirFeuille({
    sorte: 'image-libre',
    cible: {
      cle, carte: c, titre: c.nom, type: estOeuvre(c.genre) ? c.genre : 'film', image: imageChoisie(cle) ?? (c.image.startsWith('tvmaze:') ? null : c.image), rapport: 88 / 63,
      autres: async (signal) => (estOeuvre(c.genre) && c.oeuvre ? deLOeuvre(c.genre, c.nom, null, c.oeuvre.source, c.oeuvre.id, signal) : dePartout(c, signal)),
    },
  })
}

export function changerImageFiche(f: Fiche) {
  ouvrirFeuille({
    sorte: 'image-libre',
    cible: { cle: f.cle, titre: f.titre, type: f.type, image: imageChoisie(f.cle) ?? f.image ?? afficheTrouvee(f.cle), rapport: 1.5, autres: (signal) => deLOeuvre(f.type, f.titre, f.autre, f.source, f.id, signal) },
  })
}

/** Depuis l'aperçu, où l'on n'a plus qu'un résultat sous la main. */
export const changerImageResultat = (r: Resultat) =>
  changerImageFiche({ cle: r.cle, type: r.type, source: r.infos.source_api!, id: r.infos.id_api!, titre: r.titre, autre: r.autresTitres?.[0] ?? null, annee: Number(r.annee) || 0, image: r.infos.affiche_origine ?? r.affiche, genres: [], note: 0, page: null, noms: '' })
