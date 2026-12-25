/** Les boosters à thème : que des cartes d'un type d'œuvre, ou d'un seul univers. */
import { simplifier, type TypeOeuvre } from '../modele'
import { estOeuvre, type Carte } from './cartes'
import { setsDe } from './sets'

const FILMS = new Set(['star wars', 'harry potter', 'le seigneur des anneaux', 'avengers', 'spider man', 'batman', 'jurassic park', 'kung fu panda', 'dragons', 'shrek', 'pixar', 'studio ghibli', 'alien', 'matrix', 'retour vers le futur', 'indiana jones', 'pirates des caraibes', 'terminator', 'sos fantomes', 'la planete des singes', 'moi moche et mechant', 'lilo et stitch', 'le roi lion', 'aladdin', 'la belle et la bete', 'les nouveaux heros', 'la reine des neiges', 'zootopie', 'le monde de nemo', 'monstres et cie', 'transformers', 'godzilla', 'gremlins'])
const SERIES = new Set(['the walking dead', 'stranger things', 'breaking bad', 'game of thrones', 'doctor who', 'les simpson', 'rick et morty', 'avatar le dernier maitre de l air', 'bob l eponge', 'squid game', 'south park', 'adventure time', 'souvenirs de gravity falls', 'brooklyn nine nine', 'friends', 'the office', 'how i met your mother', 'the big bang theory', 'peaky blinders', 'la casa de papel', 'better call saul', 'vikings', 'lost', 'dr house', 'dexter', 'supernatural', 'the boys', 'arrow', 'the flash', 'sherlock', 'severance', 'mercredi'])
const ANIMES = new Set(['my hero academia', 'naruto', 'one piece', 'dragon ball', 'l attaque des titans', 'death note', 'fullmetal alchemist', 'demon slayer', 'jujutsu kaisen', 'chainsaw man', 'hunter x hunter', 'bleach', 'jojo s bizarre adventure', 'neon genesis evangelion', 'berserk', 'vinland saga'])

/** Un personnage n'a pas de type : il prend celui de son univers. Ce qui reste, ce sont des jeux. */
export function typeDeCarte(c: Carte): TypeOeuvre {
  if (estOeuvre(c.genre)) return c.genre
  const u = simplifier(c.univers)
  if (c.cle.startsWith('a:') || ANIMES.has(u) || u.startsWith('a silent')) return 'anime'
  return FILMS.has(u) ? 'film' : SERIES.has(u) ? 'serie' : 'jeu'
}

export interface Theme { cle: string; nom: string; prix: number; robe: [string, string, string]; /** la plus belle carte de l'univers, imprimée sur le paquet */ vedette: Carte | null; cartes: Carte[] }
export const PRIX_TYPE = 80, PRIX_UNIVERS = 140
/** il faut assez de cartes pour que ça vaille le coup */
const MINIMUM = 15

const TYPES: [string, string, TypeOeuvre[], Theme['robe']][] = [
  ['films', 'Films', ['film'], ['#e2622a', '#3b0f05', '#ffd9a0']], ['series', 'Séries', ['serie'], ['#d9a010', '#3a2400', '#fff0b8']],
  ['jeux', 'Jeux', ['jeu'], ['#2f7fe6', '#051a4a', '#9fe0ff']], ['animes', 'Animés', ['anime', 'manga'], ['#0fa58a', '#022b2b', '#ffb3dc']],
]
const ROBES: Record<string, Theme['robe']> = {
  'the walking dead': ['#6f7a35', '#15180a', '#e8d48a'], 'one piece': ['#d93a2b', '#2a0a16', '#ffe08a'], 'my hero academia': ['#1f8f5d', '#04261c', '#ffe36b'], pokemon: ['#e8413a', '#3a0713', '#fff2a8'],
  'game of thrones': ['#5b6f86', '#0d1420', '#d9ecff'], naruto: ['#f0802a', '#401203', '#ffe9a0'], 'star wars': ['#33415f', '#05070f', '#ffe45c'], 'l attaque des titans': ['#8a5a3a', '#1d0f0a', '#f4e2c0'], minecraft: ['#5aa03c', '#132a0c', '#d9ffb0'],
  'harry potter': ['#7a1f2b', '#1c0509', '#f3c766'], 'jujutsu kaisen': ['#4b2fa8', '#0b0626', '#9fd8ff'], 'stranger things': ['#b3202a', '#160309', '#ff9d9d'], bleach: ['#e07a1f', '#1a0f1f', '#ffffff'],
}

let fait: { de: Carte[]; l: Theme[] } | null = null
export function themesDe(cartes: Carte[]): Theme[] {
  if (fait?.de === cartes) return fait.l
  const l: Theme[] = [
    ...TYPES.map(([cle, nom, types, robe]): Theme => ({ cle, nom, prix: PRIX_TYPE, robe, vedette: null, cartes: cartes.filter((c) => types.includes(typeDeCarte(c))) })),
    ...setsDe(cartes).filter((s) => s.cartes.length >= MINIMUM).map((s): Theme => ({ cle: s.cle, nom: s.nom, prix: PRIX_UNIVERS, robe: ROBES[s.cle] ?? ['#5b2be0', '#12083f', '#ff8ae2'], vedette: s.cartes.find((c) => c.genre === 'perso') ?? s.cartes[0], cartes: s.cartes })),
  ]
  fait = { de: cartes, l }
  return l
}
