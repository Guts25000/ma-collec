/** La collec' en mémoire, toujours recopiée dans la base. C'est ici que passent TOUS les changements. */
import { generateKeyBetween } from 'fractional-indexing'
import { useMemo } from 'react'
import { annee, identifiant, nouveauTitre, progressionCourte, simplifier, type Evenement, type Vision, type Titre, type TypeOeuvre } from '../modele'
import { contenuDesEtageres, etagereDuTitre, etageresDe, rangsPourPoser, rangsPourPoserGroupe, renumeroter, TRIS, type Etagere, type Tri } from '../rangement'
import { boite, useBoite } from './etat'
import { ouvrirStockage, type Objet, type Stockage } from './stockage'

export let stockage: Stockage

const titres = boite<Titre[]>([])
const objets = boite<Objet[]>([])
export const reglages = boite<Record<string, string>>({})

/** la synchro s'abonne ici pour savoir quand envoyer */
let apresChangement: () => void = () => {}
export const quandCaChange = (f: () => void) => { apresChangement = f }

export async function chargerCollection() {
  stockage = await ouvrirStockage()
  reglages.changer(await stockage.reglages())
  objets.changer(await stockage.objets.tout())
  titres.changer(await stockage.titres.tout())
}

// ——— lire ———

/** Les titres visibles (sans les supprimés). */
export function useCollection(): Titre[] {
  const tout = useBoite(titres)
  return useMemo(() => tout.filter((t) => !t.supprime), [tout])
}
export const useReglage = (cle: string) => useBoite(reglages)[cle] ?? null

export const tousLesTitres = () => titres.lire()
export const tousLesObjets = () => objets.lire()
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

// ——— écrire ———

/** Remplace des lignes dans la mémoire (sans toucher à la base). */
function fondre<T extends { id: string }>(ici: T[], nouveaux: T[]): T[] {
  const parId = new Map(nouveaux.map((t) => [t.id, t]))
  const suite = ici.map((t) => {
    const n = parId.get(t.id)
    if (n) parId.delete(t.id)
    return n ?? t
  })
  return [...suite, ...parId.values()]
}

async function enregistrer(liste: Titre[], aEnvoyer = true) {
  if (!liste.length) return
  titres.changer(fondre(titres.lire(), liste)) // l'écran change tout de suite…
  await stockage.titres.ecrire(liste, aEnvoyer) // …et la base suit
  if (aEnvoyer) apresChangement()
}

/** L'heure doit toujours avancer, même si l'horloge de l'appareil a reculé. */
const heureApres = (avant: string) => new Date(Math.max(Date.now(), Date.parse(avant) + 1)).toISOString()

/** Un nouveau titre avec son histoire de départ. */
function preparer(base: Parameters<typeof nouveauTitre>[0]): Titre {
  const ancien = titres.lire().find((t) => t.id === identifiant(base.type, base.source_api, base.id_api))
  const t = nouveauTitre(base)
  const h: Evenement[] = [{ le: t.ajoute_le, quoi: 'ajout' }]
  if (t.statut === 'en_cours') { t.commence_le ??= t.ajoute_le; h.push({ le: t.ajoute_le, quoi: 'debut' }) }
  if (t.statut === 'fini' && base.fini_le === undefined) t.fini_le = t.ajoute_le
  if (t.statut === 'fini' && t.fini_le) h.push({ le: t.fini_le, quoi: 'fin' })
  t.historique = h
  if (ancien) t.modifie_le = heureApres(ancien.modifie_le) // rajouté après avoir été supprimé
  return t
}

export async function ajouter(base: Parameters<typeof nouveauTitre>[0]): Promise<Titre> {
  const t = preparer(base)
  await enregistrer([t])
  return t
}

/** Plein de titres en une seule écriture (import Steam). */
export async function ajouterPlusieurs(bases: Parameters<typeof nouveauTitre>[0][]): Promise<Titre[]> {
  const l = bases.map(preparer)
  await enregistrer(l)
  return l
}
/** Des changements différents pour chaque titre, en une seule écriture. */
export async function modifierChacun(changements: Map<string, Partial<Titre>>) {
  await enregistrer(titres.lire().filter((t) => changements.has(t.id)).map((t) => { const m = heureApres(t.modifie_le); return { ...appliquer(t, changements.get(t.id)!, m), modifie_le: m } }))
}

const MAX_HISTORIQUE = 80

