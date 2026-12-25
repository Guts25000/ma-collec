// la 3.2 : plusieurs boosters, saut à la légendaire, cartes recherchées, défis : node multi.mjs [tel]
import { ouvrir, charger, aller } from './commun.mjs'
import { mkdirSync } from 'node:fs'; mkdirSync('img/s', { recursive: true })
const tel = process.argv[2] === 'tel', p = tel ? '5t' : '5p'
const { nav, page } = await ouvrir({ tel }); page.setDefaultTimeout(20000)
const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && /same key|React/.test(m.text())) erreurs.push(m.text().slice(0, 160)) })
await charger(page)
let bons = 0; const rates = []
const ok = (n, v, plus = '') => { if (v) bons++; else { rates.push(n); console.log('  ✗', n, plus) } }
const essayer = async (n, f) => { try { await f() } catch (e) { rates.push(n); console.log('  ✗✗', n, String(e.message ?? e).split('\n').slice(0, 3).join(' | ')); await page.screenshot({ path: `img/s/${p}-rate-${rates.length}.png` }) } }
const clic = (l) => (tel && !process.env.MOTEUR ? l.tap() : l.click()), dodo = (ms) => page.waitForTimeout(ms)
const photo = (n) => page.screenshot({ path: `img/s/${p}-${n}.png` })
const objets = (s) => page.evaluate(async (s) => (await import('/src/donnees/collection.ts')).tousLesObjets().filter((o) => o.sorte === s && !o.supprime).map((o) => ({ id: o.id, ...o.donnees })), s)
const compteur = async () => (await objets('boosters'))[0]
const total = async () => (await objets('carte')).reduce((s, c) => s + c.n, 0)
const remplir = (n) => page.evaluate(async (n) => { const c = await import('/src/donnees/collection.ts'); const o = c.tousLesObjets().find((x) => x.sorte === 'boosters'); await c.changerObjets([{ id: o.id, sorte: 'boosters', donnees: { depuis: Date.now() - n * 180000 - 5000 } }]) }, n)
await essayer('choisir le nombre', async () => {
  await aller(page, '#/boosters', 1000); await remplir(20); await dodo(1300); await photo('boosters')
  ok('tous par défaut', /Ouvrir les 20/.test(await page.locator('.combien .bouton').textContent()))
  await page.fill('#combien-nombre', '7'); ok('au clavier', /Ouvrir 7/.test(await page.locator('.combien .bouton').textContent()))
  await clic(page.getByRole('button', { name: 'Un de moins' })); ok('un de moins', /Ouvrir 6/.test(await page.locator('.combien .bouton').textContent()))
  await page.fill('#combien-nombre', '99'); await page.locator('#combien-nombre').blur(); ok('jamais plus que la réserve', (await page.inputValue('#combien-nombre')) === '20')
  await page.fill('#combien-nombre', '0'); await page.locator('#combien-nombre').blur(); ok('jamais zéro', Number(await page.inputValue('#combien-nombre')) >= 1)
  await page.fill('#combien-nombre', '3'); await clic(page.locator('.combien .bouton')); await page.locator('.a-dechirer').waitFor(); await dodo(900); await photo('paquet')
  const c = await compteur(); ok('3 ouverts, 18 cartes', c.ouverts === 3 && await total() === 18, [c.ouverts, await total()])
  await clic(page.locator('.a-dechirer')); await page.locator('.a-retourner').waitFor(); await dodo(500); ok('booster 1 sur 3', /1 sur 3/.test(await page.locator('.etape-lequel').textContent()))
  await clic(page.getByRole('button', { name: 'Passer' })); await dodo(700); await clic(page.locator('.ouverture-boutons .rond').last()); await dodo(500); ok('il en reste 17', /17 boosters/.test(await page.locator('.presentoir-texte b').textContent()))
})
await essayer('sauter aux légendaires', async () => {
  await remplir(20); await dodo(1300); await clic(page.locator('.combien .bouton')); await page.locator('.a-dechirer').waitFor(); await dodo(900); ok('20 d’un coup', (await compteur()).ouverts === 23 && await total() === 138); await clic(page.locator('.a-dechirer')); await page.locator('.a-retourner').waitFor(); await dodo(700); await photo('cartes')
  const attendues = await page.evaluate(async () => (await import('/src/cartes/album.ts')).ouverture.lire().cartes.filter((x) => x.carte.rarete >= 5).map((x) => x.carte.nom)); const vues = []
  for (let i = 0; i <= attendues.length; i++) { await clic(page.locator('.sauter')); await page.waitForFunction(() => document.querySelector('.a-retourner.face') || document.querySelector('.etape-bilan')); await dodo(1700); if (await page.locator('.etape-bilan').count()) break; vues.push(await page.locator('.a-retourner.face .carte-texte b').textContent()); if (i === 0) await photo('legendaire') }
  ok('chaque légendaire, dans l’ordre, puis le bilan', attendues.length > 0 && JSON.stringify(vues) === JSON.stringify(attendues), JSON.stringify([attendues, vues])); ok('bilan', await page.locator('.etape-bilan.long').count() === 1); await dodo(1200); await photo('bilan')
  const l = await page.evaluate(() => [...document.querySelectorAll('.etape-bilan li .carte-recto')].map((e) => Number(e.className.match(/r(\d)/)[1]))); ok('les plus belles d’abord', l.every((r, i) => !i || r <= l[i - 1]) && l.length > 60, l.length)
  await clic(page.getByRole('button', { name: /album/ })); await dodo(600)
})
await essayer('cartes recherchées', async () => {
  await clic(page.getByRole('button', { name: 'Avec les manquantes' })); await dodo(500)
  for (let i = 0; i < 4; i++) { await clic(page.locator('.album .album-manque').nth(i)); await dodo(500); await clic(page.getByRole('button', { name: 'Je la cherche' })); await dodo(300); if (!i) await photo('recherche'); await clic(page.locator('.carte-en-grand .fermer')); await dodo(250) }
  ok('3 au maximum', (await objets('profil'))[0].voulues.length === 3); ok('affichées', await page.locator('.recherchees li').count() === 3); await page.locator('.recherchees').scrollIntoViewIfNeeded(); await dodo(300); await photo('recherchees')
})
await essayer('les défis', async () => {
  ok('boosters comptés', /Récupérer/.test(await page.locator('.defis li').nth(1).textContent())); const a = await compteur(); await clic(page.locator('.defis li').nth(1).getByRole('button')); await dodo(400); ok('+20', (await compteur()).jeu === a.jeu + 20 || (await compteur()).jeu === 20)
  await page.evaluate(async () => { const c = await import('/src/donnees/collection.ts'); const t = c.tousLesTitres().find((x) => x.statut === 'en_cours'); await c.modifier(t.id, { note: 8 }); const o = c.tousLesObjets().find((x) => x.sorte === 'boosters'); await (await import('/src/cartes/album.ts')).gagnerAuJeu(18, 5) }); await dodo(500)
  const d0 = (await compteur()).doresDefis; for (const i of [0, 2]) { await clic(page.locator('.defis li').nth(i).getByRole('button')); await dodo(400) }
  ok('un doré quand tout est fait', (await compteur()).doresDefis === d0 + 1); ok('trois récupérés', await page.locator('.defis .pris').count() === 3); await page.locator('.defis').scrollIntoViewIfNeeded(); await dodo(300); await photo('defis')
  await aller(page, '#/', 700); await remplir(4); await dodo(2500); ok('sur l’accueil', /Ouvrir les/.test(await page.locator('.boosters-prets .bouton.fort').textContent()))
})
ok('aucune erreur', !erreurs.length, erreurs.join(' | '))
console.log(`${bons} bons, ${rates.length} ratés`, rates.join(', ')); await nav.close()
