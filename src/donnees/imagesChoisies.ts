/**
 * Les images que tu as changées toi-même, pour une carte ou une affiche du catalogue.
 * Une œuvre a la même clé partout (« wikipedia:Inception ») : changée une fois, elle change dans le catalogue ET sur sa carte.
 */
import { useMemo } from 'react'
import { identifiant, type Titre } from '../modele'
import { changerObjets, tousLesObjets, tousLesTitres, useObjets, useTousLesTitres } from './collection'
import type { Objet } from './stockage'

const idImage = (cle: string) => identifiant('film', 'image', cle)

let fait: { o: Objet[]; t: Titre[]; m: Map<string, string> } | null = null
function calculer(o: Objet[], t: Titre[]): Map<string, string> {
  if (fait?.o === o && fait.t === t) return fait.m
  const m = new Map<string, string>()
  // une affiche changée sur un titre de ta collec' vaut aussi pour sa carte
  for (const x of t) if (!x.supprime && x.affiche_origine && x.affiche && x.id_api) m.set(`${x.source_api}:${x.id_api}`, x.affiche)
  for (const x of o) if (x.sorte === 'image' && !x.supprime && typeof x.donnees.image === 'string') m.set(String(x.donnees.cle), x.donnees.image)
  fait = { o, t, m }
  return m
}
export function useImagesChoisies(): Map<string, string> {
  const o = useObjets(), t = useTousLesTitres()
  return useMemo(() => calculer(o, t), [o, t])
}
export const imageChoisie = (cle: string) => calculer(tousLesObjets(), tousLesTitres()).get(cle) ?? null

/** `null` = remettre l'image d'origine. Rend de quoi annuler. */
export async function choisirImage(cle: string, image: string | null): Promise<() => Promise<void>> {
  const id = idImage(cle)
  const avant = (tousLesObjets().find((x) => x.id === id)?.donnees.image as string | null | undefined) ?? null
  const ecrire = (i: string | null) => changerObjets([{ id, sorte: 'image', donnees: { cle, image: i } }])
  await ecrire(image)
  return () => ecrire(avant)
}
export const aSonImage = (cle: string) => { const o = tousLesObjets().find((x) => x.id === idImage(cle)); return !!o && typeof o.donnees.image === 'string' }
