/** La 3.1 : récompenses, sets, idées, mini-jeu, import Steam. */
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Carte } from '../src/cartes/cartes'
import { defisDuJour, gagnees, poidsAvec } from '../src/cartes/album'
import { tirer } from '../src/cartes/cartes'
import { setsDe } from '../src/cartes/sets'
import type { Catalogue, Fiche } from '../src/catalogues/catalogue'
import { ideesPourToi } from '../src/catalogues/idees'
import { cleValide, enTitre, jeuxPossedes, statutPropose, trouverProfil } from '../src/catalogues/importSteam'
import { nouvelleManche } from '../src/jeu'
import { nouveauTitre, simplifier, TYPES, type Titre, type TypeOeuvre } from '../src/modele'

const lire = (n: string) => JSON.parse(readFileSync(new URL(`../src/catalogues/donnees/${n}.json`, import.meta.url), 'utf8'))
const cartes = (lire('cartes') as unknown[][]).map((l, i) => ({ cle: l[0], numero: i + 1, genre: l[1], rarete: l[2], nom: l[3], univers: l[4], image: l[5], cadre: 'plein', large: false }) as Carte)
const catalogueDe = (type: TypeOeuvre): Catalogue => {
  const { genres, lignes } = lire(type) as { genres: string[]; lignes: [string | number, string, number, string | 0, number[], number, (string | 0)?][] }
  return { genres, fiches: lignes.map(([id, titre, annee, image, g, note, autre]): Fiche => ({ cle: `${type}:${id || titre}`, type, source: type, id: String(id || titre), titre, autre: autre || null, annee, image: image ? 'https://x/y.jpg' : null, genres: g, note, page: null, noms: simplifier(titre) })) }
}
const catalogues = Object.fromEntries(TYPES.map((t) => [t, catalogueDe(t)])) as Record<TypeOeuvre, Catalogue>
const titre = (type: TypeOeuvre, nom: string, note: number | null, plus: Partial<Titre> = {}) => nouveauTitre({ type, titre: nom, statut: 'fini', note, fini_le: null, ...plus })
const de = (graine: number) => () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

describe('les récompenses', () => {
  const fin = (le: string) => ({ fini_le: le, historique: [{ quoi: 'fin', le }] }) as Partial<Titre>
  it('un titre fini donne un booster, une seule fois', () => {
    const t = titre('film', 'A', null, fin('2026-12-27T20:00:00.000Z'))
    expect(gagnees([t]).finis).toBe(1)
    expect(gagnees([{ ...t, historique: [...t.historique, ...t.historique] }]).finis).toBe(1)
    expect(gagnees([{ ...t, supprime: true }]).finis).toBe(0)
    expect(gagnees([{ ...t, statut: 'en_cours' }]).finis).toBe(0)
  })
  it('rien pour ce qui était fini avant, ni pour un titre coché sans date', () => {
    expect(gagnees([titre('film', 'A', null, fin('2026-10-01T20:00:00.000Z')), titre('film', 'B', null)]).finis).toBe(0)
  })
  it('un doré tous les dix titres notés', () => {
    const l = Array.from({ length: 23 }, (_, i) => titre('jeu', `J${i}`, 7))
    expect(gagnees(l)).toMatchObject({ notes: 23, dores: 2 })
  })
})

describe('les sets', () => {
  const sets = setsDe(cartes)
  it('rassemble les univers connus, sans mélanger', () => {
    expect(sets.length).toBeGreaterThan(80)
    expect(sets[0].nom).toBe('The Walking Dead')
    for (const s of sets) {
      expect(s.cartes.length, s.nom).toBeGreaterThanOrEqual(5)
      expect(new Set(s.cartes.map((c) => c.cle)).size).toBe(s.cartes.length)
      expect(s.ultime).toMatchObject({ rarete: 7, cle: `set:${s.cle}` })
    }
    const toutes = sets.flatMap((s) => s.cartes.map((c) => c.cle))
    expect(new Set(toutes).size).toBe(toutes.length)
  })
})

