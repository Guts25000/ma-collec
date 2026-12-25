/** Export et import de la collec' dans un fichier .json. */
import { verifierTitre, type Titre } from '../modele'
import { fusionner } from '../synchro/fusion'
import { recevoir, tousLesTitres } from './collection'

export function creerSauvegarde(): string {
  return JSON.stringify(
    { appli: "Ma Collec'", version: 1, exporte_le: new Date().toISOString(), titres: tousLesTitres().filter((t) => !t.supprime) },
    null,
    2,
  )
}

/** Lit une sauvegarde et vérifie chaque titre : un fichier abîmé ne doit rien casser. */
export function lireSauvegarde(texte: string): Titre[] {
  const refus = new Error("Ce fichier n'est pas une sauvegarde de Ma Collec'.")
  let contenu: { titres?: unknown }
  try {
    contenu = JSON.parse(texte)
  } catch {
    throw refus
  }
  if (!Array.isArray(contenu?.titres)) throw refus
  return contenu.titres.map(verifierTitre).filter((t) => t !== null)
}

/** Ajoute le contenu d'une sauvegarde. En cas de doublon, la version la plus récente gagne. */
export async function importer(texte: string): Promise<{ lus: number; ajoutes: number }> {
  const lus = lireSauvegarde(texte)
  const aEcrire = fusionner(tousLesTitres(), lus)
  await recevoir(aEcrire, true)
  return { lus: lus.length, ajoutes: aEcrire.length }
}
