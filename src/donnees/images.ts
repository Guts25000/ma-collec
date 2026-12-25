/**
 * Petites copies des images, gardées sur l'appareil : les étagères s'affichent vite,
 * ne prennent pas trop de mémoire, et restent belles sans Internet.
 */
import { useEffect, useState } from 'react'
import { image } from '../catalogues/http'
import { stockage } from './collection'

export interface Logo { src: string; l: number; h: number; clarte: number }

const affiches = new Map<string, string>()
const logos = new Map<string, Logo | null>()
const enRoute = new Map<string, Promise<unknown>>()

/** On ne télécharge que quelques images à la fois, pour ne pas étouffer la connexion. */
let places = 4
const file: (() => void)[] = []
async function chacunSonTour<T>(travail: () => Promise<T>): Promise<T> {
  if (places > 0) places--
  else await new Promise<void>((suite) => file.push(suite))
  try {
    return await travail()
  } finally {
    const suivant = file.shift()
    if (suivant) suivant()
    else places++
  }
}

/** image écrite en texte (data:…) → adresse courte vers la même image en mémoire */
export function versAdresse(data: string): string {
  const [entete, corps] = data.split(',')
  const octets = Uint8Array.from(atob(corps), (c) => c.charCodeAt(0))
  return URL.createObjectURL(new Blob([octets], { type: entete.match(/data:([^;]+)/)?.[1] }))
}

function dessiner(source: ImageBitmap, largeurMax: number): HTMLCanvasElement {
  const k = Math.min(1, largeurMax / source.width)
  const toile = Object.assign(document.createElement('canvas'), { width: Math.round(source.width * k), height: Math.round(source.height * k) })
  const d = toile.getContext('2d', { willReadFrequently: true })!
  d.imageSmoothingQuality = 'high'
  d.drawImage(source, 0, 0, toile.width, toile.height)
  source.close()
  return toile
}

async function preparerAffiche(adresse: string): Promise<string | null> {
  const cle = `affiche|${adresse}`
  const connue = await stockage.lireReserve(cle)
  if (connue) return versAdresse(connue)
  return chacunSonTour(async () => {
    const toile = dessiner(await createImageBitmap(await image(adresse)), 420)
    const data = toile.toDataURL('image/jpeg', 0.85)
    void stockage.ecrireReserve(cle, data)
    return versAdresse(data)
  })
}

/** Le tour de l'image est-il d'une seule couleur ? Alors le logo est posé sur un fond (souvent blanc) : il ferait un pavé. */
function surUnFond(pixels: Uint8ClampedArray, L: number, H: number): boolean {
  const couleurs = new Map<number, number>()
  let tour = 0
  const voir = (x: number, y: number) => {
    const i = (y * L + x) * 4
    tour++
    if (pixels[i + 3] < 200) return
    const c = ((pixels[i] >> 5) << 6) | ((pixels[i + 1] >> 5) << 3) | (pixels[i + 2] >> 5)
    couleurs.set(c, (couleurs.get(c) ?? 0) + 1)
  }
  for (let x = 0; x < L; x++) { voir(x, 0); voir(x, H - 1) }
  for (let y = 0; y < H; y++) { voir(0, y); voir(L - 1, y) }
  return Math.max(0, ...couleurs.values()) > tour * 0.7
}

/** Découpe les bords vides du logo et mesure s'il est clair ou foncé. Refuse les logos sur fond blanc. */
async function preparerLogo(adresse: string): Promise<Logo | null> {
  const cle = `logo|${adresse}`
  const connu = await stockage.lireReserve(cle)
  if (connu) {
    const l = JSON.parse(connu) as Logo | null
    return l && { ...l, src: versAdresse(l.src) }
  }
  return chacunSonTour(async () => {
    const toile = dessiner(await createImageBitmap(await image(adresse)), 520)
    const { width: L, height: H } = toile
    const pixels = toile.getContext('2d')!.getImageData(0, 0, L, H).data
    let x0 = L, y0 = H, x1 = -1, y1 = -1, vides = 0, clarte = 0, pleins = 0
    for (let y = 0; y < H; y++)
      for (let x = 0; x < L; x++) {
        const i = (y * L + x) * 4, a = pixels[i + 3]
        if (a < 24) { vides++; continue }
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
        if (a > 128) { pleins++; clarte += (0.3 * pixels[i] + 0.59 * pixels[i + 1] + 0.11 * pixels[i + 2]) / 255 }
      }
    if (x1 < x0 || !pleins || (vides < L * H * 0.3 && surUnFond(pixels, L, H))) {
      void stockage.ecrireReserve(cle, 'null')
      return null
    }
    const l = x1 - x0 + 1, h = y1 - y0 + 1
    const coupe = Object.assign(document.createElement('canvas'), { width: l, height: h })
    coupe.getContext('2d')!.drawImage(toile, x0, y0, l, h, 0, 0, l, h)
    const logo: Logo = { src: coupe.toDataURL('image/png'), l, h, clarte: clarte / pleins }
    void stockage.ecrireReserve(cle, JSON.stringify(logo))
    return { ...logo, src: versAdresse(logo.src) }
  })
}

function useReserve<T>(adresse: string | null, memoire: Map<string, T>, preparer: (a: string) => Promise<T | null>): T | null {
  const [, redessiner] = useState(0)
  useEffect(() => {
    if (!adresse || memoire.has(adresse)) return
    let ici = true
    const cle = `${preparer.name}|${adresse}`
    let p = enRoute.get(cle)
    if (!p) {
      p = preparer(adresse).then((v) => { if (v !== null || memoire === (logos as Map<string, unknown>)) memoire.set(adresse, v as T) }).catch(() => {}).finally(() => enRoute.delete(cle))
      enRoute.set(cle, p)
    }
    void p.then(() => ici && redessiner((n) => n + 1))
    return () => { ici = false }
  }, [adresse, memoire, preparer])
  return (adresse && memoire.get(adresse)) || null
}

/** L'affiche en petit, prête à dessiner. */
export async function afficheEnBitmap(adresse: string): Promise<ImageBitmap> {
  let locale = adresse.startsWith('data:') ? adresse : affiches.get(adresse)
  if (!locale) { locale = (await preparerAffiche(adresse)) ?? undefined; if (locale) affiches.set(adresse, locale) }
  if (!locale) throw new Error('image introuvable')
  return createImageBitmap(await (await fetch(locale)).blob())
}

/** L'affiche en petit, ou null tant qu'elle n'est pas prête. */
export function useAffiche(adresse: string | null): string | null {
  const locale = adresse?.startsWith('data:') ? adresse : null
  return useReserve(locale ? null : adresse, affiches, preparerAffiche) ?? locale
}
export const useLogo = (adresse: string | null) => useReserve(adresse, logos as Map<string, Logo>, preparerLogo)
