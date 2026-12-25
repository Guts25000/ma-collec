/** Les images dessinées pour la pièce en 3D : tranches des livres, tapis, nuit derrière la fenêtre, halos. */
import { CanvasTexture, SRGBColorSpace, type Texture } from 'three'
import { luminosite, melanger } from '../composants/couleurs'
import { composer, gabarit } from '../composants/livre/composition'
import { teinteDuDos } from '../composants/livre/Livre'
import type { Titre } from '../modele'

export const toile = (l: number, h: number) => { const t = Object.assign(document.createElement('canvas'), { width: l, height: h }); return [t, t.getContext('2d')!] as const }
export function enTexture(t: HTMLCanvasElement): CanvasTexture { const x = new CanvasTexture(t); x.colorSpace = SRGBColorSpace; x.anisotropy = 8; return x }

/** Un livre de la pièce. Les mesures sont en mètres : un livre de 212 px fait 34 cm : un peu plus grand que nature, pour bien lire les titres. */
export const METRE = 0.345 / 212
export interface Livre3D { t: Titre; l: number; h: number; p: number; x: number; y: number; z: number; /** couverture visible */ face: boolean; case_: number; u: [number, number, number, number]; page: number; index: number; fond: string }

/** Résolution d'une tranche dans la planche : 1,7 pixel par pixel de l'étagère. */
const K = 1.7
export const COTE = 2048

/** Range les tranches côte à côte dans de grandes images : une seule image pour plus de deux cents livres. */
/** Rend la hauteur utile de chaque image. */
export function placerTranches(livres: Livre3D[]): number[] {
  let x = 0, y = 0, page = 0
  const rang = Math.ceil(224 * K) + 2, hauteurs: number[] = []
  for (const b of livres) {
    const g = gabarit(b.t), l = Math.ceil(g.epaisseur * K)
    if (x + l > COTE) { x = 0; y += rang }
    if (y + rang > COTE) { x = 0; y = 0; page++; hauteurs.push(COTE) }
    b.page = page
    b.u = [x, y, l, Math.ceil(g.hauteur * K)]
    x += l + 2
  }
  return [...hauteurs, y + rang]
}

/** Peint une tranche. Sans affiche, la couleur et le titre suffisent déjà ; avec, son bord se prolonge dessus. */
export function peindreTranche(d: CanvasRenderingContext2D, b: Livre3D, affiche: ImageBitmap | null) {
  const [x, y, l, h] = b.u, { fond, encre } = teinteDuDos(b.t, null)
  d.save()
  d.beginPath(); d.rect(x, y, l, h); d.clip()
  d.fillStyle = fond
  d.fillRect(x, y, l, h)
  if (affiche && b.t.dos?.fond !== 'uni') {
    if (b.t.type === 'manga') { const e = Math.max(l / affiche.width, h / affiche.height); d.drawImage(affiche, x + (l - affiche.width * e) / 2, y, affiche.width * e, affiche.height * e) }
    else {
      const part = Math.min(affiche.width * 0.2, (l / h) * affiche.height)
      d.drawImage(affiche, 0, 0, part, affiche.height, x, y, l, h)
      d.globalAlpha = 0.66; d.fillStyle = fond; d.fillRect(x, y, l, h); d.globalAlpha = 1
    }
  }
  // la lumière sur l'arrondi du dos
  const g = d.createLinearGradient(x, 0, x + l, 0)
  g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(0.16, 'rgba(255,255,255,.16)'); g.addColorStop(0.34, 'rgba(255,255,255,.03)'); g.addColorStop(0.8, 'rgba(0,0,0,.05)'); g.addColorStop(1, 'rgba(0,0,0,.5)')
  if (b.t.type === 'manga') {
    const n = gabarit(b.t).tomes
    for (let i = 1; i < n; i++) { d.fillStyle = 'rgba(0,0,0,.6)'; d.fillRect(x + (l * i) / n - 1, y, 2, h); d.fillStyle = 'rgba(255,255,255,.22)'; d.fillRect(x + (l * i) / n + 1, y, 1.5, h) }
  }
  if (b.t.type !== 'manga' || !affiche) {
    const longueur = h - 60 * K, { police, lignes } = composer(b.t, longueur, l)
    d.translate(x + l / 2, y + 12 * K + longueur / 2)
    d.rotate(Math.PI / 2)
    d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillStyle = encre
    if (affiche) { d.shadowColor = luminosite(encre) > 0.5 ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.35)'; d.shadowBlur = 5 }
    const total = lignes.reduce((s, q) => s + q.corps * 1.04, 0)
    let v = -total / 2
    for (const q of lignes) { d.font = `${police.graisse} ${q.corps}px "${police.famille}"`; d.letterSpacing = `${police.espace * q.corps}px`; d.globalAlpha = q.petite ? 0.85 : 1; d.fillText(q.texte, 0, v + q.corps * 0.52); v += q.corps * 1.04 }
    d.setTransform(1, 0, 0, 1, 0, 0); d.shadowBlur = 0; d.globalAlpha = 1
  }
  // la note, en bas, dorée
  if (b.t.note !== null && b.t.type !== 'manga') { d.fillStyle = '#ffd66b'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.letterSpacing = '0px'; d.font = `700 ${15 * K}px "Inter Variable", sans-serif`; d.fillText(String(b.t.note), x + l / 2, y + h - 17 * K) }
  d.fillStyle = g
  d.fillRect(x, y, l, h)
  d.restore()
}

