// la 4.0 : la pièce en 3D : node piece.mjs [tel]
import { ouvrir, charger, aller } from './commun.mjs'
import { mkdirSync } from 'node:fs'; mkdirSync('img/3d', { recursive: true })
const tel = process.argv[2] === 'tel', p = tel ? '7t' : '7p'
const { nav, page } = await ouvrir({ tel, echelle: 1, taille: tel ? undefined : { width: 1100, height: 700 } }); page.setDefaultTimeout(40000)
const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && /THREE|React|Warning|WebGL/.test(m.text())) erreurs.push(m.text().slice(0, 200)) })
await charger(page)
await page.evaluate(async () => { const c = await import('/src/donnees/collection.ts'), { toutesLesCartes } = await import('/src/cartes/cartes.ts'), { identifiant } = await import('/src/modele.ts')
  await c.changerReglage('nouveautes', '4'); const l = (await toutesLesCartes()).filter((x) => x.image).slice(0, 4)
  await c.changerObjets(l.map((x) => ({ id: identifiant('film', 'carte', x.cle), sorte: 'carte', donnees: { cle: x.cle, n: 1, le: new Date().toISOString(), vue: true } }))); await c.changerProfil({ vitrine: l.map((x) => x.cle) }) })
let bons = 0; const rates = []
const ok = (n, v, plus = '') => { if (v) bons++; else { rates.push(n); console.log('  ✗', n, plus) } }
const essayer = async (n, f) => { try { await f() } catch (e) { rates.push(n); console.log('  ✗✗', n, String(e.message ?? e).split('\n').slice(0, 3).join(' | ')); await page.screenshot({ path: `img/3d/${p}-rate-${rates.length}.png` }) } }
const clic = (l) => (tel && !process.env.MOTEUR ? l.tap() : l.click()), dodo = (ms) => page.waitForTimeout(ms), photo = (n) => page.screenshot({ path: `img/3d/${p}-${n}.png` })
const toucher = (x, y) => (tel && !process.env.MOTEUR ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
const etat = () => page.evaluate(() => { const q = window.piece; return { lieu: q.lieu, u: q.u, v: q.v, d: q.d, trajet: !!q.trajet, x: q.camera.position.x, z: q.camera.position.z } })
const arrive = async () => { await page.waitForFunction(() => !window.piece.trajet, null, { timeout: 60000 }); await dodo(900) }
/** où est ce livre ou cette carte à l'écran ? */
const ou = (sorte, i) => page.evaluate(([sorte, i]) => { const q = window.piece, r = q.toileHtml.getBoundingClientRect(); let v
  if (sorte === 'livre') { const b = q.blocs.find((b) => b.type === q.lieu), l = b.livres[i]; v = q.camera.position.clone().set(l.x, l.y + l.h / 2, l.z); b.groupe.localToWorld(v) } else { v = q.camera.position.clone(); q.cartes[i].getWorldPosition(v) }
  v.project(q.camera); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height, sorte === 'livre' ? q.blocs.find((b) => b.type === q.lieu).livres[i].t.titre : ''] }, [sorte, i])

