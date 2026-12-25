/** Les couleurs d'ambiance d'une fiche, tirées de l'affiche. */
import type { CSSProperties } from 'react'
import type { Titre } from '../modele'
import { couleursDe, luminosite, melanger } from './couleurs'

export function teinteFiche(t: Pick<Titre, 'couleurs' | 'type' | 'titre'>): CSSProperties {
  const [un, deux] = couleursDe(t)
  // on fonce les couleurs trop claires pour que le texte blanc reste lisible
  const foncer = (c: string) => { const l = luminosite(c); return l > 0.12 ? melanger(c, '#0b0b0e', Math.min(0.78, 0.36 + l * 0.7)) : c }
  return { '--teinte': foncer(un), '--teinte-2': foncer(deux), '--teinte-vive': un } as CSSProperties
}
