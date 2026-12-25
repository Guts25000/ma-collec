import { createRequire } from 'node:module'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const require = createRequire(import.meta.url)
export const moteurs = require('playwright')
const ici = new URL('.', import.meta.url).pathname

/** chaque réponse d'Internet est gardée sur le disque : les essais sont rapides et ne fatiguent pas les catalogues */
async function garder(route) {
  const q = route.request()
  const cle = createHash('sha1').update(`${q.method()} ${q.url()} ${q.postData() ?? ''}`).digest('hex')
  const f = `${ici}cache/${cle}`
  if (existsSync(`${f}.json`)) {
    const { status, headers } = JSON.parse(readFileSync(`${f}.json`, 'utf8'))
    return route.fulfill({ status, headers, body: readFileSync(`${f}.bin`) })
  }
  try {
    const r = await route.fetch({ timeout: 25000 })
    const body = await r.body()
    const headers = { 'content-type': r.headers()['content-type'] ?? 'application/octet-stream', 'access-control-allow-origin': '*' }
    if (r.ok() || r.status() === 404) { writeFileSync(`${f}.bin`, body); writeFileSync(`${f}.json`, JSON.stringify({ status: r.status(), headers, url: q.url() })) }
    await route.fulfill({ status: r.status(), headers, body })
  } catch { await route.abort().catch(() => {}) }
}

export async function ouvrir({ tel = false, taille, url = 'http://localhost:1420/', reduit = false, sansCache = false, echelle } = {}) {
  const moteur = process.env.MOTEUR ?? 'chromium', chrome = moteur === 'chromium'
  const nav = await moteurs[moteur].launch()
  const ctx = await nav.newContext({ viewport: taille ?? (tel ? { width: 393, height: 852 } : { width: 1440, height: 900 }), deviceScaleFactor: echelle ?? (tel ? 2 : 1), hasTouch: tel && chrome, isMobile: tel && chrome, locale: 'fr-FR', reducedMotion: reduit ? 'reduce' : 'no-preference', permissions: chrome ? ['clipboard-read', 'clipboard-write'] : [] })
  const page = await ctx.newPage()
  page.journal = []
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) page.journal.push(`${m.type()}: ${m.text().slice(0, 300)}`) })
  page.on('pageerror', (e) => page.journal.push(`EXCEPTION: ${e.message}`))
  if (false) await ctx.route((u) => u.pathname === '/relais' || !['localhost', '127.0.0.1'].includes(u.hostname), garder)
  await page.goto(url)
  await page.waitForSelector('.appli, .panne')
  return { nav, ctx, page }
}
export async function charger(page, fichier = `${ici}../demo.json`) {
  const texte = readFileSync(fichier, 'utf8')
  await page.evaluate(async (t) => (await import('/src/donnees/sauvegarde.ts')).importer(t), texte)
  await page.waitForTimeout(300)
}
export const aller = async (page, h, ms = 900) => { await page.evaluate(async (h) => (await import('/src/route.ts')).aller(h), h); await page.waitForTimeout(ms) }
export const idDe = (page, titre) => page.evaluate(async (n) => (await import('/src/donnees/collection.ts')).tousLesTitres().find((t) => t.titre === n && !t.supprime)?.id, titre)
