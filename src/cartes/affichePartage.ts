/** Dessine une image verticale (1080 × 1920, la taille d'une story) : ton top 5, une carte ou ta vitrine. Tout se fait sur ton appareil. */
import { image as telecharger } from '../catalogues/http'
import { couleursDeLAffiche } from '../composants/couleurs'
import { imageChoisie } from '../donnees/imagesChoisies'
import type { Titre } from '../modele'
import bois from '../bois/noyer.webp'
import { cleImage, trouverImage } from './Carte'
import { NOM_GENRE, RARETES, type Carte } from './cartes'

const L = 1080, H = 1920
const TITRES = "'Fraunces Variable', Georgia, serif", LETTRES = "'Inter Variable', system-ui, sans-serif"
type Toile = CanvasRenderingContext2D

const charger = async (url: string | null | undefined): Promise<ImageBitmap | null> => {
  if (!url) return null
  for (const u of url.includes('/cover/large/') ? [url, url.replace('/cover/large/', '/cover/medium/')] : [url]) {
    const b = await telecharger(u).then((x) => createImageBitmap(x)).catch(() => null)
    if (b) return b
  }
  return null
}
const imageDeCarte = async (c: Carte) => { const choisie = imageChoisie(cleImage(c)); return { b: await charger(choisie ?? (await trouverImage(c))), choisie: !!choisie } }

function arrondi(d: Toile, x: number, y: number, l: number, h: number, r: number) { d.beginPath(); d.roundRect(x, y, l, h, r) }
/** Remplit le cadre avec l'image, comme « object-fit: cover ». */
function couvrir(d: Toile, b: ImageBitmap, x: number, y: number, l: number, h: number, haut = 0.5) {
  const e = Math.max(l / b.width, h / b.height), sl = l / e, sh = h / e
  d.drawImage(b, (b.width - sl) / 2, (b.height - sh) * haut, sl, sh, x, y, l, h)
}
function contenir(d: Toile, b: ImageBitmap, x: number, y: number, l: number, h: number) {
  const e = Math.min(l / b.width, h / b.height)
  d.drawImage(b, x + (l - b.width * e) / 2, y + (h - b.height * e) / 2, b.width * e, b.height * e)
}
/** Coupe le texte en lignes qui tiennent dans la largeur. */
function lignes(d: Toile, texte: string, largeur: number, max: number): string[] {
  const l: string[] = ['']
  for (const mot of texte.split(' ')) {
    const essai = l.at(-1) ? `${l.at(-1)} ${mot}` : mot
    if (d.measureText(essai).width <= largeur || !l.at(-1)) l[l.length - 1] = essai
    else l.push(mot)
  }
  if (l.length > max) { l.length = max; l[max - 1] += '…' }
  return l.map((x) => { let t = x; while (d.measureText(t).width > largeur && t.length > 2) t = `${t.replace(/…$/, '').slice(0, -1).trimEnd()}…`; return t })
}
const ombre = (d: Toile, flou: number, y: number, force: number) => { d.shadowColor = `rgba(0,0,0,${force})`; d.shadowBlur = flou; d.shadowOffsetY = y }
const sansOmbre = (d: Toile) => { d.shadowColor = 'transparent'; d.shadowBlur = 0; d.shadowOffsetY = 0 }

/** Le fond : la couleur dominante, plus claire en haut, et l'image très floue par-dessus. */
function fond(d: Toile, teinte: string, b: ImageBitmap | null) {
  d.fillStyle = '#0b0a10'
  d.fillRect(0, 0, L, H)
  if (b) {
    // réduite à presque rien puis agrandie : un flou qui marche partout, même sur les vieux iPhone
    const mini = Object.assign(document.createElement('canvas'), { width: 12, height: 21 })
    couvrir(mini.getContext('2d')!, b, 0, 0, 12, 21)
    d.globalAlpha = 0.62
    d.imageSmoothingQuality = 'high'
    d.drawImage(mini, 0, 0, L, H)
    d.globalAlpha = 1
  }
  const g = d.createRadialGradient(L / 2, 560, 60, L / 2, 760, 1350)
  g.addColorStop(0, `${teinte}99`); g.addColorStop(0.5, '#0b0a1088'); g.addColorStop(1, '#0b0a10f2')
  d.fillStyle = g
  d.fillRect(0, 0, L, H)
}