/** Ce qui découle d'un changement : dates de début et de fin, étagère, activité. */
export function appliquer(t: Titre, c: Partial<Titre>, maintenant: string): Titre {
  const suite: Titre = { ...t, ...c }
  let h = [...t.historique]
  const noter = (quoi: Evenement['quoi'], valeur?: string) => h.push({ le: maintenant, quoi, ...(valeur ? { valeur } : {}) })

  if (c.statut && c.statut !== t.statut) {
    // sur une étagère de statut, il change de planche et se place en tête ; sinon il reste où tu l'as mis
    if (!t.etagere && c.rang === undefined) suite.rang = null
    if (c.statut === 'a_faire') {
      if (c.commence_le === undefined) suite.commence_le = null
      if (c.fini_le === undefined) suite.fini_le = null
    } else if (c.statut === 'en_cours') {
      noter(t.statut === 'a_faire' ? 'debut' : 'reprise')
      if (c.commence_le === undefined) suite.commence_le ??= maintenant
      if (c.fini_le === undefined) suite.fini_le = null
    } else if (c.statut === 'fini') {
      noter('fin')
      if (c.fini_le === undefined) suite.fini_le = maintenant
    } else {
      noter('abandon')
      if (c.fini_le === undefined) suite.fini_le = null
    }
  }
  // date de fin changée à la main : l'activité suit
  if (c.fini_le !== undefined && c.fini_le !== t.fini_le) {
    const i = h.findLastIndex((e) => e.quoi === 'fin')
    if (i >= 0) h = c.fini_le ? h.with(i, { ...h[i], le: c.fini_le }) : h.filter((_, k) => k !== i)
    else if (c.fini_le && suite.statut === 'fini') h.push({ le: c.fini_le, quoi: 'fin' })
  }
  if (c.note !== undefined && c.note !== t.note) {
    if (t.visions) suite.visions = t.visions.map((v, i, l) => (i === l.length - 1 ? { ...v, note: c.note! } : v))
    h = h.filter((e) => !(e.quoi === 'note' && Date.parse(maintenant) - Date.parse(e.le) < 12 * 3600_000))
    if (c.note !== null) noter('note', String(c.note))
  }
  const place = progressionCourte(suite)
  if ((c.progression !== undefined || c.saison !== undefined) && place && place !== progressionCourte(t)) {
    // une seule ligne « où tu en es » par jour
    h = h.filter((e) => !(e.quoi === 'progres' && e.le.slice(0, 10) === maintenant.slice(0, 10)))
    if (suite.progression) noter('progres', place)
  }
  suite.historique = h.slice(-MAX_HISTORIQUE)
  return suite
}

export async function modifier(id: string, changements: Partial<Titre>) {
  const actuel = titres.lire().find((t) => t.id === id)
  if (!actuel) return
  const maintenant = heureApres(actuel.modifie_le)
  await enregistrer([{ ...appliquer(actuel, changements, maintenant), modifie_le: maintenant }])
}

/** Une fois de plus : revu, refait, relu. La première fois garde sa date et sa note. */
export async function refaire(id: string, le: string | null, note: number | null): Promise<() => Promise<void>> {
  const t = titres.lire().find((x) => x.id === id)!
  const avant = { visions: t.visions, note: t.note, historique: t.historique }
  const visions = [...(t.visions ?? [{ le: t.fini_le, note: t.note }]), { le, note }]
  await changerVisions(t, visions, le ? [...t.historique, { le, quoi: 'refait', ...(note !== null ? { valeur: String(note) } : {}) }] : t.historique)
  return async () => { const x = titres.lire().find((y) => y.id === id); if (x) await enregistrer([{ ...x, ...avant, modifie_le: heureApres(x.modifie_le) }]) }
}
export async function oublierVision(id: string, i: number) {
  const t = titres.lire().find((x) => x.id === id)
  if (!t?.visions) return
  const partie = t.visions[i], reste = t.visions.filter((_, k) => k !== i)
  await changerVisions(t, reste, t.historique.filter((e) => !(e.quoi === 'refait' && e.le === partie.le)))
}
/** La note du titre, c'est toujours la dernière que tu as mise. */
const changerVisions = (t: Titre, visions: Vision[], historique: Evenement[]) =>
  enregistrer([{ ...t, visions: visions.length > 1 ? visions : null, note: visions.findLast((v) => v.note !== null)?.note ?? t.note, historique: [...historique].sort((a, b) => (a.le < b.le ? -1 : 1)).slice(-MAX_HISTORIQUE), modifie_le: heureApres(t.modifie_le) }])

