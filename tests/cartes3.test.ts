/** La 3.3 : combos, combat, boosters à thème, sagas, nouveaux épisodes, revu. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { tirer, type Carte } from '../src/cartes/cartes'
import { combosDe, nomsDesCombos } from '../src/cartes/combos'
import { setsDe } from '../src/cartes/sets'
import { themesDe, typeDeCarte } from '../src/cartes/themes'
import { adversaire, choixAdverse, equiper, forceIci, jouer, meilleureEquipe, NIVEAU_MAX, nouveauMatch, puissance, vainqueur, viser } from '../src/combat'
import { nouveauxEpisodes } from '../src/donnees/avenir'
import { nouveauTitre, positionSerie, verifierTitre, type Titre } from '../src/modele'

const lignes = JSON.parse(readFileSync(new URL('../src/catalogues/donnees/cartes.json', import.meta.url), 'utf8')) as unknown[][]
const cartes = lignes.map((l, i) => ({ cle: l[0], numero: i + 1, genre: l[1], rarete: l[2], nom: l[3], univers: l[4], image: l[5], cadre: 'plein', large: false }) as Carte)
const de = (g: number) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const combos = combosDe(cartes), sets = setsDe(cartes)

describe('les combos', () => {
  it('ne parlent que de cartes qui existent, sans confusion', () => {
    const parNom = new Map<string, number>()
    for (const c of cartes) if (['perso', 'objet', 'lieu'].includes(c.genre)) parNom.set(c.nom, (parNom.get(c.nom) ?? 0) + 1)
    const faux = nomsDesCombos.flatMap((k) => k.cartes.filter((n) => parNom.get(n) !== 1).map((n) => `${k.nom}: ${n} ×${parNom.get(n) ?? 0}`))
    expect(faux).toEqual([])
    expect(combos.length).toBe(nomsDesCombos.length)
    expect(new Set(nomsDesCombos.map((k) => k.nom)).size).toBe(nomsDesCombos.length)
  })
  it('Negan et Lucille se renforcent', () => {
    const [n, l] = [cartes.find((c) => c.nom === 'Negan')!, cartes.find((c) => c.nom.startsWith('Lucille'))!], seul = equiper([n], combos)[0].force
    expect(equiper([n, l], combos)[0].force).toBeGreaterThan(seul + 8)
  })
})

describe('le combat', () => {
  it('donne des adversaires de plus en plus forts, toujours les mêmes', () => {
    const l = Array.from({ length: NIVEAU_MAX }, (_, i) => adversaire(i + 1, sets, combos))
    l.forEach((a, i) => { expect(new Set(a.equipe.map((x) => x.c.cle)).size).toBe(5); expect(Math.abs(a.force - viser(i + 1)), `niveau ${i + 1}`).toBeLessThan(14) })
    expect(adversaire(7, sets, combos).equipe.map((x) => x.c.cle)).toEqual(l[6].equipe.map((x) => x.c.cle))
    if (process.env.VOIR) console.log(l.map((a, i) => `${i + 1}:${a.nom} ${a.force}`).join(' | '))
  })
  it('compte les points, les objets et les lieux', () => {
    const objet = cartes.find((c) => c.genre === 'objet' && c.rarete === 1)!, fort = cartes.find((c) => c.genre === 'perso' && c.rarete === 6)!, lieu = cartes.find((c) => c.genre === 'lieu')!, faible = cartes.find((c) => c.genre === 'perso' && c.rarete === 1)!
    const moi = equiper([objet, fort, lieu], []), lui = equiper([lieu, faible, objet], [])
    const { match } = jouer(nouveauMatch(moi, lui), moi[0], lui[0])
    expect(match.lui.points).toBe(1); expect(match.moi.arme).toBe(6); expect(match.lui.terrain).toBe(3)
    expect(forceIci(moi[1], match.moi)).toBe(moi[1].force + 6)
    expect(match.premier).toBe('moi')
  })
  it('se gagne avec une équipe à la hauteur, et pas avec une trop faible', () => {
    const h = de(3)
    const partie = (niveau: number, equipe: Carte[]) => {
      let m = nouveauMatch(equiper(equipe, combos), adversaire(niveau, sets, combos).equipe)
      while (m.moi.main.length) {
        // un joueur normal : il prend la plus petite carte qui passe, sinon il sacrifie
        const ouvre = m.premier === 'lui' ? choixAdverse(m, null, h) : null, main = [...m.moi.main].sort((a, b) => a.force - b.force)
        const x = ouvre ? (main.find((c) => forceIci(c, m.moi) > forceIci(ouvre, m.lui)) ?? main[0]) : main[Math.floor(main.length / 2)]
        m = jouer(m, x, ouvre ?? choixAdverse(m, x, h)).match
      }
      return vainqueur(m)
    }
    // ce qu'on a après 3, 40 et 300 boosters
    const apres = (n: number) => meilleureEquipe([...new Set(Array.from({ length: n }, (_, i) => tirer(cartes, { hasard: h, sansLegendaire: i % 15 })).flat())], combos)
    const debut = apres(3), milieu = apres(40), fin = apres(300)
    if (process.env.VOIR) console.log([debut, milieu, fin].map((e) => puissance(equiper(e, combos))), [1, 5, 10, 15, 20, 25, 30, 35, 40].map((n) => `${n}: ${[debut, milieu, fin].map((e) => Array.from({ length: 40 }, () => partie(n, e)).filter((x) => x === 'moi').length).join('/')}`))
    const taux = (n: number, e: Carte[]) => Array.from({ length: 40 }, () => partie(n, e)).filter((x) => x === 'moi').length / 40
    expect(taux(1, debut)).toBeGreaterThan(0.5)
    expect(taux(40, debut)).toBeLessThan(0.1)
    expect(taux(40, fin)).toBeGreaterThan(0.2)
  }, 40_000)
  it('trouve vite une bonne équipe', () => {
    const t0 = performance.now(), e = meilleureEquipe(cartes, combos)
    expect(e.length).toBe(5); expect(new Set(e).size).toBe(5); expect(performance.now() - t0).toBeLessThan(3000)
    expect(puissance(equiper(e, combos))).toBeGreaterThanOrEqual(puissance(equiper([...cartes].sort((a, b) => b.rarete - a.rarete).slice(0, 5), combos)))
  })
})

describe('les boosters à thème', () => {
  it('ne donnent que des cartes du thème, six différentes', () => {
    const themes = themesDe(cartes), h = de(8)
    expect(themes.length).toBeGreaterThan(12)
    for (const t of themes) for (let i = 0; i < 30; i++) { const b = tirer(t.cartes, { hasard: h }); expect(new Set(b).size, t.nom).toBe(6); expect(b.every((c) => t.cartes.includes(c))).toBe(true) }
    expect(typeDeCarte(cartes.find((c) => c.nom === 'Negan')!)).toBe('serie'); expect(typeDeCarte(cartes.find((c) => c.nom === 'Po')!)).toBe('film'); expect(typeDeCarte(cartes.find((c) => c.nom === 'Kratos')!)).toBe('jeu'); expect(typeDeCarte(cartes.find((c) => c.nom === 'Zoro Roronoa')!)).toBe('anime')
    if (process.env.VOIR) console.log(themes.map((t) => `${t.nom} ${t.cartes.length}`).join(', '))
  })
})

describe('les nouveaux épisodes', () => {
  const serie = (c: Partial<Titre>) => nouveauTitre({ type: 'serie', titre: 'X', source_api: 'tvmaze', id_api: '1', statut: 'en_cours', saisons: [10, 8], saison: 2, progression: 5, ...c })
  const voir = (t: Titre, s: number, n: number, le = '2026-12-24', alertes = {}) => nouveauxEpisodes([t], { [t.id]: { prochain: null, dernier: { le, s, n, titre: 'Y' } } }, alertes, '2026-12-25').length
  it('annonce l’épisode qui suit, pas celui déjà vu ni un retard énorme', () => {
    const t = serie({})
    expect(voir(t, 2, 6)).toBe(1); expect(voir(t, 2, 5)).toBe(0); expect(voir(serie({ saison: 1, progression: 2 }), 2, 6)).toBe(0)
    expect(voir(t, 2, 6, '2026-10-01')).toBe(0); expect(voir(t, 2, 6, '2026-12-24', { [t.id]: '2-6' })).toBe(0); expect(voir(t, 2, 6, '2026-12-28')).toBe(0)
  })
  it('annonce une nouvelle saison d’une série finie', () => {
    expect(voir(serie({ statut: 'fini', fini_le: '2025-01-01T12:00:00.000Z' }), 3, 1)).toBe(1)
    expect(voir(serie({ statut: 'a_faire', saison: null, progression: null }), 3, 1)).toBe(0)
    expect(positionSerie(serie({ statut: 'fini' }))).toEqual([2, 8])
  })
})

it('« revu » passe par la sauvegarde sans se perdre', () => {
  const t = nouveauTitre({ type: 'film', titre: 'A', statut: 'fini', visions: [{ le: null, note: 9 }, { le: '2026-12-20T11:00:00.000Z', note: 8 }] })
  expect(verifierTitre(JSON.parse(JSON.stringify(t)))!.visions).toEqual(t.visions)
  expect(verifierTitre({ ...t, visions: 'n’importe quoi' })!.visions).toBeNull()
})

it('les sagas ne citent que des titres du catalogue', () => {
  const lire = (n: string) => JSON.parse(readFileSync(new URL(`../src/catalogues/donnees/${n}.json`, import.meta.url), 'utf8'))
  const ids = Object.fromEntries([['f', 'film'], ['s', 'serie'], ['j', 'jeu'], ['a', 'anime']].map(([k, n]) => [k, new Set((lire(n).lignes as unknown[][]).map((l) => String(l[0] || l[1])))]))
  const sagas = lire('sagas') as [string, [string, string | number, number?][]][]
  for (const [nom, l] of sagas) { for (const [k, id] of l) expect(ids[k].has(String(id)), `${nom} ${id}`).toBe(true); const h = l.flatMap((x) => x[2] ?? []); if (h.length) expect([...h].sort((a, b) => a - b), nom).toEqual(l.map((_, i) => i + 1)) }
})
