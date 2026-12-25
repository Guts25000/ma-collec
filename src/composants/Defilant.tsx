/** Une rangée qui défile sur le côté : au doigt sur téléphone, avec des flèches sur PC. */
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

export function Defilant({ children, className = '', nom }: { children: ReactNode; className?: string; nom: string }) {
  const rang = useRef<HTMLDivElement>(null)
  const [bords, setBords] = useState({ gauche: false, droite: false })

  useEffect(() => {
    const el = rang.current!
    const mesurer = () =>
      setBords({ gauche: el.scrollLeft > 4, droite: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
    mesurer()
    const taille = new ResizeObserver(mesurer)
    taille.observe(el)
    const contenu = new MutationObserver(mesurer)
    contenu.observe(el, { childList: true })
    el.addEventListener('scroll', mesurer, { passive: true })
    return () => {
      taille.disconnect()
      contenu.disconnect()
      el.removeEventListener('scroll', mesurer)
    }
  }, [])

  const pousser = (sens: 1 | -1) => rang.current?.scrollBy({ left: sens * rang.current.clientWidth * 0.8, behavior: 'smooth' })

  return (
    <div className={`defilant ${className}`}>
      <div className="defilant-rang" ref={rang}>{children}</div>
      {bords.gauche && (
        <button className="defilant-fleche gauche" onClick={() => pousser(-1)} aria-label={`${nom} : revenir en arrière`}><ChevronLeft /></button>
      )}
      {bords.droite && (
        <button className="defilant-fleche droite" onClick={() => pousser(1)} aria-label={`${nom} : voir la suite`}><ChevronRight /></button>
      )}
    </div>
  )
}
