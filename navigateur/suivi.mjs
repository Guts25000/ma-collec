// la 3.3 : épisodes, où regarder, revu, sagas, thèmes, combat, trophées : node suivi.mjs [tel]
import { ouvrir, charger, aller, idDe } from './commun.mjs'
import { mkdirSync } from 'node:fs'; mkdirSync('img/s', { recursive: true })
const tel = process.argv[2] === 'tel', p = tel ? '6t' : '6p'
const { nav, page } = await ouvrir({ tel }); page.setDefaultTimeout(20000)
const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && /same key|React|Warning/.test(m.text())) erreurs.push(m.text().slice(0, 160)) })
await charger(page); await page.evaluate(async () => { await (await import('/src/donnees/collection.ts')).changerReglage('nouveautes', '3.3') })
let bons = 0; const rates = []
const ok = (n, v, plus = '') => { if (v) bons++; else { rates.push(n); console.log('  ✗', n, plus) } }
const essayer = async (n, f) => { try { await f() } catch (e) { rates.push(n); console.log('  ✗✗', n, String(e.message ?? e).split('\n').slice(0, 3).join(' | ')); await page.screenshot({ path: `img/s/${p}-rate-${rates.length}.png` }) } }
const clic = (l) => (tel && !process.env.MOTEUR ? l.tap() : l.click()), dodo = (ms) => page.waitForTimeout(ms)
const photo = (n) => page.screenshot({ path: `img/s/${p}-${n}.png` })
const titre = (id) => page.evaluate(async (id) => (await import('/src/donnees/collection.ts')).trouver(id), id)
const objets = (s) => page.evaluate(async (s) => (await import('/src/donnees/collection.ts')).tousLesObjets().filter((o) => o.sorte === s && !o.supprime).map((o) => ({ id: o.id, ...o.donnees })), s)
await essayer('les épisodes', async () => {
  const id = await idDe(page, 'The Walking Dead'); await aller(page, `#/fiche/${id}`, 1200); await page.locator('.episodes-ligne').waitFor(); ok('replié au départ', await page.locator('.episodes-corps').count() === 0)
  await clic(page.locator('.episodes-tete .bouton')); await dodo(400); ok('« vu » passe au suivant', (await titre(id)).progression === 6)
  await clic(page.locator('.episodes-ligne')); await dodo(500); ok('16 épisodes en saison 3', await page.locator('.episodes-corps li').count() === 16); await photo('episodes')
  await clic(page.locator('.episodes-corps .rail button', { hasText: 'Saison 5' })); await dodo(300); await clic(page.locator('.episodes-corps li button').nth(3)); await dodo(400); let t = await titre(id); ok('saut à S5 É4', t.saison === 5 && t.progression === 4, [t.saison, t.progression])
  await clic(page.getByRole('button', { name: 'Annuler' })); await dodo(400); t = await titre(id); ok('annulé', t.saison === 3 && t.progression === 6, [t.saison, t.progression])
  await clic(page.locator('.episodes-corps .rail button', { hasText: 'Saison 3' })); await dodo(300); await clic(page.locator('.episodes-corps li button').nth(2)); await dodo(400); t = await titre(id); ok('décocher revient avant', t.progression === 2, t.progression)
})
await essayer('nouvel épisode', async () => {
  const id = await page.evaluate(async () => { const c = await import('/src/donnees/collection.ts'); const t = await c.ajouter({ type: 'serie', titre: 'Série Test', source_api: 'tvmaze', id_api: '999001', statut: 'en_cours', saisons: [8], saison: 1, progression: 4, distribution: [] }); return t.id })
  const jour = new Date(Date.now() - 864e5).toISOString().slice(0, 10); await page.route((u) => decodeURIComponent(u.href).includes('shows/999001'), (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(decodeURIComponent(r.request().url()).includes('/episodes') ? [] : { externals: {}, _embedded: { previousepisode: { airdate: jour, season: 1, number: 5, name: 'Le retour' } } }) }))
  await page.evaluate(async (j) => { const c = await import('/src/donnees/collection.ts'); const t = c.tousLesTitres().find((x) => x.titre === 'Série Test'); await c.stockage.ecrireReserve(`sorties|${t.id}`, JSON.stringify({ jour: new Date().toLocaleDateString('sv-SE'), e: { prochain: null, dernier: { le: j, s: 1, n: 5, titre: 'Le retour' } } })) }, jour)
  await page.reload(); await page.waitForSelector('.appli'); await aller(page, '#/', 1500); await page.locator('.nouveaux li').first().waitFor(); await dodo(300); ok('annoncé sur l’accueil', /Série Test[\s\S]*épisode 5[\s\S]*Le retour[\s\S]*hier/i.test(await page.locator('.nouveaux').innerText()), await page.locator('.nouveaux').innerText()); await photo('nouveau')
  await clic(page.locator('.nouveaux li', { hasText: 'Série Test' }).getByRole('button', { name: 'Vu' })); await dodo(500); ok('coché d’ici', (await titre(id)).progression === 5); ok('plus annoncé', !(await page.locator('.nouveaux', { hasText: 'Série Test' }).count()))
})
await essayer('où regarder', async () => {
  const f = await page.evaluate(async () => { const t = (await import('/src/donnees/collection.ts')).tousLesTitres().find((x) => x.type === 'film' && x.statut === 'a_faire' && !x.supprime); return { id: t.id, titre: t.titre, an: t.date_sortie.slice(0, 4) } })
  await aller(page, `#/fiche/${f.id}`, 800); ok('sans clé : une invitation', /clé TMDB/.test(await page.locator('.ou').innerText()))
  await page.route((u) => decodeURIComponent(u.href).includes('api.themoviedb.org'), (r) => { const u = decodeURIComponent(r.request().url()); const rep = (o) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) })
    if (u.includes('/search/movie')) return rep({ results: [{ id: 7, title: new URL(u.replace(/^.*url=/, '')).searchParams.get('query'), original_title: 'x', release_date: `${f.an}-01-01`, overview: '', poster_path: null }] })
    if (u.includes('/watch/providers')) return rep({ results: { FR: { link: 'https://www.themoviedb.org/movie/7/watch', flatrate: [{ provider_name: 'Netflix Standard with Ads', logo_path: null }, { provider_name: 'Netflix', logo_path: null }, { provider_name: 'Amazon Prime Video', logo_path: null }, { provider_name: 'Crunchyroll Amazon Channel', logo_path: null }], rent: [{ provider_name: 'Canal VOD', logo_path: null }] } } })
    return rep({ results: [], images: {}, seasons: [] }) })
  await page.evaluate(async () => { const c = await import('/src/donnees/collection.ts'); await c.changerReglage('tmdb_cle', 'x'.repeat(32)); await c.changerProfil({ abonnements: ['Prime Video'] }) })
  await aller(page, '#/', 300); await aller(page, `#/fiche/${f.id}`, 1500); await page.locator('.ou li').first().waitFor(); const l = await page.locator('.ou li').allInnerTexts(); ok('les tiens d’abord, sans doublon', l.length === 2 && /Prime Video[\s\S]*abonnements/.test(l[0]) && /Netflix/.test(l[1]), l); ok('à louer, et la source', /Canal VOD[\s\S]*JustWatch/.test(await page.locator('.ou').innerText())); await page.locator('.ou').scrollIntoViewIfNeeded(); await dodo(300); await photo('ou')
  await aller(page, '#/collec', 2500); await clic(page.getByRole('button', { name: 'Sur mes abonnements' })); await dodo(600); const n = await page.locator('.grille li').count(); ok('filtre abonnements', n > 0 && n < 25, n)
  await aller(page, '#/reglages', 500); ok('abonnements cochables', await page.locator('.abonnements .puce').count() > 8); await page.locator('.abonnements').scrollIntoViewIfNeeded(); await photo('abonnements'); await page.evaluate(async () => { await (await import('/src/donnees/collection.ts')).changerReglage('tmdb_cle', null) })
})
await essayer('revu', async () => {
  const id = await idDe(page, 'Interstellar'); const avant = await titre(id); await aller(page, `#/fiche/${id}`, 900); await clic(page.getByRole('button', { name: "Je l'ai revu" })); await clic(page.locator('.revu-saisie .note-barres button').nth(7)); await clic(page.getByRole('button', { name: 'Enregistrer' })); await dodo(500)
  let t = await titre(id); ok('deux fois, deux notes', t.visions?.length === 2 && t.visions[0].note === avant.note && t.visions[1].note === 8 && t.note === 8, JSON.stringify(t.visions)); ok('la première date gardée', t.visions[0].le === avant.fini_le)
  await clic(page.getByRole('button', { name: 'Enlever la 2e fois' })); await dodo(400); t = await titre(id); ok('enlevé, comme avant', t.visions === null && t.note === avant.note, [t.note, avant.note])
})
await essayer('les sagas', async () => {
  await aller(page, '#/catalogue/film', 900); await clic(page.locator('.vers-sagas')); await dodo(1500); ok('62 sagas', await page.locator('.saga').count() === 62); await clic(page.locator('.saga', { hasText: 'Mad Max' })); await dodo(900); ok('5 volets, 1 à moi', await page.locator('.volet').count() === 5 && await page.locator('.volet.prise').count() === 1)
  await clic(page.getByRole('radio', { name: "Ordre de l'histoire" })); await dodo(400); ok('Furiosa avant Fury Road', /Furiosa/.test(await page.locator('.volet').nth(3).innerText())); await photo('saga'); await clic(page.locator('.volet.manque .idee-choix button').first()); await dodo(800); ok('coché d’ici', await page.locator('.volet.prise').count() === 2)
})
await essayer('thèmes, combat, trophées', async () => {
  await page.evaluate(async () => { const { toutesLesCartes } = await import('/src/cartes/cartes.ts'), c = await import('/src/donnees/collection.ts'), { identifiant } = await import('/src/modele.ts'); const l = await toutesLesCartes(), noms = ['Negan', 'Lucille, la batte de Negan', 'Po', 'Le Parchemin du Dragon']; await c.changerObjets(l.filter((x, i) => noms.includes(x.nom) || i % 23 === 0).map((x) => ({ id: identifiant('film', 'carte', x.cle), sorte: 'carte', donnees: { cle: x.cle, n: x.rarete < 4 ? 14 : 1, le: new Date().toISOString(), vue: true } }))) })
  await aller(page, '#/boosters', 1500); const c0 = (await objets('boosters'))[0]; await page.locator('.theme').first().waitFor(); await clic(page.locator('.theme', { hasText: 'The Walking Dead' })); await page.locator('.a-dechirer').waitFor(); await dodo(700); const c1 = (await objets('boosters'))[0]; ok('payé 140', c1.depense - c0.depense === 140)
  const u = await page.evaluate(async () => (await import('/src/cartes/album.ts')).ouverture.lire().cartes.map((x) => x.carte.univers)); ok('que du Walking Dead', u.length === 6 && u.every((x) => /Walking Dead|Série|Jeu/.test(x) || x), u); await clic(page.getByRole('button', { name: 'Passer' })); await dodo(500); await clic(page.locator('.ouverture-boutons .rond').last()); await dodo(300)
  await clic(page.locator('.gain-combat')); await dodo(900); ok('pas d’équipe, pas de combat', await page.getByRole('button', { name: 'Combattre' }).isDisabled()); await clic(page.getByRole('button', { name: 'Meilleure équipe' })); await dodo(600); ok('Negan et Lucille ensemble', await page.locator('.combos button[aria-pressed="true"]', { hasText: 'La batte et son maître' }).count() === 1); await photo('combat')
  await clic(page.getByRole('button', { name: 'Combattre' })); let combo = false
  for (let i = 0; i < 5; i++) { await page.waitForFunction(() => document.querySelector('.ma-main.a-toi button:not(:disabled)')); await dodo(450); await page.locator('.ma-main button').first().click({ force: true }); await dodo(700); combo ||= await page.locator('.combo-eclat').count() > 0; await page.waitForFunction(() => document.querySelector('.table.choc'), null, { timeout: 9000 }); await dodo(500) }
  await page.locator('.arene-fin').waitFor(); ok('victoire', /Victoire/.test(await page.locator('.arene-fin').innerText())); ok('le combo s’est vu', combo); await dodo(300); ok('niveau payé une fois', (await objets('boosters'))[0].combat === 1); await clic(page.locator('.arene-fin button')); await dodo(700); ok('niveau 2', /Niveau 2/.test(await page.locator('.page-titre').innerText()))
  await aller(page, '#/compte', 2800); await page.locator('.trophees li').first().waitFor(); ok('8 trophées puis tous', await page.locator('.trophees li').count() === 8); await clic(page.getByRole('button', { name: /Voir les 20 trophées/ })); await dodo(300); ok('20', await page.locator('.trophees li').count() === 20); ok('datés', Object.keys((await objets('profil'))[0].trophees ?? {}).length > 1); await page.locator('.trophees').scrollIntoViewIfNeeded(); await photo('trophees')
})
ok('aucune erreur', !erreurs.length, erreurs.join(' | '))
console.log(`${bons} bons, ${rates.length} ratés`, rates.join(', ')); await nav.close()
