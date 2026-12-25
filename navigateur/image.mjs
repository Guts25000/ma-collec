import { ouvrir, charger, aller } from './commun.mjs'
import { mkdirSync } from 'node:fs'; mkdirSync('img/s', { recursive: true })
const tel = process.argv[2] === 'tel', p = tel ? 'it' : 'ip', { nav, page } = await ouvrir({ tel }); await charger(page); page.setDefaultTimeout(15000)
let bons = 0; const rates = [], ok = (n, v, plus = '') => { if (v) bons++; else { rates.push(n); console.log('  ✗', n, plus) } }, photo = (n) => page.screenshot({ path: `img/s/${p}-${n}.png` }), dodo = (ms) => page.waitForTimeout(ms)
await page.evaluate(async () => { const c = await (await import('/src/cartes/cartes.ts')).toutesLesCartes(), m = await import('/src/donnees/collection.ts'), { identifiant } = await import('/src/modele.ts'); await m.changerObjets(c.filter((x) => ['Lucille, la batte de Negan', 'Negan', 'Makima', 'Death Note'].includes(x.nom)).map((x) => ({ id: identifiant('film', 'carte', x.cle), sorte: 'carte', donnees: { cle: x.cle, n: 1, le: new Date().toISOString(), vue: true } }))) })
await aller(page, '#/boosters', 2500)
const carte = (n) => page.locator(`.album-grille button[aria-label^="${n}"]`), src = (n) => carte(n).locator('.carte-image').getAttribute('src')
for (const [n, mini] of [['Lucille', 3], ['Negan', 3], ['Makima', 3], ['Death Note', 3]]) {
  await carte(n).first().click(); await dodo(700); await page.getByRole('button', { name: "Changer l'image" }).click()
  await page.locator('.autres-images img').first().waitFor().catch(() => {}); await dodo(2500); const nb = await page.locator('.autres-images button:visible').count(); ok(`d'autres images pour ${n}`, nb >= mini, nb); await photo('choix-' + n.slice(0, 4))
  if (n === 'Lucille') {
    const avant = await src(n); await page.locator('.autres-images button:visible').nth(1).click(); await dodo(900); await photo('essai'); await page.getByRole('button', { name: 'Enregistrer' }).click(); await dodo(900); await photo('changee'); const apres = await src(n); ok('carte changée', apres !== avant, apres)
    await page.getByRole('button', { name: "Changer l'image" }).click(); await dodo(400)
    // une image à soi, recadrée
    const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 500; const x = c.getContext('2d'); x.fillStyle = '#19c37d'; x.fillRect(0, 0, 900, 500); x.fillStyle = '#fff'; x.beginPath(); x.arc(450, 250, 180, 0, 7); x.fill(); return c.toDataURL().split(',')[1] })
    await page.locator('#image-fichier').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await dodo(500); await photo('recadrer'); await page.getByRole('button', { name: 'Enregistrer' }).click(); await dodo(700); ok('son image à soi', (await src(n)).startsWith('data:image/jpeg'))
    const t = await page.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); return i.height / i.width }, await src(n)); ok('au format carte', Math.abs(t - 88 / 63) < 0.02, t)
    await page.getByRole('button', { name: "Changer l'image" }).click(); await dodo(400); await page.getByRole('button', { name: "Remettre l'originale" }).click(); await dodo(700); ok('originale remise', await src(n) === avant)
  } else { await page.keyboard.press('Escape'); await dodo(300) }
  await page.locator('.carte-en-grand .fermer').click(); await dodo(300)
}
// une affiche du catalogue, et le titre ajouté la garde
await aller(page, '#/catalogue/anime', 1500); await page.fill('#catalogue-recherche', 'Death Note'); await dodo(700)
await page.locator('.case .vignette-bouton').first().click(); await dodo(900); await photo('apercu'); await page.getByRole('button', { name: "Changer l'image" }).click(); await page.locator('.autres-images img').first().waitFor(); await dodo(1500); await page.locator('.autres-images button:visible').nth(1).click(); const u = await page.locator('.autres-images button:visible').nth(1).locator('img').getAttribute('src'); await page.getByRole('button', { name: 'Enregistrer' }).click(); await dodo(800); await photo('apercu2')
await page.getByRole('button', { name: 'Fermer' }).last().click(); await dodo(600); await photo('cat'); await page.locator('.idee-choix button').first().click(); await dodo(900)
const t = await page.evaluate(async () => { const t = (await import('/src/donnees/collection.ts')).tousLesTitres().find((t) => t.titre === 'Death Note' && t.type === 'anime'); return [t?.affiche, t?.affiche_origine] }); ok('le titre garde l’image choisie', t[0] === u && !!t[1], JSON.stringify([t, u]))
await aller(page, '#/boosters', 1500); ok('et sa carte aussi', (await src('Death Note, légendaire')) === u, await src('Death Note, légendaire')); await page.reload(); await dodo(2500); ok('gardée après rechargement', (await src('Death Note, légendaire')) === u)
console.log(bons, 'bons', rates.length, 'ratés', rates, page.journal.filter((l) => !/429|404/.test(l)).slice(0, 4)); await nav.close(); process.exit(rates.length ? 1 : 0)
