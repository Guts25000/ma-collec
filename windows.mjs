// Sur un vrai Windows : installe la V1, la remplit, installe la V2 par-dessus, et vérifie que rien n'est perdu.
import { spawn, execFileSync, execSync } from 'node:child_process'
import { mkdirSync, existsSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { session, pause } from './pilote.mjs'
mkdirSync('photos', { recursive: true })
const DOSSIER = join(process.env.LOCALAPPDATA, 'Ma Collec'), EXE = join(DOSSIER, 'ma-collec.exe')
let n = 0, rates = 0
const ok = (nom, v, plus = '') => { if (v) console.log(`  ok ${++n}. ${nom} ${plus}`); else { rates++; console.log(`  ✗ RATÉ : ${nom} ${plus}`) } }
const bureau = (f) => { try { execSync(`powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $i.Save('${resolve('photos', f).replaceAll('\\', '\\\\')}')"`) } catch (e) { console.log('photo du bureau impossible', String(e).slice(0, 100)) } }
const installer = (f) => { console.log('installe', f); const t = Date.now(); execFileSync(resolve(f), ['/S'], { stdio: 'inherit' }); console.log('  fait en', Date.now() - t, 'ms ;', existsSync(EXE), readdirSync(DOSSIER).join(', ')) }
const pilote = spawn(join(process.env.EDGEWEBDRIVER ?? 'C:\\SeleniumWebDrivers\\EdgeDriver', 'msedgedriver.exe'), ['--port=9515', '--log-level=WARNING'], { stdio: 'inherit' })
await pause(2000)
const lancer = () => session('http://127.0.0.1:9515', { browserName: 'webview2', 'ms:edgeOptions': { binary: EXE, args: [], webviewOptions: {} } })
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
  await pause(3500); await a.photo('photos/1-accueil.png'); bureau('1-bureau.png')
  ok('les 38 titres de la V1 sont là', await a.js(titres) === 38, String(await a.js(titres)))
  const aller = async (h, ms = 2500) => { await a.js("location.hash = arguments[0]; dispatchEvent(new PopStateEvent('popstate'))", h); await pause(ms) }
  await aller('#/biblio/film', 3500); await a.photo('photos/2-films.png')
  ok('les étagères', await a.js("return document.querySelectorAll('.place').length") === 13, await a.js("return [...document.querySelectorAll('.nom')].map(n => n.textContent).join(' | ')"))
  await a.survoler('.place:nth-child(4) > a'); await pause(1200); await a.photo('photos/3-survol.png'); ok('le livre sort au survol', await a.js("return document.querySelectorAll('.livre.sorti').length") === 1)
  const prem = await a.js("return document.querySelector('.etagere:nth-of-type(2) .place > a').getAttribute('aria-label')")
  await a.glisser('.etagere:nth-of-type(2) .place:first-child > a', '.etagere:nth-of-type(3) .niche'); await pause(1500); await a.photo('photos/4-glisse.png')
  ok('glisser vers une autre étagère', (await a.js("return document.querySelector('.etagere:nth-of-type(3)').innerHTML")).includes(prem.split(',')[0].replace(/'/g, "'")), prem)
  await a.clicTexte('Ajouter une étagère'); await pause(800); await a.js("const c = document.querySelector('.nom-champ'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(c, 'Mes préférés'); c.blur()"); await pause(800)
  for (const t of ['serie', 'jeu', 'manga', 'anime']) { await aller(`#/biblio/${t}`, 3000); await a.photo(`photos/5-${t}.png`) }
  await a.js("document.querySelector('.place > a').click()"); await pause(4500); await a.photo('photos/6-fiche.png'); ok('la fiche', await a.js("return !!document.querySelector('.fiche h1')"), await a.js("return document.querySelector('.fiche h1')?.textContent"))
  ok('acteurs ou personnages trouvés', await a.attendre("return document.querySelectorAll('.role figcaption').length || null", 25000).catch(() => 0), String(await a.js("return document.querySelectorAll('.role figcaption').length")))
  await a.js("document.querySelector('.scene').scrollTo(0, 620)"); await pause(1500); await a.photo('photos/7-acteurs.png')
  await aller('#/ajouter', 800); await a.taper('#ajouter-recherche', 'dune'); await pause(9000); await a.photo('photos/8-recherche.png')
  const r = await a.js("return [...document.querySelectorAll('.resultats section')].map(s => s.querySelector('h2').textContent + ' : ' + (s.querySelector('.erreur')?.textContent ?? s.querySelectorAll('.resultat').length)).join(' | ')")
  ok('les cinq catalogues répondent', !/répondu/.test(r) && (r.match(/ : [1-9]/g) ?? []).length === 5, r)
  await aller('#/calendrier'); await a.photo('photos/9-calendrier.png'); await aller('#/compte'); await a.photo('photos/10-compte.png'); await aller('#/reglages'); await a.photo('photos/11-reglages.png')
  await a.fermer(); await pause(2500)
  a = await lancer(); await a.attendre("return !!document.querySelector('.appli')"); await pause(1500); await a.js("location.hash = '#/biblio/film'; dispatchEvent(new PopStateEvent('popstate'))"); await pause(2500)
  ok("tout est gardé après avoir fermé l'appli", (await a.js("return [...document.querySelectorAll('.nom')].map(n => n.textContent).join(' | ')")).includes('Mes préférés')); await a.photo('photos/12-relance.png')
  await a.fermer()
} catch (e) { rates++; console.log('ARRÊT', e.message.slice(0, 700)); bureau('erreur.png') }
pilote.kill(); console.log(`${n} réussis, ${rates} ratés`); process.exit(rates ? 1 : 0)
