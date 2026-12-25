// la 3.0 : catalogue et boosters, comme un vrai utilisateur : node trois.mjs [tel]
import { ouvrir, charger, aller } from './commun.mjs'
import { mkdirSync } from 'node:fs'; mkdirSync('img/s', { recursive: true })
const tel = process.argv[2] === 'tel', p = tel ? '3t' : '3p'
const { nav, page } = await ouvrir({ tel }); page.setDefaultTimeout(20000); await charger(page)
let bons = 0; const rates = []
const ok = (n, v, plus = '') => { if (v) bons++; else { rates.push(n); console.log('  ✗', n, plus) } }
const essayer = async (n, f) => { try { await f() } catch (e) { rates.push(n); console.log('  ✗✗', n, String(e.message ?? e).split('\n').slice(0, 3).join(' | ')); await page.screenshot({ path: `img/s/${p}-rate-${rates.length}.png` }) } }
const clic = (l) => (tel && !process.env.MOTEUR ? l.tap() : l.click()), dodo = (ms) => page.waitForTimeout(ms)
const photo = (n) => page.screenshot({ path: `img/s/${p}-${n}.png` })
const combien = () => page.evaluate(async () => (await import('/src/donnees/collection.ts')).tousLesTitres().filter((t) => !t.supprime).length)
const objets = (s) => page.evaluate(async (s) => (await import('/src/donnees/collection.ts')).tousLesObjets().filter((o) => o.sorte === s).map((o) => o.donnees), s)
await essayer('les 5 catalogues', async () => {
  for (const [t, mini] of [['film', 5000], ['serie', 5000], ['jeu', 5000], ['manga', 4000], ['anime', 4000]]) {
    await aller(page, `#/catalogue/${t}`, 300); await page.locator('.case').first().waitFor()
    const texte = await page.locator('.page-titre p').textContent(); ok(`catalogue ${t}`, parseInt(texte.replace(/\s/g, '')) > mini, texte); await dodo(1200); await photo(`cat-${t}`)
  }
})
await essayer('cocher', async () => {
  await aller(page, '#/catalogue/manga', 900); const n0 = await combien()
  const libre = page.locator('.case:not(.prise)'); const noms = [await libre.nth(0).locator('.vignette-titre').textContent(), await libre.nth(2).locator('.vignette-titre').textContent()]
  await clic(libre.nth(2).locator('.idee-choix button').last()); await clic(libre.nth(0).locator('.idee-choix button').first()); await dodo(700)
  ok('deux de plus', await combien() === n0 + 2)
  const ts = await page.evaluate(async (n) => { const l = (await import('/src/donnees/collection.ts')).tousLesTitres(); return n.map((x) => { const t = l.find((t) => t.titre === x && !t.supprime); return [t?.statut, t?.fini_le] }) }, noms)
  ok('lu sans fausse date, et à lire', ts[0][0] === 'fini' && ts[0][1] === null && ts[1][0] === 'a_faire', JSON.stringify([noms, ts]))
  await clic(page.locator('.case.prise .case-prise').first()); await dodo(500); ok('enlevé d’un clic', await combien() === n0 + 1)
  await clic(page.getByRole('button', { name: /Mode rapide/ })); await dodo(300)
  const n1 = await combien(); for (let i = 0; i < 3; i++) { await clic(page.locator('.case:not(.prise) .vignette-bouton').first()); await dodo(350) }
  ok('mode rapide', await combien() === n1 + 3); await photo('rapide'); await clic(page.getByRole('button', { name: /Mode rapide/ }))
})
await essayer('filtrer et chercher', async () => {
  await aller(page, '#/catalogue/anime', 900); const nombre = async () => parseInt((await page.locator('.page-titre p').textContent()).replace(/\s/g, ''))
  const tout = await nombre(); await clic(page.locator('.catalogue-outils .rail button', { hasText: 'Sport' })); await dodo(500); const sport = await nombre(); ok('genre', sport > 50 && sport < tout / 4, sport)
  await page.selectOption('#catalogue-decennie', '2010'); await dodo(500); ok('décennie', await nombre() < sport)
  await page.selectOption('#catalogue-tri', 'recents'); await dodo(500); const infos = (await page.locator('.case .vignette-info').allTextContents()).slice(0, 8).map((x) => parseInt(x)); ok('récents d’abord', infos.every((a, i) => a >= 2010 && a < 2020 && (!i || a <= infos[i - 1])), infos)
  await aller(page, '#/catalogue/serie', 900); await page.fill('#catalogue-recherche', 'walking dead'); await dodo(700); ok('recherche', (await page.locator('.case .vignette-titre').first().textContent()) === 'The Walking Dead'); await photo('recherche')
  await page.fill('#catalogue-recherche', 'zzzqq'); await dodo(500); ok('rien : chercher sur Internet', await page.getByRole('button', { name: /sur Internet/ }).isVisible()); await page.fill('#catalogue-recherche', '')
})
await essayer('descendre et revenir', async () => {
  await aller(page, '#/catalogue/serie', 900); await page.evaluate(() => { document.querySelector('.scene').scrollTop = 9000 }); await dodo(900); ok('des affiches tout en bas', await page.locator('.case').count() > 8); await photo('bas')
  await page.locator('.case:not(.prise) .vignette-bouton').nth(tel ? 7 : 14).click(); await page.locator('.apercu').waitFor(); await dodo(700); await photo('apercu')
  await page.getByRole('button', { name: 'Fermer' }).last().click(); await dodo(700); const y = await page.evaluate(() => document.querySelector('.scene').scrollTop); ok('au même endroit', Math.abs(y - 9000) < 400, y)
})
await essayer('ouvrir un booster', async () => {
  await aller(page, '#/boosters', 1200); ok('3 offerts', await page.locator('.presentoir-paquet').count() === 3); await photo('boosters')
  await clic(page.locator('.presentoir-paquet').first()); await page.locator('.a-dechirer').waitFor(); await dodo(1100)
  const cartes = await objets('carte'); ok('6 cartes déjà rangées', cartes.length === 6)
  if (tel) await clic(page.locator('.a-dechirer')); else { const b = await page.locator('.a-dechirer').boundingBox(); await page.mouse.move(b.x + 10, b.y + 30); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.5, b.y + 34, { steps: 10 }); await photo('dechire'); await page.mouse.move(b.x + b.width, b.y + 34, { steps: 8 }); await page.mouse.up() }
  await page.locator('.a-retourner').waitFor()
  for (let i = 0; i < 6; i++) { await dodo(650); await page.locator('.a-retourner.dos').click({ force: true }); await page.locator('.a-retourner.face').waitFor(); await dodo(1000); if (i === 5) await photo('carte'); await page.locator('.a-retourner.face').click({ force: true }) }
  await page.locator('.etape-bilan').waitFor(); await dodo(900); ok('bilan : 6 cartes', await page.locator('.etape-bilan li').count() === 6); await photo('bilan')
  await clic(page.locator('.etape-bilan li button').first()); await dodo(700); ok('en grand', await page.locator('.grande-carte').isVisible()); await photo('grande'); await clic(page.locator('.carte-en-grand .fermer')); await dodo(300)
  await page.getByRole('button', { name: /Ouvrir le suivant/ }).click(); await dodo(900); await page.getByRole('button', { name: 'Passer' }).click(); await dodo(600)
  await page.getByRole('button', { name: /album/ }).click(); await dodo(900); const n = (await objets('carte')).length
  ok('rangées dans l’album', await page.locator('.album-grille li').count() === n && n > 6, n); ok('il en reste 1', await page.locator('.presentoir-paquet').count() === 1); await photo('album')
})
await essayer('garder, exporter, revenir', async () => {
  const n = (await objets('carte')).length; await page.reload(); await page.waitForSelector('.album-grille li'); ok('gardées après rechargement', (await objets('carte')).length === n)
  const s = await page.evaluate(async () => { const m = await import('/src/donnees/sauvegarde.ts'); const c = await import('/src/donnees/collection.ts'); return m.lireSauvegarde(JSON.stringify({ titres: [], objets: c.tousLesObjets() })).objets.filter((o) => o.sorte === 'carte').length }); ok('dans la sauvegarde', s === n)
})
for (const e of ['#/catalogue/film', '#/boosters', '#/ajouter', '#/']) { await aller(page, e, 500); ok(`rien ne dépasse ${e}`, await page.evaluate(() => { const s = document.querySelector('.scene'); return s.scrollWidth <= s.clientWidth + 1 })) }
console.log(bons, 'bons,', rates.length, 'ratés', rates, page.journal.filter((l) => !/429|404/.test(l)).slice(0, 5)); await nav.close(); process.exit(rates.length ? 1 : 0)
