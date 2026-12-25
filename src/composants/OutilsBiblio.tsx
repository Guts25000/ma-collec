/** La barre d'outils d'une bibliothèque : ranger autrement, aller à une étagère, replier, sélectionner. */
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { changerEtagere } from '../donnees/collection'
import type { TypeOeuvre } from '../modele'
import { REGROUPEMENTS, type Etagere, type Regroupement } from '../rangement'
import { aller, routeActuelle } from '../route'
import { BoutonSelection } from './Selection'

const cible = (id: string) => document.querySelector<HTMLElement>(`[data-etagere="${CSS.escape(id)}"]`)
const HAUT = 142

function defilerVers(el: HTMLElement, doux = true) {
  const scene = el.closest('.scene')!
  scene.scrollTo({ top: scene.scrollTop + el.getBoundingClientRect().top - HAUT, behavior: doux ? 'smooth' : 'instant' })
}

/** Ouvre une bibliothèque directement à une étagère (depuis la recherche). */
export function allerEtagere(type: TypeOeuvre, id: string) {
  const adresse = `#/biblio/${type}`
  if (`#/${routeActuelle().ecran}/${routeActuelle().detail}` !== adresse) aller(adresse)
  let essais = 0
  const chercher = () => {
    const el = cible(id)
    if (el) defilerVers(el, false)
    else if (essais++ < 20) setTimeout(chercher, 50)
  }
  setTimeout(chercher, 60)
}

export function OutilsBiblio({ type, etageres: toutes, sansVides, nombre, par, changerPar, replier, repliable }: {
  type: TypeOeuvre; etageres: Etagere[]; sansVides: boolean; nombre: (e: Etagere) => number; par: Regroupement; changerPar: (r: Regroupement) => void
  replier: (oui: boolean) => void; repliable: boolean
}) {
  const etageres = sansVides ? toutes.filter(nombre) : toutes
  const [ici, setIci] = useState<string | null>(null)
  const rail = useRef<HTMLDivElement>(null)
  const montrerRail = etageres.length > 3 || etageres.reduce((s, e) => s + nombre(e), 0) > 40
  const cle = etageres.map((e) => e.id).join()
  useEffect(() => {
    const scene = document.querySelector('.scene')!
    const suivre = () => {
      const passees = etageres.filter((e) => (cible(e.id)?.getBoundingClientRect().top ?? Infinity) <= HAUT + 40)
      // tout en bas, la dernière étagère peut être trop courte pour monter jusqu'en haut
      const fin = scene.scrollTop > 0 && scene.scrollTop + scene.clientHeight >= scene.scrollHeight - 4
      setIci((fin ? etageres.at(-1) : (passees.at(-1) ?? etageres[0]))?.id ?? null)
    }
    suivre()
    scene.addEventListener('scroll', suivre, { passive: true })
    return () => scene.removeEventListener('scroll', suivre)
  }, [cle])
  // la pastille allumée reste visible dans la rangée
  useEffect(() => {
    const r = rail.current, el = r?.querySelector<HTMLElement>('[aria-current]')
    if (r && el) r.scrollTo({ left: el.offsetLeft - (r.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' })
  }, [ici])
  const toutReplie = etageres.length > 0 && etageres.every((e) => e.repliee)

  return (
    <div className="outils-biblio">
      <label className="ranger-par"><span>Ranger par</span>
        <select id={`ranger-${type}`} value={par} onChange={(e) => changerPar(e.target.value as Regroupement)}>
          {(Object.keys(REGROUPEMENTS) as Regroupement[]).filter((r) => r !== 'plateforme' || type === 'jeu').map((r) => <option key={r} value={r}>{REGROUPEMENTS[r]}</option>)}
        </select>
      </label>
      {montrerRail && (
        <nav ref={rail} className="rail" aria-label="Aller à une étagère">
          {etageres.map((e) => <button key={e.id} aria-current={ici === e.id || undefined} onClick={() => { const el = cible(e.id); if (el) defilerVers(el) }}>{e.nom}<i className="chiffres">{nombre(e)}</i></button>)}
        </nav>
      )}
      <span className="outils-droite">
        {repliable && <button className="rond" aria-label={toutReplie ? 'Déplier toutes les étagères' : 'Replier toutes les étagères'} title={toutReplie ? 'Tout déplier' : 'Tout replier : une rangée par étagère'} onClick={() => replier(!toutReplie)}>{toutReplie ? <ChevronsUpDown aria-hidden="true" /> : <ChevronsDownUp aria-hidden="true" />}</button>}
        <BoutonSelection />
      </span>
    </div>
  )
}

export async function replierVraies(etageres: Etagere[], oui: boolean) {
  for (const e of etageres) if (e.repliee !== oui) await changerEtagere(e, { repliee: oui })
}
