// sélection multiple, regroupements, recherche : node selection.mjs [tel]
import { ouvrir, charger, aller } from './commun.mjs'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; mkdirSync('img/s', { recursive: true })
const tel = process.argv[2] === 'tel', p = tel ? 't' : 'p'
const d = JSON.parse(readFileSync('../demo.json', 'utf8')); const films = d.titres.filter((t) => t.affiche)
d.titres = [...d.titres.filter((t) => t.type !== 'film'), ...Array.from({ length: 300 }, (_, i) => ({ ...films[i % films.length], id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, id_api: `x${i}`, type: 'film', titre: `${films[i % films.length].titre} ${i}`, statut: ['fini', 'a_faire', 'fini', 'fini'][i % 4], etagere: null, rang: null, fini_le: i % 4 === 1 ? null : '2025-03-01T10:00:00.000Z', historique: [], distribution: [], logo: null }))]
writeFileSync('/tmp/gros3.json', JSON.stringify(d))
const { nav, page, ctx } = await ouvrir({ tel }); page.setDefaultTimeout(20000); await charger(page, '/tmp/gros3.json')
let bons = 0; const rates = []
const ok = (n, v, plus = '') => { if (v) bons++; else { rates.push(n); console.log('  ✗', n, plus) } }
const essayer = async (n, f) => { try { await f() } catch (e) { rates.push(n); console.log('  ✗✗', n, String(e.message ?? e).split('\n').slice(0, 3).join(' | ')); await page.screenshot({ path: `img/s/${p}-rate-${rates.length}.png` }) } }
const photo = (n) => page.screenshot({ path: `img/s/${p}-${n}.png` })
const compte = () => page.evaluate(async () => { const m = await import('/src/donnees/collection.ts'), r = await import('/src/rangement.ts'); const e = m.etageresDuType('film'); const c = r.contenuDesEtageres(e, m.tousLesTitres().filter((t) => t.type === 'film' && !t.supprime)); return Object.fromEntries(e.map((x) => [x.nom, c.get(x.id)?.length ?? 0])) })
const clic = (l) => (tel ? l.tap() : l.click())
const barre = page.locator('.barre-selection'), action = (n) => barre.getByRole('button', { name: n, exact: true })
const attendre = (ms = 500) => page.waitForTimeout(ms)
await aller(page, '#/biblio/film', 2500); await photo('1-depart')
const c0 = await compte(); console.log(c0)
await essayer('cocher et déplacer', async () => {
  await clic(page.getByRole('button', { name: 'Sélectionner' })); await attendre()
  for (const i of [0, 1, 2]) await clic(page.locator('.etagere').nth(1).locator('.place > a').nth(i)); await attendre()
  ok('3 cochés', (await barre.textContent()).includes('3 films'), await barre.textContent()); await photo('2-selection')
  await clic(action('Déplacer')); await attendre(300); await photo('3-menu')
  await clic(page.getByRole('menuitem', { name: 'Vus' })); await attendre(700)
  const c = await compte(); ok('3 passés dans Vus', c.Vus === c0.Vus + 3 && c['À voir'] === c0['À voir'] - 3, JSON.stringify(c))
  ok('sélection finie', await barre.count() === 0); await photo('4-apres')
  await clic(page.locator('.annonce button')); await attendre(); const a = await compte(); ok('annulé', a.Vus === c0.Vus)
})
await essayer('ordre gardé, nouvelle étagère', async () => {
  await clic(page.getByRole('button', { name: 'Sélectionner' }))
  const l = page.locator('.etagere').nth(1).locator('.place > a'); const noms = []
  for (const i of [4, 0, 2]) { await clic(l.nth(i)) } for (const i of [0, 2, 4]) noms.push(await l.nth(i).getAttribute('aria-label'))
  await clic(action('Déplacer')); await clic(page.getByRole('menuitem', { name: 'Nouvelle étagère…' })); const t0 = Date.now(); await page.locator('.nom-champ').waitFor({ timeout: 20000 }).catch(() => {}); console.log('champ du nom après', Date.now() - t0, 'ms', await page.evaluate(() => [document.activeElement?.className, document.querySelector('.scene').scrollTop, document.querySelectorAll('.rangee-bois').length])); await photo('nommer')
  await page.keyboard.type('Favoris'); await page.keyboard.press('Enter'); await attendre()
  const e = page.locator('.etagere[aria-label="Favoris"]')
  const la = await e.locator('.place > a').evaluateAll((x) => x.map((a) => a.getAttribute('aria-label'))); ok('étagère Favoris, dans l’ordre', la.join() === noms.join(), la)
})
await aller(page, '#/', 300); await aller(page, '#/biblio/film', 1500)
await essayer('glisser un paquet', async () => {
  const c1 = await compte(); const l = page.locator('.etagere').nth(1).locator('.place > a')
  if (tel) { await clic(page.getByRole('button', { name: 'Sélectionner' })); for (const i of [0, 1, 2, 3]) await clic(l.nth(i)) }
  else { await l.nth(0).click({ modifiers: ['Control'] }); await l.nth(5).click({ modifiers: ['Shift'] }); ok('Maj+clic : 6', (await barre.textContent()).includes('6 films')) }
  const n = tel ? 4 : 6, b = await l.nth(2).boundingBox(), x = b.x + b.width / 2, y = b.y + 60
  const c = tel && await ctx.newCDPSession(page), t = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const vers = async (X, Y) => { for (let i = 1; i <= 10; i++) { const u = x + (X - x) * i / 10, v = y + (Y - y) * i / 10; if (tel) await t('touchMove', u, v); else await page.mouse.move(u, v); await attendre(16) } }
  if (tel) { await t('touchStart', x, y); await attendre(450); await t('touchMove', x + 14, y + 4) } else { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 20, y + 10) }
  await attendre(200); await vers(x + 90, y + 60); await attendre(250); await photo('5-glisse')
  const q = await page.locator('.quai [data-quai]', { hasText: 'Favoris' }).boundingBox(); await vers(q.x + q.width / 2, q.y + q.height / 2); await attendre(200); await photo('6-quai')
  if (tel) await t('touchEnd'); else await page.mouse.up(); await attendre(900)
  const c2 = await compte(); ok('lâché sur Favoris', c2.Favoris === 3 + n && c2['À voir'] === c1['À voir'] - n, JSON.stringify(c2))
  if (!tel) { await page.keyboard.press('Control+z'); await attendre(); ok('Ctrl+Z', (await compte()).Favoris === 3) }
})
if (!tel) await essayer('rectangle', async () => {
  await page.keyboard.press('Escape'); await page.evaluate(() => { document.querySelector('.scene').scrollTop = 0 }); await attendre()
  const n = await page.locator('.etagere').nth(1).locator('.niche').first().boundingBox()
  await page.mouse.move(n.x + 5, n.y + 8); await page.mouse.down(); await page.mouse.move(n.x + 200, n.y + 100, { steps: 5 }); await page.mouse.move(n.x + 420, n.y + 180, { steps: 8 }); await attendre(200); await photo('7-lasso'); await page.mouse.up(); await attendre(200)
  const s = await barre.locator('.selection-nombre').textContent(); ok('lasso', parseInt(s) > 4, s)
  await page.keyboard.press('Control+a'); await attendre(200); ok('Ctrl+A', (await barre.textContent()).includes('300 films')); await page.keyboard.press('Escape')
  ok('Échap', await barre.count() === 0)
})
await essayer('ranger par', async () => {
  for (const [v, attendu] of [['genre', /./], ['note', /\/10/], ['decennie', /Années/], ['lettre', /–|^[A-Z]/], ['statut', /./]]) {
    await page.selectOption('#ranger-film', v); await attendre(900); const noms = await page.locator('.rail button').allTextContents(); ok('par ' + v, noms.length > 1 && attendu.test(noms[0]), noms)
    const total = noms.length; console.log('   ', v, noms.join(' | ').slice(0, 150)); if (v === 'genre') await photo('8-genre')
  }
  await page.selectOption('#ranger-film', 'genre'); await attendre(700)
  await clic(page.locator('.etagere').first().getByRole('button', { name: /Options/ })); await clic(page.getByRole('menuitem', { name: 'Tout sélectionner' })); await attendre(300); ok('tout un genre', parseInt(await barre.locator('.selection-nombre').textContent()) > 10); await photo('9-genre-tout'); await clic(page.getByRole('button', { name: 'Terminé' }))
  await page.selectOption('#ranger-film', 'etageres'); await attendre(700)
})
await essayer('replier et aller à', async () => {
  await clic(page.getByRole('button', { name: 'Replier toutes les étagères' })); await attendre(800); await photo('10-replie')
  ok('une rangée chacune', await page.evaluate(() => document.querySelector('.etageres').offsetHeight < 1500))
  await clic(page.locator('.planche-replier').first()); await attendre(500)
  await clic(page.getByRole('button', { name: 'Replier toutes les étagères' })); await attendre(500); await clic(page.getByRole('button', { name: 'Déplier toutes les étagères' })); await attendre(700)
  await clic(page.locator('.rail button', { hasText: 'Favoris' })); await attendre(1300); await photo('11-aller'); const y = await page.locator('.etagere[aria-label="Favoris"]').evaluate((e) => [e.getBoundingClientRect().top, innerHeight]); ok('on y est', y[0] < y[1] - 150, y)
})
await essayer('recherche', async () => {
  await page.evaluate(() => { document.querySelector('.scene').scrollTop = 0 }); await page.fill('#biblio-recherche', 'whiplash'); await attendre(800); await photo('12-recherche')
  const l = await page.locator('.place > a').evaluateAll((x) => x.map((a) => a.getAttribute('aria-label'))); ok('que des Whiplash', l.length > 5 && l.every((n) => n.startsWith('Whiplash')), l.length)
  await page.fill('#biblio-recherche', 'zzzz'); await attendre(300); ok('rien : on propose de l’ajouter', await page.getByText("Chercher pour l'ajouter").isVisible()); await page.fill('#biblio-recherche', ''); await attendre(300)
})
await essayer('grille', async () => {
  await clic(page.getByRole('radio', { name: 'Grille' })); await attendre(1500); await clic(page.getByRole('button', { name: 'Sélectionner' })); for (const i of [0, 1]) await clic(page.locator('.vignette').nth(i)); await attendre(500); await photo('13-grille')
  const n0 = (await compte()).Vus; await clic(action('Note')); await clic(page.getByRole('menuitem', { name: '9/10' })); await attendre(500); ok('noté', (await page.locator('.annonce').textContent()).includes('9/10'))
  await clic(page.getByRole('button', { name: 'Sélectionner' })); for (const i of [0, 1]) await clic(page.locator('.vignette').nth(i)); await clic(action('Supprimer')); await attendre(500); ok('supprimés', Object.values(await compte()).reduce((a, b) => a + b) === 298); await clic(page.locator('.annonce button')); await attendre(400); ok('revenus', Object.values(await compte()).reduce((a, b) => a + b) === 300)
  await clic(page.getByRole('radio', { name: 'Étagères' }))
})
await essayer('recherche rapide', async () => {
  if (tel) return
  await aller(page, '#/', 500); await page.keyboard.press('Control+k'); await attendre(400); await page.keyboard.type('favo'); await attendre(300); await photo('14-rapide'); await page.keyboard.press('Enter'); await attendre(900); ok('mène à l’étagère', page.url().endsWith('#/biblio/film'), page.url()); await photo('15-etagere')
  await page.keyboard.press('Control+k'); await page.keyboard.type('whiplash 1'); await attendre(300); await photo('16-rapide'); await page.keyboard.press('Enter'); await attendre(700); ok('mène à la fiche', page.url().includes('#/fiche/'))
})
await essayer('mini', async () => {
  await page.evaluate(async () => (await import('/src/donnees/collection.ts')).changerMeuble('film', { taille: 'XS' })); await aller(page, '#/biblio/film', 1800); await photo('17-mini')
  await aller(page, '#/collec', 900); await clic(page.getByRole('button', { name: 'Sélectionner' })); await clic(page.locator('.vignette').nth(0)); await attendre(300); await photo('18-tout')
})
console.log(bons, 'bons,', rates.length, 'ratés', rates, page.journal.slice(0, 5)); await nav.close(); process.exit(rates.length ? 1 : 0)
