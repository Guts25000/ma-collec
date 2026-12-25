/** Qui joue quoi : lecture des pages Wikipédia pour les films et les jeux. (Séries et animés : voir tvmaze.ts et anilist.ts.) */
import { simplifier, type Role } from '../modele'

const role = (r: Partial<Role>): Role => ({ personnage: null, image: null, acteur: null, photo: null, vf: null, ...r })
export const MAX_ROLES = 24

/**
 * Le texte source d'une page Wikipédia (avec ses [[liens]] et ses {{modèles}}) → du texte simple.
 * `liens` retient vers quelle page pointe chaque nom : pratique pour trouver la bonne photo.
 */
export function nettoyerWiki(source: string, liens = new Map<string, string>()): string {
  let t = source.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/gi, '').replace(/&nbsp;| /g, ' ')
  t = t.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
  t = t.replace(/\[\[(?:Fichier|File|Image):[^[\]]*(?:\[\[[^\]]*\]\][^[\]]*)*\]\]/gi, '')
  t = t.replace(/\[\[([^[\]|]+)(?:\|([^[\]]*))?\]\]/g, (_, page: string, nom?: string) => {
    const vu = (nom || page).trim()
    if (!liens.has(vu)) liens.set(vu, page.split('#')[0].trim())
    return vu
  })
  // les modèles s'emboîtent : on ouvre toujours le plus petit d'abord
  for (let avant = ''; avant !== t; ) {
    avant = t
    t = t.replace(/\{\{([^{}]*)\}\}/g, (_, dedans: string) => modele(dedans))
  }
  return t.replace(/'{2,}/g, '').replace(/[ \t]+/g, ' ')
}

function modele(dedans: string): string {
  const [nom, ...reste] = dedans.split('|').map((x) => x.trim())
  const valeurs = Object.fromEntries(reste.flatMap((r) => { const m = r.match(/^([\w ]+?)\s*=\s*([\s\S]*)$/); return m ? [[m[1].toLowerCase(), m[2]]] : [] }))
  const libres = reste.filter((r) => !/^[\w ]+?\s*=/.test(r))
  if (/^doublage$/i.test(nom)) return valeurs.vf ? `(VF : ${valeurs.vf.replace(/[()]/g, '')})` : ''
  if (/^V[OF]$/i.test(nom)) return nom.toUpperCase()
  if (/^lien$/i.test(nom)) return valeurs.texte || valeurs.fr || libres[0] || ''
  if (/^(langue|lang|nobr|nowrap|citation|japonais|coréen|unité|date|petit|abréviation|abbr)$/i.test(nom)) return libres[/^lang/i.test(nom) ? 1 : 0] ?? ''
  if (/^(Dr|Pr|M\.|Mme|Mlle|Mr|Lt|Cne|Cdt|Col|Gal|Sgt|St|Ste|Me)$/.test(nom)) return [nom, libres[0]].filter(Boolean).join(' ')
  // un modèle qui contient une liste entière (colonnes) : on garde la liste
  return libres.filter((l) => l.includes('\n*') || l.startsWith('*')).join('\n')
}

/** Une section de la page, avec ses sous-sections. */
const section = (texte: string, titre: string) =>
  texte.match(new RegExp(`^(={2,3}) *(?:${titre})[^=\\n]*=+ *\\n([\\s\\S]*?)(?=^\\1 *[^=\\n]|^== *[^=\\n]|$(?![\\s\\S]))`, 'im'))?.[2] ?? ''

/**
 * Les films, sur Wikipédia en français : une ligne par acteur.
 * « * [[Tom Cruise]] {{Doublage|VF=Jean-Philippe Puymartin}} : capitaine Pete « Maverick » Mitchell »
 */
export function lireDistributionFilm(source: string, liens = new Map<string, string>()): Role[] {
  const texte = section(nettoyerWiki(source, liens), 'Distribution|Fiche artistique|Acteurs|Voix')
  if (!texte) return []
  // « Voix originales » puis « Voix françaises » : les deuxièmes complètent les premières
  const morceaux = texte.split(/^=+ *([^=\n]+?) *=+ *$/m)
  const roles = lignesDeRoles(morceaux[0])
  const vf = new Map<string, string>()
  for (let i = 1; i < morceaux.length; i += 2) {
    const liste = lignesDeRoles(morceaux[i + 1])
    if (/fran[cç]ais|\bVF\b/i.test(morceaux[i])) for (const r of liste) vf.set(simplifier(r.personnage ?? ''), r.acteur!)
    else if (!/qu[ée]b[ée]c|japonais|allemand|espagnol/i.test(morceaux[i]) || !roles.length) roles.push(...liste)
  }
  return roles.map((r) => ({ ...r, vf: r.vf ?? vf.get(simplifier(r.personnage ?? '')) ?? null })).slice(0, MAX_ROLES)
}

