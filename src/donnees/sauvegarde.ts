/** Export et import de la collec' dans un fichier .json. */
import { verifierTitre, type Titre } from '../modele'
import { fusionner } from '../synchro/fusion'
import { recevoir, recevoirObjets, tousLesObjets, tousLesTitres } from './collection'
import type { Objet } from './stockage'

export function creerSauvegarde(): string {
  return JSON.stringify(
    {
      appli: "Ma Collec'",
      version: 2,
      exporte_le: new Date().toISOString(),
      titres: tousLesTitres().filter((t) => !t.supprime),
      objets: tousLesObjets().filter((o) => !o.supprime),
    },
    null,
    2,
  )
}

/** Vérifie une étagère, un profil ou un décor venu de l'extérieur. */
export function verifierObjet(brut: unknown): Objet | null {
  if (!brut || typeof brut !== 'object') return null
  const x = brut as Record<string, unknown>
  if (typeof x.id !== 'string' || !['etagere', 'profil', 'meuble', 'carte', 'boosters', 'image'].includes(String(x.sorte))) return null
  if (!x.donnees || typeof x.donnees !== 'object' || Number.isNaN(Date.parse(String(x.modifie_le)))) return null
  // les images d'un profil doivent être de vraies images, pas une adresse piégée
  const donnees = Object.fromEntries(
    Object.entries(x.donnees).filter(([c, v]) => !['photo', 'couverture', 'image'].includes(c) || v === null || /^(data:image\/|https:\/\/)/i.test(String(v))),
  )
  return { id: x.id, sorte: x.sorte as Objet['sorte'], donnees, modifie_le: new Date(String(x.modifie_le)).toISOString(), supprime: x.supprime === true }
}

/** Lit une sauvegarde et vérifie chaque ligne : un fichier abîmé ne doit rien casser. */
export function lireSauvegarde(texte: string): { titres: Titre[]; objets: Objet[] } {
  const refus = new Error("Ce fichier n'est pas une sauvegarde de Ma Collec'.")
  let contenu: { titres?: unknown; objets?: unknown }
  try {
    contenu = JSON.parse(texte)
  } catch {
    throw refus
  }
  if (!Array.isArray(contenu?.titres)) throw refus
  return {
    titres: contenu.titres.map(verifierTitre).filter((t) => t !== null),
    objets: Array.isArray(contenu.objets) ? contenu.objets.map(verifierObjet).filter((o) => o !== null) : [],
  }
}

/** Ajoute le contenu d'une sauvegarde. En cas de doublon, la version la plus récente gagne. */
export async function importer(texte: string): Promise<{ lus: number; ajoutes: number }> {
  const { titres, objets } = lireSauvegarde(texte)
  const aEcrire = fusionner(tousLesTitres(), titres)
  await recevoir(aEcrire, true)
  await recevoirObjets(fusionner(tousLesObjets(), objets), true)
  return { lus: titres.length, ajoutes: aEcrire.length }
}
