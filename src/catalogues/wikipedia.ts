/**
 * Wikipédia : aucun compte à créer, et des résumés en français.
 *  - la recherche se fait sur Wikipédia en français ;
 *  - les affiches viennent de Wikipédia en anglais (la version française n'a pas le droit d'en héberger).
 */
import { simplifier, type Role, type Titre, type TypeOeuvre } from '../modele'
import { classer, pertinence, resultat, type Resultat } from './commun'
import { lireDistributionFilm, lireDistributionJeu, lireRolesEntreParentheses, MAX_ROLES, nettoyerWiki } from './distribution'
import { adresse, json } from './http'

const FR = 'https://fr.wikipedia.org/w/api.php'
const EN = 'https://en.wikipedia.org/w/api.php'

interface Page {
  title: string
  index?: number
  description?: string
  extract?: string
  langlinks?: { lang: string; title: string }[]
  thumbnail?: { source: string; width: number; height: number }
  pageprops?: { wikibase_item?: string }
  missing?: boolean
  revisions?: { slots: { main: { content: string } } }[]
}
type Reponse = { query?: { pages?: Page[]; redirects?: { from: string; to: string }[]; normalized?: { from: string; to: string }[] } }

/**
 * Le thème Wikipédia et la description attendue pour chaque type. Quand la description commence par le bon mot
 * (`debut`), on la croit : « film américain de la saga Star Wars », « jeu vidéo de 2020 »…
 */
const FILTRES: Record<TypeOeuvre, { theme: string; debut: RegExp; oui: RegExp; non: RegExp }> = {
  film: {
    theme: 'films',
    debut: /^(un |une |le )?(film|long[- ]m[ée]trage|court[- ]m[ée]trage|moyen[- ]m[ée]trage|téléfilm)\b/i,
    oui: /\b(film|long[- ]métrage|court[- ]métrage|moyen[- ]métrage|téléfilm|documentaire)\b/i,
    non: /^projet|série de films|franchise|trilogie|saga|genre|festival|cérémonie|liste|personnage|homonymie|acteur|actrice|réalisateur|réalisatrice|studio|société|bande originale|album|univers|compositeur|scénariste|critique|distribu|producteur|musique|animateur|créature/i,
  },
  serie: {
    theme: 'television',
    debut: /^(une )?(mini-?|web-?)?série\b(?! de (films?|livres|jeux|romans|mangas?|bandes?))/i,
    oui: /\b(série|mini-?série|feuilleton|sitcom|émission|web-?série|docu)/i,
    non: /saison|épisode|personnage|liste|homonymie|act(eur|rice)|chaîne|série de (films|livres|jeux|romans)|homonym/i,
  },
  jeu: {
    theme: 'video-games',
    debut: /^(un )?jeu (vidéo|mobile|en ligne|de [\p{L} -]+ vidéo)\b/iu,
    oui: /\bjeux? vidéo|\bjeu\b|visual novel/i,
    non: /série de jeux|personnage|liste|homonymie|studio|société|entreprise|développeur|console|franchise|éditeur|créat(eur|rice)|genre|page de/i,
  },
  manga: {
    theme: 'comics-and-anime',
    debut: /^(un |une )?(série de )?(manga|manhwa|manhua|webtoon)\b/i,
    oui: /manga|manhwa|manhua|webtoon|bande dessinée/i,
    non: /personnage|liste|homonymie|studio|auteur de|mangaka|magazine|éditeur|^film/i,
  },
  anime: {
    theme: 'comics-and-anime',
    debut: /^(un |une )?(anime|animé|série (télévisée )?d['’]animation)\b/i,
    oui: /anim|manga/i,
    non: /personnage|liste|homonymie|studio|auteur de|mangaka|magazine|éditeur|saison de/i,
  },
}

function duBonType(type: TypeOeuvre, p: Page): boolean {
  const { debut, oui, non } = FILTRES[type]
  const d = p.description ?? ''
  if (/homonymie|page de liste/i.test(d) || /^(saison|épisode|liste|personnages?) /i.test(p.title)) return false
  // « Taxi (film, 1998) » : c'est écrit dans le titre
  if ((type === 'film' && /\((film|téléfilm)\b[^)]*\)$/i.test(p.title)) || (type === 'jeu' && /\(jeu vidéo[^)]*\)$/i.test(p.title))) return true
  return debut.test(d) || (oui.test(d) && !non.test(d))
}

