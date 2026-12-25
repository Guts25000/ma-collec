/** Tes boosters et tes cartes : combien t'en as, combien t'attendent. Tout voyage avec la synchro. */
import { useEffect, useMemo, useState } from 'react'
import { changerObjets, recevoirObjets, tousLesObjets, tousLesTitres, useObjets } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import type { Objet } from '../donnees/stockage'
import { identifiant } from '../modele'
import { poidsSelon, RARETES, tirer, toutesLesCartes, type Carte, type Rarete } from './cartes'

/** un booster toutes les 3 minutes, même appli fermée… */
export const ATTENTE = 3 * 60_000
/** …jusqu'à ce que la réserve soit pleine */
export const RESERVE = 20
export const PRIX_DORE = 120

const ID = identifiant('film', 'boosters', 'moi')
const idCarte = (cle: string) => identifiant('film', 'carte', cle)

interface Compteur { depuis: number; ouverts: number; sansLegendaire: number; depense: number }
export interface Possedee { n: number; le: string; vue: boolean }

function lireCompteur(objets: Objet[]): Compteur | null {
  const o = objets.find((x) => x.id === ID)
  if (!o) return null
  const d = o.donnees as Partial<Record<keyof Compteur, number>>
  return { depuis: Number(d.depuis) || Date.now(), ouverts: Number(d.ouverts) || 0, sansLegendaire: Number(d.sansLegendaire) || 0, depense: Number(d.depense) || 0 }
}
/** les trois premiers sont offerts */
const depart = (): Compteur => ({ depuis: Date.now() - 3 * ATTENTE, ouverts: 0, sansLegendaire: 0, depense: 0 })

/** Une seule date suffit : le nombre de boosters prêts, c'est le temps passé depuis. */
export function prets(depuis: number, maintenant: number) {
  const n = Math.max(0, Math.min(RESERVE, Math.floor((maintenant - depuis) / ATTENTE)))
  return { n, plein: n >= RESERVE, reste: n >= RESERVE ? 0 : ATTENTE - ((((maintenant - depuis) % ATTENTE) + ATTENTE) % ATTENTE) }
}
/** Après en avoir ouvert un : on avance la date de 3 minutes (sans compter le temps perdu, réserve pleine). */
export const apresOuverture = (depuis: number, maintenant: number) => Math.max(depuis, maintenant - RESERVE * ATTENTE) + ATTENTE

export function assurerCompteur() {
  // daté d'il y a très longtemps : en reliant un deuxième appareil, c'est le vrai compteur qui gagne
  if (!lireCompteur(tousLesObjets())) void recevoirObjets([{ id: ID, sorte: 'boosters', donnees: { ...depart() }, modifie_le: '2000-01-01T00:00:00.000Z', supprime: false }], true)
}

export function useBoosters() {
  const objets = useObjets()
  const c = useMemo(() => lireCompteur(objets), [objets])
  const [maintenant, setMaintenant] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setMaintenant(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const base = c ?? { depuis: maintenant, ouverts: 0, sansLegendaire: 0, depense: 0 }
  return { ...prets(base.depuis, Math.max(maintenant, 0)), ouverts: base.ouverts, sansLegendaire: base.sansLegendaire }
}

/** Le nombre de boosters prêts, pour les pastilles : ne redessine que quand il change. */
export function useNombrePrets(): number {
  const objets = useObjets()
  const depuis = useMemo(() => lireCompteur(objets)?.depuis ?? null, [objets])
  const [n, setN] = useState(0)
  useEffect(() => {
    const voir = () => setN(depuis === null ? 0 : prets(depuis, Date.now()).n)
    voir()
    const t = setInterval(voir, 2000)
    return () => clearInterval(t)
  }, [depuis])
  return n
}

const lireCarte = (o: Objet): [string, Possedee] => [String(o.donnees.cle), { n: Number(o.donnees.n) || 1, le: String(o.donnees.le ?? o.modifie_le), vue: o.donnees.vue !== false }]

export function useAlbum(): Map<string, Possedee> {
  const objets = useObjets()
  return useMemo(() => new Map(objets.filter((o) => o.sorte === 'carte' && !o.supprime).map(lireCarte)), [objets])
}

/** Toutes les cartes du jeu, une fois chargées. */
export function useCartes(): Carte[] | null {
  const [l, setL] = useState<Carte[] | null>(null)
  useEffect(() => { let la = true; void toutesLesCartes().then((c) => { if (la) setL(c) }, () => {}); return () => { la = false } }, [])
  return l
}

/** Les doublons donnent des éclats ; on les compte à partir des cartes, donc rien ne peut se désynchroniser. */
export function eclats(cartes: Carte[], album: Map<string, Possedee>, objets: Objet[]): number {
  let total = 0
  for (const c of cartes) { const p = album.get(c.cle); if (p) total += (p.n - 1) * RARETES[c.rarete].eclats }
  return Math.max(0, total - (lireCompteur(objets)?.depense ?? 0))
}
export function useEclats(cartes: Carte[] | null, album: Map<string, Possedee>): number {
  const objets = useObjets()
  return useMemo(() => (cartes ? eclats(cartes, album, objets) : 0), [cartes, album, objets])
}

export interface Tirage { cartes: { carte: Carte; nouvelle: boolean; n: number }[]; dore: boolean; meilleure: Rarete }
/** le booster en cours d'ouverture, affiché par-dessus tout le reste */
export const ouverture = boite<Tirage | null>(null)
export const useOuverture = () => useBoite(ouverture)

/** Ouvre un booster : les cartes sont à toi tout de suite, même si tu fermes l'appli pendant l'animation. */
export async function ouvrirBooster(dore = false): Promise<Tirage | null> {
  const cartes = await toutesLesCartes()
  const objets = tousLesObjets(), maintenant = Date.now()
  const c = lireCompteur(objets) ?? depart()
  const album = new Map(objets.filter((o) => o.sorte === 'carte' && !o.supprime).map(lireCarte))
  if (dore ? eclats(cartes, album, objets) < PRIX_DORE : prets(c.depuis, maintenant).n < 1) return null
  const prises = tirer(cartes, { dore, sansLegendaire: c.sansLegendaire, poids: poidsSelon(tousLesTitres().filter((t) => !t.supprime)) })
  const le = new Date(maintenant).toISOString()
  const resultat = prises.map((carte) => { const avant = album.get(carte.cle); return { carte, nouvelle: !avant, n: (avant?.n ?? 0) + 1 } })
  await changerObjets([
    { id: ID, sorte: 'boosters', donnees: { depuis: dore ? c.depuis : apresOuverture(c.depuis, maintenant), ouverts: c.ouverts + 1, sansLegendaire: prises.some((x) => x.rarete >= 5) ? 0 : c.sansLegendaire + 1, depense: c.depense + (dore ? PRIX_DORE : 0) } },
    ...resultat.map(({ carte, n }) => ({ id: idCarte(carte.cle), sorte: 'carte' as const, donnees: { cle: carte.cle, n, le: album.get(carte.cle)?.le ?? le, vue: album.get(carte.cle)?.vue ?? false } })),
  ])
  return { cartes: resultat, dore, meilleure: prises.at(-1)!.rarete }
}

export function marquerVues(cles: string[]) {
  void changerObjets(cles.map((cle) => ({ id: idCarte(cle), sorte: 'carte' as const, donnees: { vue: true } })))
}
