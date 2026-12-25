/** Le tirage des boosters et leur minuterie. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { apresOuverture, ATTENTE, prets, RESERVE } from '../src/cartes/album'
import { PATIENCE, poidsSelon, tirer, type Carte, type Genre, type Rarete } from '../src/cartes/cartes'

const lignes = JSON.parse(readFileSync('src/catalogues/donnees/cartes.json', 'utf8')) as [string, Genre, Rarete, string, string, string][]
const cartes = lignes.map(([cle, genre, rarete, nom, univers, image], i): Carte => ({ cle, genre, rarete, nom, univers, image, numero: i + 1, cadre: 'plein', large: false }))
/** un hasard qu'on peut rejouer */
const de = (graine: number) => () => { graine = (graine * 1664525 + 1013904223) % 4294967296; return graine / 4294967296 }

describe('les cartes', () => {
  it('ont chacune leur clé, un nom, une image et une rareté', () => {
    expect(new Set(cartes.map((c) => c.cle)).size).toBe(cartes.length)
    expect(cartes.every((c) => c.nom && c.univers && c.image && c.rarete >= 1 && c.rarete <= 6)).toBe(true)
    for (const g of ['film', 'serie', 'jeu', 'manga', 'anime', 'perso', 'objet', 'lieu']) expect(cartes.filter((c) => c.genre === g).length, g).toBeGreaterThan(50)
  })
})

describe('un booster', () => {
  it('contient 6 cartes différentes, de la plus simple à la plus belle, avec au moins une rare', () => {
    const hasard = de(1)
    for (let i = 0; i < 400; i++) {
      const b = tirer(cartes, { hasard })
      expect(new Set(b.map((c) => c.cle)).size).toBe(6)
      expect(b.map((c) => c.rarete)).toEqual(b.map((c) => c.rarete).sort((x, y) => x - y))
      expect(b[5].rarete).toBeGreaterThanOrEqual(3)
    }
  })
  it('donne une légendaire de temps en temps, une mythique rarement, et de tout', () => {
    const hasard = de(2), vues = Array.from({ length: 4000 }, () => tirer(cartes, { hasard })).flat()
    const part = (r: number) => vues.filter((c) => c.rarete === r).length / 4000
    expect(part(5)).toBeGreaterThan(0.07); expect(part(5)).toBeLessThan(0.13)
    expect(part(6)).toBeGreaterThan(0.007); expect(part(6)).toBeLessThan(0.022)
    for (const g of ['film', 'serie', 'jeu', 'manga', 'anime', 'perso', 'objet', 'lieu']) expect(vues.filter((c) => c.genre === g).length / vues.length, g).toBeGreaterThan(0.05)
  })
  it('garantit une légendaire quand on a trop attendu, et une épique dans le doré', () => {
    const hasard = de(3)
    for (let i = 0; i < 200; i++) {
      expect(tirer(cartes, { hasard, sansLegendaire: PATIENCE - 1 })[5].rarete).toBeGreaterThanOrEqual(5)
      expect(tirer(cartes, { hasard, dore: true })[5].rarete).toBeGreaterThanOrEqual(4)
    }
  })
  it('sort plus souvent les univers de ta collec’', () => {
    const p = poidsSelon([{ titre: 'The Walking Dead', titre_original: null }]), hasard = de(4)
    const n = (poids?: (c: Carte) => number) => Array.from({ length: 1500 }, () => tirer(cartes, { hasard, poids })).flat().filter((c) => c.univers === 'The Walking Dead').length
    expect(n(p)).toBeGreaterThan(n() * 2)
  })
})

describe('la minuterie', () => {
  const t0 = 1_800_000_000_000
  it('en donne un toutes les 3 minutes, jusqu’à la réserve pleine', () => {
    expect(prets(t0, t0 + ATTENTE - 1).n).toBe(0)
    expect(prets(t0, t0 + ATTENTE).n).toBe(1)
    expect(prets(t0, t0 + ATTENTE * 2.5)).toMatchObject({ n: 2, reste: ATTENTE / 2, plein: false })
    expect(prets(t0, t0 + ATTENTE * 500)).toMatchObject({ n: RESERVE, plein: true, reste: 0 })
    expect(prets(t0, t0 - 60_000).n).toBe(0) // l'horloge a reculé
  })
  it('ouvrir en enlève un seul, sans perdre le temps déjà attendu', () => {
    const m = t0 + ATTENTE * 2.5
    expect(prets(apresOuverture(t0, m), m)).toMatchObject({ n: 1, reste: ATTENTE / 2 })
    const tard = t0 + ATTENTE * 500
    expect(prets(apresOuverture(t0, tard), tard).n).toBe(RESERVE - 1)
  })
})
