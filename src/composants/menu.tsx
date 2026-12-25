/** Le menu contextuel : clic droit sur PC, appui long sur téléphone. */
import { Check, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { boite, useBoite } from '../donnees/etat'

export interface Entree {
  nom: string
  Icone?: LucideIcon
  faire?: () => void
  danger?: boolean
  coche?: boolean
  inactif?: boolean
  sous?: Entree[]
}
interface Ouvert { x: number; y: number; haut: number; titre?: string; entrees: (Entree | null)[]; retourA: Element | null }

const menu = boite<Ouvert | null>(null)

/** `null` dans la liste = un trait de séparation. */
export function ouvrirMenu(ou: { clientX: number; clientY: number } | Element, entrees: (Entree | null | false)[], titre?: string) {
  const r = ou instanceof Element ? ou.getBoundingClientRect() : null
  menu.changer({
    x: r ? r.left : (ou as { clientX: number }).clientX,
    y: r ? r.bottom + 6 : (ou as { clientY: number }).clientY,
    haut: r ? r.top - 6 : (ou as { clientY: number }).clientY,
    titre,
    entrees: entrees.filter((e) => e !== false),
    retourA: ou instanceof Element ? ou : document.activeElement,
  })
}
export const fermerMenu = () => menu.changer(null)

export function MenuFlottant() {
  const m = useBoite(menu)
  return m && <Menu key={`${m.x}-${m.y}-${m.titre}`} m={m} />
}

function Menu({ m }: { m: Ouvert }) {
  const [pile, setPile] = useState<{ nom: string; entrees: (Entree | null)[] }[]>([])
  const cadre = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<{ left: number; top: number; origine: string } | null>(null)
  const entrees = pile.at(-1)?.entrees ?? m.entrees

  // le menu reste toujours en entier dans la fenêtre
  useLayoutEffect(() => {
    const el = cadre.current!
    const { offsetWidth: l, offsetHeight: h } = el
    const left = Math.max(8, Math.min(m.x, innerWidth - l - 8))
    const top = m.y + h > innerHeight - 8 ? Math.max(8, m.haut - h) : m.y
    setPlace({ left, top, origine: `${m.x - left}px ${top < m.y ? h : 0}px` })
    el.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true })
  }, [m, pile])

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const boutons = [...cadre.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')]
      const i = boutons.indexOf(document.activeElement as HTMLElement)
      if (e.key === 'Escape' || e.key === 'Tab') fermer()
      else if (e.key === 'ArrowDown') boutons[(i + 1) % boutons.length]?.focus()
      else if (e.key === 'ArrowUp') boutons[(i - 1 + boutons.length) % boutons.length]?.focus()
      else if (e.key === 'ArrowLeft' && pile.length) setPile((p) => p.slice(0, -1))
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    addEventListener('keydown', touche, true)
    addEventListener('resize', fermerMenu)
    return () => { removeEventListener('keydown', touche, true); removeEventListener('resize', fermerMenu) }
  }, [pile.length])

  function fermer() {
    fermerMenu()
    if (m.retourA instanceof HTMLElement) m.retourA.focus({ preventScroll: true })
  }

  return (
    <div className="menu-voile" onPointerDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); fermerMenu() } }} onContextMenu={(e) => { e.preventDefault(); fermerMenu() }}>
      <div ref={cadre} className="menu-flottant" role="menu" aria-label={m.titre ?? 'Actions'} style={place ? { left: place.left, top: place.top, transformOrigin: place.origine } : { visibility: 'hidden' }}>
        {pile.length ? (
          <button className="menu-retour" onClick={() => setPile((p) => p.slice(0, -1))}><ChevronLeft aria-hidden="true" /> {pile.at(-1)!.nom}</button>
        ) : (
          m.titre && <p className="menu-titre">{m.titre}</p>
        )}
        {entrees.map((e, i) =>
          e === null ? <hr key={i} /> : (
            <button key={`${i} ${e.nom}`} role={e.coche === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={e.coche} disabled={e.inactif} className={e.danger ? 'danger' : ''}
              onClick={() => { if (e.sous) setPile((p) => [...p, { nom: e.nom, entrees: e.sous! }]); else { fermerMenu(); e.faire?.() } }}>
              {e.Icone && <e.Icone aria-hidden="true" />}
              <span>{e.nom}</span>
              {e.coche && <Check className="menu-coche" aria-hidden="true" />}
              {e.sous && <ChevronRight className="menu-suite" aria-hidden="true" />}
            </button>
          ),
        )}
      </div>
    </div>
  )
}
