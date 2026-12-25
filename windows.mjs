// Sur un vrai Windows : installe la V1, la remplit, installe la V2 par-dessus, et vérifie que rien n'est perdu.
import { spawn, execFileSync, execSync } from 'node:child_process'
import { mkdirSync, existsSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { pause } from './pilote.mjs'
mkdirSync('photos', { recursive: true })
const DOSSIER = join(process.env.LOCALAPPDATA, 'Ma Collec'), EXE = join(DOSSIER, 'ma-collec.exe')
let n = 0, rates = 0
const ok = (nom, v, plus = '') => { if (v) console.log(`  ok ${++n}. ${nom} ${plus}`); else { rates++; console.log(`  ✗ RATÉ : ${nom} ${plus}`) } }
const bureau = (f) => { try { execSync(`powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $i.Save('${resolve('photos', f).replaceAll('\\', '\\\\')}')"`) } catch (e) { console.log('photo du bureau impossible', String(e).slice(0, 100)) } }
const installer = (f) => { console.log('installe', f); const t = Date.now(); execFileSync(resolve(f), ['/S'], { stdio: 'inherit' }); console.log('  fait en', Date.now() - t, 'ms ;', existsSync(EXE), readdirSync(DOSSIER).join(', ')) }
// l'appli est lancée normalement ; on se branche ensuite sur son moteur (WebView2), sans rien changer à ses dossiers
const lancer = async () => {
  const p = spawn(EXE, [], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9222' }, stdio: 'ignore', detached: true }); p.unref()
  return brancher()
}
const brancher = async () => {
  let nav
  for (let i = 0; !nav; i++) { try { nav = await chromium.connectOverCDP('http://127.0.0.1:9222', { timeout: 5000 }) } catch (e) { if (i > 60) { bureau('erreur-lancement.png'); throw new Error('moteur injoignable : ' + e.message.slice(0, 200)) } await pause(700) } }
  let page
  for (let i = 0; !page && i < 60; i++) { page = nav.contexts()[0]?.pages().find((x) => !x.url().startsWith('devtools')); if (!page) await pause(300) }
  const cdp = await page.context().newCDPSession(page)
  const js = async (code, ...args) => { const r = await cdp.send('Runtime.evaluate', { expression: `(function () { ${code} }).apply(null, ${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value }
  return {
    page, js,
    attendre: async (code, ms = 20000) => { const f = Date.now() + ms; for (;;) { const v = await js(code).catch(() => null); if (v) return v; if (Date.now() > f) throw new Error('délai : ' + code.slice(0, 200)); await pause(250) } },
    photo: (f) => page.screenshot({ path: f }), taper: (css, t) => (/fichier$/.test(css) ? page.setInputFiles(css, t) : page.fill(css, t)),
    clicTexte: (t) => page.getByRole('button', { name: t }).first().click(), survoler: (css) => page.locator(css).first().hover(),
    glisser: async (de, vers) => {
      const x = await page.locator(de).first().boundingBox(), y = await page.locator(vers).first().boundingBox()
      await page.mouse.move(x.x + x.width / 2, x.y + x.height / 2); await page.mouse.down(); await page.mouse.move(x.x + 40, x.y + 40, { steps: 5 })
      await page.mouse.move(y.x + y.width / 2, y.y + y.height / 2, { steps: 14 }); await pause(300); await page.mouse.up()
    },
    fermer: async () => { await nav.close().catch(() => {}); fermerAppli() },
  }
}
const ouverte = () => { try { return /ma-collec/i.test(execSync('tasklist /FI "IMAGENAME eq ma-collec.exe" /NH').toString()) } catch { return false } }
const fermerAppli = () => { try { execSync('taskkill /IM ma-collec.exe', { stdio: 'pipe' }) } catch {} for (let i = 0; i < 20 && ouverte(); i++) execSync('powershell -NoProfile -Command "Start-Sleep -Milliseconds 300"'); console.log('  appli fermée :', !ouverte()) }
const titres = "return Number(document.querySelector('a[href=\"#/collec\"] i')?.textContent ?? 0)"
try {
  if (process.argv.includes('v1')) {
    installer('v1.exe')
    const a = await lancer(); await a.attendre("return !!document.querySelector('.appli, .panne')")
    ok('la V1 démarre', await a.js("return !document.querySelector('.panne')"))
    await a.js("location.hash = '#/reglages'; dispatchEvent(new PopStateEvent('popstate'))"); await a.attendre("return !!document.querySelector('#import-fichier')")
    await a.taper('#import-fichier', resolve('demo-v1.json')); await pause(3000); await a.photo('photos/0-v1.png')
    await a.js("location.hash = '#/collec'; dispatchEvent(new PopStateEvent('popstate'))"); await pause(1500)
    ok('la V1 est remplie', /38 titres/.test(await a.js("return document.querySelector('.scene').innerText")))
    await a.fermer(); await pause(2500)
  }
  installer('v2.exe')
  let a = await lancer(); await a.attendre("return !!document.querySelector('.appli, .panne')", 30000)
  ok('la V2 démarre', await a.js("return !document.querySelector('.panne')"), await a.js("return document.querySelector('.panne')?.innerText ?? navigator.userAgent"))
  await pause(2500); await a.photo('photos/1-nouveautes.png'); await a.js("[...document.querySelectorAll('.nouveautes button')].at(-1)?.click()"); await pause(3500); await a.photo('photos/1-accueil.png'); bureau('1-bureau.png')
  ok('les 38 titres de la V1 sont là', await a.js(titres) === 38, String(await a.js(titres)))
  const aller = async (h, ms = 2500) => { await a.js("location.hash = arguments[0]; dispatchEvent(new PopStateEvent('popstate'))", h); await pause(ms) }
  await aller('#/biblio/film', 3500); await a.photo('photos/2-films.png')
  ok('les étagères', await a.js("return document.querySelectorAll('.place').length") === 13, await a.js("return [...document.querySelectorAll('.nom')].map(n => n.textContent).join(' | ')"))
  await a.survoler('.place:nth-child(4) > a'); await pause(1200); await a.photo('photos/3-survol.png'); ok('le livre sort au survol', await a.js("return document.querySelectorAll('.livre.sorti').length") === 1)
  const prem = await a.js("return document.querySelector('.etagere:nth-of-type(2) .place > a').getAttribute('aria-label')")
  await a.glisser('.etagere:nth-of-type(2) .place:first-child > a', '.etagere:nth-of-type(3) .niche'); await pause(1500); await a.photo('photos/4-glisse.png')
  ok('glisser vers une autre étagère', (await a.js("return document.querySelector('.etagere:nth-of-type(3)').innerHTML")).includes(prem.split(',')[0].replace(/'/g, "'")), prem)
  // la 2.1 : choisir, déplacer d'un coup, annuler, chercher
  const l = a.page.locator('.etagere:nth-of-type(3) .place > a')
  await l.nth(0).click({ modifiers: ['Control'] }); await l.nth(3).click({ modifiers: ['Shift'] }); await pause(700); await a.photo('photos/4-selection.png')
  ok('Ctrl+clic puis Maj+clic : 4 films', (await a.js("return document.querySelector('.barre-selection')?.textContent ?? ''")).includes('4 films'))
  const vus = () => a.js("return Number(document.querySelector('.etagere:nth-of-type(2) .nom i').textContent)"), v0 = await vus()
  const b = await l.nth(1).boundingBox(); await a.page.mouse.move(b.x + 10, b.y + 60); await a.page.mouse.down(); await a.page.mouse.move(b.x + 60, b.y + 40, { steps: 6 }); await pause(500)
  const q = await a.page.locator('.quai [data-quai]').nth(1).boundingBox(); await a.page.mouse.move(q.x + 60, q.y + 20, { steps: 12 }); await pause(300); await a.photo('photos/4-quai.png'); await a.page.mouse.up(); await pause(1500)
  ok('le paquet lâché sur une étagère de la liste', await vus() === v0 + 4, `${v0} → ${await vus()}`)
  await a.page.keyboard.press('Control+z'); await pause(900); ok('Ctrl+Z', await vus() === v0)
  await a.page.keyboard.press('Control+k'); await pause(500); await a.page.keyboard.type('whip'); await pause(500); await a.photo('photos/4-ctrlk.png'); ok('Ctrl+K', (await a.js("return document.querySelector('#recherche-liste')?.textContent ?? ''")).includes('Whiplash')); await a.page.keyboard.press('Escape'); await pause(500)
  await a.clicTexte('Ajouter une étagère'); await pause(800); await a.js("const c = document.querySelector('.nom-champ'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(c, 'Mes préférés'); c.blur()"); await pause(800)
  for (const t of ['serie', 'jeu', 'manga', 'anime']) { await aller(`#/biblio/${t}`, 3000); await a.photo(`photos/5-${t}.png`) }
  await a.js("document.querySelector('.place > a').click()"); await pause(4500); await a.photo('photos/6-fiche.png'); ok('la fiche', await a.js("return !!document.querySelector('.fiche h1')"), await a.js("return document.querySelector('.fiche h1')?.textContent"))
  ok('acteurs ou personnages trouvés', await a.attendre("return document.querySelectorAll('.role figcaption').length || null", 25000).catch(() => 0), String(await a.js("return document.querySelectorAll('.role figcaption').length")))
  await a.js("document.querySelector('.scene').scrollTo(0, 620)"); await pause(1500); await a.photo('photos/7-acteurs.png')
  await aller('#/ajouter', 800); await a.photo('photos/8-classiques.png'); await a.taper('#ajouter-recherche', 'one piece'); await pause(9000); await a.photo('photos/8-recherche.png')
  const r = await a.js("return [...document.querySelectorAll('.resultats section')].map(s => s.querySelector('h2').textContent + ' : ' + (s.querySelector('.erreur')?.textContent ?? s.querySelectorAll('.resultat').length)).join(' | ')")
  ok('les cinq catalogues répondent', !/répondu/.test(r) && (r.match(/ : [1-9]/g) ?? []).length === 5, r)
  await aller('#/calendrier'); await a.photo('photos/9-calendrier.png'); await aller('#/compte'); await a.photo('photos/10-compte.png'); await aller('#/reglages'); await a.photo('photos/11-reglages.png')
  // un classique coché d'un clic
  await aller('#/ajouter', 1500); await a.js("const c = document.querySelector('#ajouter-recherche'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(c, ''); c.dispatchEvent(new Event('input', { bubbles: true }))"); await pause(1500)
  const avant = await a.js(titres); await a.js("document.querySelector('.idee-choix button').click()"); await pause(1500); ok('un classique coché', await a.js(titres) === avant + 1, String(await a.js(titres)))
  // la 3.0 : catalogue, booster, image de carte
  for (const t of ['film', 'jeu', 'anime']) { await aller(`#/catalogue/${t}`, 3500); await a.photo(`photos/13-cat-${t}.png`); ok(`catalogue ${t}`, await a.js("return document.querySelectorAll('.case').length") > 8, await a.js("return document.querySelector('.page-titre p').textContent")) }
  await aller('#/boosters', 2500); await a.photo('photos/14-boosters.png'); await a.page.locator('.presentoir-paquet').first().click(); await pause(1500); await a.photo('photos/14-paquet.png'); await a.page.locator('.a-dechirer').click(); await a.page.locator('.a-retourner').waitFor(); await pause(800); await a.page.locator('.a-retourner').click({ force: true }); await pause(1500); await a.photo('photos/14-carte.png')
  await a.page.getByRole('button', { name: 'Passer' }).click(); await pause(1500); await a.photo('photos/14-bilan.png'); ok('6 cartes', await a.js("return document.querySelectorAll('.etape-bilan li').length") === 6)
  await a.page.locator('.etape-bilan li button').first().click(); await pause(900); await a.page.getByRole('button', { name: "Changer l'image" }).click(); await pause(6000); await a.photo('photos/14-image.png'); ok("d'autres images proposées", await a.js("return document.querySelectorAll('.autres-images img').length") > 0, String(await a.js("return document.querySelectorAll('.autres-images img').length")))
  await a.page.keyboard.press('Escape'); await pause(300); await a.page.locator('.carte-en-grand .fermer').click(); await pause(300); await a.page.getByRole('button', { name: /album/ }).click(); await pause(1500)
  // la 3.1 : sets, vitrine, idées, mini-jeu, image enregistrée, Steam
  await a.page.locator('.album-grille li button').first().click(); await pause(700); await a.page.getByRole('button', { name: 'Mettre en vitrine' }).click(); await pause(500); await a.page.locator('.carte-en-grand .fermer').click(); await pause(700); await a.photo('photos/15-boosters.png'); ok('en vitrine', await a.js("return document.querySelectorAll('.vitrine li:not(.vitrine-place)').length") === 1)
  // la 3.2 : plusieurs boosters, saut à la légendaire
  await aller('#/', 500); await aller('#/boosters', 1500); await a.page.fill('#combien-nombre', '2'); await a.photo('photos/16-combien.png'); await a.page.locator('.combien .bouton').click(); await a.page.locator('.a-dechirer').waitFor(); await pause(1000); await a.page.locator('.a-dechirer').click(); await a.page.locator('.a-retourner').waitFor(); await pause(800); ok('2 boosters ouverts ensemble', /sur 2/.test(await a.js("return document.querySelector('.etape-lequel').textContent")))
  for (let i = 0; i < 13 && !(await a.js("return !!document.querySelector('.etape-bilan')")); i++) { await a.page.locator('.sauter').click(); await a.attendre("return !!(document.querySelector('.a-retourner.face') || document.querySelector('.etape-bilan'))"); await pause(2000) }
  await a.photo('photos/16-bilan.png'); ok('sauté jusqu’au bilan', await a.js("return document.querySelectorAll('.etape-bilan li').length") > 6); await a.page.getByRole('button', { name: /album/ }).click(); await pause(800)
  await aller('#/boosters/sets', 2500); await a.photo('photos/15-sets.png'); ok('les sets', await a.js("return document.querySelectorAll('.set').length") > 80)
  await aller('#/', 5000); await a.page.locator('.pour-toi').scrollIntoViewIfNeeded(); await pause(3000); await a.photo('photos/15-idees.png'); ok('ça devrait te plaire', await a.js("return document.querySelectorAll('.proposition').length") > 5)
  await aller('#/plus-ou-moins', 5000); await a.photo('photos/15-jeu.png'); await a.page.locator('.duel-affiches button').first().click(); await pause(900); ok('plus ou moins', await a.js("return document.querySelectorAll('.duel-valeur').length") === 2); await a.photo('photos/15-jeu2.png')
  await aller('#/compte', 2500); await a.page.getByRole('button', { name: 'En faire une image' }).first().click(); await a.page.locator('.partage-image img').waitFor({ timeout: 40000 }); await pause(500); await a.photo('photos/15-partage.png'); ok('image du top 5', await a.js("return document.querySelector('.partage-image img').naturalHeight") === 1920)
  await a.page.getByRole('button', { name: 'Copier' }).click(); await pause(1500); ok('image copiée', /Image copiée/.test(await a.js("return document.querySelector('.annonces').textContent")), await a.js("return document.querySelector('.annonces').textContent"))
  a.page.getByRole('button', { name: 'Enregistrer' }).click().catch(() => {}); await pause(3500); bureau('15-enregistrer.png'); execSync('powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait(\'{ENTER}\')"'); await pause(2500); ok('image enregistrée sur le disque', /Image enregistrée/.test(await a.js("return document.querySelector('.annonces').textContent")), await a.js("return document.querySelector('.annonces').textContent")); await a.page.keyboard.press('Escape'); await pause(500)
  await aller('#/reglages', 1500); await a.page.fill('#steam-cle', '0123456789ABCDEF0123456789ABCDEF'); await a.page.fill('#steam-profil', '76561197960435530'); await a.page.getByRole('button', { name: 'Voir mes jeux' }).click(); await pause(5000); await a.photo('photos/15-steam.png'); ok('Steam répond (clé bidon refusée)', /refuse cette clé/.test(await a.js("return document.querySelector('#steam .erreur')?.textContent ?? ''")), await a.js("return document.querySelector('#steam .erreur')?.textContent ?? 'rien'"))
  // la 3.3 : épisodes, revu, sagas, combat, trophées
  await a.js("location.hash = '#/biblio/serie'; dispatchEvent(new PopStateEvent('popstate'))"); await pause(1800); await a.js("[...document.querySelectorAll('.place > a')].find((x) => /Walking Dead/.test(x.getAttribute('aria-label'))).click()"); await a.page.locator('.episodes-ligne').waitFor({ timeout: 25000 }); await a.page.locator('.episodes-ligne').click(); await pause(700); ok('les épisodes', await a.js("return document.querySelectorAll('.episodes-corps li').length") > 5); await a.photo('photos/17-episodes.png')
  await aller('#/sagas', 3000); ok('62 sagas', await a.js("return document.querySelectorAll('.saga').length") === 62); await a.photo('photos/17-sagas.png')
  await aller('#/combat', 2500); await a.page.getByRole('button', { name: 'Meilleure équipe' }).click(); await pause(900); await a.photo('photos/17-combat.png'); await a.page.getByRole('button', { name: 'Combattre' }).click()
  for (let i = 0; i < 5; i++) { await a.attendre("return !!document.querySelector('.ma-main.a-toi button:not(:disabled)')"); await pause(500); await a.page.locator('.ma-main button').first().click({ force: true }); await a.attendre("return !!document.querySelector('.table.choc')"); if (i === 1) await a.photo('photos/17-choc.png'); await pause(600) }
  await a.page.locator('.arene-fin').waitFor(); await pause(600); await a.photo('photos/17-fin.png'); ok('un combat jusqu’au bout', true); await a.page.locator('.arene-fin button').click(); await pause(500)
  // la 4.0 : la pièce en 3D
  await aller('#/piece', 500); await a.page.locator('.piece canvas.prete').waitFor({ timeout: 60000 }); await pause(9000); await a.photo('photos/18-piece.png'); ok('la pièce en 3D', true)
  await a.page.locator('.piece-lieux button', { hasText: 'Films' }).click(); await pause(6000); await a.photo('photos/18-films.png'); ok('devant les films', await a.js("return document.querySelector('.piece-lieux [aria-current]').textContent") === 'Films')
  await a.page.locator('.piece-sortir').click(); await pause(1500); ok('sorti de la pièce', await a.js("return !document.querySelector('.piece')"))
  await aller('#/compte', 4000); ok('les trophées', await a.js("return document.querySelectorAll('.trophees li').length") === 8)
  await a.fermer(); await pause(2500)
  a = await lancer(); await a.attendre("return !!document.querySelector('.appli')"); await pause(1500); await a.js("location.hash = '#/biblio/film'; dispatchEvent(new PopStateEvent('popstate'))"); await pause(2500)
  ok("tout est gardé après avoir fermé l'appli", (await a.js("return [...document.querySelectorAll('.nom')].map(n => n.textContent).join(' | ')")).includes('Mes préférés')); await a.photo('photos/12-relance.png'); await aller('#/boosters', 2500); ok('les cartes aussi', await a.js("return document.querySelectorAll('.album-grille li').length") > 12)
  await a.fermer()
} catch (e) { rates++; console.log('ARRÊT', e.message.slice(0, 700)); bureau('erreur.png') }
console.log(`${n} réussis, ${rates} ratés`); process.exit(rates ? 1 : 0)
