/** Tests de la logique pure (sans écran ni Internet). À lancer avec : npm test */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { pertinence } from '../src/catalogues/commun'
import { choisirPage, dateFrancaise, lirePage, paragrapheHistoire, raccourcir } from '../src/catalogues/wikipedia'
import { lireDistributionFilm, lireDistributionJeu, lireRolesEntreParentheses, nomDuPersonnage } from '../src/catalogues/distribution'
import { casiers, disposer, indexSous } from '../src/composants/disposition'
import { appliquer } from '../src/donnees/collection'
import { verifierObjet } from '../src/donnees/sauvegarde'
import { avancer, estAuBout, identifiant, nouveauTitre, presentation, verifierTitre, type Titre } from '../src/modele'
import { contenuDesEtageres, etageresDe, idEtagereDeStatut, rangsPourPoser, rangsPourPoserGroupe, regrouper, TRIS } from '../src/rangement'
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
  it("garde l'activité des deux appareils", () => {
    const vieux: Titre = { ...t('2026-12-01T10:00:00.000Z', 3), historique: [{ le: '2026-12-01T10:00:00.000Z', quoi: 'debut' }] }
    const recent: Titre = { ...t('2026-12-02T10:00:00.000Z', 9), historique: [{ le: '2026-12-02T10:00:00.000Z', quoi: 'fin' }] }
    expect(fusionner([vieux], [recent])[0]).toMatchObject({ note: 9, historique: [{ quoi: 'debut' }, { quoi: 'fin' }] })
  })
})

