/** Une bibliothèque en miniature, avec ses vraies tranches : un raccourci sur l'accueil. */
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useEtageres, useMeuble } from '../donnees/collection'
import { NOM_TYPE, type Titre, type TypeOeuvre } from '../modele'
import { contenuDesEtageres } from '../rangement'
import { disposer } from './disposition'
import { gabarit } from './livre/composition'
import { Livre } from './livre/Livre'
import { LUMIERES } from './matieres'

const K = 0.5

export function MiniMeuble({ type, titres }: { type: TypeOeuvre; titres: Titre[] }) {
  const style = useMeuble(type)
  const etageres = useEtageres(type)
  const boite = useRef<HTMLSpanElement>(null)
  const [largeur, setLargeur] = useState(0)
  useLayoutEffect(() => {
    const el = boite.current!
    const o = new ResizeObserver(() => setLargeur(el.clientWidth))
    o.observe(el)
    return () => o.disconnect()
  }, [])
  // les livres dans l'ordre des étagères, juste ce qui tient sur la planche
  const places = useMemo(() => {
    const contenu = contenuDesEtageres(etageres, titres)
    const ordre = etageres.flatMap((e) => contenu.get(e.id) ?? [])
    const d = disposer(ordre.slice(0, 40).map((t) => { const g = gabarit(t, K); return { id: t.id, l: g.epaisseur, h: g.hauteur, face: false } }), largeur - 20)
    return d.places.filter((p) => p.rang === 0).map((p) => ({ ...p, t: ordre.find((t) => t.id === p.id)! }))
  }, [etageres, titres, largeur])

  return (
    <a className={`mini-meuble meuble matiere-${style.matiere}`} href={`#/biblio/${type}`} style={{ '--lampe': LUMIERES[style.lumiere]?.couleur, '--allumee': style.lumiere === 'eteinte' ? 0 : 1, '--fil': `${-type.length * 90}px`, '--cote': '8px' } as CSSProperties}>
      <span className="corniche" />
      <span ref={boite} className="niche">
        {places.map((p) => <span key={p.id} className="mini-place" style={{ left: 10 + p.x, width: p.l, height: p.h }}><Livre t={p.t} echelle={K} /></span>)}
      </span>
      <span className="planche"><span className="planche-dessus" /><span className="planche-chant"><b>{NOM_TYPE[type].plusieurs}</b><i className="chiffres">{titres.length}</i></span></span>
    </a>
  )
}
