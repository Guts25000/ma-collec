/** Toutes les cartes qui existent, leurs raretés, et le tirage d'un booster. Rien d'aléatoire ne se passe ailleurs qu'ici. */
import { adresseImage } from '../catalogues/catalogue'
import { simplifier, type TypeOeuvre } from '../modele'
import source from '../catalogues/donnees/cartes.json?url'

/** 7 = ultime : la récompense d'un set complet, jamais dans un booster */
export type Rarete = 1 | 2 | 3 | 4 | 5 | 6 | 7
export type Genre = TypeOeuvre | 'perso' | 'objet' | 'lieu'
export const RARETES: Record<Rarete, { nom: string; plusieurs: string; couleur: string; eclats: number }> = {
  1: { nom: 'Commune', plusieurs: 'Communes', couleur: '#a3adba', eclats: 1 },
  2: { nom: 'Peu commune', plusieurs: 'Peu communes', couleur: '#4fc98b', eclats: 3 },
  3: { nom: 'Rare', plusieurs: 'Rares', couleur: '#4a9bff', eclats: 8 },
  4: { nom: 'Épique', plusieurs: 'Épiques', couleur: '#b46bff', eclats: 25 },
  5: { nom: 'Légendaire', plusieurs: 'Légendaires', couleur: '#ffbf3c', eclats: 80 },
  6: { nom: 'Mythique', plusieurs: 'Mythiques', couleur: '#ff4f7b', eclats: 250 },
  7: { nom: 'Ultime', plusieurs: 'Ultimes', couleur: '#dff3ff', eclats: 0 },
}
/** Ce que coûte une carte qu'on fabrique, en éclats. */
export const PRIX: Record<Rarete, number> = { 1: 15, 2: 40, 3: 100, 4: 250, 5: 700, 6: 2000, 7: Infinity }
export const NIVEAUX = [1, 2, 3, 4, 5, 6] as Rarete[]
export const NOM_GENRE: Record<Genre, { un: string; plusieurs: string }> = {
  film: { un: 'Film', plusieurs: 'Films' }, serie: { un: 'Série', plusieurs: 'Séries' }, jeu: { un: 'Jeu', plusieurs: 'Jeux' }, manga: { un: 'Manga', plusieurs: 'Mangas' }, anime: { un: 'Animé', plusieurs: 'Animés' },
  perso: { un: 'Personnage', plusieurs: 'Personnages' }, objet: { un: 'Objet', plusieurs: 'Objets' }, lieu: { un: 'Lieu', plusieurs: 'Lieux' },
}
export const estOeuvre = (g: Genre): g is TypeOeuvre => g !== 'perso' && g !== 'objet' && g !== 'lieu'

export interface Carte {
  cle: string
  /** son numéro dans l'album */
  numero: number
  genre: Genre
  rarete: Rarete
  nom: string
  univers: string
  /** l'image, ou « tvmaze:123 » quand il faut la demander au moment de l'afficher */
  image: string
  /** plein : une photo ou une affiche ; detoure : un dessin sans fond ; clair : un dessin sur fond blanc */
  cadre: 'plein' | 'detoure' | 'clair'
  /** l'image est en largeur */
  large: boolean
  /** pour une œuvre : de quoi l'ajouter à la collec' */
  oeuvre?: { source: string; id: string; annee: number }
  /** sa page sur le wiki de son univers : c'est là qu'on trouve d'autres images */
  wiki?: { nom: string; page: string }
  /** carte ultime : les cartes du set, en mosaïque derrière le nom */
  mosaique?: Carte[]
}
/** [clé, genre, rareté, nom, univers, image, cadre, large, source, id, année, wiki, page] : 0 quand il n'y en a pas */
type Ligne = [string, Genre, Rarete, string, string, string, 0 | 1 | 2, 0 | 1, (string | 0)?, (string | 0)?, number?, string?, string?]

let charge: Promise<Carte[]> | null = null
export function toutesLesCartes(): Promise<Carte[]> {
  charge ??= fetch(source).then(async (r) => ((await r.json()) as Ligne[]).map(([cle, genre, rarete, nom, univers, image, cadre, large, src, id, annee, wiki, page], i): Carte => ({
    cle, numero: i + 1, genre, rarete, nom, univers, cadre: (['plein', 'detoure', 'clair'] as const)[cadre], large: !!large,
    image: image.startsWith('tvmaze:') ? image : adresseImage(image)!,
    ...(src ? { oeuvre: { source: src, id: String(id), annee: annee ?? 0 } } : {}),
    ...(wiki ? { wiki: { nom: wiki, page: page ?? nom } } : {}),
  })))
  charge.catch(() => { charge = null })
  return charge
}