/** Finir plein de titres d'un coup, c'est ranger des vieux souvenirs : ils ne vont pas tous au calendrier à la date d'aujourd'hui. */
function appliquerAuPaquet(t: Titre, c: Partial<Titre>, maintenant: string, nombre: number): Titre {
  if (nombre < 2 || c.statut !== 'fini' || t.statut === 'fini') return appliquer(t, c, maintenant)
  const suite = appliquer(t, { ...c, fini_le: null }, maintenant)
  return { ...suite, historique: suite.historique.filter((e) => !(e.quoi === 'fin' && e.le === maintenant)) }
}

/** Le même changement sur plusieurs titres, enregistré en une fois. Rend de quoi annuler. */
export async function modifierPlusieurs(ids: string[], c: Partial<Titre>): Promise<() => Promise<void>> {
  const pris = new Set(ids)
  const avant = titres.lire().filter((t) => pris.has(t.id))
  await enregistrer(avant.map((t) => { const m = heureApres(t.modifie_le); return { ...appliquerAuPaquet(t, c, m, avant.length), modifie_le: m } }))
  return () => remettre(avant)
}

/** Remet des titres comme ils étaient, sans perdre ce qui a été complété entre-temps (résumé, acteurs…). */
async function remettre(avant: Titre[]) {
  const parId = new Map(titres.lire().map((t) => [t.id, t]))
  await enregistrer(avant.flatMap(({ id, statut, note, etagere, rang, commence_le, fini_le, historique, de_face, supprime }) => {
    const t = parId.get(id)
    return t ? [{ ...t, statut, note, etagere, rang, commence_le, fini_le, historique, de_face, supprime, modifie_le: heureApres(t.modifie_le) }] : []
  }))
}

/** Ce qu'on retrouve sur Internet (acteurs, logo, fond) : gardé ici sans compter comme une modification. */
export async function completerSansBruit(id: string, infos: Partial<Titre>, remplacer = false) {
  const actuel = titres.lire().find((t) => t.id === id)
  if (!actuel) return
  // sauf si on le demande, on ne remplace jamais ce qui est déjà rempli
  const vide = (v: unknown) => v == null || (Array.isArray(v) && !v.length)
  const manque = Object.fromEntries(Object.entries(infos).filter(([c, v]) => v !== undefined && (remplacer || vide(actuel[c as keyof Titre]))))
  if (!Object.keys(manque).length) return
  const enAttente = (await stockage.titres.aEnvoyer()).some((t) => t.id === id)
  const frais = titres.lire().find((t) => t.id === id)!
  const suite = { ...frais, ...manque }
  titres.changer(fondre(titres.lire(), [suite]))
  await stockage.titres.ecrire([suite], enAttente)
}

/** On ne jette pas la ligne : on la marque supprimée, sinon l'autre appareil la renverrait. */
export const supprimer = (id: string) => modifier(id, { supprime: true })
export const restaurer = (id: string) => modifier(id, { supprime: false })

/** Titres reçus de l'autre appareil ou d'une sauvegarde. */
export const recevoir = (recus: Titre[], aEnvoyer: boolean) => enregistrer(recus, aEnvoyer)

export async function recevoirObjets(recus: Objet[], aEnvoyer: boolean) {
  if (!recus.length) return
  objets.changer(fondre(objets.lire(), recus))
  await stockage.objets.ecrire(recus, aEnvoyer)
  if (aEnvoyer) apresChangement()
}

export async function changerReglage(cle: string, valeur: string | null) {
  const suite = { ...reglages.lire() }
  if (valeur === null) delete suite[cle]
  else suite[cle] = valeur
  reglages.changer(suite)
  await stockage.ecrireReglage(cle, valeur)
}

// ——— étagères, profil et décor ———

async function changerObjet(id: string, sorte: Objet['sorte'], donnees: Record<string, unknown>, supprime = false) {
  const avant = objets.lire().find((o) => o.id === id)
  await recevoirObjets([{ id, sorte, donnees: { ...avant?.donnees, ...donnees }, modifie_le: heureApres(avant?.modifie_le ?? '2000'), supprime }], true)
}

/** Plusieurs objets d'un coup : une seule écriture, un seul envoi. */
export async function changerObjets(liste: { id: string; sorte: Objet['sorte']; donnees: Record<string, unknown> }[]) {
  const parId = new Map(objets.lire().map((o) => [o.id, o]))
  await recevoirObjets(liste.map(({ id, sorte, donnees }) => { const avant = parId.get(id); return { id, sorte, donnees: { ...avant?.donnees, ...donnees }, modifie_le: heureApres(avant?.modifie_le ?? '2000'), supprime: false } }), true)
}
export const useObjets = () => useBoite(objets)
/** la liste telle quelle, supprimés compris : toujours le même tableau tant que rien ne change */
export const useTousLesTitres = () => useBoite(titres)

