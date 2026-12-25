// Fabrique la liste des classiques avec les recherches de l'appli elle-même
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import * as listes from './listes.mjs'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const nav = await chromium.launch({ channel: process.env.CANAL }), page = await (await nav.newContext({ locale: 'fr-FR' })).newPage()
await page.goto('http://localhost:1420/'); await page.waitForSelector('.appli')
const RYTHME = { film: 1100, serie: 700, jeu: 1100, manga: 2600, anime: 2600 }
const sortie = {}, rapport = []
async function un(type, { q, a }) {
  for (let i = 0; i < 4; i++) {
    const r = await page.evaluate(async ([type, q]) => {
      const { chercher } = await import('/src/catalogues/index.ts'), { simplifier } = await import('/src/modele.ts')
      try { return (await chercher(type, q, null)).map((x) => ({ s: x.infos.source_api, i: x.infos.id_api, t: x.titre, a: x.annee, p: x.affiche, w: x.wikidata, n: simplifier(x.titre), o: (x.autresTitres ?? []).slice(0, 4), f: x.precision, qs: simplifier(q) })) } catch (e) { return { erreur: String(e) } }
    }, [type, q])
    if (r.erreur) { console.log('…', type, q, r.erreur); await pause(9000 * (i + 1)); continue }
    const bon = (x) => !a || Math.abs(Number(x.a) - Number(a)) <= 1
    const choix = r.find((x) => bon(x) && x.n === x.qs && x.p) ?? r.find((x) => bon(x) && x.p) ?? null
    if (!choix) rapport.push(`${type} | ${q} (${a}) | RIEN | ${r.slice(0, 4).map((x) => `${x.t} ${x.a} ${x.p ? '' : 'sans image'}`).join(' ; ')}`)
    else { rapport.push(`${type} | ${q} (${a ?? ''}) | ${choix.t} ${choix.a} [${choix.s}:${choix.i}]`); (sortie[type] ??= []).push(choix) }
    return
  }
  rapport.push(`${type} | ${q} | ÉCHEC`)
}
const couloir = async (types) => { for (const t of types) for (const x of listes[t]) { await un(t, x); await pause(RYTHME[t]) } }
await Promise.all([couloir(['film', 'jeu']), couloir(['serie']), couloir(['manga', 'anime'])])
writeFileSync('classiques.json', JSON.stringify(sortie)); writeFileSync('rapport.txt', rapport.join('\n'))
console.log(rapport.join('\n')); console.log(Object.entries(sortie).map(([t, l]) => `${t} ${l.length}`).join(', ')); await nav.close()
