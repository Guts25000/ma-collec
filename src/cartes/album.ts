/** Tes boosters et tes cartes : combien t'en as, combien t'attendent. Tout voyage avec la synchro. */
import { useEffect, useMemo, useState } from 'react'
import { changerObjets, recevoirObjets, tousLesObjets, tousLesTitres, useObjets, useTousLesTitres } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import type { Objet } from '../donnees/stockage'
import { identifiant, type Titre } from '../modele'
import type { SetDeCartes } from './sets'
import { poidsSelon, PRIX, RARETES, tirer, toutesLesCartes, type Carte, type Rarete } from './cartes'

/** un booster toutes les 3 minutes, même appli fermée… */
export const ATTENTE = 3 * 60_000
/** …jusqu'à ce que la réserve soit pleine */
export const RESERVE = 20
export const PRIX_DORE = 120

const ID = identifiant('film', 'boosters', 'moi')
const idCarte = (cle: string) => identifiant('film', 'carte', cle)

interface Compteur {
  depuis: number; ouverts: number; sansLegendaire: number; depense: number
  /** boosters offerts déjà ouverts : normaux, puis dorés */
  offertsPris: number; doresPris: number
  /** le mini-jeu : éclats gagnés en tout, le jour en cours, ce qu'il a rapporté ce jour-là, le record */
  jeu: number; jeuJour: string; jeuDuJour: number; jeuRecord: number
}
const CHAMPS = ['ouverts', 'sansLegendaire', 'depense', 'offertsPris', 'doresPris', 'jeu', 'jeuDuJour', 'jeuRecord'] as const
export interface Possedee { n: number; le: string; vue: boolean }

function lireCompteur(objets: Objet[]): Compteur | null {
  const o = objets.find((x) => x.id === ID)
  if (!o) return null
  const d = o.donnees
  return { ...(Object.fromEntries(CHAMPS.map((c) => [c, Number(d[c]) || 0])) as Omit<Compteur, 'depuis' | 'jeuJour'>), depuis: Number(d.depuis) || Date.now(), jeuJour: String(d.jeuJour ?? '') }
}
/** les trois premiers sont offerts */
const depart = (): Compteur => ({ depuis: Date.now() - 3 * ATTENTE, ouverts: 0, sansLegendaire: 0, depense: 0, offertsPris: 0, doresPris: 0, jeu: 0, jeuJour: '', jeuDuJour: 0, jeuRecord: 0 })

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

// ——— les récompenses de ta vraie collec' ———

/** les récompenses commencent avec cette version : ce qui était fini avant ne compte pas */
const DEBUT = '2026-12-25T00:00:00.000Z'
export const NOTES_POUR_UN_DORE = 10
/**
 * Un titre fini = un booster, 10 titres notés = un doré. On recompte à partir de la collec' à chaque fois :
 * impossible d'être payé deux fois, même en changeant d'avis ou d'appareil.
 * Un titre coché « vu il y a longtemps » dans le catalogue n'a pas de date de fin : il ne donne rien, sinon ce serait trop facile.
 */
export function gagnees(titres: Titre[]) {
  let finis = 0, notes = 0
  for (const t of titres) if (!t.supprime) {
    if (t.statut === 'fini' && t.fini_le && t.fini_le >= DEBUT && t.historique.some((e) => e.quoi === 'fin' && e.le >= DEBUT)) finis++
    if (t.note !== null) notes++
  }
  return { finis, notes, dores: Math.floor(notes / NOTES_POUR_UN_DORE) }
}
const offerts = (c: Compteur | null, titres: Titre[]) => {
  const g = gagnees(titres)
  return { ...g, boosters: Math.max(0, g.finis - (c?.offertsPris ?? 0)), doresOfferts: Math.max(0, g.dores - (c?.doresPris ?? 0)), versDore: g.notes % NOTES_POUR_UN_DORE }
}
export function useOfferts() {
  const objets = useObjets(), titres = useTousLesTitres()
  return useMemo(() => offerts(lireCompteur(objets), titres), [objets, titres])
}

