/** La sélection à l'écran : la barre d'actions en bas, le rectangle à la souris et les raccourcis du clavier. */
import { CircleCheck, CircleDashed, FolderInput, ListChecks, Star, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useBoite } from '../donnees/etat'
import { combien, effacerPaquet, memeType, menuDeplacer, menuNotes, menuStatuts } from './paquet'
import { arreterSelection, definirOrdre, enOrdre, selection, selectionner } from './selection'

export function BoutonSelection() {
  const actif = useBoite(selection) !== null
  return <button className="bouton bouton-selection" aria-pressed={actif} onClick={() => (actif ? arreterSelection() : selectionner([]))}><ListChecks aria-hidden="true" /> {actif ? 'Terminé' : 'Sélectionner'}</button>
}

/** À poser dans un écran qui montre des titres : `ids` dans l'ordre où on les voit. */
export function Selection({ ids }: { ids: string[] }) {
  const choisis = useBoite(selection)
  definirOrdre(ids)
  const visibles = useRef(ids)
  visibles.current = ids
  useEffect(() => arreterSelection, [])

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, textarea, select') || document.querySelector('dialog[open], .menu-voile')) return
      const s = selection.lire()
      if (e.key === 'Escape' && s) arreterSelection()
      else if (e.key.toLowerCase() === 'a' && (e.ctrlKey || e.metaKey)) selectionner(visibles.current)
      else if (e.key === 'Delete' && s?.size) effacerPaquet([...s])
      else return
      e.preventDefault()
    }
    addEventListener('keydown', touche)
    return () => removeEventListener('keydown', touche)
  }, [])

  if (!choisis) return <Lasso />
  // dans l'ordre de l'écran, pour qu'ils gardent cet ordre une fois rangés ; ceux que la recherche cache restent à la fin
  const paquet = enOrdre(choisis)
  const rien = !paquet.length
  const tous = ids.length > 0 && ids.every((id) => choisis.has(id))
  return (
    <>
      <Lasso />
      {createPortal(
        <div className="barre-selection" role="toolbar" aria-label="Sélection">
          <button className="rond" aria-label="Arrêter la sélection" onClick={arreterSelection}><X aria-hidden="true" /></button>
          <span className="selection-nombre" role="status">{rien ? <>Touche des titres<span className="souris"> ou entoure-les à la souris</span></> : combien(paquet)}</span>
          <button className="selection-action" onClick={() => selectionner(tous ? [] : ids)}><CircleCheck aria-hidden="true" /><span>{tous ? 'Aucun' : 'Tout'}</span></button>
          <i aria-hidden="true" />
          <button className="selection-action principale" disabled={rien || !memeType(paquet)} title={!rien && !memeType(paquet) ? 'Choisis des titres du même type pour les déplacer' : undefined} onClick={(e) => menuDeplacer(e.currentTarget, paquet)}><FolderInput aria-hidden="true" /><span>Déplacer</span></button>
          <button className="selection-action" disabled={rien} onClick={(e) => menuStatuts(e.currentTarget, paquet)}><CircleDashed aria-hidden="true" /><span>Statut</span></button>
          <button className="selection-action" disabled={rien} onClick={(e) => menuNotes(e.currentTarget, paquet)}><Star aria-hidden="true" /><span>Note</span></button>
          <button className="selection-action danger" disabled={rien} onClick={() => effacerPaquet(paquet)}><Trash2 aria-hidden="true" /><span>Supprimer</span></button>
        </div>,
        document.body,
      )}
    </>
  )
}

/** À la souris, on part d'un endroit vide et on entoure les titres. */
function Lasso() {
  const [cadre, setCadre] = useState<{ x: number; y: number; l: number; h: number } | null>(null)
  useEffect(() => {
    const scene = document.querySelector<HTMLElement>('.scene')!
    let g: { x0: number; y0: number; defile0: number; x: number; y: number; actif: boolean; base: Set<string>; dedans: Map<string, boolean> } | null = null
    let r = 0
    const suivre = () => {
      if (!g?.actif) return
      // près du bord, la page défile et le rectangle s'agrandit
      const bord = g.y < 80 ? (g.y - 80) / 6 : g.y > innerHeight - 80 ? (g.y - innerHeight + 80) / 6 : 0
      if (bord) scene.scrollTop += bord
      const y0 = g.y0 - (scene.scrollTop - g.defile0)
      const c = { gauche: Math.min(g.x0, g.x), droite: Math.max(g.x0, g.x), haut: Math.min(y0, g.y), bas: Math.max(y0, g.y) }
      setCadre({ x: c.gauche, y: c.haut, l: c.droite - c.gauche, h: c.bas - c.haut })
      for (const el of scene.querySelectorAll<HTMLElement>('[data-titre]')) {
        const b = el.getBoundingClientRect()
        g.dedans.set(el.dataset.titre!, b.left < c.droite && b.right > c.gauche && b.top < c.bas && b.bottom > c.haut)
      }
      const s = new Set(g.base)
      for (const [id, dans] of g.dedans) if (dans) s.add(id)
      const avant = selection.lire()
      if (!avant || avant.size !== s.size || [...s].some((id) => !avant.has(id))) selection.changer(s)
      r = requestAnimationFrame(suivre)
    }
    const appuyer = (e: PointerEvent) => {
      if (e.button !== 0 || e.pointerType !== 'mouse') return
      const ou = e.target as Element
      if (!ou.closest('.etageres, .grille, .grille-groupes') || ou.closest('[data-titre], button, a, input, select')) return
      g = { x0: e.clientX, y0: e.clientY, defile0: scene.scrollTop, x: e.clientX, y: e.clientY, actif: false, base: new Set(selection.lire()), dedans: new Map() }
    }
    const bouger = (e: PointerEvent) => {
      if (!g) return
      g.x = e.clientX
      g.y = e.clientY
      if (!g.actif && Math.hypot(g.x - g.x0, g.y - g.y0) > 8) { g.actif = true; document.documentElement.classList.add('en-train-d-entourer'); suivre() }
    }
    const finir = () => {
      if (g?.actif && !selection.lire()?.size) arreterSelection()
      g = null
      cancelAnimationFrame(r)
      setCadre(null)
      document.documentElement.classList.remove('en-train-d-entourer')
    }
    scene.addEventListener('pointerdown', appuyer)
    addEventListener('pointermove', bouger)
    addEventListener('pointerup', finir)
    addEventListener('pointercancel', finir)
    return () => {
      finir()
      scene.removeEventListener('pointerdown', appuyer)
      removeEventListener('pointermove', bouger)
      removeEventListener('pointerup', finir)
      removeEventListener('pointercancel', finir)
    }
  }, [])
  return cadre && createPortal(<div className="lasso" style={{ left: cadre.x, top: cadre.y, width: cadre.l, height: cadre.h }} />, document.body)
}
