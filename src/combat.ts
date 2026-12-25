/** Les règles du combat : cinq cartes contre cinq, manche après manche. Tout est ici, sans écran : ça se teste. */
import type { Carte, Rarete } from './cartes/cartes'
import type { Combo } from './cartes/combos'
import type { SetDeCartes } from './cartes/sets'
import { simplifier } from './modele'

export const TAILLE = 5
export const NIVEAU_MAX = 40
const FORCE: Record<Rarete, number> = { 1: 10, 2: 14, 3: 19, 4: 25, 5: 32, 6: 40, 7: 46 }
/** chaque carte d'un combo réuni gagne ça */
export const BONUS_COMBO = 9
/** par autre carte du même univers dans l'équipe */
export const BONUS_UNIVERS = 2
/** un objet arme la carte suivante, un lieu porte toutes celles d'après */
export const BONUS_OBJET = 6, BONUS_LIEU = 3

export const forceDeBase = (c: Carte) => FORCE[c.rarete] + (c.numero * 7) % 4
const univers = (c: Carte) => simplifier(c.rarete === 7 ? c.nom : c.univers)

export interface Combattant { c: Carte; force: number; base: number; combos: Combo[]; freres: number }
/** Ta force une fois l'équipe réunie : combos et univers comptent dès le départ. */
export function equiper(equipe: Carte[], combos: Combo[]): Combattant[] {
  const ici = new Set(equipe.map((c) => c.cle)), actifs = combos.filter((k) => k.cartes.every((c) => ici.has(c.cle)))
  return equipe.map((c) => {
    const base = forceDeBase(c), mes = actifs.filter((k) => k.cartes.some((x) => x.cle === c.cle)), freres = equipe.filter((x) => x !== c && univers(x) === univers(c)).length
    return { c, base, combos: mes, freres, force: base + mes.length * BONUS_COMBO + freres * BONUS_UNIVERS }
  })
}
export const puissance = (e: Combattant[]) => e.reduce((s, x) => s + x.force, 0)

/** La meilleure équipe possible (ou presque) : on part des plus fortes, puis on échange tant que ça monte. */
export function meilleureEquipe(cartes: Carte[], combos: Combo[]): Carte[] {
  const triees = [...cartes].sort((a, b) => forceDeBase(b) - forceDeBase(a)), ici = new Set(cartes.map((c) => c.cle))
  const possibles = combos.filter((k) => k.cartes.every((c) => ici.has(c.cle)))
  const vivier = [...new Set([...triees.slice(0, 24), ...possibles.flatMap((k) => k.cartes)])]
  const valeur = (e: Carte[]) => puissance(equiper(e, possibles))
  let mieux = triees.slice(0, TAILLE), note = valeur(mieux)
  const departs = [mieux, ...possibles.map((k) => [...k.cartes, ...triees.filter((c) => !k.cartes.includes(c))].slice(0, TAILLE))]
  // chaque combo est un bon point de départ : on garde les plus prometteurs
  for (const d of departs.sort((a, b) => valeur(b) - valeur(a)).slice(0, 8)) {
    let e = d, n = valeur(d)
    for (let monte = true; monte;) {
      monte = false
      for (let i = 0; i < e.length; i++) for (const c of vivier) if (!e.includes(c)) { const x = e.with(i, c), v = valeur(x); if (v > n) { e = x; n = v; monte = true } }
    }
    if (n > note) { mieux = e; note = n }
  }
  return mieux
}

const hasardDe = (graine: number) => () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export const estBoss = (niveau: number) => niveau % 5 === 0
export const viser = (niveau: number) => 94 + niveau * 3.2 + (estBoss(niveau) ? 7 : 0)

export interface Adversaire { nom: string; equipe: Combattant[]; force: number }
/** Toujours le même au même niveau : si tu perds, tu peux changer ton équipe et revenir. */
export function adversaire(niveau: number, sets: SetDeCartes[], combos: Combo[]): Adversaire {
  const h = hasardDe(niveau * 7919 + 13), cible = viser(niveau)
  let mieux: { nom: string; e: Combattant[]; ecart: number } | null = null
  for (let i = 0; i < 700; i++) {
    const s = sets[Math.floor(h() * sets.length)], pris = new Set<Carte>()
    while (pris.size < TAILLE) pris.add(s.cartes[Math.floor(h() * s.cartes.length)])
    const e = equiper([...pris], combos), ecart = Math.abs(puissance(e) - cible)
    if (!mieux || ecart < mieux.ecart) mieux = { nom: s.nom, e, ecart }
  }
  return { nom: mieux!.nom, equipe: mieux!.e, force: puissance(mieux!.e) }
}

// ——— le match ———

export interface Camp { main: Combattant[]; points: number; /** l'objet posé juste avant */ arme: number; /** les lieux déjà posés */ terrain: number }
export interface Match { moi: Camp; lui: Camp; manche: number; /** qui pose sa carte en premier */ premier: 'moi' | 'lui' }
export const nouveauMatch = (moi: Combattant[], lui: Combattant[]): Match => ({ moi: { main: moi, points: 0, arme: 0, terrain: 0 }, lui: { main: lui, points: 0, arme: 0, terrain: 0 }, manche: 0, premier: 'lui' })
export const forceIci = (x: Combattant, k: Camp) => x.force + k.arme + k.terrain

function poser(k: Camp, x: Combattant): Camp {
  return { ...k, main: k.main.filter((y) => y !== x), arme: x.c.genre === 'objet' ? BONUS_OBJET : 0, terrain: k.terrain + (x.c.genre === 'lieu' ? BONUS_LIEU : 0) }
}
/** Joue une manche. Égalité : personne ne marque. */
export function jouer(m: Match, moi: Combattant, lui: Combattant): { match: Match; a: number; b: number } {
  const a = forceIci(moi, m.moi), b = forceIci(lui, m.lui)
  return { a, b, match: { moi: { ...poser(m.moi, moi), points: m.moi.points + (a > b ? 1 : 0) }, lui: { ...poser(m.lui, lui), points: m.lui.points + (b > a ? 1 : 0) }, manche: m.manche + 1, premier: m.premier === 'moi' ? 'lui' : 'moi' } }
}
/** Ce que joue l'adversaire. S'il voit ta carte, il prend la plus petite qui la bat ; sinon il sacrifie la plus faible. */
export function choixAdverse(m: Match, maCarte: Combattant | null, hasard = Math.random): Combattant {
  const main = [...m.lui.main].sort((a, b) => a.force - b.force)
  if (maCarte) { const f = forceIci(maCarte, m.moi); return main.find((x) => forceIci(x, m.lui) > f) ?? main[0] }
  // il ouvre plutôt avec un lieu ou un objet, sinon une carte du milieu
  const appui = main.filter((x) => x.c.genre === 'lieu' || x.c.genre === 'objet')
  if (appui.length && main.length > 1 && hasard() < 0.6) return appui[0]
  return main[Math.floor(hasard() * main.length)]
}
export const vainqueur = (m: Match): 'moi' | 'lui' | 'nul' => (m.moi.points > m.lui.points ? 'moi' : m.moi.points < m.lui.points ? 'lui' : 'nul')
/** Payé une seule fois par niveau : pas besoin de rejouer dix fois le premier. */
export const recompense = (niveau: number) => Math.min(60, 12 + niveau * 2)