export function useBoosters() {
  const objets = useObjets()
  const cadeaux = useOfferts()
  const c = useMemo(() => lireCompteur(objets), [objets])
  const [maintenant, setMaintenant] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setMaintenant(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const p = prets(c?.depuis ?? maintenant, maintenant)
  return { ...p, n: p.n + cadeaux.boosters, cadeaux, ouverts: c?.ouverts ?? 0, sansLegendaire: c?.sansLegendaire ?? 0 }
}

/** Le nombre de boosters prêts, pour les pastilles : ne redessine que quand il change. */
export function useNombrePrets(): number {
  const objets = useObjets()
  const depuis = useMemo(() => lireCompteur(objets)?.depuis ?? null, [objets])
  const { boosters } = useOfferts()
  const [n, setN] = useState(0)
  useEffect(() => {
    const voir = () => setN(depuis === null ? 0 : prets(depuis, Date.now()).n)
    voir()
    const t = setInterval(voir, 2000)
    return () => clearInterval(t)
  }, [depuis])
  return n + boosters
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
  const c = lireCompteur(objets)
  return Math.max(0, total + (c?.jeu ?? 0) - (c?.depense ?? 0))
}
export function useEclats(cartes: Carte[] | null, album: Map<string, Possedee>): number {
  const objets = useObjets()
  return useMemo(() => (cartes ? eclats(cartes, album, objets) : 0), [cartes, album, objets])
}

export interface Tirage { cartes: { carte: Carte; nouvelle: boolean; n: number }[]; dore: boolean; meilleure: Rarete; /** une carte fabriquée ou un set complété : pas de paquet à déchirer */ sansPaquet?: boolean }
/** le booster en cours d'ouverture, affiché par-dessus tout le reste */
export const ouverture = boite<Tirage | null>(null)
export const useOuverture = () => useBoite(ouverture)

/** Ouvre un booster : les cartes sont à toi tout de suite, même si tu fermes l'appli pendant l'animation. */
export async function ouvrirBooster(dore = false): Promise<Tirage | null> {
  const cartes = await toutesLesCartes()
  const objets = tousLesObjets(), maintenant = Date.now()
  const c = lireCompteur(objets) ?? depart()
  const album = new Map(objets.filter((o) => o.sorte === 'carte' && !o.supprime).map(lireCarte))
  const cadeaux = offerts(c, tousLesTitres())
  // les boosters de la minuterie d'abord : la réserve recommence à se remplir. Pour un doré, les cadeaux d'abord.
  const minute = !dore && prets(c.depuis, maintenant).n > 0
  const offert = dore ? cadeaux.doresOfferts > 0 : !minute && cadeaux.boosters > 0
  if (!minute && !offert && !(dore && eclats(cartes, album, objets) >= PRIX_DORE)) return null
  const prises = tirer(cartes, { dore, sansLegendaire: c.sansLegendaire, poids: poidsSelon(tousLesTitres().filter((t) => !t.supprime)) })
  const le = new Date(maintenant).toISOString()
  const resultat = prises.map((carte) => { const avant = album.get(carte.cle); return { carte, nouvelle: !avant, n: (avant?.n ?? 0) + 1 } })
  await changerObjets([
    { id: ID, sorte: 'boosters', donnees: {
      ...c, ouverts: c.ouverts + 1, sansLegendaire: prises.some((x) => x.rarete >= 5) ? 0 : c.sansLegendaire + 1,
      ...(minute ? { depuis: apresOuverture(c.depuis, maintenant) } : !offert ? { depense: c.depense + PRIX_DORE } : dore ? { doresPris: c.doresPris + 1 } : { offertsPris: c.offertsPris + 1 }),
    } },
    ...resultat.map(({ carte, n }) => ({ id: idCarte(carte.cle), sorte: 'carte' as const, donnees: { cle: carte.cle, n, le: album.get(carte.cle)?.le ?? le, vue: album.get(carte.cle)?.vue ?? false } })),
  ])
  return { cartes: resultat, dore, meilleure: prises.at(-1)!.rarete }
}

async function recevoirCarte(carte: Carte, compteur: Partial<Compteur>): Promise<Tirage> {
  await changerObjets([
    ...(Object.keys(compteur).length ? [{ id: ID, sorte: 'boosters' as const, donnees: { ...compteur } }] : []),
    { id: idCarte(carte.cle), sorte: 'carte', donnees: { cle: carte.cle, n: 1, le: new Date().toISOString(), vue: false } },
  ])
  return { cartes: [{ carte, nouvelle: true, n: 1 }], dore: false, meilleure: carte.rarete, sansPaquet: true }
}
const possede = (cle: string) => tousLesObjets().some((o) => o.sorte === 'carte' && !o.supprime && o.donnees.cle === cle)

/** Fabrique une carte qui manque, contre des éclats. */
export async function fabriquer(carte: Carte): Promise<Tirage | null> {
  const cartes = await toutesLesCartes(), objets = tousLesObjets(), c = lireCompteur(objets) ?? depart()
  const album = new Map(objets.filter((o) => o.sorte === 'carte' && !o.supprime).map(lireCarte))
  if (carte.rarete === 7 || possede(carte.cle) || eclats(cartes, album, objets) < PRIX[carte.rarete]) return null
  return recevoirCarte(carte, { ...c, depense: c.depense + PRIX[carte.rarete] })
}
/** La carte ultime d'un set, si toutes ses cartes sont là. */
export async function recupererUltime(set: SetDeCartes): Promise<Tirage | null> {
  if (possede(set.ultime.cle) || !set.cartes.every((c) => possede(c.cle))) return null
  return recevoirCarte(set.ultime, {})
}

/** le mini-jeu ne remplace pas les boosters : au-delà, on joue pour le record */
export const JEU_PAR_JOUR = 150
const aujourdhui = () => new Date().toLocaleDateString('sv-SE')
export function useJeu() {
  const objets = useObjets()
  return useMemo(() => { const c = lireCompteur(objets); return { record: c?.jeuRecord ?? 0, reste: JEU_PAR_JOUR - (c?.jeuJour === aujourdhui() ? c.jeuDuJour : 0) } }, [objets])
}
/** Rend ce qui a vraiment été gagné. */
export async function gagnerAuJeu(points: number, serie: number): Promise<number> {
  const c = lireCompteur(tousLesObjets()) ?? depart(), jour = aujourdhui(), deja = c.jeuJour === jour ? c.jeuDuJour : 0
  const gagne = Math.max(0, Math.min(points, JEU_PAR_JOUR - deja))
  await changerObjets([{ id: ID, sorte: 'boosters', donnees: { ...c, jeu: c.jeu + gagne, jeuJour: jour, jeuDuJour: deja + gagne, jeuRecord: Math.max(c.jeuRecord, serie) } }])
  return gagne
}

export function marquerVues(cles: string[]) {
  void changerObjets(cles.map((cle) => ({ id: idCarte(cle), sorte: 'carte' as const, donnees: { vue: true } })))
}
