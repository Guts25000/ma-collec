/**
 * Le modèle de données : à quoi ressemble un titre de la collec'.
 * C'est la même forme partout : base locale, synchro, export.
 */

export type TypeOeuvre = 'film' | 'serie' | 'jeu' | 'manga' | 'anime'
export type Statut = 'a_faire' | 'en_cours' | 'fini' | 'abandonne'

/** Un personnage et la personne qui le joue (ou lui prête sa voix). */
export interface Role {
  personnage: string | null
  /** image du personnage, si le catalogue en a une */
  image: string | null
  acteur: string | null
  photo: string | null
  /** la voix française, pour les films étrangers et les animés */
  vf: string | null
}

/** Une ligne de l'activité : « fini le 25 décembre », « noté 9 »… */
export interface Evenement {
  le: string
  quoi: 'ajout' | 'debut' | 'fin' | 'abandon' | 'reprise' | 'note' | 'progres' | 'refait'
  /** la note, ou l'endroit où tu en es */
  valeur?: string
}

export interface Vision { le: string | null; note: number | null }

/** La tranche telle que tu l'as personnalisée. */
export interface StyleDos {
  /** « affiche » = le bord de l'affiche se prolonge sur la tranche ; « uni » = une couleur */
  fond: 'affiche' | 'uni'
  couleur: string | null
  /** une des écritures de composants/livre/polices.ts */
  police: string | null
  /** utiliser le vrai logo quand il y en a un */
  logo: boolean
}

export interface Titre {
  id: string
  type: TypeOeuvre
  titre: string
  titre_original: string | null
  /** lien d'une image, ou image encodée en texte (data:) si ajoutée à la main */
  affiche: string | null
  /** les deux couleurs principales de l'affiche, pour peindre la tranche */
  couleurs: string[] | null
  resume: string | null
  /** d'où vient le résumé : « Wikipédia », « Steam »… */
  resume_source: string | null
  /** « 2010-10-31 », ou juste « 2010 » si on ne connaît que l'année */
  date_sortie: string | null
  genres: string[]
  /** réalisateur, studio ou mangaka */
  auteur: string | null
  /** durée d'un film, en minutes */
  duree: number | null
  plateforme: string | null
  statut: Statut
  /** de 0 à 10, ou null si pas noté */
  note: number | null
  avis: string | null
  /** où tu en es : épisode, chapitre, tome ou heures de jeu */
  progression: number | null
  /** nombre total d'épisodes, chapitres ou tomes */
  total: number | null
  /** pour les séries : la saison en cours… */
  saison: number | null
  /** …et le nombre d'épisodes de chaque saison : [6, 13, 16] */
  saisons: number[] | null
  /** pour les mangas : on compte en tomes ou en chapitres */
  unite: 'tome' | 'chapitre' | null
  source_api: string | null
  id_api: string | null
  /** page web de la source */
  lien: string | null
  commence_le: string | null
  fini_le: string | null
  distribution: Role[] | null
  distribution_source: string | null
  /** le vrai logo, en image transparente */
  logo: string | null
  /** grande image de fond pour la fiche */
  fond: string | null
  /** l'affiche du catalogue, gardée quand tu mets la tienne à la place */
  affiche_origine: string | null
  /** l'étagère choisie à la main ; null = rangé selon le statut */
  etagere: string | null
  /** la place sur l'étagère (voir rangement.ts) */
  rang: string | null
  /** true = couverture visible, false = tranche, null = comme le reste de l'étagère */
  de_face: boolean | null
  dos: StyleDos | null
  historique: Evenement[]
  /** revu, refait, relu : chaque fois avec sa date et sa note, la première comprise. null = une seule fois */
  visions: Vision[] | null
  ajoute_le: string
  /** sert à la synchro : la version la plus récente gagne */
  modifie_le: string
  /** on garde une trace des titres supprimés pour prévenir l'autre appareil */
  supprime: boolean
}

const EVENEMENTS: Evenement['quoi'][] = ['ajout', 'debut', 'fin', 'abandon', 'reprise', 'note', 'progres', 'refait']