export function useEtageres(type: TypeOeuvre): Etagere[] {
  const o = useBoite(objets)
  return useMemo(() => etageresDe(type, o), [o, type])
}

export const changerEtagere = (e: Etagere, c: Partial<Pick<Etagere, 'nom' | 'rang' | 'face' | 'deco' | 'repliee'>>) =>
  changerObjet(e.id, 'etagere', { type: e.type, nom: e.nom, rang: e.rang, face: e.face, deco: e.deco, repliee: e.repliee, ...c })

export async function creerEtagere(type: TypeOeuvre, nom: string): Promise<string> {
  const id = identifiant(type, null, null)
  const dernier = etageresDe(type, objets.lire()).at(-1)?.rang ?? null
  await changerObjet(id, 'etagere', { type, nom, rang: generateKeyBetween(dernier, null), face: false })
  return id
}

/** Les titres d'une étagère supprimée retournent sur celle de leur statut. */
export async function supprimerEtagere(e: Etagere) {
  await changerObjet(e.id, 'etagere', {}, true)
  const dessus = titres.lire().filter((t) => t.etagere === e.id)
  await enregistrer(dessus.map((t) => ({ ...t, etagere: null, rang: null, modifie_le: heureApres(t.modifie_le) })))
}
export async function restaurerEtagere(e: Etagere, dessus: string[]) {
  await changerObjet(e.id, 'etagere', {}, false)
  await enregistrer(titres.lire().filter((t) => dessus.includes(t.id)).map((t) => ({ ...t, etagere: e.id, modifie_le: heureApres(t.modifie_le) })))
}

/** Fait passer une étagère de l'autre côté de sa voisine à l'écran : sens −1 = monter, +1 = descendre. */
export async function decalerEtagere(e: Etagere, sens: -1 | 1, visibles: Etagere[]) {
  const voisine = visibles[visibles.findIndex((x) => x.id === e.id) + sens]
  if (!voisine) return
  const toutes = etageresDe(e.type, objets.lire())
  const autres = toutes.filter((x) => x.id !== e.id)
  const place = autres.findIndex((x) => x.id === voisine.id) + (sens > 0 ? 1 : 0)
  for (const [id, rang] of rangsPourPoser(autres, e.id, place)) await changerEtagere(toutes.find((x) => x.id === id)!, { rang })
}

/** Pose un titre à une place précise. Sur une étagère de statut, le titre prend ce statut. */
export async function poser(id: string, etagere: Etagere, index: number) {
  const t = trouver(id)
  if (!t) return
  const etageres = etageresDe(t.type, objets.lire())
  const visibles = titres.lire().filter((x) => x.type === t.type && !x.supprime)
  const voisins = (contenuDesEtageres(etageres, visibles).get(etagere.id) ?? []).filter((x) => x.id !== id)
  const rangs = rangsPourPoser(voisins, id, Math.min(index, voisins.length))
  const maintenant = heureApres(t.modifie_le)
  const pose = appliquer(t, { etagere: etagere.statut ? null : etagere.id, rang: rangs.get(id)!, ...(etagere.statut ? { statut: etagere.statut } : {}) }, maintenant)
  await enregistrer([
    { ...pose, modifie_le: maintenant },
    ...voisins.filter((v) => rangs.has(v.id)).map((v) => ({ ...v, rang: rangs.get(v.id)!, modifie_le: heureApres(v.modifie_le) })),
  ])
}

/**
 * Pose un paquet de titres sur une étagère, dans l'ordre donné, juste avant le titre `avant`
 * (null = tout au bout, absent = en tête). Rend de quoi annuler.
 */
