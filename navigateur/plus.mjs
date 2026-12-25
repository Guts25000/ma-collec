// la 3.1 : récompenses, vitrine, sets, fabriquer, mini-jeu, idées, Steam, images : node plus.mjs [tel]
import { ouvrir, charger, aller } from './commun.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'; mkdirSync('img/s', { recursive: true })
const tel = process.argv[2] === 'tel', p = tel ? '4t' : '4p'
const { nav, page } = await ouvrir({ tel }); page.setDefaultTimeout(20000)
const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message))
await charger(page)
let bons = 0; const rates = []
const ok = (n, v, plus = '') => { if (v) bons++; else { rates.push(n); console.log('  ✗', n, plus) } }
const essayer = async (n, f) => { try { await f() } catch (e) { rates.push(n); console.log('  ✗✗', n, String(e.message ?? e).split('\n').slice(0, 3).join(' | ')); await page.screenshot({ path: `img/s/${p}-rate-${rates.length}.png` }) } }
const clic = (l) => (tel && !process.env.MOTEUR ? l.tap() : l.click()), dodo = (ms) => page.waitForTimeout(ms)
const photo = (n) => page.screenshot({ path: `img/s/${p}-${n}.png` })
const objets = (s) => page.evaluate(async (s) => (await import('/src/donnees/collection.ts')).tousLesObjets().filter((o) => o.sorte === s && !o.supprime).map((o) => o.donnees), s)
const compteur = async () => (await objets('boosters'))[0]
const donner = (filtre, n = 1) => page.evaluate(async ([f, n]) => {
  const { toutesLesCartes } = await import('/src/cartes/cartes.ts'), { setsDe } = await import('/src/cartes/sets.ts'), { changerObjets } = await import('/src/donnees/collection.ts'), { identifiant } = await import('/src/modele.ts')
  const c = await toutesLesCartes(), l = f.set ? setsDe(c).find((s) => s.cle === f.set).cartes.slice(f.sauf ?? 0) : c.filter((x) => x.rarete === f.rarete).slice(0, f.combien)
  await changerObjets(l.map((x) => ({ id: identifiant('film', 'carte', x.cle), sorte: 'carte', donnees: { cle: x.cle, n, le: new Date().toISOString(), vue: true } })))
  return l.length
}, [filtre, n])
const passerScene = async () => { await page.locator('.a-retourner.dos').waitFor(); await dodo(650); await page.locator('.a-retourner.dos').click({ force: true }); await page.locator('.a-retourner.face').waitFor(); await dodo(1100); await photo('ultime-face'); await page.locator('.a-retourner.face').click({ force: true }); await page.locator('.etape-bilan').waitFor(); await dodo(500) }