/** « Top Gun (film, 1986) » → « Top Gun » */
const sansParentheses = (t: string) => t.replace(/\s*\((?:[^()]*)\)\s*$/, '')
const anneeDans = (texte = '') => texte.match(/\b(?:18|19|20)\d\d\b/)?.[0] ?? null
/** enlève les paramètres de suivi au bout de l'adresse de l'image */
const imagePropre = (u?: string) => u?.split('?')[0] ?? null

async function pages(base: string, params: Record<string, string | number>, signal?: AbortSignal): Promise<Reponse> {
  return json<Reponse>(adresse(base, { action: 'query', format: 'json', formatversion: 2, origin: '*', ...params }), { signal })
}

/** Enlève les caractères qui ont un sens spécial pour le moteur de recherche de Wikipédia. */
const motsPropres = (texte: string) => texte.replace(/["*~:\\/()[\]{}|<>!?-]+/g, ' ').trim().split(/\s+/)

export async function chercherWikipedia(type: 'film' | 'jeu', recherche: string, signal?: AbortSignal): Promise<Resultat[]> {
  const { theme } = FILTRES[type]
  const mots = motsPropres(recherche)
  const dernier = mots.at(-1) ?? ''

  const lancer = async (question: Record<string, string | number>) => {
    const rep = await pages(FR, { ...question, prop: 'description|langlinks|pageprops', ppprop: 'wikibase_item', lllang: 'en', lllimit: 100, redirects: 1 }, signal)
    return (rep.query?.pages ?? []).filter((p) => !p.missing && duBonType(type, p)).sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
  }
  const parTheme = (texte: string) => lancer({ generator: 'search', gsrsearch: `${texte} articletopic:${theme}`, gsrlimit: 20 })
  const commencePar = (texte: string) => lancer({ generator: 'prefixsearch', gpssearch: texte, gpslimit: 10 })
  /** à quel point une page porte le nom cherché, en français ou en anglais */
  const note = (p: Page) => pertinence({ titre: sansParentheses(p.title), autresTitres: (p.langlinks ?? []).map((l) => sansParentheses(l.title)) }, recherche)

  // trois questions à la fois : ce qui en parle, ce qui porte ce nom, et « Barbie (film… » perdu au milieu des autres Barbie
  const [sujet, nom, precis] = await Promise.allSettled([parTheme(mots.join(' ')), commencePar(recherche), commencePar(`${recherche} (${type === 'film' ? 'film' : 'jeu vidéo'}`)])
  if (sujet.status === 'rejected') throw sujet.reason
  const deMemeNom = [nom, precis].flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).filter((p) => note(p) >= 1.5)
  let retenues = sansDoublon([...sujet.value, ...deMemeNom])
  // rien, ou presque : le dernier mot n'est peut-être pas fini (« interst » → « interst* »)
  if (retenues.length < 3 && dernier.length >= 3 && /^\p{L}+$/u.test(dernier)) retenues = sansDoublon([...retenues, ...(await parTheme([...mots.slice(0, -1), `${dernier}*`].join(' ')))])
  retenues = retenues.map((p, i) => ({ p, i, n: note(p) })).sort((a, b) => b.n - a.n || a.i - b.i).slice(0, 14).map((x) => x.p)

  const visuels = await visuelsAnglais(retenues.map((p) => p.langlinks?.[0]?.title).filter((t) => t !== undefined), signal)

  const liste = retenues.map((p) => {
    const anglais = p.langlinks?.[0]?.title
    const original = anglais ? sansParentheses(anglais) : null
    const titre = sansParentheses(p.title)
    const { affiche = null, logo = null, annee = null } = (anglais && visuels.get(anglais)) || {}
    const an = anneeDans(p.title.slice(titre.length)) ?? anneeDans(p.description) ?? annee
    return resultat({
      type,
      titre,
      annee: an,
      affiche,
      autresTitres: original ? [original] : [],
      wikidata: p.pageprops?.wikibase_item,
      infos: {
        source_api: 'wikipedia',
        id_api: p.title,
        affiche,
        ...(logo ? { logo } : {}),
        date_sortie: an,
        titre_original: original && simplifier(original) !== simplifier(titre) ? original : null,
        lien: `https://fr.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
      },
    })
  })
  // plusieurs films du même nom : ceux qui ont une affiche d'abord, puis le plus récent
  const exacts = liste.filter((r) => pertinence(r, recherche) >= 4).sort((a, b) => Number(!!b.affiche) - Number(!!a.affiche) || Number(b.annee ?? 0) - Number(a.annee ?? 0))
  return classer([...exacts, ...liste.filter((r) => !exacts.includes(r))], recherche)
}

function sansDoublon(liste: Page[]): Page[] {
  const vus = new Set<string>()
  return liste.filter((p) => !vus.has(p.title) && vus.add(p.title))
}

/** Le numéro Steam d'un jeu, d'après sa fiche Wikidata. */
export async function numeroSteam(fiche: string, signal?: AbortSignal): Promise<string | null> {
  const rep = await json<{ claims?: { P1733?: { mainsnak: { datavalue?: { value: string } } }[] } }>(
    adresse('https://www.wikidata.org/w/api.php', { action: 'wbgetclaims', format: 'json', origin: '*', entity: fiche, property: 'P1733' }), { signal, delai: 5000 },
  )
  const numero = rep.claims?.P1733?.[0]?.mainsnak.datavalue?.value
  return /^\d+$/.test(numero ?? '') ? numero! : null
}

/** Les images principales de plusieurs pages d'un coup, retrouvées par le nom demandé (50 au plus). */
async function imagesDePages(base: string, titres: string[], taille: number, licence: 'any' | 'free', signal?: AbortSignal): Promise<Map<string, Page>> {
  const resultat = new Map<string, Page>()
  if (!titres.length) return resultat
  const rep = await pages(base, {
    titles: titres.slice(0, 50).join('|'),
    prop: 'pageimages|description',
    piprop: 'thumbnail',
    pithumbsize: taille,
    pilimit: 50,
    pilicense: licence,
    redirects: 1,
  }, signal)
  const renvois = new Map<string, string>()
  for (const r of [...(rep.query?.normalized ?? []), ...(rep.query?.redirects ?? [])]) renvois.set(r.from, r.to)
  const suivre = (t: string) => { let x = t; for (let i = 0; i < 3 && renvois.has(x); i++) x = renvois.get(x)!; return x }
  const parPage = new Map((rep.query?.pages ?? []).map((p) => [p.title, p]))
  for (const t of titres) {
    const page = parPage.get(suivre(t))
    if (page && !page.missing) resultat.set(t, page)
  }
  return resultat
}

/** Les affiches de plusieurs pages anglaises d'un coup (50 au plus). */
export const affichesAnglaises = async (pages: string[]): Promise<Map<string, string>> =>
  new Map([...(await visuelsAnglais(pages))].flatMap(([t, v]) => (v.affiche ? [[t, v.affiche] as const] : [])))

/** L'image en tête des pages anglaises : une affiche, une boîte de jeu en largeur, ou juste un logo dessiné. */
async function visuelsAnglais(titres: string[], signal?: AbortSignal): Promise<Map<string, { affiche?: string; logo?: string; annee: string | null }>> {
  const visuels = new Map<string, { affiche?: string; logo?: string; annee: string | null }>()
  for (const [t, { thumbnail: image, description }] of await imagesDePages(EN, titres, 600, 'any', signal)) {
    const annee = anneeDans(description)
    const adresse = imagePropre(image?.source)
    if (!image || !adresse) visuels.set(t, { annee })
    else if (/\.svg(\.png)?$/i.test(adresse)) visuels.set(t, { logo: adresse, annee })
    else visuels.set(t, { ...(image.width / image.height < 2 ? { affiche: adresse } : {}), annee })
  }
  return visuels
}

const METIER = /act(eur|rice|or|ress)|com[ée]di|voice|doubl|chant|singer|music|rapp|humorist|réalis|direct|producer|product|écriv|writer|mannequin|model|présent|presenter|danse|catch|wrestl|personality|animat/i

/** Ajoute la photo des acteurs qui ont une page Wikipédia. Un homonyme (« footballeur ») est écarté. */
async function avecPhotos(base: string, roles: Role[], signal?: AbortSignal, liens = new Map<string, string>()): Promise<{ roles: Role[]; connus: Set<string> }> {
  const noms = [...new Set(roles.map((r) => r.acteur).filter((n) => n !== null))]
  const pageDe = (nom: string) => liens.get(nom) ?? nom
  const parPage = await imagesDePages(base, noms.map(pageDe), 330, 'free', signal).catch(() => new Map<string, Page>())
  const trouves = new Map(noms.map((n) => [n, parPage.get(pageDe(n))]))
  const connus = new Set(noms.filter((n) => METIER.test(trouves.get(n)?.description ?? '')))
  return {
    connus,
    roles: roles.map((r) => (r.acteur && connus.has(r.acteur) ? { ...r, photo: imagePropre(trouves.get(r.acteur)?.thumbnail?.source) } : r)),
  }
}

async function texteDePage(base: string, page: string, signal?: AbortSignal): Promise<string> {
  const rep = await pages(base, { titles: page, prop: 'extracts', explaintext: 1, exsectionformat: 'wiki', redirects: 1 }, signal)
  return rep.query?.pages?.[0]?.extract ?? ''
}

/** La page telle qu'elle est écrite, avec ses liens : les listes y sont complètes. */
async function sourceDePage(base: string, page: string, signal?: AbortSignal): Promise<string> {
  const rep = await pages(base, { titles: page, prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: 1 }, signal)
  return rep.query?.pages?.[0]?.revisions?.[0]?.slots.main.content ?? ''
}

export async function distributionFilm(page: string, signal?: AbortSignal): Promise<Role[]> {
  const liens = new Map<string, string>()
  return (await avecPhotos(FR, lireDistributionFilm(await sourceDePage(FR, page, signal), liens), signal, liens)).roles
}

/** Personnages et voix d'un jeu : surtout sur Wikipédia en anglais, plus détaillé sur les jeux. */
export async function distributionJeu(noms: string[], pageFrancaise: string | null, signal?: AbortSignal): Promise<Role[]> {
  const rep = await pages(EN, {
    generator: 'search', gsrsearch: `${motsPropres(noms[0]).join(' ')} articletopic:video-games`, gsrlimit: 8,
    prop: 'description|langlinks', lllang: 'fr', lllimit: 50,
  }, signal)
  const voulus = new Set(noms.map((n) => simplifier(sansParentheses(n))))
  const page = (rep.query?.pages ?? [])
    .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
    .find((p) => /video game|visual novel/i.test(p.description ?? '') && [p.title, ...(p.langlinks ?? []).map((l) => l.title)].some((t) => voulus.has(simplifier(sansParentheses(t)))))
  if (page) {
    const couples = lireRolesEntreParentheses(await texteDePage(EN, page.title, signal))
    if (couples.length) {
      const { roles, connus } = await avecPhotos(EN, couples.map((c) => c.role), signal)
      // sans « voiced by », on n'y croit que si c'est un vrai acteur, ou si la page en liste beaucoup
      const bons = roles.filter((r, i) => couples[i].sur || couples.length >= 4 || connus.has(r.acteur!))
      if (bons.length) return bons.slice(0, MAX_ROLES)
    }
  }
  const fr = pageFrancaise ?? page?.langlinks?.[0]?.title
  if (!fr) return []
  const liens = new Map<string, string>()
  const texte = nettoyerWiki(await sourceDePage(FR, fr, signal), liens)
  const liste = lireDistributionJeu(texte)
  const roles = liste.length ? liste : lireRolesEntreParentheses(texte).map((c) => c.role)
  const { roles: photos, connus } = await avecPhotos(FR, roles, signal, liens)
  return liste.length ? photos : photos.filter((r) => connus.has(r.acteur!))
}

/** La jaquette de la boîte, pour proposer une autre image que celle de Steam. */
export async function jaquetteWikipedia(noms: string[], signal?: AbortSignal): Promise<string[]> {
  return [...new Set([...(await visuelsAnglais(noms, signal)).values()].flatMap((v) => v.affiche ?? []))]
}

/** Choisit le paragraphe d'introduction qui raconte l'histoire, sans aller jusqu'aux spoilers. */
export function paragrapheHistoire(intro: string): string | null {
  const paragraphes = intro
    .split('\n')
    .map((p) => p.trim())
    .filter((p) => p.length > 60)
  if (!paragraphes.length) return intro.trim() || null
  const raconte = /(raconte|l['’]histoire (de|du|d['’]|tourne|suit|se)|l['’]intrigue|se déroule|le récit|alors qu|on suit|suit (les|la|le|l['’]|un|une|des)|met en scène (un|une|des|les|le|la)|incarne)/i
  const choisi = paragraphes.find((p, i) => i > 0 && raconte.test(p)) ?? paragraphes[0]
  return raccourcir(choisi, 650)
}

/** Coupe à la fin d'une phrase plutôt qu'en plein milieu. */
export function raccourcir(texte: string, max: number): string {
  if (texte.length <= max) return texte
  const debut = texte.slice(0, max)
  const fin = Math.max(debut.lastIndexOf('. '), debut.lastIndexOf('! '), debut.lastIndexOf('? '))
  return fin > max * 0.4 ? debut.slice(0, fin + 1) : debut.replace(/\s+\S*$/, '') + '…'
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
/** « France : 5 novembre 2014 » → « 2014-11-05 » */
export function dateFrancaise(texte: string): string | null {
  const m = texte.match(new RegExp(`(\\d{1,2})(?:er)?\\s+(${MOIS.join('|')})\\s+(\\d{4})`, 'i'))
  if (!m) return null
  return `${m[3]}-${String(MOIS.indexOf(m[2].toLowerCase()) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`
}

/** Lit une ligne de la « fiche technique » : « Durée : 169 minutes ». */
function ligne(texte: string, nom: string): string | null {
  const m = texte.match(new RegExp(`^${nom}\\s*:\\s*(.+)$`, 'im'))
  return m ? m[1].replace(/\s+/g, ' ').trim() : null
}

/** Tout ce qu'on peut tirer d'une page de film ou de jeu. */
export async function detailsWikipedia(page: string, signal?: AbortSignal): Promise<Partial<Titre>> {
  const texte = await texteDePage(FR, page, signal)
  return texte ? lirePage(texte) : {}
}

export function lirePage(texte: string): Partial<Titre> {
  const [intro] = texte.split(/\n+== /)
  const infos: Partial<Titre> = { resume: paragrapheHistoire(intro), resume_source: 'Wikipédia' }
  const auteur = ligne(texte, 'Réalisation')
  if (auteur && auteur.length < 60) infos.auteur = auteur.replace(/\s*\(.*\)$/, '')
  const duree = ligne(texte, 'Durée')
  const h = duree?.match(/(\d+)\s*h(?:eures?)?\s*(\d+)?/)
  const min = duree?.match(/(\d+)\s*min/)
  if (h) infos.duree = Number(h[1]) * 60 + Number(h[2] ?? 0)
  else if (min) infos.duree = Number(min[1])
  const genres = ligne(texte, 'Genres?')
  if (genres) {
    infos.genres = genres
      .replace(/\s*\(.*?\)/g, '')
      .split(/,|;| et |\//)
      .map((g) => g.trim())
      .filter((g) => g && g.length < 30)
      .slice(0, 4)
      .map((g) => g[0].toUpperCase() + g.slice(1))
  }
  const sorties = texte.match(/^Dates? de sortie\s*:([\s\S]{0,900})/im)?.[1] ?? ''
  const france = sorties.split('\n').find((l) => /France/i.test(l) && dateFrancaise(l))
  const date = france ? dateFrancaise(france) : null
  if (date) infos.date_sortie = date
  return infos
}

/**
 * Pour les séries, mangas et animés trouvés ailleurs (en anglais) : on cherche la page
 * française équivalente pour récupérer le titre français et un résumé en français.
 */
export async function versionFrancaise(type: TypeOeuvre, noms: string[], signal?: AbortSignal): Promise<{ titre: string; resume: string | null; lien: string } | null> {
  const cherches = noms.filter(Boolean)
  if (!cherches.length) return null
  const filtre = FILTRES[type]
  const rep = await pages(FR, {
    generator: 'search',
    gsrsearch: `${motsPropres(cherches[0]).join(' ')} articletopic:${filtre.theme}`,
    gsrlimit: 8,
    prop: 'description|extracts|langlinks',
    exintro: 1,
    explaintext: 1,
    exlimit: 8,
    lllang: 'en',
    lllimit: 50,
  }, signal)
  const page = choisirPage(type, cherches, rep.query?.pages ?? [])
  if (!page) return null
  return {
    titre: sansParentheses(page.title),
    resume: page.extract ? paragrapheHistoire(page.extract) : null,
    lien: `https://fr.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
  }
}

/** On n'accepte une page que si son titre français ou anglais est exactement le bon. */
export function choisirPage(type: TypeOeuvre, noms: string[], liste: Page[]): Page | null {
  const voulus = new Set(noms.map((n) => simplifier(sansParentheses(n))))
  return (
    [...liste]
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
      .find((p) => {
        if (!duBonType(type, p)) return false
        const titres = [p.title, ...(p.langlinks ?? []).map((l) => l.title)].map((t) => simplifier(sansParentheses(t)))
        return titres.some((t) => voulus.has(t))
      }) ?? null
  )
}
