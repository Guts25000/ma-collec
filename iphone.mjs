// Dans le vrai Safari d'un iPhone (simulateur de Xcode), avec la version web de l'appli
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { session, pause } from './pilote.mjs'
mkdirSync('photos', { recursive: true })
const pilote = spawn('safaridriver', ['-p', '9516'], { stdio: 'inherit' }); await pause(2500)
let n = 0, rates = 0
const ok = (nom, v, plus = '') => { if (v) console.log(`  ok ${++n}. ${nom} ${plus}`); else { rates++; console.log(`  ✗ RATÉ : ${nom} ${plus}`) } }
let a
try {
  for (let i = 0; ; i++) { try { a = await session('http://127.0.0.1:9516', { browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceType': 'iPhone' }); break } catch (e) { console.log('essai', i, e.message.slice(0, 200)); if (i > 5) throw e; await pause(15000) } }
  console.log(JSON.stringify(a.infos).slice(0, 300))
  await a.aller('http://localhost:1420/'); await a.attendre("return !!document.querySelector('.appli, .panne')", 60000); await pause(2000); await a.photo('photos/i0-vide.png')
  ok("l'appli s'ouvre dans Safari", await a.js("return !document.querySelector('.panne')"), await a.js('return navigator.userAgent'))
  await a.jsa("await (await import('/src/donnees/sauvegarde.ts')).importer(a[0])", readFileSync('demo.json', 'utf8'))
  await a.jsa("await (await import('/src/donnees/collection.ts')).changerProfil({ pseudo: 'Guts', phrase: 'Trop de jeux' })")
  const aller = async (h, nom, ms = 3500) => { await a.jsa("(await import('/src/route.ts')).aller(a[0])", h); await pause(ms); await a.photo(`photos/i-${nom}.png`) }
  await aller('#/', 'accueil', 6000); await aller('#/biblio/film', 'films'); await aller('#/biblio/jeu', 'jeux'); await aller('#/biblio/manga', 'mangas')
  ok('les étagères', await a.js("return document.querySelectorAll('.place').length") === 4)
  const id = await a.jsa("return (await import('/src/donnees/collection.ts')).tousLesTitres().find((t) => t.titre === 'The Walking Dead').id")
  await aller(`#/fiche/${id}`, 'fiche', 5000); await a.js("document.querySelector('.scene').scrollTo(0, 620)"); await pause(2500); await a.photo('photos/i-fiche2.png')
  ok('la fiche', await a.js("return !!document.querySelector('.fiche h1')"))
  await aller('#/calendrier', 'calendrier'); await aller('#/compte', 'compte'); await aller('#/ajouter', 'ajouter', 7000)
  ok('des classiques proposés', await a.js("return document.querySelectorAll('.idee').length") === 24)
  await a.js("document.querySelector('.idee-choix button').click()"); await pause(2000); await a.photo('photos/i-classique.png')
  ok('un classique coché', await a.js("return document.querySelectorAll('.idee').length") === 24)
  await aller('#/retro/2026', 'retro', 4000); await aller('#/ajouter', 'ajouter2', 1500)
  await a.jsa("const c = document.querySelector('#ajouter-recherche'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(c, 'dune'); c.dispatchEvent(new Event('input', { bubbles: true }))"); await pause(8000); await a.photo('photos/i-recherche.png')
  ok('des résultats', await a.js("return document.querySelectorAll('.resultat').length") > 8, String(await a.js("return document.querySelectorAll('.resultat').length")))
  // la version en ligne, telle qu'il l'ouvrira
  await a.aller('https://guts25000.github.io/ma-collec/'); await a.attendre("return !!document.querySelector('.appli, .panne')", 60000); await pause(4000); await a.photo('photos/i-en-ligne.png')
  ok('la version en ligne marche', await a.js("return !document.querySelector('.panne')"), await a.js("return document.querySelector('.scene').innerText.slice(0, 160)"))
} catch (e) { rates++; console.log('ARRÊT', e.message.slice(0, 700)); await a?.photo('photos/i-erreur.png').catch(() => {}) }
await a?.fermer(); pilote.kill(); console.log(`${n} réussis, ${rates} ratés`); process.exit(rates ? 1 : 0)