function planche(d: Toile, bois: ImageBitmap | null, y: number, h = 84) {
  const x = 50, l = L - 100
  d.save()
  ombre(d, 50, 26, 0.7)
  d.fillStyle = '#4a2f1c'
  arrondi(d, x, y, l, h, 10); d.fill()
  sansOmbre(d)
  d.clip()
  if (bois) d.drawImage(bois, 0, 300, Math.min(bois.width, 1000), 90, x, y, l, h)
  const g = d.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, 'rgba(255,236,208,.62)'); g.addColorStop(0.06, 'rgba(255,236,208,.2)'); g.addColorStop(0.16, 'rgba(0,0,0,.34)'); g.addColorStop(0.2, 'rgba(255,236,208,.16)'); g.addColorStop(1, 'rgba(0,0,0,.4)')
  d.fillStyle = g
  d.fillRect(x, y, l, h)
  d.restore()
}

function entete(d: Toile, titre: string, sous: string, y = 210) {
  d.textAlign = 'center'
  d.fillStyle = '#fff'
  d.font = `700 112px ${TITRES}`
  ombre(d, 40, 4, 0.5)
  for (const [i, l] of lignes(d, titre, 940, 2).entries()) d.fillText(l, L / 2, y + i * 112)
  d.font = `540 38px ${LETTRES}`
  d.fillStyle = 'rgba(255,255,255,.74)'
  if (sous) d.fillText(sous, L / 2, y + 68)
  sansOmbre(d)
}
/** Notre signature : trois petits livres et le nom de l'appli. */
function signature(d: Toile, pseudo: string) {
  const y = H - 118
  d.font = `620 34px ${LETTRES}`
  const t = pseudo ? `La collec' de ${pseudo}` : "Ma Collec'", l = d.measureText(t).width, x = L / 2 - (l + 62) / 2
  for (const [dx, h, c] of [[0, 34, '#e76624'], [13, 42, '#338ced'], [27, 30, '#00a888']] as const) { d.fillStyle = c; arrondi(d, x + dx, y - h + 6, 10, h, 2.5); d.fill() }
  d.fillStyle = 'rgba(255,255,255,.9)'
  d.textAlign = 'left'
  d.fillText(t, x + 58, y)
  d.textAlign = 'center'
}

// ——— une carte, comme dans l'appli ———

const CADRES: Record<number, string[]> = {
  1: ['#7d8794', '#4b535f', '#646d7a'], 2: ['#7fe5b2', '#1f8f5d', '#136342', '#4fc98b'], 3: ['#d5ebff', '#4a9bff', '#1b4fa8', '#8fc6ff', '#1f5cc0', '#bfe0ff'],
  4: ['#f4d9ff', '#b46bff', '#5a1fb8', '#ff8fe5', '#7a35e0', '#e6c4ff'], 5: ['#fff6d2', '#f0b429', '#9a5f0b', '#ffe9a0', '#c98512', '#fff1c0'],
  6: ['#ff4f7b', '#ffbf3c', '#7dffb0', '#5bc8ff', '#b46bff', '#ff4f7b'], 7: ['#ffffff', '#b9e4ff', '#e9c8ff', '#ffffff', '#ffe7b8', '#c3f0ff', '#ffffff'],
}
interface Prete { c: Carte; b: ImageBitmap | null; choisie: boolean; tuiles: (ImageBitmap | null)[] }
async function preparer(c: Carte): Promise<Prete> {
  const { b, choisie } = await imageDeCarte(c)
  return { c, b, choisie, tuiles: c.mosaique && !choisie ? await Promise.all(c.mosaique.map((x) => imageDeCarte(x).then((r) => r.b))) : [] }
}

