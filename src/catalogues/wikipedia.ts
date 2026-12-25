/**
 * Wikipédia : aucun compte à créer, et des résumés en français.
 *  - la recherche se fait sur Wikipédia en français ;
 *  - les affiches viennent de Wikipédia en anglais (la version française n'a pas le droit d'en héberger).
 */
import { simplifier, type Titre, type TypeOeuvre } from '../modele'
import { classer, resultat, type Resultat } from './commun'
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
  missing?: boolean
}
type Reponse = { query?: { pages?: Page[]; redirects?: { from: string; to: string }[]; normalized?: { from: string; to: string }[] } }

/** Le thème Wikipédia et la description attendue pour chaque type. */
const FILTRES: Record<TypeOeuvre, { theme: string; oui: RegExp; non: RegExp }> = {
  film: {
    theme: 'films',
    oui: /\b(film|long[- ]métrage|court[- ]métrage|moyen[- ]métrage|téléfilm|documentaire)\b/i,
    non: /^projet|série de films|franchise|trilogie|saga|genre|festival|cérémonie|liste|personnage|homonymie|acteur|actrice|réalisateur|réalisatrice|studio|société|bande originale|album|univers|compositeur|scénariste|critique|distribu|producteur|musique|animateur|créature/i,
  },
  serie: {
    theme: 'television',
    oui: /\b(série|mini-?série|feuilleton|sitcom|émission|web-?série|docu)/i,
    non: /saison|épisode|personnage|liste|homonymie|act(eur|rice)|chaîne|série de (films|livres|jeux|romans)|homonym/i,
  },
  jeu: {
    theme: 'video-games',
    oui: /\bjeux? vidéo|\bjeu\b|visual novel/i,
    non: /série de jeux|personnage|liste|homonymie|studio|société|entreprise|développeur|console|franchise|éditeur|créat(eur|rice)|genre|page de/i,
  },
  manga: {
    theme: 'comics-and-anime',
    oui: /manga|manhwa|manhua|webtoon|bande dessinée/i,
    non: /personnage|liste|homonymie|studio|auteur de|mangaka|magazine|éditeur|^film/i,
  },
  anime: {
    theme: 'comics-and-anime',
    oui: /anim|manga/i,
    non: /personnage|liste|homonymie|studio|auteur de|mangaka|magazine|éditeur|saison de/i,
  },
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
  const filtre = FILTRES[type]
  const mots = motsPropres(recherche)
  const dernier = mots.at(-1) ?? ''

  const lancer = async (texte: string) => {
    const rep = await pages(FR, {
      generator: 'search',
      gsrsearch: `${texte} articletopic:${filtre.theme}`,
      gsrlimit: 20,
      prop: 'description|langlinks',
      lllang: 'en',
      lllimit: 100,
    }, signal)
    return (rep.query?.pages ?? [])
      .filter((p) => p.description && filtre.oui.test(p.description) && !filtre.non.test(p.description))
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
  }

  let retenues = await lancer(mots.join(' '))
  // rien, ou presque : le dernier mot n'est peut-être pas fini (« interst » → « interst* »)
  if (retenues.length < 3 && dernier.length >= 3 && /^\p{L}+$/u.test(dernier)) {
    const vus = new Set(retenues.map((p) => p.title))
    const plus = await lancer([...mots.slice(0, -1), `${dernier}*`].join(' '))
    retenues = [...retenues, ...plus.filter((p) => !vus.has(p.title))]
  }
  retenues = retenues.slice(0, 12)

  const affiches = await affichesAnglaises(retenues.map((p) => p.langlinks?.[0]?.title).filter((t) => t !== undefined), signal)

  const liste = retenues.map((p) => {
    const anglais = p.langlinks?.[0]?.title
    const original = anglais ? sansParentheses(anglais) : null
    const titre = sansParentheses(p.title)
    const an = anneeDans(p.title.slice(titre.length)) ?? anneeDans(p.description)
    const affiche = (anglais && affiches.get(anglais)) || null
    return resultat({
      type,
      titre,
      annee: an,
      affiche,
      autresTitres: original ? [original] : [],
      infos: {
        source_api: 'wikipedia',
        id_api: p.title,
        affiche,
        date_sortie: an,
        titre_original: original && simplifier(original) !== simplifier(titre) ? original : null,
        lien: `https://fr.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
      },
    })
  })
  return classer(liste, recherche)
}

async function affichesAnglaises(titres: string[], signal?: AbortSignal): Promise<Map<string, string>> {
  const resultat = new Map<string, string>()
  if (!titres.length) return resultat
  const rep = await pages(EN, {
    titles: titres.join('|'),
    prop: 'pageimages',
    piprop: 'thumbnail',
    pithumbsize: 600,
    pilimit: 50,
    pilicense: 'any',
    redirects: 1,
  }, signal)
  const renvois = new Map<string, string>()
  for (const r of [...(rep.query?.normalized ?? []), ...(rep.query?.redirects ?? [])]) renvois.set(r.from, r.to)
  const suivre = (t: string) => { let x = t; for (let i = 0; i < 3 && renvois.has(x); i++) x = renvois.get(x)!; return x }
  const parPage = new Map((rep.query?.pages ?? []).map((p) => [p.title, p.thumbnail]))
  for (const t of titres) {
    const image = parPage.get(suivre(t))
    // une image très large est un logo ou une photo, pas une affiche
    if (image && image.width / image.height < 1.15) resultat.set(t, imagePropre(image.source)!)
  }
  return resultat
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
  const rep = await pages(FR, { titles: page, prop: 'extracts', explaintext: 1, exsectionformat: 'wiki', redirects: 1 }, signal)
  const texte = rep.query?.pages?.[0]?.extract
  if (!texte) return {}
  return lirePage(texte)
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
  const filtre = FILTRES[type]
  const voulus = new Set(noms.map((n) => simplifier(sansParentheses(n))))
  return (
    [...liste]
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
      .find((p) => {
        if (!p.description || !filtre.oui.test(p.description) || filtre.non.test(p.description)) return false
        const titres = [p.title, ...(p.langlinks ?? []).map((l) => l.title)].map((t) => simplifier(sansParentheses(t)))
        return titres.some((t) => voulus.has(t))
      }) ?? null
  )
}