await essayer('entrer', async () => {
  await aller(page, '#/', 1200); await page.locator('.entrer-piece').scrollIntoViewIfNeeded(); await dodo(500); await photo('accueil'); await clic(page.locator('.entrer-piece')); await page.waitForSelector('canvas.prete'); await dodo(1500); await photo('entree')
  ok('les 7 lieux', await page.locator('.piece-lieux > div button').count() === 7); ok('l’aide', await page.locator('.piece-aide').isVisible())
  const largeur = await page.evaluate(() => { const n = document.querySelector('.piece-lieux'); return n.scrollWidth <= n.clientWidth + 1 && [...n.querySelectorAll('button')].every((b) => b.scrollWidth <= b.clientWidth + 1) }); ok('rien ne dépasse', largeur)
})
await essayer('aller aux films', async () => {
  await clic(page.locator('.piece-lieux button', { hasText: 'Films' })); await arrive(); ok('devant les films', (await etat()).lieu === 'film'); ok('l’aide est partie', await page.locator('.piece-aide').count() === 0); await photo('films')
  const [x, y, titre] = await ou('livre', 6); await toucher(x, y); await dodo(900); ok('le bon livre sort', (await page.locator('.piece-choisi b').textContent()) === titre, titre); await photo('livre')
  ok('il avance', await page.evaluate(() => [...window.piece.pousses.values()].some((q) => q.v > 0.5)))
  await clic(page.locator('.piece-choisi').getByRole('button', { name: 'Ranger le livre' })); await dodo(900); ok('rangé', await page.locator('.piece-choisi').count() === 0 && await page.evaluate(() => [...window.piece.pousses.values()].every((q) => q.v < 0.3)))
})
await essayer('ouvrir une fiche et revenir', async () => {
  const [x, y, titre] = await ou('livre', 1); await toucher(x, y); await dodo(500); await clic(page.locator('.piece-choisi .fort')); await dodo(1200); ok('sur la fiche', /#\/fiche\//.test(page.url())); ok('la pièce est fermée', await page.locator('.piece').count() === 0)
  await page.goBack(); await page.waitForSelector('canvas.prete'); await dodo(700); ok('revenu devant les films', (await etat()).lieu === 'film', titre)
})
await essayer('regarder autour', async () => {
  await clic(page.locator('.piece-haut button').first()); await arrive(); let e = await etat(); ok('retour à l’entrée', e.lieu === 'entree')
  const { width: w, height: h } = page.viewportSize()
  if (tel) await page.evaluate(([w, h]) => { const c = document.querySelector('.piece canvas'); c.setPointerCapture = () => {}; const ev = (t, x, id = 5) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', bubbles: true, clientX: x, clientY: h / 2, button: 0 })); ev('pointerdown', w * 0.8); for (let i = 1; i <= 8; i++) ev('pointermove', w * 0.8 - i * 25); ev('pointerup', w * 0.8 - 200) }, [w, h])
  else { await page.mouse.move(w * 0.7, h / 2); await page.mouse.down(); await page.mouse.move(w * 0.4, h / 2, { steps: 6 }); await page.mouse.up() }
  await dodo(900); e = await etat(); ok('glisser tourne la tête', e.u > 0.15 && e.lieu === 'entree', e.u); await photo('autour')
  if (tel) await page.evaluate(([w, h]) => { const c = document.querySelector('.piece canvas'), ev = (t, x, id) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', bubbles: true, clientX: x, clientY: h / 2, button: 0 })); ev('pointerdown', 150, 1); ev('pointerdown', 250, 2); for (let i = 1; i <= 6; i++) { ev('pointermove', 150 - i * 12, 1); ev('pointermove', 250 + i * 12, 2) } ev('pointerup', 78, 1); ev('pointerup', 322, 2) }, [w, h])
  else await page.mouse.wheel(0, -240)
  await dodo(600); e = await etat(); ok('s’approcher', e.d < 0.95 && e.lieu === 'entree', e.d)
  for (let i = 0; i < 40; i++) await page.evaluate(() => window.piece.glisser(-400, 300)); e = await etat(); ok('on ne sort pas des murs', Math.abs(e.u) <= 1.46 && Math.abs(e.x) < 5.4 && Math.abs(e.z) < 4.3, JSON.stringify(e))
})
await essayer('toucher un meuble de loin', async () => {
  await page.evaluate(() => { const q = window.piece; q.u = q.v = 0; q.d = 1 }); await dodo(1500)
  const [x, y] = await page.evaluate((tel) => { const q = window.piece, v = q.camera.position.clone().set(tel ? 0 : 3.55, tel ? 0.6 : 1.6, tel ? 0.7 : -4).project(q.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight] }, tel)
  await toucher(x, y); await arrive(); ok('on y va', (await etat()).lieu === (tel ? 'vitrine' : 'serie'), (await etat()).lieu)
})
await essayer('la vitrine', async () => {
  await clic(page.locator('.piece-lieux button', { hasText: 'Vitrine' })); await arrive(); await photo('vitrine'); const [x, y] = await ou('carte', 1); await toucher(x, y); await page.locator('.carte-en-grand').waitFor(); ok('la carte en grand', true); await dodo(900); await photo('carte'); await clic(page.locator('.carte-en-grand .fermer')); await dodo(400); ok('refermée', await page.locator('.carte-en-grand').count() === 0)
})
if (!tel) await essayer('le clavier', async () => {
  await page.keyboard.press('ArrowRight'); await arrive(); ok('flèche droite', (await etat()).lieu === 'serie'); await page.keyboard.press('ArrowLeft'); await arrive(); ok('flèche gauche', (await etat()).lieu === 'vitrine')
  await clic(page.locator('.piece-lieux button', { hasText: 'Films' })); await arrive(); const [x, y, t] = await ou('livre', 0); await page.mouse.move(x, y); await dodo(700); ok('le nom au survol', (await page.locator('.piece-etiquette').textContent()) === t); await photo('survol')
  await page.keyboard.press('Escape'); await arrive(); ok('Échap recule', (await etat()).lieu === 'entree'); await page.keyboard.press('Escape'); await dodo(700); ok('puis sort', await page.locator('.piece').count() === 0)
})
await essayer('dix visites', async () => {
  for (let i = 0; i < 4; i++) { await aller(page, '#/piece', 100); await page.waitForSelector('canvas.prete'); await aller(page, '#/', 200) }
  ok('pas de panne', await page.locator('.panne, .piece').count() === 0)
})
ok('aucune erreur', !erreurs.length, erreurs.slice(0, 3)); console.log(bons, 'bons,', rates.length, 'ratés', rates.join(', ')); await nav.close()
