/** Trouve les couleurs principales d'une affiche, pour peindre la tranche et la fiche. */
import { image } from '../catalogues/http'
import type { Titre, TypeOeuvre } from '../modele'

type Rvb = [number, number, number]

const enHex = (c: Rvb) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
const depuisHex = (h: string): Rvb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rvb

function versTsl([r, v, b]: Rvb): [number, number, number] {
  const [x, y, z] = [r / 255, v / 255, b / 255]
  const max = Math.max(x, y, z), min = Math.min(x, y, z), d = max - min
  const l = (max + min) / 2
  if (!d) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const t = max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4
  return [t * 60, s, l]
}

/** Mélange deux couleurs ; part = 0 → a, part = 1 → b. */
export const melanger = (a: string, b: string, part: number) => {
  const x = depuisHex(a), y = depuisHex(b)
  return enHex(x.map((v, i) => v + (y[i] - v) * part) as Rvb)
}

/** Luminosité perçue, de 0 (noir) à 1 (blanc) : la formule officielle du web (WCAG). */
export function luminosite(hex: string): number {
  const [r, v, b] = depuisHex(hex).map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * v + 0.0722 * b
}
export const contraste = (a: string, b: string) => {
  const [x, y] = [luminosite(a), luminosite(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
/** Texte clair ou foncé, selon ce qui se lit le mieux sur ce fond. */
export const encreSur = (fond: string) => (contraste(fond, '#fffaf0') >= contraste(fond, '#0b2027') ? '#fffaf0' : '#0b2027')

/** Range les pixels par familles de couleurs et choisit les deux qui marquent le plus. */
export function couleursDominantes(pixels: Uint8ClampedArray): string[] | null {
  const familles = new Map<string, { n: number; somme: Rvb; force: number }>()
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 200) continue
    const c: Rvb = [pixels[i], pixels[i + 1], pixels[i + 2]]
    const [t, s, l] = versTsl(c)
    const vive = s > 0.2 && l > 0.12 && l < 0.9
    const cle = vive ? `${Math.floor(t / 24)}|${Math.floor(l * 4)}` : `gris|${Math.floor(l * 4)}`
    const f = familles.get(cle) ?? { n: 0, somme: [0, 0, 0], force: 0 }
    f.n++
    c.forEach((v, k) => (f.somme[k] += v))
    // une couleur vive compte plus qu'un gris, même si elle couvre moins de place
    f.force += vive ? 0.6 + s * 1.6 * (1 - Math.abs(l - 0.48)) : 0.28
    familles.set(cle, f)
  }
  const triees = [...familles.values()].sort((a, b) => b.force - a.force).map((f) => enHex(f.somme.map((v) => v / f.n) as Rvb))
  if (!triees.length) return null
  const un = adoucir(triees[0])
  const deux = triees.slice(1).find((c) => contraste(c, un) > 2.2) ?? melanger(un, luminosite(un) > 0.35 ? '#0b2027' : '#fffaf0', 0.72)
  return [un, adoucir(deux)]
}

/** Ni noir complet ni blanc complet : une tranche doit rester visible sur le mur. */
function adoucir(c: string): string {
  const l = versTsl(depuisHex(c))[2]
  if (l < 0.13) return melanger(c, '#5b6d74', 0.28)
  if (l > 0.9) return melanger(c, '#cdbfa5', 0.35)
  return c
}

export async function couleursDeLAffiche(adresse: string): Promise<string[] | null> {
  try {
    const bitmap = await createImageBitmap(await image(adresse))
    const toile = document.createElement('canvas')
    toile.width = 40
    toile.height = 60
    const dessin = toile.getContext('2d', { willReadFrequently: true })!
    dessin.drawImage(bitmap, 0, 0, 40, 60)
    bitmap.close()
    return couleursDominantes(dessin.getImageData(0, 0, 40, 60).data)
  } catch {
    return null // pas grave : on prendra une couleur au hasard dans la palette
  }
}

const SECOURS: Record<TypeOeuvre, [string, string][]> = {
  film: [['#8c2f2b', '#f3c9a5'], ['#27414f', '#f0a35e'], ['#5b3a63', '#f1d9b0']],
  serie: [['#c98a1b', '#2c2417'], ['#31525b', '#f6cf6a'], ['#7b3b30', '#f4dcb8']],
  jeu: [['#1f5f8f', '#cfe9ff'], ['#2f3f7a', '#9fe0d2'], ['#23685f', '#f3e6b5']],
  manga: [['#c74f78', '#fff0e8'], ['#efe6d6', '#c23b4e'], ['#2d2b38', '#ff9fc0']],
  anime: [['#3d8f62', '#eafbe0'], ['#e8dcc0', '#2f6f56'], ['#23495c', '#a8f0b9']],
}

/** Un nombre stable tiré du titre : toujours le même pour le même texte. */
export function empreinte(texte: string): number {
  let h = 2166136261
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619)
  return (h ^ (h >>> 13)) >>> 0
}

export function couleursDe(t: Pick<Titre, 'couleurs' | 'type' | 'titre'>): [string, string] {
  if (t.couleurs?.[0]) return [t.couleurs[0], t.couleurs[1] ?? encreSur(t.couleurs[0])]
  const choix = SECOURS[t.type]
  return choix[empreinte(t.titre) % choix.length]
}