/** Un dégradé rond, pour les halos des lampes et les ombres au sol. */
export function halo(couleur = '255,255,255', douceur = 0.5): Texture {
  const [t, d] = toile(128, 128), g = d.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, `rgba(${couleur},1)`); g.addColorStop(douceur, `rgba(${couleur},.32)`); g.addColorStop(1, `rgba(${couleur},0)`)
  d.fillStyle = g
  d.fillRect(0, 0, 128, 128)
  return enTexture(t)
}
/** La lumière d'une étagère : forte en haut, sous la planche, puis elle s'éteint. */
export function lueurDeNiche(): Texture {
  const [t, d] = toile(64, 128), g = d.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.12, 'rgba(255,255,255,.55)'); g.addColorStop(0.55, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  d.fillStyle = g
  d.fillRect(0, 0, 64, 128)
  return enTexture(t)
}

/** Un parquet en point de Hongrie, à partir de tes bois. */
export function parquet(bois: ImageBitmap): Texture {
  const [t, d] = toile(1024, 1024), L = 128, H = 512
  for (let c = 0; c < 8; c++) for (let i = -4; i < 20; i++) {
    const s = c % 2 ? 1 : -1, y = i * 74
    d.save()
    d.transform(1, s * 0.55, 0, 1, c * L, y + (s > 0 ? 0 : L * 0.55))
    d.beginPath(); d.rect(0, 0, L + 0.5, 73.2); d.clip()
    const k = ((c * 7 + i * 13) % 11 + 11) % 11
    d.save(); d.translate(L / 2, 37); d.rotate(Math.PI / 2 * 0); d.drawImage(bois, (k * 137) % 1200, (k * 71) % 700, 520, 210, -L / 2, -37, L * 1.02, 76); d.restore()
    d.fillStyle = `rgba(${k % 2 ? '0,0,0' : '255,220,180'},${0.03 + (k % 5) * 0.022})`
    d.fillRect(0, 0, L + 1, 74)
    d.fillStyle = 'rgba(0,0,0,.5)'; d.fillRect(0, 72, L + 1, 1.4); d.fillStyle = 'rgba(255,230,200,.1)'; d.fillRect(0, 0, L + 1, 1)
    d.restore()
  }
  for (let c = 0; c < 8; c++) { d.fillStyle = 'rgba(0,0,0,.45)'; d.fillRect(c * L - 0.7, 0, 1.4, H * 2) }
  return enTexture(t)
}

/** Le tapis : bleu nuit et or, comme le dos de tes cartes. */
export function tapis(): Texture {
  const [t, d] = toile(1024, 1024), c = 512
  const g = d.createRadialGradient(c, c, 40, c, c, 512)
  g.addColorStop(0, '#2a3673'); g.addColorStop(0.62, '#171e49'); g.addColorStop(1, '#0d1230')
  d.fillStyle = g
  d.beginPath(); d.arc(c, c, 510, 0, 7); d.fill()
  d.strokeStyle = '#c99a45'
  for (const [r, e] of [[494, 7], [474, 2], [396, 3], [386, 1.5], [222, 3], [118, 4]]) { d.lineWidth = e; d.beginPath(); d.arc(c, c, r, 0, 7); d.stroke() }
  for (let i = 0; i < 48; i++) { d.save(); d.translate(c, c); d.rotate((i / 48) * Math.PI * 2); d.fillStyle = i % 2 ? '#c99a45' : '#7b6335'; d.beginPath(); d.moveTo(0, -462); d.lineTo(13, -434); d.lineTo(0, -406); d.lineTo(-13, -434); d.fill(); d.restore() }
  for (let i = 0; i < 24; i++) { d.save(); d.translate(c, c); d.rotate((i / 24) * Math.PI * 2); d.lineWidth = 2.5; d.strokeStyle = 'rgba(201,154,69,.85)'; d.beginPath(); d.moveTo(0, -224); d.bezierCurveTo(46, -280, 40, -340, 0, -380); d.bezierCurveTo(-40, -340, -46, -280, 0, -224); d.stroke(); d.fillStyle = 'rgba(201,154,69,.5)'; d.beginPath(); d.arc(0, -312, 8, 0, 7); d.fill(); d.restore() }
  for (let i = 0; i < 16; i++) { d.save(); d.translate(c, c); d.rotate((i / 16) * Math.PI * 2); d.fillStyle = i % 2 ? '#c99a45' : '#e0bd76'; d.beginPath(); d.moveTo(0, -214); d.lineTo(i % 2 ? 9 : 16, -120); d.lineTo(i % 2 ? -9 : -16, -120); d.fill(); d.restore() }
  // les fils
  const p = d.getImageData(0, 0, 1024, 1024)
  for (let i = 0; i < p.data.length; i += 4) { const n = ((i * 7919) % 23) - 11 + ((i >> 2) % 3 ? 0 : -7); p.data[i] += n; p.data[i + 1] += n; p.data[i + 2] += n }
  d.putImageData(p, 0, 0)
  return enTexture(t)
}

