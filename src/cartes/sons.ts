/** Les sons des boosters, fabriqués sur le moment : pas un seul fichier audio dans l'appli. */
import { changerReglage, reglages } from '../donnees/collection'

let ctx: AudioContext | null = null
let sortie: GainNode | null = null
export const sonsActifs = () => reglages.lire().sons !== '0'
export const basculerSons = () => void changerReglage('sons', sonsActifs() ? '0' : null)

/** À appeler pendant un clic : sans ça, le navigateur refuse de jouer un son. */
export function reveillerSons() {
  if (!sonsActifs()) return
  try {
    if (!ctx) {
      ctx = new AudioContext()
      sortie = ctx.createGain()
      sortie.gain.value = 0.32
      const presse = ctx.createDynamicsCompressor()
      sortie.connect(presse).connect(ctx.destination)
    }
    void ctx.resume()
  } catch { /* pas de sortie son : tant pis */ }
}
const pret = () => (sonsActifs() && ctx && sortie && ctx.state !== 'closed' ? { c: ctx, s: sortie, t: ctx.currentTime } : null)

function note(freq: number, quand: number, duree: number, force: number, type: OscillatorType = 'sine') {
  const p = pret()
  if (!p) return
  const o = p.c.createOscillator(), g = p.c.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0, p.t + quand)
  g.gain.linearRampToValueAtTime(force, p.t + quand + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, p.t + quand + duree)
  o.connect(g).connect(p.s)
  o.start(p.t + quand)
  o.stop(p.t + quand + duree + 0.05)
}

function souffle(duree: number, de: number, a: number, force: number, quand = 0, q = 0.8) {
  const p = pret()
  if (!p) return
  const n = Math.ceil(p.c.sampleRate * duree), tampon = p.c.createBuffer(1, n, p.c.sampleRate), d = tampon.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const b = p.c.createBufferSource(), f = p.c.createBiquadFilter(), g = p.c.createGain()
  b.buffer = tampon
  f.type = 'bandpass'
  f.Q.value = q
  f.frequency.setValueAtTime(de, p.t + quand)
  f.frequency.exponentialRampToValueAtTime(a, p.t + quand + duree)
  g.gain.setValueAtTime(force, p.t + quand)
  g.gain.exponentialRampToValueAtTime(0.0001, p.t + quand + duree)
  b.connect(f).connect(g).connect(p.s)
  b.start(p.t + quand)
}

/** un petit crissement de papier brillant, à chaque bout déchiré */
export const sonCrisse = () => souffle(0.06, 5200 + Math.random() * 2600, 3000, 0.35, 0, 1.4)
export const sonDechire = () => { souffle(0.42, 6500, 900, 0.8); note(196, 0.06, 0.7, 0.18, 'triangle'); note(392, 0.1, 0.9, 0.1) }
export const sonGlisse = () => souffle(0.16, 900, 2600, 0.22)
export const sonRetourne = () => { souffle(0.09, 1800, 4200, 0.3); note(720, 0.02, 0.07, 0.06, 'triangle') }
/** la tension monte avant une grosse carte */
export function sonCharge(duree: number) {
  const p = pret()
  if (!p) return
  const o = p.c.createOscillator(), g = p.c.createGain()
  o.type = 'sawtooth'
  o.frequency.setValueAtTime(55, p.t)
  o.frequency.exponentialRampToValueAtTime(240, p.t + duree)
  const f = p.c.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.setValueAtTime(160, p.t)
  f.frequency.exponentialRampToValueAtTime(1500, p.t + duree)
  g.gain.setValueAtTime(0.0001, p.t)
  g.gain.exponentialRampToValueAtTime(0.22, p.t + duree * 0.9)
  g.gain.linearRampToValueAtTime(0, p.t + duree)
  o.connect(f).connect(g).connect(p.s)
  o.start()
  o.stop(p.t + duree + 0.02)
}

const GAMME = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98]
export function sonRarete(rarete: number) {
  if (rarete < 3) return
  const notes = GAMME.slice(0, rarete)
  notes.forEach((f, i) => { note(f, i * 0.075, 0.9 + rarete * 0.12, 0.17); note(f * 2, i * 0.075, 0.5, 0.05, 'triangle') })
  if (rarete >= 5) {
    note(65.4, 0, 1.6, 0.6)
    note(130.8, 0, 1.4, 0.25, 'triangle')
    souffle(1.3, 9000, 5000, 0.12, 0.1, 0.5)
    for (const f of [523.25, 659.25, 783.99]) note(f, 0.55, 2.4, 0.1)
  }
}