export const TYPES: TypeOeuvre[] = ['film', 'serie', 'jeu', 'manga', 'anime']
export const STATUTS: Statut[] = ['a_faire', 'en_cours', 'fini', 'abandonne']

export const NOM_TYPE: Record<TypeOeuvre, { un: string; plusieurs: string; feminin?: boolean }> = {
  film: { un: 'Film', plusieurs: 'Films' },
  serie: { un: 'Série', plusieurs: 'Séries', feminin: true },
  jeu: { un: 'Jeu', plusieurs: 'Jeux' },
  manga: { un: 'Manga', plusieurs: 'Mangas' },
  anime: { un: 'Animé', plusieurs: 'Animés' },
}

/** Les noms passe-partout, quand tous les types sont mélangés. */
export const NOM_STATUT: Record<Statut, string> = {
  a_faire: 'À faire',
  en_cours: 'En cours',
  fini: 'Fini',
  abandonne: 'Abandonné',
}

/** Un film se voit, un manga se lit : le bon mot pour chaque type, au singulier ou pour nommer une étagère. */
export function nomStatut(s: Statut, type: TypeOeuvre, pluriel = false): string {
  if (s === 'en_cours') return 'En cours'
  if (s === 'a_faire') return type === 'jeu' ? 'À faire' : type === 'manga' ? 'À lire' : 'À voir'
  const base = s === 'abandonne' ? 'Abandonné' : type === 'film' ? 'Vu' : 'Fini'
  return base + (NOM_TYPE[type].feminin ? 'e' : '') + (pluriel ? 's' : '')
}

export const PLATEFORMES: Record<TypeOeuvre, string[]> = {
  film: ['Cinéma', 'Netflix', 'Prime Video', 'Disney+', 'Canal+', 'HBO Max', 'Apple TV', 'Blu-ray / DVD'],
  serie: ['Netflix', 'Prime Video', 'Disney+', 'Canal+', 'HBO Max', 'Apple TV', 'Paramount+', 'Arte'],
  jeu: ['PC', 'PS5', 'PS4', 'Switch', 'Switch 2', 'Xbox Series', 'Xbox One', 'Mobile'],
  manga: ['Papier', 'Numérique'],
  anime: ['Crunchyroll', 'ADN', 'Netflix', 'Prime Video', 'Disney+', 'Blu-ray / DVD'],
}

/** 16 octets → « 3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90 » */
const enUuid = (octets: Uint8Array) =>
  [...octets].map((o) => o.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')

/**
 * L'identifiant d'un titre venu d'un catalogue est calculé à partir de sa source : ajouter le même
 * film sur le PC et sur le téléphone donne le même identifiant, donc pas de doublon à la synchro.
 */
export function identifiant(type: TypeOeuvre, source: string | null | undefined, id: string | null | undefined): string {
  if (!source || !id) return enUuid(crypto.getRandomValues(new Uint8Array(16)))
  const texte = `${type}|${source}|${id}`
  const octets = new Uint8Array(16)
  for (let bloc = 0; bloc < 4; bloc++) {
    let h = 0x811c9dc5 ^ (bloc * 0x9e3779b1) // hachage FNV-1a, avec un départ différent par bloc
    for (const c of texte) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193)
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
    h ^= h >>> 13
    new DataView(octets.buffer).setUint32(bloc * 4, h >>> 0)
  }
  return enUuid(octets)
}

/** Un titre vide, à compléter. */
export function nouveauTitre(base: Partial<Titre> & Pick<Titre, 'type' | 'titre'>): Titre {
  const maintenant = new Date().toISOString()
  return {
    id: identifiant(base.type, base.source_api, base.id_api),
    titre_original: null,
    affiche: null,
    couleurs: null,
    resume: null,
    resume_source: null,
    date_sortie: null,
    genres: [],
    auteur: null,
    duree: null,
    plateforme: null,
    statut: 'a_faire',
    note: null,
    avis: null,
    progression: null,
    total: null,
    saison: null,
    saisons: null,
    unite: base.type === 'manga' ? 'tome' : null,
    source_api: null,
    id_api: null,
    lien: null,
    commence_le: null,
    fini_le: null,
    distribution: null,
    distribution_source: null,
    logo: null,
    fond: null,
    affiche_origine: null,
    etagere: null,
    rang: null,
    de_face: null,
    dos: null,
    historique: [],
    visions: null,
    ajoute_le: maintenant,
    modifie_le: maintenant,
    supprime: false,
    ...base,
  }
}