function lignesDeRoles(texte: string): Role[] {
  const vus = new Set<string>()
  return texte.split('\n').flatMap((ligne) => {
    const m = ligne.replace(/^[*:# ]+/, '').trim().match(/^([^():]{3,60}?)\s*((?:\([^)]*\)\s*)*):\s*(.{1,300})$/)
    if (!m) return []
    const acteur = m[1].trim()
    // un nom de personne commence par une majuscule et n'est pas un poste technique
    if (!/^\p{Lu}/u.test(acteur) || /^(Version|Studio|Direction|Adaptation|Source|Sociét|Voix|Ing[ée]nieur|Autres?|Légende|Et |Note|Enregistrement|Titre)/i.test(acteur) || vus.has(acteur)) return []
    vus.add(acteur)
    return [role({ acteur, personnage: /\p{L}/u.test(m[3]) ? nomDuPersonnage(m[3]) : null, vf: m[2].match(/\bVFB?\s*:\s*([^;,)]+)/)?.[1].trim() ?? null })]
  })
}

/** « capitaine Pete « Maverick » Mitchell, un pilote » → « Pete « Maverick » Mitchell » */
export function nomDuPersonnage(brut: string): string {
  // on coupe à la première virgule ou fin de phrase, mais pas après une initiale (« Peter B. Parker », « M. Ping »)
  const court = brut.replace(/\s*\([^)]*\)/g, '').split(/,| ; |(?<=[\p{Ll}»”"]{2})\.(?: |$)/u)[0].trim()
  const nom = court.replace(/^(?:[\p{Ll}'’-]+\.? )+(?=\p{Lu})/u, '')
  return nom[0]?.toUpperCase() + nom.slice(1)
}

const MOT = String.raw`(?:(?:\p{Lu}|Dr|Mr|Mrs|Ms|St|Sgt|Lt|Capt)\.|\p{Lu}[\p{L}'’\-]*)`
const NOM = String.raw`${MOT}(?: (?:${MOT}|de|van|von|la|le|of|the|"[^"]{1,20}"|“[^”]{1,20}”)){0,3}`
const PAIRE = new RegExp(String.raw`(${NOM}),? \((voiced by |played by |portrayed by |voice (?:of|by) |doublé par |interprété par )?(${NOM})(?:,[^)]{0,60})?\)`, 'gu')

/**
 * Les jeux : Wikipédia met souvent la voix entre parenthèses, « Joel (Troy Baker) ».
 * Renvoie les couples trouvés ; `sur` = écrit noir sur blanc (« voiced by »).
 */
export function lireRolesEntreParentheses(texte: string): { role: Role; sur: boolean }[] {
  // après l'histoire viennent les critiques et les notes : on n'y trouve plus de personnages
  const utile = texte.split(/\n== *(?:Reception|References|See also|Notes|Release|Legacy|Awards|Accueil|Notes et références|Postérité|Développement)\b/)[0]
  const vus = new Set<string>()
  return [...utile.matchAll(PAIRE)].flatMap(([, brut, mots, acteur]) => {
    const personnage = brut.replace(/['’]s$/, '').replace(/^(?:The Player|Players?|However|Later|There|Meanwhile|When|After|While|In|At|As|Joined) (?=\p{Lu})/u, '')
    const cle = simplifier(personnage)
    // « Night City (NC) » n'est pas un rôle : il faut un prénom et un nom
    if (vus.has(cle) || !/ /.test(acteur) || /\b(Sr|Jr)\b/.test(acteur) || /^\p{Lu}+$/u.test(acteur.replace(/[^\p{L}]/gu, '')) || /^(The|Act|Season|Episode|PlayStation|Xbox|Windows|Nintendo|Steam|Part|Chapter)\b/.test(acteur)) return []
    vus.add(cle)
    return [{ role: role({ personnage, acteur }), sur: !!mots }]
  }).slice(0, MAX_ROLES + 6)
}

/** Les jeux, sur Wikipédia en français : « Henry : Rich Sommer », le personnage d'abord. */
export function lireDistributionJeu(texte: string): Role[] {
  return section(texte, 'Distribution|Doublage|Voix')
    .split('\n')
    .flatMap((ligne) => {
      const propre = ligne.replace(/^[*:# ]+/, '').trim()
      // « Zelda (VO : Yū Shimamura ; VF : Adeline Chetail) »
      const entre = propre.match(/^([^:(]{2,60}?)\s*\((?:VO|voix)[^:()]*:\s*([^;:()]{3,40}?)\s*(?:;\s*VF\s*:\s*([^;:()]{3,40}?)\s*)?\)/iu)
      if (entre) return [role({ personnage: nomDuPersonnage(entre[1]), acteur: entre[2].trim(), vf: entre[3]?.trim() ?? null })]
      const m = propre.match(/^([^:(]{2,50}?)\s*:\s*(\p{Lu}[^:;,()]{3,40})/u)
      return m && / /.test(m[2].trim()) && !/^(Version|Studio|Direction|Adaptation|Source)/i.test(m[1]) ? [role({ personnage: m[1].replace(/\s*\([^)]*\)/g, '').trim(), acteur: m[2].trim() })] : []
    })
    .slice(0, MAX_ROLES)
}