function dessinerCarte(d: Toile, { c, b, choisie, tuiles }: Prete, x: number, y: number, l: number, avecOmbre = true) {
  const h = (l * 88) / 63, u = l / 100, couleur = RARETES[c.rarete].couleur
  d.save()
  if (avecOmbre) ombre(d, 9 * u, 4 * u, 0.65)
  const g = d.createLinearGradient(x, y, x + l * 0.7, y + h)
  CADRES[c.rarete].forEach((t, i, a) => g.addColorStop(i / (a.length - 1), t))
  d.fillStyle = g
  arrondi(d, x, y, l, h, 5 * u); d.fill()
  sansOmbre(d)
  // l'image
  d.save()
  const sx = x + 4 * u, sy = y + 4 * u, sl = l - 8 * u, sh = h - 8 * u
  arrondi(d, sx, sy, sl, sh, 2.6 * u); d.clip()
  const clair = c.cadre === 'clair' && !choisie, detoure = c.cadre === 'detoure' && !choisie
  const f = d.createRadialGradient(x + l / 2, y + h * 0.34, 0, x + l / 2, y + h * 0.34, h * 0.75)
  if (clair) { f.addColorStop(0.5, '#fff'); f.addColorStop(1, couleur) } else { f.addColorStop(0, couleur); f.addColorStop(1, '#0a0a12') }
  d.fillStyle = f
  d.fillRect(sx, sy, sl, sh)
  if (tuiles.length) for (let i = 0; i < 12; i++) { const t = tuiles[i % tuiles.length]; if (t) couvrir(d, t, sx + ((i % 3) * sl) / 3, sy + (Math.floor(i / 3) * sh) / 4, sl / 3 + 0.5, sh / 4 + 0.5, 0.15) }
  else if (b) {
    if (detoure || clair) { if (clair) d.globalCompositeOperation = 'multiply'; contenir(d, b, sx + 4 * u, sy + 6 * u, sl - 8 * u, sh - 34 * u); d.globalCompositeOperation = 'source-over' }
    else if (c.large && !choisie && c.genre !== 'lieu') { d.globalAlpha = 0.45; couvrir(d, b, sx, sy, sl, sh); d.globalAlpha = 1; contenir(d, b, sx, sy, sl, sh - 24 * u) }
    else couvrir(d, b, sx, sy, sl, sh, 0.18)
  }
  const o = d.createLinearGradient(0, sy, 0, sy + sh)
  if (!clair) { o.addColorStop(0, 'rgba(6,6,14,.34)'); o.addColorStop(0.2, 'rgba(6,6,14,0)') }
  o.addColorStop(0.5, 'rgba(6,6,14,0)'); o.addColorStop(0.8, 'rgba(6,6,14,.84)'); o.addColorStop(1, 'rgba(6,6,14,.95)')
  d.fillStyle = o
  d.fillRect(sx, sy, sl, sh)
  // le film arc-en-ciel des belles cartes
  if (c.rarete >= 3) {
    const a = d.createLinearGradient(sx, sy, sx + sl, sy + sh)
    for (const [p, t] of [[0.18, '#ff7ad600'], [0.32, '#ff7ad6'], [0.42, '#ffd66b'], [0.52, '#7dffb8'], [0.62, '#6bc7ff'], [0.72, '#b88bff'], [0.86, '#b88bff00']] as const) a.addColorStop(p, t)
    d.globalCompositeOperation = 'overlay'
    d.globalAlpha = 0.2 + c.rarete * 0.06
    d.fillStyle = a
    d.fillRect(sx, sy, sl, sh)
    d.globalAlpha = 1
    d.globalCompositeOperation = 'source-over'
  }
  d.restore()
  // les gemmes
  for (let i = 0; i < c.rarete; i++) {
    d.save()
    const g7 = c.rarete === 7 ? 0.8 : 1
    d.translate(x + l - (10.5 + i * 5.5 * g7) * u, y + 11.5 * u)
    d.scale(g7, g7)
    d.rotate(Math.PI / 4)
    const m = d.createLinearGradient(-2 * u, -2 * u, 2 * u, 2 * u)
    m.addColorStop(0, '#fff'); m.addColorStop(1, couleur)
    d.fillStyle = m
    d.fillRect(-1.9 * u, -1.9 * u, 3.8 * u, 3.8 * u)
    d.restore()
  }
  // le nom, posé sur la ligne du bas
  d.textAlign = 'left'
  d.fillStyle = '#fff'
  const corps = (c.nom.length > 26 ? 7 : 8.6) * u
  d.font = `640 ${corps}px ${TITRES}`
  const n = lignes(d, c.nom, 82 * u, 3)
  n.forEach((t, i) => d.fillText(t, x + 9 * u, y + h - 16 * u - (n.length - 1 - i) * corps * 1.05))
  d.font = `540 ${4.1 * u}px ${LETTRES}`
  d.globalAlpha = 0.8
  d.fillText(lignes(d, c.univers === c.nom ? NOM_GENRE[c.genre].un : c.univers, 70 * u, 1)[0], x + 9 * u, y + h - 9.6 * u)
  d.restore()
}