/**
 * Un titre enregistré par la première version n'a pas d'activité : on la retrouve d'après ses dates.
 * La V1 datait « fini » du moment de l'ajout, même pour un film vu il y a dix ans : cette date-là ne veut rien dire.
 */
export function depuisLaV1(t: Titre): Titre {
  const fini_le = t.fini_le && Date.parse(t.fini_le) - Date.parse(t.ajoute_le) > 30 * 60_000 ? t.fini_le : null
  return { ...t, fini_le, historique: [{ le: t.ajoute_le, quoi: 'ajout' }, ...(fini_le ? [{ le: fini_le, quoi: 'fin' as const }] : [])] }
}

/**
 * Vérifie un titre venu de l'extérieur (sauvegarde, autre appareil) : on ne garde que les champs
 * connus, avec le bon type. Renvoie null si ce n'est pas un titre.
 */
export function verifierTitre(brut: unknown): Titre | null {
  if (!brut || typeof brut !== 'object') return null
  const x = brut as Record<string, unknown>
  const texte = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null)
  const nombre = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null)
  const date = (v: unknown) => (texte(v) && !Number.isNaN(Date.parse(v as string)) ? new Date(v as string).toISOString() : null)
  const lienWeb = (v: unknown) => (/^https?:\/\//i.test(texte(v) ?? '') ? (v as string) : null)
  const titre = texte(x.titre)
  if (!titre || !TYPES.includes(x.type as TypeOeuvre)) return null
  const note = nombre(x.note)
  const couleurs = Array.isArray(x.couleurs) ? x.couleurs.filter((c) => /^#[0-9a-f]{6}$/i.test(String(c))) : []
  const saisons = Array.isArray(x.saisons) ? x.saisons.map(nombre) : []
  const base = nouveauTitre({ type: x.type as TypeOeuvre, titre, source_api: texte(x.source_api), id_api: texte(x.id_api) })
  const image = (v: unknown) => (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(texte(v) ?? '') ? (v as string) : lienWeb(v))
  const objets = (v: unknown) => (Array.isArray(v) ? v.filter((o): o is Record<string, unknown> => !!o && typeof o === 'object') : [])
  const roles = objets(x.distribution)
    .map((o): Role => ({ personnage: texte(o.personnage), image: image(o.image), acteur: texte(o.acteur), photo: image(o.photo), vf: texte(o.vf) }))
    .filter((o) => o.personnage || o.acteur)
  const dos = x.dos && typeof x.dos === 'object' ? (x.dos as Record<string, unknown>) : null
  const t: Titre = {
    ...base,
    id: texte(x.id) ?? base.id,
    titre_original: texte(x.titre_original),
    affiche: image(x.affiche),
    couleurs: couleurs.length ? couleurs : null,
    resume: texte(x.resume),
    resume_source: texte(x.resume_source),
    date_sortie: /^\d{4}(-\d\d){0,2}$/.test(texte(x.date_sortie) ?? '') ? (x.date_sortie as string) : null,
    genres: Array.isArray(x.genres) ? x.genres.filter((g): g is string => typeof g === 'string') : [],
    auteur: texte(x.auteur),
    duree: nombre(x.duree),
    plateforme: texte(x.plateforme),
    statut: STATUTS.includes(x.statut as Statut) ? (x.statut as Statut) : 'a_faire',
    note: note !== null && note <= 10 ? note : null,
    avis: texte(x.avis),
    progression: nombre(x.progression),
    total: nombre(x.total),
    saison: nombre(x.saison),
    saisons: saisons.length && saisons.every((n) => n !== null) ? (saisons as number[]) : null,
    unite: x.unite === 'tome' || x.unite === 'chapitre' ? x.unite : base.unite,
    lien: lienWeb(x.lien),
    commence_le: date(x.commence_le),
    fini_le: date(x.fini_le),
    distribution: Array.isArray(x.distribution) ? roles : null,
    distribution_source: texte(x.distribution_source),
    logo: image(x.logo),
    fond: image(x.fond),
    affiche_origine: image(x.affiche_origine),
    etagere: texte(x.etagere),
    rang: texte(x.rang),
    de_face: typeof x.de_face === 'boolean' ? x.de_face : null,
    dos: dos
      ? {
          fond: dos.fond === 'uni' ? 'uni' : 'affiche',
          couleur: /^#[0-9a-f]{6}$/i.test(String(dos.couleur)) ? (dos.couleur as string) : null,
          police: texte(dos.police),
          logo: dos.logo !== false,
        }
      : null,
    historique: objets(x.historique)
      .filter((o) => date(o.le) && EVENEMENTS.includes(o.quoi as Evenement['quoi']))
      .map((o) => ({ le: date(o.le)!, quoi: o.quoi as Evenement['quoi'], ...(texte(o.valeur) ? { valeur: o.valeur as string } : {}) })),
    visions: Array.isArray(x.visions) && x.visions.length > 1 ? objets(x.visions).map((o) => ({ le: date(o.le), note: nombre(o.note) !== null && (o.note as number) <= 10 ? (o.note as number) : null })) : null,
    ajoute_le: date(x.ajoute_le) ?? base.ajoute_le,
    modifie_le: date(x.modifie_le) ?? base.modifie_le,
    supprime: x.supprime === true,
  }
  return x.historique === undefined ? depuisLaV1(t) : t
}

export const annee = (t: { date_sortie: string | null }) => t.date_sortie?.slice(0, 4) ?? null

/** « Zelda : Écho » → « zelda echo » : pour comparer deux titres sans se soucier des accents. */
export function simplifier(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/gi, 'oe')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Titre sans l'article du début, pour trier comme dans une médiathèque. */
export const cleDeTri = (titre: string) =>
  simplifier(titre).replace(/^(le|la|les|l|un|une|the|a|an) (?=.)/, '')

/** « 5 saisons », avec une espace insécable pour ne pas couper la ligne au milieu */
const pluriel = (n: number, mot: string) => `${n}\u00a0${mot}${n > 1 ? 's' : ''}`

export function dureeLisible(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m}\u00a0min`
  return m ? `${h}\u00a0h\u00a0${String(m).padStart(2, '0')}` : `${h}\u00a0h`
}

/** Une phrase pour présenter un titre : « Film de Christopher Nolan, sorti en 2014. 2 h 49. » */
export function presentation(t: Titre): string {
  const an = annee(t)
  const de = t.auteur ? ` de ${t.auteur}` : ''
  const phrases: string[] = []
  const feminin = t.type === 'serie'
  if (t.type === 'manga') phrases.push(`Manga${de}${an ? `, commencé en ${an}` : ''}`)
  else phrases.push(`${NOM_TYPE[t.type].un}${de}${an ? `, sorti${feminin ? 'e' : ''} en ${an}` : ''}`)
  if (t.type === 'film' && t.duree) phrases.push(dureeLisible(t.duree))
  if (t.type === 'serie' && t.saisons?.length) {
    const episodes = t.saisons.reduce((a, b) => a + b, 0)
    phrases.push(pluriel(t.saisons.length, 'saison') + (episodes ? `, ${pluriel(episodes, 'épisode')}` : ''))
  }
  if (t.type === 'anime' && t.total && t.total > 1) phrases.push(pluriel(t.total, 'épisode'))
  if (t.type === 'manga' && t.total) phrases.push(pluriel(t.total, t.unite ?? 'tome'))
  return phrases.join('. ') + '.'
}

/** Où tu en es, en court, pour l'étiquette au bord de l'étagère. */
export function progressionCourte(t: Titre): string | null {
  const p = t.progression ?? 0
  switch (t.type) {
    case 'film':
      return null
    case 'serie':
      return `Saison ${t.saison ?? 1}, ép. ${p}${episodesDeLaSaison(t) ? `/${episodesDeLaSaison(t)}` : ''}`
    case 'anime':
      return `Ép. ${p}${t.total ? `/${t.total}` : ''}`
    case 'manga':
      return `${t.unite === 'chapitre' ? 'Chap.' : 'Tome'} ${p}${t.total ? `/${t.total}` : ''}`
    case 'jeu':
      return `${p} h de jeu`
  }
}

/** Encore plus court, pour la pastille posée sur un livre. */
export const progressionMini = (t: Titre) => (t.type === 'serie' ? `S${t.saison ?? 1}, ép. ${t.progression ?? 0}` : progressionCourte(t))

export const episodesDeLaSaison = (t: Titre) => t.saisons?.[(t.saison ?? 1) - 1] || null

/** « +1 » : passe à l'épisode suivant, et à la saison suivante si la saison est terminée. */
export function avancer(t: Titre): Partial<Titre> {
  const p = t.progression ?? 0
  if (t.type === 'serie') {
    const saison = t.saison ?? 1
    const max = episodesDeLaSaison(t)
    if (max && p >= max && t.saisons && saison < t.saisons.length) return { saison: saison + 1, progression: 1 }
    if (max && p >= max) return {}
    return { saison, progression: p + 1 }
  }
  if (t.total && t.type !== 'jeu' && p >= t.total) return {}
  return { progression: p + 1 }
}

/** Vrai quand on est arrivé au bout (dernier épisode de la dernière saison, dernier tome…). */
export function estAuBout(t: Titre): boolean {
  const p = t.progression ?? 0
  if (t.type === 'serie') {
    const max = episodesDeLaSaison(t)
    return !!max && !!t.saisons && (t.saison ?? 1) >= t.saisons.length && p >= max
  }
  return t.type !== 'jeu' && !!t.total && p >= t.total
}

/** Le texte où l'on cherche un titre : noms, auteur, genres, acteurs et personnages. Calculé une fois par titre. */
const cherchables = new WeakMap<Titre, string>()
export function correspond(t: Titre, q: string): boolean {
  if (!q) return true
  let texte = cherchables.get(t)
  if (texte === undefined) {
    texte = simplifier([t.titre, t.titre_original, t.auteur, ...t.genres, ...(t.distribution ?? []).flatMap((r) => [r.acteur, r.personnage])].filter(Boolean).join(' '))
    cherchables.set(t, texte)
  }
  return texte.includes(q)
}

/** Les cinq mieux notés ; à égalité, le dernier fini passe devant. */
export const meilleurs = (titres: Titre[], type: TypeOeuvre | null, combien = 5) =>
  titres.filter((t) => t.note !== null && (!type || t.type === type)).sort((a, b) => b.note! - a.note! || (b.fini_le ?? b.modifie_le).localeCompare(a.fini_le ?? a.modifie_le)).slice(0, combien)

/** « revu », « refait », « relu » : le mot juste pour recommencer. */
export const REFAIT: Record<TypeOeuvre, string> = { film: 'revu', serie: 'revue', jeu: 'refait', manga: 'relu', anime: 'revu' }

/** Où tu en es dans une série : [saison, épisode]. Une série finie sans détail, c'est tout ce qui était sorti. */
export function positionSerie(t: Titre): [number, number] {
  if (t.statut === 'fini' && t.saisons?.length) return [t.saisons.length, Math.max(t.saisons.at(-1)!, t.saison === t.saisons.length ? (t.progression ?? 0) : 0)]
  if (t.statut === 'fini') return [Infinity, Infinity]
  if (t.statut === 'a_faire' && !t.progression) return [1, 0]
  return [t.saison ?? 1, t.progression ?? 0]
}