/** Les chances de chaque emplacement du booster, de la commune à la mythique (sur 1000). */
const CHANCES: number[][] = [
  [820, 180, 0, 0, 0, 0],
  [820, 180, 0, 0, 0, 0],
  [600, 360, 40, 0, 0, 0],
  [250, 600, 130, 20, 0, 0],
  [0, 550, 350, 80, 18, 2],
  [0, 0, 640, 270, 78, 12],
]
/** Le booster doré, payé avec des éclats. */
const CHANCES_DOREES: number[][] = [
  [0, 700, 260, 40, 0, 0],
  [0, 700, 260, 40, 0, 0],
  [0, 400, 480, 110, 10, 0],
  [0, 0, 720, 230, 45, 5],
  [0, 0, 400, 460, 120, 20],
  [0, 0, 0, 640, 290, 70],
]
/** au bout de tant de boosters sans légendaire, la dernière carte en est une */
export const PATIENCE = 15

/** Tire les 6 cartes d'un booster. `poids` : les univers que tu aimes sortent plus souvent. `hasard` se remplace dans les tests. */
export function tirer(cartes: Carte[], { dore = false, sansLegendaire = 0, poids = () => 1, hasard = Math.random }: { dore?: boolean; sansLegendaire?: number; poids?: (c: Carte) => number; hasard?: () => number } = {}): Carte[] {
  const prises: Carte[] = []
  const chances = dore ? CHANCES_DOREES : CHANCES
  chances.forEach((ligne, i) => {
    let r = hasard() * 1000, rarete = 1 as Rarete
    for (const n of NIVEAUX) { if (r < ligne[n - 1]) { rarete = n; break } r -= ligne[n - 1] }
    if (i === 5 && sansLegendaire >= PATIENCE - 1 && rarete < 5 && !prises.some((c) => c.rarete >= 5)) rarete = 5
    prises.push(piocher(cartes, rarete, prises, poids, hasard))
  })
  // de la plus simple à la plus belle : le suspense monte
  return prises.sort((a, b) => a.rarete - b.rarete)
}

function piocher(cartes: Carte[], rarete: Rarete, prises: Carte[], poids: (c: Carte) => number, hasard: () => number): Carte {
  // d'abord la sorte de carte : sinon les plus nombreuses (les personnages) prendraient toute la place
  // dans un booster à thème, une rareté peut manquer : on descend d'un cran, ou on monte s'il n'y a rien dessous
  const niveaux = [rarete, ...NIVEAUX.filter((n) => n < rarete).reverse(), ...NIVEAUX.filter((n) => n > rarete)]
  const reste = cartes.filter((c) => !prises.includes(c)), rang = niveaux.find((n) => reste.some((c) => c.rarete === n)) ?? rarete
  const libres = reste.filter((c) => c.rarete === rang)
  const sortes = [...new Set(libres.map((c) => c.genre))]
  const vues = (g: Genre) => prises.filter((c) => c.genre === g).length
  const choisir = <T,>(liste: T[], p: (x: T) => number): T => {
    let r = hasard() * liste.reduce((s, x) => s + p(x), 0)
    for (const x of liste) { r -= p(x); if (r < 0) return x }
    return liste.at(-1)!
  }
  const sorte = choisir(sortes, (g) => (g === 'perso' ? 2.4 : g === 'objet' ? 1.6 : g === 'lieu' ? 1.3 : 0.8) / (1 + vues(g) * 1.5))
  return choisir(libres.filter((c) => c.genre === sorte), poids)
}

/** Une carte compte double (et plus) si son univers est dans ta collec'. */
export function poidsSelon(titres: { titre: string; titre_original: string | null }[]): (c: Carte) => number {
  const noms = new Set(titres.flatMap((t) => [t.titre, t.titre_original]).filter((n) => n !== null).map(simplifier))
  const liste = [...noms].filter((n) => n.length > 2)
  const memoire = new Map<string, number>()
  return (c) => {
    let p = memoire.get(c.univers)
    if (p === undefined) {
      const u = simplifier(c.univers)
      p = noms.has(u) || liste.some((n) => n.startsWith(`${u} `) || u.startsWith(`${n} `)) ? 4 : 1
      memoire.set(c.univers, p)
    }
    return p
  }
}
