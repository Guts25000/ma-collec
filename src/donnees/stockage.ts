/**
 * Le contrat du stockage : l'appli s'en sert sans savoir ce qu'il y a derrière.
 *  - appli installée (Windows, Ubuntu, Android) : une base SQLite, voir sqlite.ts
 *  - navigateur (développement, version web)    : IndexedDB, voir navigateur.ts
 */
import type { Titre } from '../modele'

export interface Stockage {
  /** tous les titres, y compris les supprimés (ils servent à la synchro) */
  tout(): Promise<Titre[]>
  /** ajoute ou remplace ; `aEnvoyer` = à transmettre à l'autre appareil */
  ecrire(titres: Titre[], aEnvoyer: boolean): Promise<void>
  /** ce qui a changé ici depuis la dernière synchro */
  aEnvoyer(): Promise<Titre[]>
  /** marque comme envoyé, sauf si le titre a encore changé entre-temps */
  marquerEnvoyes(titres: Titre[]): Promise<void>
  /** remet tout dans la file d'envoi (première connexion à la synchro) */
  toutRenvoyer(): Promise<void>
  reglages(): Promise<Record<string, string>>
  ecrireReglage(cle: string, valeur: string | null): Promise<void>
}

export async function ouvrirStockage(): Promise<Stockage> {
  if ('__TAURI_INTERNALS__' in globalThis) return (await import('./sqlite')).ouvrirSqlite()
  return (await import('./navigateur')).ouvrirNavigateur()
}