export async function poserPlusieurs(ids: string[], etagere: Etagere, avant?: string | null): Promise<() => Promise<void>> {
  const pris = new Set(ids)
  const tous = titres.lire().filter((x) => x.type === etagere.type && !x.supprime)
  const paquet = ids.map((id) => tous.find((t) => t.id === id)).filter((t) => t !== undefined)
  const voisins = (contenuDesEtageres(etageresDe(etagere.type, objets.lire()), tous).get(etagere.id) ?? []).filter((x) => !pris.has(x.id))
  const trouve = avant ? voisins.findIndex((v) => v.id === avant) : -1
  const rangs = rangsPourPoserGroupe(voisins, paquet.map((t) => t.id), avant === undefined ? 0 : trouve < 0 ? voisins.length : trouve)
  await enregistrer([
    ...paquet.map((t) => {
      const m = heureApres(t.modifie_le)
      return { ...appliquerAuPaquet(t, { etagere: etagere.statut ? null : etagere.id, rang: rangs.get(t.id)!, ...(etagere.statut ? { statut: etagere.statut } : {}) }, m, paquet.length), modifie_le: m }
    }),
    ...voisins.filter((v) => rangs.has(v.id)).map((v) => ({ ...v, rang: rangs.get(v.id)!, modifie_le: heureApres(v.modifie_le) })),
  ])
  return () => remettre([...paquet, ...voisins.filter((v) => rangs.has(v.id))])
}

export const etageresDuType = (type: TypeOeuvre) => etageresDe(type, objets.lire())
export const trouverEtagere = (type: TypeOeuvre, id: string) => etageresDe(type, objets.lire()).find((e) => e.id === id)

export async function trierEtagere(e: Etagere, tri: Tri) {
  const etageres = etageresDe(e.type, objets.lire())
  const dessus = titres.lire().filter((t) => t.type === e.type && !t.supprime && etagereDuTitre(t, etageres).id === e.id).sort(TRIS[tri].comparer)
  const rangs = renumeroter(dessus.map((t) => t.id))
  await enregistrer(dessus.map((t) => ({ ...t, rang: rangs.get(t.id)!, modifie_le: heureApres(t.modifie_le) })))
}

/** Le look d'une bibliothèque. */
export interface Meuble { matiere: string; lumiere: string; taille: 'XS' | 'S' | 'M' | 'L'; objets: boolean }
export const MEUBLE_DE_DEPART: Record<TypeOeuvre, Meuble> = {
  film: { matiere: 'noyer', lumiere: 'chaude', taille: 'M', objets: true },
  serie: { matiere: 'merisier', lumiere: 'chaude', taille: 'M', objets: true },
  jeu: { matiere: 'ebene', lumiere: 'bleue', taille: 'M', objets: true },
  manga: { matiere: 'frene', lumiere: 'blanche', taille: 'M', objets: true },
  anime: { matiere: 'chene', lumiere: 'chaude', taille: 'M', objets: true },
}
const idMeuble = (type: TypeOeuvre) => identifiant(type, 'meuble', 'style')
export function useMeuble(type: TypeOeuvre): Meuble {
  const o = useBoite(objets).find((x) => x.id === idMeuble(type))
  return { ...MEUBLE_DE_DEPART[type], ...(o?.donnees as Partial<Meuble> | undefined) }
}
export const changerMeuble = (type: TypeOeuvre, c: Partial<Meuble>) => changerObjet(idMeuble(type), 'meuble', { ...c })

export interface Profil { pseudo: string; photo: string | null; phrase: string; couverture: string | null; top: string[] | null; /** les cartes exposées, dans l'ordre */ vitrine: string[]; /** les idées qui ne te disent rien */ ecartes: string[]; /** les cartes que tu recherches */ voulues: string[]; /** « Netflix », « Disney+ »… */ abonnements: string[]; /** les nouveaux épisodes que tu ne veux plus voir annoncés : { id du titre : « 5-3 » } */ alertes: Record<string, string>; /** les trophées gagnés, avec leur date */ trophees: Record<string, string>; /** ton équipe de combat */ equipe: string[] }
const PROFIL_VIDE: Profil = { vitrine: [], ecartes: [], voulues: [], abonnements: [], alertes: {}, trophees: {}, equipe: [], pseudo: '', photo: null, phrase: '', couverture: null, top: null }
const ID_PROFIL = identifiant('film', 'profil', 'moi')
export function useProfil(): Profil {
  const o = useBoite(objets).find((x) => x.id === ID_PROFIL)
  return { ...PROFIL_VIDE, ...(o?.donnees as Partial<Profil> | undefined) }
}
/** Le profil tel qu'il est maintenant, hors de l'écran. */
export const profilActuel = (): Profil => ({ ...PROFIL_VIDE, ...(objets.lire().find((x) => x.id === ID_PROFIL)?.donnees as Partial<Profil> | undefined) })
export const changerProfil = (c: Partial<Profil>) => changerObjet(ID_PROFIL, 'profil', { ...c })
