/** Une couverture avec son titre, dans une grille ou une rangée. */
import type { CSSProperties } from 'react'
import { useEtageres } from '../donnees/collection'
import { useAffiche, useLogo } from '../donnees/images'
import { annee, NOM_TYPE, type Titre } from '../modele'
import type { Visuel } from './livre/composition'
import { Couverture, teinteDuDos } from './livre/Livre'
import { menuTitre } from './menus'

export function Affiche({ t, grande }: { t: Visuel; grande?: string | null }) {
  const affiche = useAffiche(t.affiche)
  // sans affiche, la couverture montre le logo : son fond doit bien le faire ressortir
  const { fond, encre } = teinteDuDos(t, useLogo(t.affiche ? null : (t.logo ?? null)))
  return <span className="affiche" style={{ '--fond-dos': fond, '--encre-dos': encre } as CSSProperties}><Couverture t={t} affiche={affiche} grande={grande} /></span>
}

export function Vignette({ t, avecType }: { t: Titre; avecType?: boolean }) {
  const etageres = useEtageres(t.type)
  return (
    <a href={`#/fiche/${t.id}`} className={`vignette ${t.statut === 'abandonne' ? 'abandonne' : ''}`} onContextMenu={(e) => { e.preventDefault(); menuTitre(e, t, etageres) }}>
      <Affiche t={t} />
      {t.note !== null && <span className="medaille" aria-label={`Note : ${t.note} sur 10`}>{t.note}</span>}
      <span className="vignette-titre">{t.titre}</span>
      <span className="vignette-info" data-type={avecType ? t.type : undefined}>{[avecType && NOM_TYPE[t.type].un, annee(t)].filter(Boolean).join(', ')}</span>
    </a>
  )
}