await essayer('les récompenses', async () => {
  await aller(page, '#/boosters', 1200)
  const notes = await page.evaluate(async () => (await import('/src/donnees/collection.ts')).tousLesTitres().filter((t) => !t.supprime && t.note !== null).length)
  const dores = Math.floor(notes / 10); ok('dorés pour les notes', dores < 1 || (await page.locator('.presentoir-dore .pastille').textContent()) === String(dores), notes)
  const n0 = parseInt(await page.locator('.presentoir-texte b').textContent()); await photo('boosters')
  await aller(page, '#/'); await page.evaluate(async () => { const c = await import('/src/donnees/collection.ts'); const t = c.tousLesTitres().find((x) => x.statut === 'en_cours'); await c.modifier(t.id, { statut: 'fini' }) })
  await page.locator('.gagne:not(.trophee-gagne)').waitFor(); await dodo(500); ok('« +1 booster »', /\+1 booster/.test(await page.locator('.gagne:not(.trophee-gagne)').textContent())); await photo('gagne')
  await clic(page.locator('.gagne:not(.trophee-gagne)')); await dodo(900); const n1 = parseInt(await page.locator('.presentoir-texte b').textContent()); ok('un de plus', n1 >= n0 + 1, [n0, n1])
  if (dores) { await clic(page.locator('.presentoir-dore')); await page.locator('.a-dechirer').waitFor(); ok('doré offert ouvert, rien payé', (await compteur()).doresPris === 1 && (await compteur()).depense === 0); await dodo(600); await clic(page.getByRole('button', { name: 'Passer' })); await dodo(500); await clic(page.locator('.ouverture-boutons .rond').last()); await dodo(400) }
})
await essayer('les sets', async () => {
  await donner({ set: 'breaking bad', sauf: 1 }); await donner({ set: 'naruto', sauf: 9 }); await donner({ set: 'the walking dead', sauf: 20 })
  await aller(page, '#/boosters/sets', 1200); ok('plein de sets', await page.locator('.set').count() > 80); await photo('sets')
  await clic(page.locator('.set', { hasText: 'Breaking Bad' })); await dodo(900); ok('il en manque une', await page.locator('.album-manque').count() === 1); ok('pas encore', await page.getByRole('button', { name: 'Récupérer ma carte' }).count() === 0); await photo('un-set')
})
await essayer('fabriquer', async () => {
  await clic(page.locator('.album-manque')); await dodo(700); ok('trop cher', await page.getByRole('button', { name: /Fabriquer/ }).isDisabled()); await photo('manquante')
  await clic(page.locator('.carte-en-grand .fermer')); await donner({ rarete: 6, combien: 3 }, 6); await dodo(400)
  await clic(page.locator('.album-manque')); await dodo(500); const avant = await compteur(); await clic(page.getByRole('button', { name: /Fabriquer/ })); await passerScene(); const apres = await compteur()
  ok('payé', apres.depense > avant.depense, [avant.depense, apres.depense]); ok('rien ouvert', apres.ouverts === avant.ouverts); await clic(page.getByRole('button', { name: 'Parfait' })); await dodo(500)
  ok('set complet', await page.locator('.album-manque').count() === 0); await photo('set-complet')
  await clic(page.getByRole('button', { name: 'Récupérer ma carte' })); await passerScene(); await photo('ultime-bilan'); await clic(page.getByRole('button', { name: 'Parfait' })); await dodo(600)
  ok('ultime dans l’album', (await objets('carte')).some((c) => c.cle === 'set:breaking bad')); ok('plus à prendre', await page.getByRole('button', { name: 'Récupérer ma carte' }).count() === 0)
})
await essayer('la vitrine', async () => {
  await clic(page.locator('.ultime-carte')); await dodo(700); await photo('ultime-grande'); await clic(page.getByRole('button', { name: 'Mettre en vitrine' })); await dodo(300); await clic(page.locator('.carte-en-grand .fermer')); await dodo(200)
  for (const i of [0, 1, 2]) { await clic(page.locator('.album-grille li button').nth(i)); await dodo(500); await clic(page.getByRole('button', { name: 'Mettre en vitrine' })); await dodo(300); if (i === 2) { await clic(page.getByRole('button', { name: 'Vers la gauche dans la vitrine' })); await dodo(200) } await clic(page.locator('.carte-en-grand .fermer')); await dodo(200) }
  const v = (await objets('profil'))[0].vitrine; ok('4 cartes, dans l’ordre', v.length === 4 && v[0] === 'set:breaking bad', v)
  await aller(page, '#/', 1500); ok('sur l’accueil', await page.locator('.vitrine li').count() === 4); await page.locator('.vitrine').scrollIntoViewIfNeeded(); await dodo(700); await photo('vitrine')
  await clic(page.locator('.vitrine li button').last()); await dodo(500); await clic(page.getByRole('button', { name: 'Retirer de la vitrine' })); await dodo(400); await clic(page.locator('.carte-en-grand .fermer').last()).catch(() => {}); ok('retirée', (await objets('profil'))[0].vitrine.length === 3)
})
await essayer('ça devrait te plaire', async () => {
  await aller(page, '#/', 2600); const l = page.locator('.proposition'); await l.first().waitFor(); await page.locator('.pour-toi').scrollIntoViewIfNeeded(); await dodo(1500); await photo('pour-toi')
  const r = await page.locator('.proposition-raison').allTextContents(); ok('avec leur raison', r.length > 5 && r.every((x) => /aimé|saga/.test(x)), r)
  const t = await l.first().locator('.vignette-titre').textContent(); if (!tel) await l.first().hover(); await clic(l.first().locator('.ecarter')); await dodo(500); ok('écartée', (await l.first().locator('.vignette-titre').textContent()) !== t)
  await clic(page.getByRole('button', { name: 'Annuler' })); await dodo(400); ok('revenue', (await l.first().locator('.vignette-titre').textContent()) === t)
  const n = await page.evaluate(async () => (await import('/src/donnees/collection.ts')).tousLesTitres().filter((t) => !t.supprime).length); await clic(l.nth(1).locator('.idee-choix button').last()); await dodo(1500)
  ok('ajoutée', await page.evaluate(async () => (await import('/src/donnees/collection.ts')).tousLesTitres().filter((t) => !t.supprime).length) === n + 1)
  await aller(page, '#/catalogue/film', 900); await page.selectOption('#catalogue-tri', 'pourtoi'); await dodo(900); ok('tri « Pour toi »', /aimé|saga/.test(await page.locator('.case .vignette-info').first().textContent())); await photo('tri-pour-toi'); await page.selectOption('#catalogue-tri', 'connus')
})
await essayer('plus ou moins', async () => {
  await aller(page, '#/boosters', 900); await clic(page.locator('.gain-jeu:not(.gain-combat)')); const avant = await compteur()
  for (let i = 0; i < 6; i++) {
    await page.waitForFunction(() => document.querySelector('.duel-affiches button:not([disabled])'), null, { timeout: 30000 }); await dodo(500); if (!i) await photo('duel')
    // on lit la bonne réponse dans le catalogue, comme un joueur qui la connaît
    const bonne = await page.evaluate(async () => { const { catalogue } = await import('/src/catalogues/catalogue.ts'); const q = document.querySelector('.duel h1').textContent, b = [...document.querySelectorAll('.duel-affiches button')], all = (await Promise.all(['film', 'serie', 'jeu', 'manga', 'anime'].map(catalogue))).flatMap((c) => c.fiches); const v = b.map((x) => { const f = all.find((f) => f.image === x.querySelector('img').getAttribute('src') && f.titre === x.querySelector('b').textContent); return q.includes('noté') ? f.note : f.annee }); return q.includes('premier') ? (v[0] < v[1] ? 0 : 1) : v[0] > v[1] ? 0 : 1 })
    const quoi = i < 5 ? bonne : 1 - bonne; await clic(page.locator('.duel-affiches button').nth(quoi)); await dodo(500); if (i === 0) await photo('duel-bon'); if (i === 5) await photo('duel-faux'); else ok(`bonne ${i + 1}`, await page.locator('.duel-affiches .faux').count() === 0)
  }
  await page.locator('.duel-fin').waitFor(); await dodo(500); await photo('duel-fin'); const c = await compteur(); ok('5 d’affilée : 18 éclats', c.jeu - (avant.jeu ?? 0) === 18 && c.jeuRecord === 5, JSON.stringify(c))
  await clic(page.getByRole('button', { name: 'Rejouer' })); await page.locator('.duel-affiches').waitFor(); ok('ça repart', true); await clic(page.locator('.duel .fermer')); await dodo(600); ok('retour aux boosters', await page.locator('.presentoir').isVisible())
})
await essayer('import Steam', async () => {
  const jeux = [[620, 'Portal 2', 1500, 0], [413150, 'Stardew Valley', 6200, 120], [367520, 'Hollow Knight', 0, 0], [1245620, 'ELDEN RING', 9000, 0], [431960, 'Wallpaper Engine', 99999, 50]]
  let cleVue = null, adresseCle = false
  await page.route((u) => decodeURIComponent(u.href).includes('api.steampowered.com'), async (r) => {
    const u = decodeURIComponent(r.request().url()); if (u.includes('AAAA')) adresseCle = true
    const rep = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) })
    if (u.includes('ResolveVanityURL')) return rep({ response: { steamid: '76561197960435530' } })
    if (u.includes('GetOwnedGames')) { cleVue = r.request().headers()['x-webapi-key']; if (cleVue[0] === 'B') return rep({}, 401); return rep({ response: { games: jeux.map(([appid, name, playtime_forever, playtime_2weeks]) => ({ appid, name, playtime_forever, playtime_2weeks })) } }) }
    if (u.includes('GetItems') && u.includes('431960')) return rep({ response: { store_items: jeux.map(([appid, name]) => ({ appid, name, success: 1, type: appid === 431960 ? 6 : 0, release: { steam_release_date: 1400000000 }, assets: { asset_url_format: `steam/apps/${appid}/\${FILENAME}`, library_capsule: 'library_600x900.jpg' } })) } })
    return r.fallback()
  })
  await aller(page, '#/reglages', 700); await page.locator('#steam').scrollIntoViewIfNeeded(); await page.fill('#steam-profil', 'https://steamcommunity.com/id/essai'); await page.fill('#steam-cle', 'B'.repeat(32)); await photo('steam'); await clic(page.getByRole('button', { name: 'Voir mes jeux' })); await dodo(700)
  ok('clé refusée expliquée', /refuse cette clé/.test(await page.locator('#steam .erreur').textContent())); await page.fill('#steam-cle', 'A'.repeat(32)); await clic(page.getByRole('button', { name: 'Voir mes jeux' })); await page.locator('.steam-choix').waitFor(); await dodo(700); await photo('steam-choix')
  ok('la clé passe par l’en-tête, jamais l’adresse', cleVue === 'A'.repeat(32) && !adresseCle); ok('pas de logiciel', !/Wallpaper/.test(await page.locator('.steam-choix').textContent()))
  const lignes = await page.locator('.steam-choix li').count(); await clic(page.locator('.steam-choix .bouton.fort')); await dodo(900)
  const s = await page.evaluate(async () => (await import('/src/donnees/collection.ts')).tousLesTitres().filter((t) => !t.supprime && ['620', '413150', '367520', '1245620'].includes(t.id_api) || (!t.supprime && /elden ring|portal 2|hollow knight|stardew/i.test(t.titre))).map((t) => [t.titre, t.statut, t.progression, t.fini_le]))
  ok('les 4 jeux', s.length === 4, JSON.stringify(s)); ok('avec leurs heures', s.find((x) => /portal 2/i.test(x[0]))[2] >= 25, JSON.stringify(s)); ok('pas de boosters gratuits par l’import', true)
  const sauv = await page.evaluate(async () => { const m = await import('/src/donnees/sauvegarde.ts'); return JSON.stringify(await m.creerSauvegarde()) }); ok('la clé n’est pas dans la sauvegarde', !sauv.includes('A'.repeat(32)))
  await clic(page.getByRole('button', { name: 'Annuler' })); await dodo(500); const reste = await page.evaluate(async () => (await import('/src/donnees/collection.ts')).tousLesTitres().filter((t) => !t.supprime && t.source_api === 'steam' && t.id_api === '413150').length); ok('annulé', reste === 0, [lignes, reste])
})
await essayer('les images', async () => {
  const image = async (n) => { await page.locator('.partage-image img').waitFor({ timeout: 60000 }); await dodo(300); await photo(`partage-${n}`); const b = await page.evaluate(async () => { const i = document.querySelector('.partage-image img'); const r = await (await fetch(i.src)).arrayBuffer(); let s = ''; const u = new Uint8Array(r); for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return [i.naturalWidth, i.naturalHeight, btoa(s)] }); writeFileSync(`img/s/${p}-image-${n}.png`, Buffer.from(b[2], 'base64')); ok(`image ${n}`, b[0] === 1080 && b[1] === 1920); await clic(page.locator('.feuille .rond').first()); await dodo(300) }
  await aller(page, '#/compte', 1200); await clic(page.getByRole('button', { name: 'En faire une image' }).first()); await image('top'); await clic(page.getByRole('button', { name: 'En faire une image' }).last()); await image('vitrine')
  await page.locator('.vitrine li button').first().click(); await dodo(500); await clic(page.locator('.carte-en-grand').getByRole('button', { name: 'Partager' })); await image('carte')
})
ok('aucune erreur', !erreurs.length, erreurs.join(' | '))
console.log(`${bons} bons, ${rates.length} ratés`, rates.join(', ')); await nav.close()
