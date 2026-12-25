/** Tests de la logique pure (sans écran ni Internet). À lancer avec : npm test */
import { describe, expect, it } from 'vitest'
import { pertinence } from '../src/catalogues/commun'
import { choisirPage, dateFrancaise, lirePage, paragrapheHistoire, raccourcir } from '../src/catalogues/wikipedia'
import { avancer, cote, estAuBout, identifiant, nouveauTitre, presentation, verifierTitre } from '../src/modele'
import { fusionner } from '../src/synchro/fusion'

const serie = (plus = {}) => nouveauTitre({ type: 'serie', titre: 'Test', saisons: [6, 13], saison: 1, progression: 0, ...plus })

describe('identifiant', () => {
  it('donne le même identifiant pour le même titre sur deux appareils', () => {
    expect(identifiant('jeu', 'steam', '292030')).toBe(identifiant('jeu', 'steam', '292030'))
    expect(identifiant('jeu', 'steam', '292030')).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
  })
  it('ne confond pas des titres différents', () => {
    const tous = new Set(Array.from({ length: 50_000 }, (_, i) => identifiant('film', 'tmdb', String(i))))
    expect(tous.size).toBe(50_000)
    expect(identifiant('manga', 'anilist', '1')).not.toBe(identifiant('anime', 'anilist', '1'))
  })
})

describe('progression', () => {
  it("passe à l'épisode puis à la saison suivante", () => {
    expect(avancer(serie({ progression: 5 }))).toEqual({ saison: 1, progression: 6 })
    expect(avancer(serie({ progression: 6 }))).toEqual({ saison: 2, progression: 1 })
    expect(avancer(serie({ saison: 2, progression: 13 }))).toEqual({})
  })
  it('sait quand on est au bout', () => {
    expect(estAuBout(serie({ saison: 1, progression: 6 }))).toBe(false)
    expect(estAuBout(serie({ saison: 2, progression: 13 }))).toBe(true)
    expect(estAuBout(nouveauTitre({ type: 'jeu', titre: 'x', progression: 300, total: 10 }))).toBe(false)
  })
})

describe('fusion (synchro)', () => {
  const t = (modifie_le: string, note: number) => ({ ...nouveauTitre({ type: 'film', titre: 'A', source_api: 's', id_api: '1' }), modifie_le, note })
  it('garde la modification la plus récente', () => {
    const vieux = t('2026-12-01T10:00:00.000Z', 3), recent = t('2026-12-01T10:00:00.001Z', 9)
    expect(fusionner([vieux], [recent])).toEqual([recent])
    expect(fusionner([recent], [vieux])).toEqual([])
    expect(fusionner([recent], [recent])).toEqual([])
    expect(fusionner([], [vieux])).toEqual([vieux])
  })
})

describe('étiquettes et phrases', () => {
  it('fabrique la cote sans l’article', () => {
    expect(cote('The Witcher 3')).toBe('WIT')
    expect(cote("L'Attaque des Titans")).toBe('ATT')
    expect(cote('Édith')).toBe('EDI')
    expect(cote('進撃の巨人')).toBe('進撃の')
    expect(cote('1917')).toBe('191')
  })
  it('présente un titre en français', () => {
    const p = (x: Parameters<typeof nouveauTitre>[0]) => presentation(nouveauTitre(x)).replace(/\u00a0/g, ' ')
    expect(p({ type: 'film', titre: 'x', auteur: 'Christopher Nolan', date_sortie: '2014-11-05', duree: 169 })).toBe('Film de Christopher Nolan, sorti en 2014. 2 h 49.')
    expect(p({ type: 'serie', titre: 'x', date_sortie: '2019', saisons: [5] })).toBe('Série, sortie en 2019. 1 saison, 5 épisodes.')
    expect(p({ type: 'manga', titre: 'x' })).toBe('Manga.')
  })
})

describe('lecture de Wikipédia', () => {
  it('choisit le paragraphe qui raconte l’histoire', () => {
    const intro = `Le film est un film de science-fiction américain réalisé par quelqu'un et sorti en 2014.\nLa série raconte l'histoire d'un petit groupe de survivants mené par Rick, dans un monde détruit.`
    expect(paragrapheHistoire(intro)).toMatch(/^La série raconte/)
  })
  it('lit la fiche technique, avec la date de sortie en France', () => {
    const page = `Un film de science-fiction américain réalisé par quelqu'un et sorti il y a longtemps déjà.\n\n\n== Fiche technique ==\nRéalisation : Christopher Nolan\nDurée : 2 h 49\nGenre : science-fiction et drame\nDates de sortie :\nÉtats-Unis : 26 octobre 2014\nFrance, Belgique : 5 novembre 2014\n`
    expect(lirePage(page)).toMatchObject({ auteur: 'Christopher Nolan', duree: 169, genres: ['Science-fiction', 'Drame'], date_sortie: '2014-11-05' })
  })
  it('lit les dates françaises', () => {
    expect(dateFrancaise('France : 1er août 2015')).toBe('2015-08-01')
    expect(dateFrancaise('bientôt')).toBeNull()
  })
  it('coupe à la fin d’une phrase', () => {
    expect(raccourcir('Une phrase assez longue ici. Et une autre qui dépasse largement.', 40)).toBe('Une phrase assez longue ici.')
  })
  it('refuse une page qui n’est pas exactement la bonne', () => {
    const pages = [
      { title: 'Fear the Walking Dead', description: 'série télévisée américaine', index: 1 },
      { title: 'The Walking Dead (série télévisée)', description: "série télévisée d'horreur américaine", index: 2 },
    ]
    expect(choisirPage('serie', ['The Walking Dead'], pages)?.title).toBe('The Walking Dead (série télévisée)')
    expect(choisirPage('serie', ['Dark'], pages)).toBeNull()
  })
})

describe('recherche et sécurité', () => {
  it('met le bon titre en premier', () => {
    expect(pertinence({ titre: 'Dune' }, 'dune')).toBeGreaterThan(pertinence({ titre: 'Dune, deuxième partie' }, 'dune'))
    expect(pertinence({ titre: 'Not Dead Yet' }, 'dune')).toBe(0)
  })
  it('nettoie un titre venu de l’extérieur', () => {
    const t = verifierTitre({ type: 'film', titre: 'A', note: 99, lien: 'javascript:alert(1)', affiche: 'javascript:alert(1)', genres: ['ok', 3], couleurs: ['#123456', 'red;}'], statut: 'pirate', inconnu: 1 })!
    expect(t).toMatchObject({ note: null, lien: null, affiche: null, genres: ['ok'], couleurs: ['#123456'], statut: 'a_faire' })
    expect('inconnu' in t).toBe(false)
    expect(verifierTitre({ type: 'livre', titre: 'A' })).toBeNull()
    expect(verifierTitre(null)).toBeNull()
  })
})