describe('ça devrait te plaire', () => {
  const gouts = [titre('serie', 'The Walking Dead', 10), titre('serie', 'Breaking Bad', 9), titre('anime', 'Naruto', 9), titre('anime', 'Death Note', 8), titre('film', 'Inception', 9), titre('film', 'Interstellar', 9), titre('jeu', 'The Last of Us Part I', 9), titre('film', 'Titanic', 2)]
  it('propose des titres connus, jamais ceux que tu as, toujours avec une raison', () => {
    const l = ideesPourToi(gouts, catalogues, new Set(), 'x', 24)
    expect(l.length).toBe(24)
    const noms = new Set(gouts.map((t) => `${t.type}|${simplifier(t.titre)}`))
    for (const x of l) { expect(noms.has(`${x.f.type}|${simplifier(x.f.titre)}`), x.f.titre).toBe(false); expect(x.raison).toMatch(/aimé|saga/); expect(x.raison).not.toMatch(/Titanic/) }
    expect(new Set(l.map((x) => x.f.type)).size).toBeGreaterThanOrEqual(3)
    if (process.env.VOIR) console.log(l.map((x) => `${x.score.toFixed(2)} ${x.f.type} ${x.f.titre} — ${x.raison} [${x.genres}]`).join('\n'))
  })
  it('respecte « pas pour moi » et se tait sans goûts', () => {
    const [premier] = ideesPourToi(gouts, catalogues, new Set(), 'x', 5)
    expect(ideesPourToi(gouts, catalogues, new Set([premier.f.cle]), 'x', 24).some((x) => x.f.cle === premier.f.cle)).toBe(false)
    expect(ideesPourToi([], catalogues, new Set(), 'x', 24)).toEqual([])
  })
  it('reste rapide avec une grosse collec’', () => {
    const grosse = TYPES.flatMap((t) => catalogues[t].fiches.slice(0, 120).map((f, i) => titre(t, f.titre, 4 + (i % 7))))
    const t0 = performance.now()
    ideesPourToi(grosse, catalogues, new Set(), 'x', 40)
    if (process.env.VOIR) console.log('ms', performance.now() - t0)
    expect(performance.now() - t0).toBeLessThan(2500)
  })
})

describe('plus ou moins', () => {
  const jeu = Object.fromEntries(TYPES.map((t) => [t, catalogues[t].fiches.filter((f) => f.image && f.annee)])) as Record<TypeOeuvre, Fiche[]>
  it('pose toujours une question juste, de plus en plus serrée', () => {
    const hasard = de(5)
    for (const type of [null, ...TYPES]) for (const serie of [0, 5, 20, 60]) for (let i = 0; i < 60; i++) {
      const m = nouvelleManche(jeu, type, serie, [], hasard), [a, b] = m.fiches
      const [x, y] = m.valeurs.map((v) => parseInt(v))
      expect(a.cle).not.toBe(b.cle); expect(x).not.toBe(y)
      const premier = m.question.includes('premier') ? x < y : x > y
      expect(m.bonne).toBe(premier ? 0 : 1)
      if (m.question.includes('noté')) expect(a.type).toBe(b.type)
      if (type) expect(a.type).toBe(type)
    }
  })
})

