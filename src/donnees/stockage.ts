/**
 * Le contrat du stockage : l'appli s'en sert sans savoir ce qu'il y a derrière.
 *  - appli installée (Windows, Ubuntu)      : une base SQLite, voir sqlite.ts
 *  - version web (iPhone, développement)    : IndexedDB, voir navigateur.ts
 */
import type { Titre } from '../modele'

/** Ce qui n'est pas un titre mais qui voyage aussi d'un appareil à l'autre : étagères, profil, décor. */
export interface Objet {
  id: string
  sorte: 'etagere' | 'profil' | 'meuble' | 'carte' | 'boosters' | 'image'
  donnees: Record<string, unknown>
  modifie_le: string
  supprime: boolean
}

export interface Table<T> {
  /** toutes les lignes, y compris les supprimées (elles servent à la synchro) */
  tout(): Promise<T[]>
  /** ajoute ou remplace ; `aEnvoyer` = à transmettre à l'autre appareil */
  ecrire(liste: T[], aEnvoyer: boolean): Promise<void>
  /** ce qui a changé ici depuis la dernière synchro */
  aEnvoyer(): Promise<T[]>
  /** marque comme envoyé, sauf si la ligne a encore changé entre-temps */
  marquerEnvoyes(liste: T[]): Promise<void>
}

export interface Stockage {
  titres: Table<Titre>
  objets: Table<Objet>
  /** remet tout dans la file d'envoi (première connexion à la synchro) */
  toutRenvoyer(): Promise<void>
  reglages(): Promise<Record<string, string>>
  ecrireReglage(cle: string, valeur: string | null): Promise<void>
  /** la réserve : copies d'images et infos qu'on peut retrouver sur Internet. Elle ne se synchronise pas. */
  lireReserve(cle: string): Promise<string | null>
  ecrireReserve(cle: string, valeur: string): Promise<void>
}

export async function ouvrirStockage(): Promise<Stockage> {
  if ('__TAURI_INTERNALS__' in globalThis) return (await import('./sqlite')).ouvrirSqlite()
  return (await import('./navigateur')).ouvrirNavigateur()
}
