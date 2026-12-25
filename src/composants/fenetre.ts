/** Les fenêtres qui s'ouvrent par-dessus l'écran (changer une image, personnaliser…). */
import { boite } from '../donnees/etat'
import type { Carte } from '../cartes/cartes'
import type { TypeOeuvre } from '../modele'

/** Une image à changer qui n'est pas celle d'un titre de la collec' : une carte, une affiche du catalogue. */
export interface ImageLibre {
  cle: string
  titre: string
  type: TypeOeuvre
  image: string | null
  /** hauteur ÷ largeur du cadre */
  rapport: number
  carte?: Carte
  autres: (signal: AbortSignal) => Promise<string[]>
}

export type FeuilleOuverte =
  | { sorte: 'image'; id: string }
  | { sorte: 'dos'; id: string }
  | { sorte: 'roles'; id: string }
  | { sorte: 'image-libre'; cible: ImageLibre }
  | { sorte: 'meuble'; type: TypeOeuvre }
  | { sorte: 'dates' }
  | { sorte: 'nouveautes' }

export const feuille = boite<FeuilleOuverte | null>(null)
export const ouvrirFeuille = (f: FeuilleOuverte) => feuille.changer(f)
export const fermerFeuille = () => feuille.changer(null)
