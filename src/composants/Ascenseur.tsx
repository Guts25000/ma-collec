/** Une barre de défilement fine, posée par-dessus l'écran, qui s'efface toute seule (comme sur Mac). */
import { useEffect, useRef, type RefObject } from 'react'

export function Ascenseur({ scene }: { scene: RefObject<HTMLElement | null> }) {
  const barre = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) return
    const el = scene.current!, b = barre.current!
    let minuteur: ReturnType<typeof setTimeout> | undefined
    const mesures = () => {
      const course = el.clientHeight - 16
      const taille = Math.max(40, (el.clientHeight / el.scrollHeight) * course)
      return { reste: el.scrollHeight - el.clientHeight, taille, libre: course - taille }
    }
    const placer = () => {
      const { reste, taille, libre } = mesures()
      b.hidden = reste < 3
      b.style.height = `${taille}px`
      b.style.transform = `translateY(${8 + (reste ? el.scrollTop / reste : 0) * libre}px)`
    }
    const montrer = () => {
      placer()
      b.classList.add('visible')
      clearTimeout(minuteur)
      minuteur = setTimeout(() => b.classList.remove('visible'), 1100)
    }
    const approcher = (e: PointerEvent) => { if (e.clientX > innerWidth - 26) montrer() }
    const prendre = (e: PointerEvent) => {
      const y0 = e.clientY, s0 = el.scrollTop, { reste, libre } = mesures()
      b.setPointerCapture(e.pointerId)
      const tirer = (m: PointerEvent) => { el.scrollTop = s0 + ((m.clientY - y0) * reste) / libre }
      b.addEventListener('pointermove', tirer)
      b.addEventListener('lostpointercapture', () => b.removeEventListener('pointermove', tirer), { once: true })
    }
    el.addEventListener('scroll', montrer, { passive: true })
    addEventListener('pointermove', approcher, { passive: true })
    b.addEventListener('pointerdown', prendre)
    return () => {
      clearTimeout(minuteur)
      el.removeEventListener('scroll', montrer)
      removeEventListener('pointermove', approcher)
      b.removeEventListener('pointerdown', prendre)
    }
  }, [scene])
  return <div ref={barre} className="ascenseur" hidden aria-hidden="true" />
}