/** Une carte dessinée sur une image transparente, pour la pièce en 3D. */
export async function carteEnToile(c: Carte, largeur: number): Promise<HTMLCanvasElement> {
  const p = await preparer(c), marge = Math.round(largeur * 0.02), t = Object.assign(document.createElement('canvas'), { width: largeur + marge * 2, height: Math.round((largeur * 88) / 63) + marge * 2 }), d = t.getContext('2d')!
  await document.fonts.load(`640 40px ${TITRES}`).catch(() => {})
  dessinerCarte(d, p, marge, marge, largeur, false)
  return t
}

// ——— les trois affiches ———

async function preparerToile() {
  const toile = Object.assign(document.createElement('canvas'), { width: L, height: H })
  await Promise.all([document.fonts.load(`700 80px ${TITRES}`), document.fonts.load(`640 40px ${TITRES}`), document.fonts.load(`600 40px ${LETTRES}`)]).catch(() => {})
  return { toile, d: toile.getContext('2d')!, bois: await charger(bois) }
}
const enImage = (toile: HTMLCanvasElement) => new Promise<Blob>((ok, non) => toile.toBlob((b) => (b ? ok(b) : non(new Error("L'image n'a pas pu se faire."))), 'image/png'))

/** une affiche posée debout sur la planche */
function affiche(d: Toile, b: ImageBitmap | null, t: Titre, x: number, bas: number, l: number) {
  const h = l * 1.5
  d.save()
  ombre(d, 34, 16, 0.7)
  d.fillStyle = t.couleurs?.[0] ?? '#3a3550'
  arrondi(d, x, bas - h, l, h, l * 0.022); d.fill()
  sansOmbre(d)
  d.clip()
  if (b) {
    // une jaquette carrée ou en largeur ne se coupe pas : on la montre entière sur elle-même en flou
    if (b.width / b.height > 0.85) { d.globalAlpha = 0.4; couvrir(d, b, x, bas - h, l, h); d.globalAlpha = 1; contenir(d, b, x, bas - h, l, h) } else couvrir(d, b, x, bas - h, l, h)
  } else {
    d.fillStyle = '#fff'; d.textAlign = 'center'; d.font = `640 ${l * 0.11}px ${TITRES}`
    lignes(d, t.titre, l * 0.84, 4).forEach((m, i) => d.fillText(m, x + l / 2, bas - h * 0.6 + i * l * 0.13))
  }
  const g = d.createLinearGradient(x, 0, x + l * 0.09, 0)
  g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(0.4, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)')
  d.fillStyle = g
  d.fillRect(x, bas - h, l * 0.09, h)
  d.restore()
}
const note = (t: Titre) => `${t.note!.toLocaleString('fr-FR')}/10`