describe('étiquettes et phrases', () => {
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

describe('rangement des étagères', () => {
  const film = (titre: string, plus: Partial<Titre> = {}) => nouveauTitre({ type: 'film', titre, source_api: 's', id_api: titre, ...plus })
  it('range tout seul selon le statut, ou à la main sur une étagère créée', () => {
    const perso = { id: 'e1', sorte: 'etagere' as const, donnees: { type: 'film', nom: 'Coups de cœur', rang: 'a0V' }, modifie_le: '2026-12-01T00:00:00.000Z', supprime: false }
    const etageres = etageresDe('film', [perso])
    expect(etageres.map((e) => e.nom)).toEqual(['En cours', 'Coups de cœur', 'À voir', 'Vus', 'Abandonnés'])
    const c = contenuDesEtageres(etageres, [film('A'), film('B', { statut: 'fini' }), film('C', { statut: 'fini', etagere: 'e1' }), film('D', { etagere: 'disparue' })])
    expect(c.get('e1')!.map((t) => t.titre)).toEqual(['C'])
    expect(c.get(idEtagereDeStatut('film', 'fini'))!.map((t) => t.titre)).toEqual(['B'])
    expect(c.get(idEtagereDeStatut('film', 'a_faire'))!.map((t) => t.titre).sort()).toEqual(['A', 'D'])
  })
  it('accorde les étagères des séries', () => {
    expect(etageresDe('serie', []).map((e) => e.nom)).toEqual(['En cours', 'À voir', 'Finies', 'Abandonnées'])
    expect(etageresDe('manga', []).map((e) => e.nom)).toEqual(['En cours', 'À lire', 'Finis', 'Abandonnés'])
  })
  it('ne change que le livre posé quand les voisins ont déjà une place', () => {
    const voisins = [{ id: 'a', rang: 'a0' }, { id: 'b', rang: 'a1' }]
    const r = rangsPourPoser(voisins, 'x', 1)
    expect(r.size).toBe(1)
    expect(r.get('x')! > 'a0' && r.get('x')! < 'a1').toBe(true)
  })
  it("numérote tout le monde la première fois, et s'en sort avec deux places identiques", () => {
    const ordre = (r: Map<string, string>) => [...r].sort((a, b) => (a[1] < b[1] ? -1 : 1)).map(([id]) => id).join('')
    expect(ordre(rangsPourPoser([{ id: 'a', rang: null }, { id: 'b', rang: null }], 'x', 1))).toBe('axb')
    expect(ordre(rangsPourPoser([{ id: 'a', rang: 'a0' }, { id: 'b', rang: 'a0' }], 'x', 1))).toBe('axb')
  })
  it('trie par titre sans tenir compte de l’article', () => {
    expect([film('Whiplash'), film('Le Parrain'), film('Alien 10'), film('Alien 2')].sort(TRIS.titre.comparer).map((t) => t.titre)).toEqual(['Alien 2', 'Alien 10', 'Le Parrain', 'Whiplash'])
  })
  it('passe à la rangée du dessous quand la planche est pleine', () => {
    const livres = Array.from({ length: 5 }, (_, i) => ({ id: String(i), l: 40, h: 200, face: false }))
    const d = disposer(livres, 130)
    expect(d.places.map((p) => p.rang)).toEqual([0, 0, 0, 1, 1])
    expect(d.rangees).toBe(2)
    expect(indexSous(d.places, 5, 1)).toBe(3)
    expect(disposer(livres.slice(0, 2), 130, { index: 1, livre: livres[4] }).trou).toMatchObject({ rang: 0, x: 41.5 })
  })
  it('met deux petites étagères côte à côte, et une grande toute seule', () => {
    const c = casiers([300, 300, 800], 1000, 16, 2)
    expect(c.map((x) => x.ligne)).toEqual([0, 0, 1])
    expect(c[0].l + c[1].l + 16).toBe(1000)
    expect(c[1].x).toBe(c[0].l + 16)
    expect(c[2]).toEqual({ ligne: 1, x: 0, l: 1000 })
  })
})

describe('ce qui découle d’un changement', () => {
  const jour = (n: number) => `2026-12-${String(n).padStart(2, '0')}T20:00:00.000Z`
  const jeu = nouveauTitre({ type: 'jeu', titre: 'x' })
  it('retient les dates de début et de fin', () => {
    const commence = appliquer(jeu, { statut: 'en_cours' }, jour(1))
    expect(commence).toMatchObject({ commence_le: jour(1), fini_le: null })
    const fini = appliquer(commence, { statut: 'fini' }, jour(9))
    expect(fini).toMatchObject({ commence_le: jour(1), fini_le: jour(9) })
    expect(fini.historique.map((e) => e.quoi)).toEqual(['debut', 'fin'])
    expect(appliquer(fini, { fini_le: jour(5) }, jour(9)).historique.at(-1)).toEqual({ le: jour(5), quoi: 'fin' })
    expect(appliquer(fini, { statut: 'a_faire' }, jour(10))).toMatchObject({ commence_le: null, fini_le: null })
  })
  it('ne garde qu’une ligne de progression par jour, et la dernière note', () => {
    const serie = nouveauTitre({ type: 'serie', titre: 'x', statut: 'en_cours', saisons: [10], saison: 1, progression: 1 })
    const a = appliquer(appliquer(serie, { progression: 2 }, jour(3)), { progression: 3 }, '2026-12-03T21:00:00.000Z')
    expect(a.historique.map((e) => e.valeur)).toEqual(['Saison 1, ép. 3/10'])
    const n = appliquer(appliquer(serie, { note: 7 }, jour(3)), { note: 8 }, '2026-12-03T20:01:00.000Z')
    expect(n.historique).toEqual([{ le: '2026-12-03T20:01:00.000Z', quoi: 'note', valeur: '8' }])
  })
})

describe('reprise des titres de la première version', () => {
  it('oublie la fausse date de fin, garde la vraie', () => {
    const v1 = { type: 'film', titre: 'A', statut: 'fini', ajoute_le: '2026-12-24T22:00:00.000Z', modifie_le: '2026-12-24T22:00:00.000Z' }
    expect(verifierTitre({ ...v1, fini_le: '2026-12-24T22:00:00.000Z' })).toMatchObject({ fini_le: null, historique: [{ quoi: 'ajout' }] })
    expect(verifierTitre({ ...v1, fini_le: '2026-12-25T21:00:00.000Z' })).toMatchObject({ fini_le: '2026-12-25T21:00:00.000Z', historique: [{ quoi: 'ajout' }, { quoi: 'fin' }] })
    expect(verifierTitre({ ...v1, fini_le: '2026-12-24T22:00:00.000Z', historique: [] })).toMatchObject({ fini_le: '2026-12-24T22:00:00.000Z' })
  })
})

describe('acteurs et personnages', () => {
  it('lit la distribution d’un film', () => {
    const page = "== Distribution ==\n* [[Alice Martin]] {{Doublage|VF=Bob Durand}} : capitaine Zoé « Éclair » Petit\n* [[Jean Test (acteur)|Jean Test]] : M. Ping\n* Version originale : truc\n\n== Production ==\n* Paul Faux : pas un rôle"
    const liens = new Map<string, string>()
    expect(lireDistributionFilm(page, liens)).toMatchObject([{ acteur: 'Alice Martin', personnage: 'Zoé « Éclair » Petit', vf: 'Bob Durand' }, { acteur: 'Jean Test', personnage: 'M. Ping' }])
    expect(liens.get('Jean Test')).toBe('Jean Test (acteur)')
  })
  it('lit les voix d’un jeu, en anglais et en français', () => {
    expect(lireRolesEntreParentheses('The story follows Nora (voiced by Ann Smith) and her father Max (John Doe). It uses the Engine (PS5).').map((r) => [r.role.personnage, r.role.acteur, r.sur])).toEqual([['Nora', 'Ann Smith', true], ['Max', 'John Doe', false]])
    expect(lireDistributionJeu('=== Distribution ===\nHenry : Rich Exemple\nDelilah : Cissy Exemple\n')).toMatchObject([{ personnage: 'Henry', acteur: 'Rich Exemple' }, { personnage: 'Delilah' }])
    expect(lireDistributionJeu('== Doublage ==\n* Zelda (VO : Yu Exemple ; VF : Adèle Exemple)\n* Rhoam, roi du pays (VO : Hiro Exemple)\n')).toMatchObject([{ personnage: 'Zelda', acteur: 'Yu Exemple', vf: 'Adèle Exemple' }, { personnage: 'Rhoam', acteur: 'Hiro Exemple' }])
  })
  it('garde les initiales dans les noms', () => {
    expect(nomDuPersonnage('Peter B. Parker, le mentor')).toBe('Peter B. Parker')
  })
})

describe('étagères et profil venus de l’extérieur', () => {
  it('refuse ce qui n’est pas prévu', () => {
    const base = { id: 'x', modifie_le: '2026-12-01T00:00:00.000Z' }
    expect(verifierObjet({ ...base, sorte: 'virus', donnees: {} })).toBeNull()
    expect(verifierObjet({ ...base, sorte: 'profil', donnees: { pseudo: 'Guts', photo: 'javascript:alert(1)' } })?.donnees).toEqual({ pseudo: 'Guts' })
  })
})

describe('base de données', () => {
  // si ce test échoue : remets l'ancien fichier, et écris ton changement dans une nouvelle migration
  it('garde ses anciennes migrations intactes, sinon les collec\' déjà installées ne s\'ouvrent plus', () => {
    const empreinte = (f: string) => createHash('sha256').update(readFileSync(`src-tauri/migrations/${f}`, 'utf8').replaceAll('\r\n', '\n')).digest('hex').slice(0, 16)
    expect(empreinte('1_depart.sql')).toBe('f08e2370ea5d6410')
    expect(empreinte('2_etageres.sql')).toBe('ed23365bf9ed6822')
  })
})

describe('ranger plein de titres', () => {
  const f = (titre: string, plus = {}) => nouveauTitre({ type: 'film', titre, ...plus })
  it('pose un paquet dans l’ordre, entre deux voisins qui ne bougent pas', () => {
    const r = rangsPourPoserGroupe([{ id: 'a', rang: 'a0' }, { id: 'b', rang: 'a1' }], ['x', 'y', 'z'], 1)
    expect([...r.keys()]).toEqual(['x', 'y', 'z'])
    const v = [...r.values()]
    expect('a0' < v[0] && v[0] < v[1] && v[1] < v[2] && v[2] < 'a1').toBe(true)
  })
  it('met chaque titre à un seul endroit, quel que soit le regroupement', () => {
    const liste = Array.from({ length: 80 }, (_, i) => f(`${'ABCDEFGHIJ'[i % 10]} film ${i}`, { genres: i % 7 ? ['Drame', `G${i % 5}`] : [], note: i % 3 ? i % 11 : null, sortie: i % 9 ? `${1960 + i}-01-01` : null }))
    for (const par of ['statut', 'genre', 'note', 'decennie', 'lettre', 'plateforme'] as const) {
      const { etageres, contenu } = regrouper('film', liste, par)
      const poses = etageres.flatMap((e) => contenu.get(e.id)!.map((t) => t.id))
      expect(poses.length).toBe(80)
      expect(new Set(poses).size).toBe(80)
      expect(new Set(etageres.map((e) => e.id)).size).toBe(etageres.length)
    }
  })
})
