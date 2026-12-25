/** Les fenêtres qui s'ouvrent par-dessus l'écran (changer une image, personnaliser…). */
import { boite } from '../donnees/etat'
import type { TypeOeuvre } from '../modele'

export type FeuilleOuverte =
  | { sorte: 'image'; id: string }
  | { sorte: 'dos'; id: string }
  | { sorte: 'roles'; id: string }
  | { sorte: 'meuble'; type: TypeOeuvre }
  | { sorte: 'dates' }
  | { sorte: 'nouveautes' }

export const feuille = boite<FeuilleOuverte | null>(null)
export const ouvrirFeuille = (f: FeuilleOuverte) => feuille.changer(f)
export const fermerFeuille = () => feuille.changer(null)