export async function afficheTop(top: Titre[], nom: string, pseudo: string): Promise<Blob> {
  const [{ toile, d, bois }, images] = await Promise.all([preparerToile(), Promise.all(top.map((t) => charger(t.affiche)))])
  const teinte = top[0].couleurs?.[0] ?? (top[0].affiche ? (await couleursDeLAffiche(top[0].affiche).catch(() => null))?.[0] : null) ?? '#5b4a9a'
  fond(d, teinte, images[0])
  entete(d, nom, pseudo && `par ${pseudo}`)
  const reste = top.slice(1), y1 = 1130, y2 = 1640
  affiche(d, images[0], top[0], L / 2 - 240, y1, 480)
  planche(d, bois, y1)
  d.textAlign = 'center'; d.fillStyle = 'rgba(255,244,226,.96)'
  d.font = `640 38px ${LETTRES}`
  d.fillText(lignes(d, `1. ${top[0].titre}`, 760, 1)[0] + `   ${note(top[0])}`, L / 2, y1 + 58)
  if (reste.length) {
    const pas = (L - 130) / Math.max(4, reste.length), l = 206, debut = L / 2 - (pas * reste.length) / 2
    reste.forEach((t, i) => affiche(d, images[i + 1], t, debut + pas * i + (pas - l) / 2, y2, l))
    planche(d, bois, y2, 104)
    reste.forEach((t, i) => {
      const x = debut + pas * (i + 0.5)
      d.textAlign = 'center'; d.fillStyle = 'rgba(255,244,226,.96)'
      d.font = `640 26px ${LETTRES}`; d.fillText(lignes(d, `${i + 2}. ${t.titre}`, pas - 14, 1)[0], x, y2 + 54)
      d.font = `540 23px ${LETTRES}`; d.fillStyle = 'rgba(255,244,226,.7)'; d.fillText(note(t), x, y2 + 85)
    })
  }
  signature(d, pseudo)
  return enImage(toile)
}

export async function afficheCarte(c: Carte, pseudo: string): Promise<Blob> {
  const [{ toile, d }, p] = await Promise.all([preparerToile(), preparer(c)])
  const { nom, couleur } = RARETES[c.rarete]
  fond(d, couleur, p.b)
  // les rayons derrière les grandes cartes
  if (c.rarete >= 4) {
    d.save(); d.translate(L / 2, 900); d.globalAlpha = 0.13; d.fillStyle = couleur
    for (let i = 0; i < 24; i++) { d.rotate(Math.PI / 12); d.beginPath(); d.moveTo(0, 0); d.lineTo(-90, -1500); d.lineTo(90, -1500); d.fill() }
    d.restore()
  }
  dessinerCarte(d, p, L / 2 - 380, 330, 760)
  d.textAlign = 'center'; d.fillStyle = couleur; d.font = `700 84px ${TITRES}`
  ombre(d, 40, 4, 0.6)
  d.fillText(nom, L / 2, 1550)
  d.fillStyle = 'rgba(255,255,255,.78)'; d.font = `540 38px ${LETTRES}`
  d.fillText(c.rarete === 7 ? 'Set complet' : lignes(d, `${NOM_GENRE[c.genre].un}${c.univers !== c.nom ? `, ${c.univers}` : ''}`, 900, 1)[0], L / 2, 1616)
  sansOmbre(d)
  signature(d, pseudo)
  return enImage(toile)
}

export async function afficheVitrine(cartes: Carte[], pseudo: string): Promise<Blob> {
  const [{ toile, d, bois }, p] = await Promise.all([preparerToile(), Promise.all(cartes.map(preparer))])
  const meilleure = [...p].sort((a, b) => b.c.rarete - a.c.rarete)[0]
  fond(d, RARETES[meilleure.c.rarete].couleur, meilleure.b)
  entete(d, 'Ma vitrine', `${cartes.length} carte${cartes.length > 1 ? 's' : ''}, mes préférées`)
  // jusqu'à trois par planche, pour que chacune reste lisible
  const rangs: Prete[][] = cartes.length <= 2 ? [p] : cartes.length === 3 ? [p.slice(0, 1), p.slice(1)] : cartes.length <= 6 ? [p.slice(0, Math.ceil(p.length / 2)), p.slice(Math.ceil(p.length / 2))] : [p.slice(0, 2), p.slice(2, 5), p.slice(5)]
  const l = rangs.length === 1 ? (cartes.length === 1 ? 620 : 440) : rangs.length === 2 ? (cartes.length < 5 ? 390 : 296) : 262, h = (l * 88) / 63
  const pas = h + (rangs.length === 3 ? 96 : 104), haut = 380 + (1300 - (pas * rangs.length)) / 2
  rangs.forEach((r, k) => {
    const bas = haut + pas * k + h, ecart = l + (rangs.length === 1 && cartes.length < 3 ? 40 : 26), x0 = L / 2 - (ecart * r.length - (ecart - l)) / 2
    r.forEach((c, i) => dessinerCarte(d, c, x0 + ecart * i, bas - h, l))
    planche(d, bois, bas, 44)
  })
  signature(d, pseudo)
  return enImage(toile)
}
