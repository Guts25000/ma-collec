/** La collec' en mémoire, toujours recopiée dans la base. C'est ici que passent TOUS les changements. */
import { useMemo } from 'react'
import { annee, nouveauTitre, simplifier, type Titre, type TypeOeuvre } from '../modele'
import { boite, useBoite } from './etat'
import { ouvrirStockage, type Stockage } from './stockage'

export let stockage: Stockage

const titres = boite<Titre[]>([])
export const reglages = boite<Record<string, string>>({})

/** la synchro s'abonne ici pour savoir quand envoyer */
let apresChangement: () => void = () => {}
export const quandCaChange = (f: () => void) => { apresChangement = f }

export async function chargerCollection() {
  stockage = await ouvrirStockage()
  reglages.changer(await stockage.reglages())
  titres.changer(await stockage.tout())
}

/** Les titres visibles (sans les supprimés). */
export function useCollection(): Titre[] {
  const tout = useBoite(titres)
  return useMemo(() => tout.filter((t) => !t.supprime), [tout])
}
export const useReglage = (cle: string) => useBoite(reglages)[cle] ?? null

export const tousLesTitres = () => titres.lire()
export const trouver = (id: string) => titres.lire().find((t) => t.id === id && !t.supprime)

/** Le titre est-il déjà dans la collec' ? Même source, ou même nom la même année. */
export function trouverSemblable(liste: Titre[], r: { type: TypeOeuvre; titre: string; annee: string | null; infos: Partial<Titre> }) {
  return liste.find(
    (t) =>
      t.type === r.type &&
      ((t.source_api === r.infos.source_api && t.id_api === r.infos.id_api) ||
        ([t.titre, t.titre_original].some((n) => n && simplifier(n) === simplifier(r.titre)) && (!annee(t) || !r.annee || annee(t) === r.annee))),
  )
}

/** Remplace des titres dans la mémoire (sans toucher à la base). */
function remplacer(nouveaux: Titre[]) {
  const parId = new Map(nouveaux.map((t) => [t.id, t]))
  const suite = titres.lire().map((t) => {
    const n = parId.get(t.id)
    if (n) parId.delete(t.id)
    return n ?? t
  })
  titres.changer([...suite, ...parId.values()])
}

async function enregistrer(t: Titre) {
  remplacer([t]) // l'écran change tout de suite…
  await stockage.ecrire([t], true) // …et la base suit
  apresChangement()
}

export async function ajouter(base: Parameters<typeof nouveauTitre>[0]): Promise<Titre> {
  const t = nouveauTitre(base)
  if (t.statut === 'fini' && !t.fini_le) t.fini_le = t.ajoute_le
  await enregistrer(t)
  return t
}

export async function modifier(id: string, changements: Partial<Titre>) {
  const actuel = titres.lire().find((t) => t.id === id)
  if (!actuel) return
  const suite = { ...changements }
  if (suite.statut && suite.statut !== actuel.statut) suite.fini_le = suite.statut === 'fini' ? new Date().toISOString() : null
  // l'heure doit toujours avancer, même si l'horloge de l'appareil a reculé
  const maintenant = new Date(Math.max(Date.now(), Date.parse(actuel.modifie_le) + 1)).toISOString()
  await enregistrer({ ...actuel, ...suite, modifie_le: maintenant })
}

/** On ne jette pas la ligne : on la marque supprimée, sinon l'autre appareil la renverrait. */
export const supprimer = (id: string) => modifier(id, { supprime: true })
export const restaurer = (id: string) => modifier(id, { supprime: false })

/** Titres reçus de l'autre appareil ou d'une sauvegarde. */
export async function recevoir(recus: Titre[], aEnvoyer: boolean) {
  if (!recus.length) return
  await stockage.ecrire(recus, aEnvoyer)
  remplacer(recus)
  if (aEnvoyer) apresChangement()
}

export async function changerReglage(cle: string, valeur: string | null) {
  const suite = { ...reglages.lire() }
  if (valeur === null) delete suite[cle]
  else suite[cle] = valeur
  reglages.changer(suite)
  await stockage.ecrireReglage(cle, valeur)
}