/** La ville la nuit, derrière la fenêtre. */
export function nuit(): Texture {
  const [t, d] = toile(1024, 1024), g = d.createLinearGradient(0, 0, 0, 1024)
  g.addColorStop(0, '#070d24'); g.addColorStop(0.55, '#1b2a5c'); g.addColorStop(0.8, '#51507f'); g.addColorStop(1, '#a8708a')
  d.fillStyle = g
  d.fillRect(0, 0, 1024, 1024)
  let s = 7
  const h = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 260; i++) { d.fillStyle = `rgba(255,255,255,${0.2 + h() * 0.7})`; const r = h() * 1.7; d.beginPath(); d.arc(h() * 1024, h() * 560, r, 0, 7); d.fill() }
  d.shadowColor = '#dfe8ff'; d.shadowBlur = 70; d.fillStyle = '#f3f1e2'; d.beginPath(); d.arc(740, 230, 62, 0, 7); d.fill(); d.shadowBlur = 0
  d.fillStyle = 'rgba(180,184,200,.35)'; for (const [x, y, r] of [[720, 214, 13], [760, 250, 17], [752, 204, 8]]) { d.beginPath(); d.arc(x, y, r, 0, 7); d.fill() }
  for (const [base, teinte, haut, alpha] of [[760, '#2b335f', 190, 0.35], [840, '#1a2145', 270, 0.6], [930, '#0c1029', 330, 1]] as const) {
    for (let x = -20; x < 1024;) {
      const l = 36 + h() * 74, H = haut * (0.4 + h() * 0.6)
      d.fillStyle = teinte
      d.fillRect(x, base - H, l, 1024)
      if (h() > 0.7) d.fillRect(x + l / 2 - 2, base - H - 34, 4, 34)
      for (let yy = base - H + 12; yy < 1010; yy += 19) for (let xx = x + 8; xx < x + l - 10; xx += 15) if (h() < 0.32) { d.fillStyle = `rgba(255,${190 + h() * 40 | 0},${110 + h() * 60 | 0},${alpha * (0.4 + h() * 0.6)})`; d.fillRect(xx, yy, 6, 9) }
      x += l + h() * 8
    }
  }
  return enTexture(t)
}

/** Un mur peint, avec le grain du rouleau. */
export function mur(couleur: string): Texture {
  const [t, d] = toile(512, 512)
  d.fillStyle = couleur
  d.fillRect(0, 0, 512, 512)
  let s = 11
  const h = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 9000; i++) { d.fillStyle = h() > 0.5 ? melanger(couleur, '#ffffff', h() * 0.07) : melanger(couleur, '#000000', h() * 0.12); d.fillRect(h() * 512, h() * 512, 1 + h() * 3, 1 + h() * 3) }
  return enTexture(t)
}
/** Une petite plaque de laiton gravée. */
export function plaque(texte: string, sous: string): Texture {
  const [t, d] = toile(512, 128), g = d.createLinearGradient(0, 0, 512, 128)
  g.addColorStop(0, '#f1d28a'); g.addColorStop(0.4, '#b98a3a'); g.addColorStop(0.6, '#e7c47a'); g.addColorStop(1, '#94692a')
  d.fillStyle = g
  d.fillRect(0, 0, 512, 128)
  d.strokeStyle = 'rgba(60,34,6,.7)'; d.lineWidth = 3; d.strokeRect(9, 9, 494, 110)
  d.fillStyle = '#3b2408'; d.textAlign = 'center'; d.textBaseline = 'middle'
  d.font = `650 60px "Fraunces Variable", Georgia, serif`; d.fillText(texte, 256, sous ? 52 : 66)
  if (sous) { d.font = `560 25px "Inter Variable", sans-serif`; d.fillText(sous, 256, 98) }
  return enTexture(t)
}
