/** Une couverture avec son titre, dans une grille ou une rangée. */
import type { CSSProperties } from 'react'
import { useEtageres } from '../donnees/collection'
import { useAffiche, useLogo } from '../donnees/images'
import { annee, NOM_TYPE, type Titre } from '../modele'
import type { Visuel } from './livre/composition'
import { Couverture, teinteDuDos } from './livre/Livre'
import { menuTitre } from './menus'
import { menuPaquet } from './paquet'
import { clicDeSelection, enOrdre, selection } from './selection'
import { useBoite } from '../donnees/etat'
import { Coche } from './Coche'

export function Affiche({ t, grande }: { t: Visuel; grande?: string | null }) {
  const affiche = useAffiche(t.affiche)
  // sans affiche, la couverture montre le logo : son fond doit bien le faire ressortir
  const { fond, encre } = teinteDuDos(t, useLogo(t.affiche ? null : (t.logo ?? null)))
  return <span className="affiche" style={{ '--fond-dos': fond, '--encre-dos': encre } as CSSProperties}><Couverture t={t} affiche={affiche} grande={grande} /></span>
}

/** `choix` : on peut la sélectionner (dans les bibliothèques, pas sur l'accueil). */
export function Vignette({ t, avecType, choix }: { t: Titre; avecType?: boolean; choix?: boolean }) {
  const choisis = useBoite(selection)
  const enCours = !!choix && choisis !== null, choisi = enCours && choisis.has(t.id)
  const etageres = useEtageres(t.type)
  return (
    <a href={`#/fiche/${t.id}`} data-titre={choix ? t.id : undefined} role={enCours ? 'checkbox' : undefined} aria-checked={enCours ? choisi : undefined} draggable={choix ? false : undefined}
      className={`vignette ${t.statut === 'abandonne' ? 'abandonne' : ''} ${choisi ? 'choisie' : ''}`}
      onClick={(e) => { if (choix) clicDeSelection(e, t.id) }}
      onContextMenu={(e) => { e.preventDefault(); if (choisi && choisis.size > 1) menuPaquet(e, enOrdre(choisis)); else menuTitre(e, t, etageres, false, choix) }}>
      {enCours && <Coche oui={choisi} />}
      <Affiche t={t} />
      {t.note !== null && <span className="medaille" aria-label={`Note : ${t.note} sur 10`}>{t.note}</span>}
      <span className="vignette-titre">{t.titre}</span>
      <span className="vignette-info" data-type={avecType ? t.type : undefined}>{[avecType && NOM_TYPE[t.type].un, annee(t)].filter(Boolean).join(', ')}</span>
    </a>
  )
}
