/** Une carte, recto et verso. Toutes les tailles sont en « cqw » : elle reste nette de la vignette au plein écran. */
import { BookOpen, Clapperboard, Crown, Gamepad2, MapPin, Sparkles, Swords, Tv, UserRound, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { json } from '../catalogues/http'
import { stockage } from '../donnees/collection'
import { useImagesChoisies } from '../donnees/imagesChoisies'
import { NOM_GENRE, RARETES, type Carte as Donnees, type Genre } from './cartes'

export const ICONE_GENRE: Record<Genre, LucideIcon> = { film: Clapperboard, serie: Tv, jeu: Gamepad2, manga: BookOpen, anime: Sparkles, perso: UserRound, objet: Swords, lieu: MapPin }

const adresses = new Map<string, string | null>()
/** L'image d'une carte. Celles des séries se demandent à TVmaze la première fois, puis on garde l'adresse. */
export async function trouverImage(c: Donnees): Promise<string | null> {
  if (!c.image.startsWith('tvmaze:')) return c.image
  const connue = adresses.get(c.image)
  if (connue !== undefined) return connue
  const cle = `carte|${c.image}`
  let url = await stockage.lireReserve(cle).catch(() => null)
  if (!url) {
    const p = await json<{ image: { medium: string; original: string } | null }>(`https://api.tvmaze.com/characters/${c.image.slice(7)}`, { delai: 8000 }).catch(() => null)
    url = p?.image?.original ?? null
    if (url) void stockage.ecrireReserve(cle, url)
  }
  if (url) adresses.set(c.image, url)
  return url
}
/** Charge l'image avant qu'on en ait besoin : pendant que tu déchires le booster. */
export const preparerImage = (c: Donnees) => trouverImage(c).then((u) => { if (u) { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.src = u } }).catch(() => {})

/** L'œuvre a la même clé dans le catalogue et sur sa carte. */
export const cleImage = (c: Donnees) => (c.oeuvre ? `${c.oeuvre.source}:${c.oeuvre.id}` : `carte:${c.cle}`)

function useImage(c: Donnees) {
  const [url, setUrl] = useState<string | null>(c.image.startsWith('tvmaze:') ? (adresses.get(c.image) ?? null) : c.image)
  useEffect(() => {
    let la = true
    void trouverImage(c).then((u) => { if (la) setUrl(u) })
    return () => { la = false }
  }, [c.image])
  // quelques grandes images manquent chez AniList : la moyenne, elle, est toujours là
  const secours = () => { if (url?.includes('/cover/large/')) { setUrl(url.replace('/cover/large/', '/cover/medium/')); return true } return false }
  return [url, secours] as const
}

/** un petit morceau de la mosaïque d'une carte ultime */
function Tuile({ c }: { c: Donnees }) {
  const [url, secours] = useImage(c)
  return url ? <img className={c.cadre} src={url} alt="" referrerPolicy="no-referrer" decoding="async" draggable={false} onError={() => secours()} /> : <span />
}

export function Recto({ c: brute, vivante, forcee }: { c: Donnees; vivante?: boolean; /** pour essayer une image avant de la garder */ forcee?: string | null }) {
  const [origine, secours] = useImage(brute)
  const choisie = useImagesChoisies().get(cleImage(brute))
  const perso = forcee ?? choisie
  const url = perso ?? origine
  // une image à toi remplit toute la carte
  const c: Donnees = perso ? { ...brute, cadre: 'plein', large: false } : brute
  const [ratee, setRatee] = useState(false)
  useEffect(() => setRatee(false), [url])
  const Icone = c.rarete === 7 ? Crown : ICONE_GENRE[c.genre]
  const image = c.mosaique && !perso ? <span className="carte-mosaique">{Array.from({ length: 12 }, (_, i) => <Tuile key={i} c={c.mosaique![i % c.mosaique!.length]} />)}</span> : url && !ratee && (
    <>
      {(c.cadre !== 'clair' && (c.cadre === 'detoure' || c.large)) && <img className="carte-fond" src={url} alt="" referrerPolicy="no-referrer" loading={vivante ? 'eager' : 'lazy'} decoding="async" />}
      <img className="carte-image" src={url} alt="" referrerPolicy="no-referrer" loading={vivante ? 'eager' : 'lazy'} decoding="async" draggable={false} onError={() => { if (perso || !secours()) setRatee(true) }} />
    </>
  )
  return (
    <span className={`carte-recto r${c.rarete} ${c.cadre} ${c.large ? 'large' : ''} ${c.genre === 'lieu' ? 'lieu' : ''}`} style={{ '--r': RARETES[c.rarete].couleur } as CSSProperties}>
      <span className="carte-scene">
        {image || <Icone className="carte-sans-image" aria-hidden="true" />}
        <span className="carte-ombre" />
      </span>
      {c.rarete >= 3 && <span className="carte-holo" />}
      {c.rarete >= 5 && <span className="carte-paillettes" />}
      <span className="carte-genre"><Icone aria-hidden="true" /></span>
      <span className="carte-gemmes" aria-hidden="true">{Array.from({ length: c.rarete }, (_, i) => <i key={i} />)}</span>
      <span className="carte-texte">
        <b className={c.nom.length > 26 ? 'long' : ''}>{c.nom}</b>
        <span><span>{c.univers === c.nom ? NOM_GENRE[c.genre].un : c.univers}</span>{c.numero > 0 && <i>{String(c.numero).padStart(3, '0')}</i>}</span>
      </span>
      <span className="carte-reflet" />
    </span>
  )
}

/** Le dos : la couverture d'un vieux livre relié, dorée à l'or fin. */
export const Verso = () => (
  <span className="carte-verso">
    <svg viewBox="0 0 126 176" aria-hidden="true">
      <defs><linearGradient id="or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1c4" /><stop offset=".35" stopColor="#d9a441" /><stop offset=".6" stopColor="#ffe6a3" /><stop offset="1" stopColor="#a8741f" /></linearGradient></defs>
      <g fill="none" stroke="url(#or)" strokeWidth="1">
        <rect x="8" y="8" width="110" height="160" rx="5" /><rect x="11.500" y="11.500" width="103" height="153" rx="3" strokeWidth=".5" />
        {[[1, 0, 0, 1, 0, 0], [-1, 0, 0, 1, 126, 0], [1, 0, 0, -1, 0, 176], [-1, 0, 0, -1, 126, 176]].map((m) => (
          <g key={m.join()} transform={`matrix(${m.join(' ')})`}><path d="M15 40c0-14 11-25 25-25M15 32c0-9 8-17 17-17M20 46c-1-15 11-27 26-26M15 15l13 13" strokeWidth=".8" /><circle cx="30" cy="30" r="2.200" fill="url(#or)" stroke="none" /></g>
        ))}
        <circle cx="63" cy="88" r="31" /><circle cx="63" cy="88" r="28" strokeWidth=".5" strokeDasharray="1.200 2.400" />
        {Array.from({ length: 24 }, (_, i) => <path key={i} d={i % 2 ? 'M63 52v-5' : 'M63 53.500v-10'} strokeWidth=".7" transform={`rotate(${i * 15} 63 88)`} />)}
      </g>
      {/* trois livres sur une étagère, l'emblème de l'appli */}
      <g fill="url(#or)"><rect x="47" y="76" width="7" height="25" rx="1" /><rect x="56" y="71" width="8" height="30" rx="1" /><path d="m67 77 6.700-1.800 6.300 23.400-6.700 1.800z" /><rect x="43" y="103" width="40" height="2.400" rx="1.200" /></g>
      <path d="M57 78h6M57 81h6M48 81h5" stroke="#1c2140" strokeWidth=".9" />
    </svg>
  </span>
)

/** Une carte qu'on peut pencher : elle suit la souris ou le doigt, et sa brillance bouge avec. */
export function CartePenchee({ children, className = '', force = 14, style }: { children: ReactNode; className?: string; force?: number; style?: CSSProperties }) {
  const el = useRef<HTMLSpanElement>(null)
  const pencher = (x: number, y: number) => {
    const r = el.current!.getBoundingClientRect(), px = Math.min(1, Math.max(0, (x - r.left) / r.width)), py = Math.min(1, Math.max(0, (y - r.top) / r.height))
    const s = el.current!.style
    s.setProperty('--ry', `${(px - 0.5) * force * 2}deg`)
    s.setProperty('--rx', `${(0.5 - py) * force * 1.6}deg`)
    s.setProperty('--mx', `${px * 100}%`)
    s.setProperty('--my', `${py * 100}%`)
    s.setProperty('--vif', '1')
  }
  const reposer = () => { for (const v of ['--rx', '--ry', '--mx', '--my', '--vif']) el.current?.style.removeProperty(v) }
  return (
    <span ref={el} className={`penchee ${className}`} style={style} onPointerMove={(e) => pencher(e.clientX, e.clientY)} onPointerLeave={reposer} onPointerUp={(e) => { if (e.pointerType !== 'mouse') reposer() }} onPointerCancel={reposer}>
      <span className="penchee-corps">{children}</span>
    </span>
  )
}

export const Carte = ({ c }: { c: Donnees }) => <span className="carte-objet"><Recto c={c} /></span>
