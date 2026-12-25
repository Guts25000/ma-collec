/** Le livre en grand, en volume : on peut le faire tourner avec la souris ou le doigt pour voir la tranche et le dos. */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { NOM_TYPE, type Titre } from '../../modele'
import { gabarit, type Visuel } from './composition'
import { Couverture, Dos, useHabits, variablesDuLivre } from './Livre'

/** les positions où il se pose quand on le lâche : de trois quarts, la tranche, le dos */
const POSES = [-330, -270, -150, 30, 90, 210, 390, 450, 570]

export function GrandLivre({ t, hauteur }: { t: Visuel & Partial<Pick<Titre, 'resume' | 'auteur'>>; hauteur: number }) {
  const echelle = hauteur / gabarit(t, 1).hauteur
  const { affiche, logo } = useHabits(t)
  const [angle, setAngle] = useState({ y: 0, x: 0 })
  const [prise, setPrise] = useState<{ x: number; y: number; ay: number; ax: number } | null>(null)
  const bouge = useRef(false)

  // il arrive de face, puis se tourne un peu pour montrer son épaisseur
  useEffect(() => {
    const m = setTimeout(() => { if (!bouge.current) setAngle({ y: 30, x: -3 }) }, 160)
    return () => clearTimeout(m)
  }, [t.titre])

  return (
    <div
      className={`grand-livre livre livre-${t.type} ${prise ? 'en-main' : ''}`}
      style={{ ...variablesDuLivre(t, echelle, affiche, logo), '--ay': `${angle.y}deg`, '--ax': `${angle.x}deg` } as CSSProperties}
      role="img" aria-label={`Le livre de ${t.titre}`}
      onPointerDown={(e) => { bouge.current = true; e.currentTarget.setPointerCapture(e.pointerId); setPrise({ x: e.clientX, y: e.clientY, ay: angle.y, ax: angle.x }) }}
      onPointerMove={(e) => prise && setAngle({ y: prise.ay + (e.clientX - prise.x) * 0.55, x: Math.max(-26, Math.min(26, prise.ax - (e.clientY - prise.y) * 0.25)) })}
      onPointerUp={() => { setPrise(null); setAngle((a) => ({ y: POSES.reduce((m, p) => (Math.abs(p - a.y) < Math.abs(m - a.y) ? p : m)), x: -3 })) }}
      onPointerCancel={() => setPrise(null)}
    >
      <span className="grand-ombre" />
      <span className="grand-volume">
        <span className="gf avant"><Couverture t={t} affiche={affiche} grande={t.affiche?.startsWith('data:') ? null : t.affiche} /></span>
        <span className="gf arriere">
          <span className="quatrieme">
            <b>{t.titre}</b>
            <span>{t.resume ? (t.resume.length > 330 ? t.resume.slice(0, 330).replace(/\s+\S*$/, '…') : t.resume) : `${NOM_TYPE[t.type].un}${t.auteur ? ` de ${t.auteur}` : ''}.`}</span>
            <i aria-hidden="true" />
          </span>
        </span>
        <span className="gf gauche"><Dos t={t} echelle={echelle} affiche={affiche} logo={logo} /></span>
        <span className="gf droite" />
        <span className="gf dessus" />
        <span className="gf dessous" />
      </span>
    </div>
  )
}
