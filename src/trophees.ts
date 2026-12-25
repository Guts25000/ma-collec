/** Les trophées : chacun a trois paliers, bronze, argent et or. Tout se calcule à partir de ta collec' et de tes cartes. */
import { BookOpen, Clapperboard, Crown, Flame, Gamepad2, Gem, Hourglass, Layers, Library, PackageOpen, PenLine, Repeat2, Sparkles, Star, Store, Swords, Tv, Trophy, Zap, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAlbum, useCartes, useCompteurs } from './cartes/album'
import { combosDe } from './cartes/combos'
import { setsDe } from './cartes/sets'
import { useCollection, useProfil } from './donnees/collection'
import type { Titre, TypeOeuvre } from './modele'
import { chercheurDeVolets, sagas, type Saga } from './sagas'

export const METAUX = ['Bronze', 'Argent', 'Or'] as const
export interface Trophee { cle: string; nom: string; Icone: LucideIcon; /** « 34 films vus » */ quoi: (n: number) => string; paliers: [number, number, number]; valeur: number; /** 0 = rien, 1 = bronze… */ niveau: number }

interface Chiffres { titres: Titre[]; cartes: number; mythiques: number; legendaires: number; ultimes: number; combos: number; ouverts: number; record: number; combat: number; vitrine: number; sagas: number }
const s = (n: number) => (n > 1 ? 's' : '')

export function calculer(c: Chiffres): Trophee[] {
  const finis = (t: TypeOeuvre) => c.titres.filter((x) => x.type === t && x.statut === 'fini').length
  const episodes = c.titres.reduce((n, t) => n + (t.type === 'anime' ? (t.statut === 'fini' ? (t.total ?? t.progression ?? 0) : (t.progression ?? 0)) : t.type === 'serie' ? (t.statut === 'fini' ? (t.saisons?.reduce((a, b) => a + b, 0) ?? t.progression ?? 0) : t.statut === 'a_faire' ? 0 : (t.saisons ?? []).slice(0, (t.saison ?? 1) - 1).reduce((a, b) => a + b, 0) + (t.progression ?? 0)) : 0), 0)
  const l: [string, string, LucideIcon, (n: number) => string, [number, number, number], number][] = [
    ['films', 'Cinéphile', Clapperboard, (n) => `${n} film${s(n)} vu${s(n)}`, [10, 50, 150], finis('film')],
    ['series', 'Marathonien', Tv, (n) => `${n} série${s(n)} finie${s(n)}`, [5, 20, 50], finis('serie')],
    ['jeux', 'Au bout du jeu', Gamepad2, (n) => `${n} jeu${n > 1 ? 'x' : ''} fini${s(n)}`, [5, 25, 75], finis('jeu')],
    ['japon', 'Otaku', Sparkles, (n) => `${n} manga${s(n)} et animé${s(n)} finis`, [5, 20, 60], finis('anime') + finis('manga')],
    ['episodes', 'Encore un dernier', Flame, (n) => `${n} épisode${s(n)} vu${s(n)}`, [100, 500, 2000], episodes],
    ['heures', 'Sans sommeil', Hourglass, (n) => `${n} h de jeu`, [50, 300, 1000], c.titres.reduce((n, t) => n + (t.type === 'jeu' ? (t.progression ?? 0) : 0), 0)],
    ['collec', 'Bibliothécaire', Library, (n) => `${n} titre${s(n)} sur tes étagères`, [50, 200, 600], c.titres.length],
    ['notes', 'Le critique', Star, (n) => `${n} note${s(n)}`, [10, 50, 200], c.titres.filter((t) => t.note !== null).length],
    ['avis', 'Belle plume', PenLine, (n) => `${n} avis écrit${s(n)}`, [3, 15, 50], c.titres.filter((t) => t.avis).length],
    ['revus', 'On remet ça', Repeat2, (n) => `${n} titre${s(n)} revu${s(n)} ou refait${s(n)}`, [1, 5, 20], c.titres.filter((t) => t.visions).length],
    ['sagas', 'Dans l’ordre', Layers, (n) => `${n} saga${s(n)} terminée${s(n)}`, [1, 5, 15], c.sagas],
    ['cartes', 'Collectionneur', PackageOpen, (n) => `${n} carte${s(n)} différente${s(n)}`, [100, 500, 1500], c.cartes],
    ['legendaires', 'Doré à l’or fin', Zap, (n) => `${n} légendaire${s(n)}`, [5, 40, 150], c.legendaires],
    ['mythiques', 'Mythique', Gem, (n) => `${n} mythique${s(n)}`, [1, 10, 34], c.mythiques],
    ['sets', 'Set et match', Crown, (n) => `${n} carte${s(n)} ultime${s(n)}`, [1, 10, 50], c.ultimes],
    ['combos', 'Faits pour s’entendre', Sparkles, (n) => `${n} combo${s(n)} réuni${s(n)}`, [5, 40, 120], c.combos],
    ['combat', 'Champion', Swords, (n) => `${n} combat${s(n)} gagné${s(n)}`, [5, 20, 40], c.combat],
    ['record', 'Œil de lynx', Trophy, (n) => `${n} d’affilée à Plus ou moins`, [5, 15, 30], c.record],
    ['boosters', 'Accro aux boosters', PackageOpen, (n) => `${n} booster${s(n)} ouvert${s(n)}`, [20, 200, 1000], c.ouverts],
    ['vitrine', 'Belle vitrine', Store, (n) => `${n} carte${s(n)} en vitrine`, [1, 4, 7], c.vitrine],
  ]
  return l.map(([cle, nom, Icone, quoi, paliers, valeur]) => ({ cle, nom, Icone: cle === 'boosters' ? PackageOpen : cle === 'japon' ? BookOpen : Icone, quoi, paliers, valeur, niveau: paliers.filter((p) => valeur >= p).length }))
}

export function useTrophees(): Trophee[] | null {
  const titres = useCollection(), album = useAlbum(), cartes = useCartes(), compteurs = useCompteurs(), { vitrine } = useProfil()
  const [listeSagas, setSagas] = useState<Saga[] | null>(null)
  // les sagas demandent les catalogues : on attend que l'écran soit tranquille
  useEffect(() => { let la = true; const m = setTimeout(() => void sagas().then((l) => { if (la) setSagas(l) }, () => { if (la) setSagas([]) }), 1200); return () => { la = false; clearTimeout(m) } }, [])
  return useMemo(() => {
    if (!cartes || !listeSagas) return null
    const trouver = chercheurDeVolets(titres), a = cartes.filter((c) => album.has(c.cle))
    return calculer({
      titres, ...compteurs, cartes: a.length, vitrine: vitrine.filter((c) => album.has(c)).length,
      legendaires: a.filter((c) => c.rarete === 5).length, mythiques: a.filter((c) => c.rarete === 6).length, ultimes: setsDe(cartes).filter((x) => album.has(x.ultime.cle)).length,
      combos: combosDe(cartes).filter((k) => k.cartes.every((c) => album.has(c.cle))).length,
      sagas: listeSagas.filter((x) => x.volets.every((v) => trouver(v.f)?.statut === 'fini')).length,
    })
  }, [titres, album, cartes, compteurs, vitrine, listeSagas])
}