describe('import Steam', () => {
  afterEach(() => vi.unstubAllGlobals())
  const CLE = '0123456789ABCDEF0123456789abcdef', ID = '76561197960435530'
  const repondre = (suite: Record<string, unknown>) => {
    const demandes: { url: string; cle: string | undefined }[] = []
    vi.stubGlobal('fetch', async (u: string, o?: { headers?: Record<string, string> }) => {
      const url = decodeURIComponent(u.replace('/relais?url=', ''))
      demandes.push({ url, cle: o?.headers?.['x-webapi-key'] })
      const cle = Object.keys(suite).find((k) => url.includes(k))
      return new Response(JSON.stringify(cle ? suite[cle] : {}), { status: cle ? 200 : 401 })
    })
    return demandes
  }
  it('comprend l’adresse, le pseudo et le numéro', async () => {
    const d = repondre({ ResolveVanityURL: { response: { steamid: ID } } })
    expect(await trouverProfil(`https://steamcommunity.com/profiles/${ID}/`, CLE)).toBe(ID)
    expect(await trouverProfil(ID, CLE)).toBe(ID)
    expect(d.length).toBe(0)
    expect(await trouverProfil('https://steamcommunity.com/id/gaben/', CLE)).toBe(ID)
    expect(d[0].url).toContain('vanityurl=gaben')
    await expect(trouverProfil('pas un profil !', CLE)).rejects.toThrow(/reconnais/)
    expect(cleValide(CLE)).toBe(true); expect(cleValide('abc')).toBe(false)
  })
  it('garde les vrais jeux, avec les heures, sans jamais mettre la clé dans l’adresse', async () => {
    const d = repondre({
      GetOwnedGames: { response: { games: [{ appid: 620, name: 'Portal 2™', playtime_forever: 1234 }, { appid: 1, name: 'Un logiciel', playtime_forever: 50 }, { appid: 730, name: 'CS2', playtime_forever: 60000, playtime_2weeks: 90 }, { appid: 9, name: 'Jamais lancé', playtime_forever: 0 }] } },
      GetItems: { response: { store_items: [{ appid: 620, success: 1, type: 0, name: 'Portal 2', release: { steam_release_date: 1303171200 }, assets: { asset_url_format: 'steam/apps/620/${FILENAME}?t=1', library_capsule: 'a.jpg' } }, { appid: 1, success: 1, type: 6 }, { appid: 730, success: 1, type: 0 }] } },
    })
    const l = await jeuxPossedes(CLE, ID)
    expect(l.map((j) => [j.titre, j.heures, statutPropose(j)])).toEqual([['CS2', 1000, 'en_cours'], ['Portal 2', 21, 'fini'], ['Jamais lancé', 0, 'a_faire']])
    expect(l[1]).toMatchObject({ date: '2011-04-19', affiche: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/a.jpg?t=1' })
    for (const x of d) expect(x.url).not.toContain(CLE)
    expect(d[0].cle).toBe(CLE); expect(d.find((x) => x.url.includes('GetItems'))!.cle).toBeUndefined()
    expect(enTitre(l[1], 'fini')).toMatchObject({ progression: 21, fini_le: null, source_api: 'steam', id_api: '620' })
  })
  it('explique une clé refusée et un profil privé', async () => {
    repondre({})
    await expect(jeuxPossedes(CLE, ID)).rejects.toThrow(/refuse cette clé/)
    repondre({ GetOwnedGames: { response: {} } })
    await expect(jeuxPossedes(CLE, ID)).rejects.toThrow(/Détails des jeux/)
  })
})

describe('la 3.2', () => {
  it('une carte recherchée sort bien plus souvent, sans changer les raretés', () => {
    const cible = cartes.find((c) => c.rarete === 5 && c.genre === 'perso')!, combien = (voulues: Set<string>) => {
      const hasard = de(9); let vues = 0, legendaires = 0
      for (let i = 0; i < 5000; i++) for (const c of tirer(cartes, { hasard, poids: poidsAvec(() => 1, voulues) })) { if (c.cle === cible.cle) vues++; if (c.rarete === 5) legendaires++ }
      return { vues, legendaires }
    }
    if (process.env.VOIR) console.log(combien(new Set()), combien(new Set([cible.cle])))
    const sans = combien(new Set()), avec = combien(new Set([cible.cle]))
    expect(avec.vues).toBeGreaterThan(20)
    expect(sans.vues).toBeLessThan(8)
    expect(Math.abs(avec.legendaires / sans.legendaires - 1)).toBeLessThan(0.12)
  }, 30_000)
  it('les défis se comptent sur la journée, un ajout ne suffit pas', () => {
    const le = new Date().toISOString(), avec = (quoi: 'ajout' | 'note', quand = le) => [{ ...titre('film', 'A', 8), historique: [{ quoi, le: quand }] }]
    expect(defisDuJour(null, avec('ajout')).map((d) => d.fait)).toEqual([0, 0, 0])
    expect(defisDuJour(null, avec('note'))[0].fait).toBe(1)
    expect(defisDuJour(null, avec('note', '2026-01-01T10:00:00.000Z'))[0].fait).toBe(0)
  })
})
