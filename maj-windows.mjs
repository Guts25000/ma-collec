// Sur un vrai Windows : la mise à jour en un clic, de la 2.0.0 à la 2.0.1, sans rien perdre.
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
const { createServer } = await import('node:http'), { readFileSync } = await import('node:fs')
const versionInstallee = () => execSync(`powershell -NoProfile -Command "(Get-Item '${EXE}').VersionInfo.ProductVersion"`).toString().trim()
let demandes = []
createServer((q, r) => {
  demandes.push(q.url)
  if (q.url === '/latest.json') { r.setHeader('content-type', 'application/json'); return r.end(JSON.stringify({ version: '2.0.1', notes: "Une version d'essai.", pub_date: '2026-12-25T03:00:00Z', platforms: { 'windows-x86_64': { signature: readFileSync('maj/apres.sig', 'utf8'), url: 'http://127.0.0.1:8300/apres.exe' } } })) }
  r.end(readFileSync('maj/apres.exe'))
}).listen(8300, '127.0.0.1')
try {
  installer('maj/avant.exe'); console.log('version', versionInstallee())
  let a = await lancer(); await a.attendre("return !!document.querySelector('.appli')"); await pause(1500)
  await a.js("location.hash = '#/reglages'; dispatchEvent(new PopStateEvent('popstate'))"); await a.attendre("return !!document.querySelector('#import-fichier')")
  await a.taper('#import-fichier', resolve('demo.json')); await pause(4000)
  ok('la nouvelle version est annoncée toute seule', await a.attendre("return document.body.innerText.includes('2.0.1')", 25000))
  await a.photo('photos/m1-annonce.png'); bureau('m1-bureau.png')
  await a.js("[...document.querySelectorAll('button')].find((x) => x.textContent === 'Mettre à jour').click()")
  for (let i = 0; i < 12; i++) { await pause(700); if (i === 2 || i === 6) bureau(`m2-pendant-${i}.png`) }
  for (let i = 0; i < 60 && !versionInstallee().startsWith('2.0.1'); i++) await pause(1000)
  ok("la 2.0.1 est installée par l'appli", versionInstallee().startsWith('2.0.1'), versionInstallee()); await pause(6000); bureau('m3-apres.png')
  ok("l'appli s'est rouverte toute seule", ouverte())
  if (!ouverte()) await lancer()
  a = await brancher(); await a.attendre("return !!document.querySelector('.appli')"); await pause(2500)
  ok('les titres sont toujours là', await a.js("return document.querySelector('a[href=\"#/collec\"] i')?.textContent") === '38', await a.js("return document.querySelector('a[href=\"#/collec\"] i')?.textContent"))
  await a.js("location.hash = '#/reglages'; dispatchEvent(new PopStateEvent('popstate'))"); await pause(2000); await a.js("document.querySelector('.scene').scrollTo(0, 9999)"); await pause(800); await a.photo('photos/m4-reglages.png')
  ok('Réglages affiche 2.0.1', (await a.js("return document.querySelector('.scene').innerText")).includes('2.0.1'))
  await a.fermer()
} catch (e) { rates++; console.log('ARRÊT', e.message.slice(0, 700)); bureau('erreur-maj.png') }
console.log(demandes.join(', ')); console.log(`${n} réussis, ${rates} ratés`); process.exit(rates ? 1 : 0)
