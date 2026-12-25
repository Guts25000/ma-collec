/** « Ça devrait te plaire » : cherche dans le catalogue ce qui ressemble à ce que tu as aimé, et dit toujours pourquoi. Tout se calcule sur ton appareil. */
import { annee, NOM_TYPE, simplifier, type Titre, type TypeOeuvre } from '../modele'
import type { Catalogue, Fiche } from './catalogue'

export interface IdeePourToi { f: Fiche; raison: string; genres: string[]; score: number }

/** à quel point tu as aimé : une note parle plus fort qu'un simple « fini » */
const gout = (t: Titre) => (t.note !== null ? (t.note - 5.5) / 4.5 : t.statut === 'en_cours' ? 0.3 : t.statut === 'fini' ? 0.22 : t.statut === 'abandonne' ? -0.4 : 0)
const LE: Record<TypeOeuvre, string> = { film: 'le film', serie: 'la série', jeu: 'le jeu', manga: 'le manga', anime: "l'animé" }
/** on ne propose que du connu : au-delà, c'est la loterie */
const PROFONDEUR = 3500

export function ideesPourToi(titres: Titre[], catalogues: Partial<Record<TypeOeuvre, Catalogue>>, ecartes: Set<string>, graine: string, combien = 24, varie = true): IdeePourToi[] {
  const vivants = titres.filter((t) => !t.supprime)
  const aCle = new Set(vivants.map((t) => `${t.source_api}:${t.id_api}`))
  const aNom = new Set(vivants.flatMap((t) => [t.titre, t.titre_original].flatMap((n) => (n ? [`${t.type}|${simplifier(n)}`] : []))))
  const deja = (f: Fiche) => aCle.has(f.cle) || ecartes.has(f.cle) || [f.titre, f.autre].some((n) => n && aNom.has(`${f.type}|${simplifier(n)}`))
  const aimes = vivants.map((t) => ({ t, g: gout(t), n: [t.titre, t.titre_original].flatMap((x) => (x ? [simplifier(x)] : [])) }))
  const forts = aimes.filter((x) => x.g >= 0.2)
  const parNom = new Map(forts.flatMap((x) => x.n.map((n) => [n, x] as const)))
  const trouvees: IdeePourToi[] = []

  for (const [type, c] of Object.entries(catalogues) as [TypeOeuvre, Catalogue][]) {
    const fiches = c.fiches.slice(0, PROFONDEUR)
    const combienDe = c.genres.map(() => 0)
    for (const f of fiches) for (const g of f.genres) combienDe[g]++
    // un genre rare en dit plus qu'un genre que tout le monde a
    const rare = combienDe.map((n) => Math.log((fiches.length + 1) / (n + 1)) + 0.25)

    // tes titres, retrouvés dans le catalogue pour connaître leurs genres
    const index = new Map<string, Fiche>()
    for (const f of [...c.fiches].reverse()) for (const n of [f.titre, f.autre]) if (n) index.set(simplifier(n), f)
    for (const f of c.fiches) index.set(f.cle, f)
    const miens = aimes.filter((x) => x.t.type === type && x.g !== 0).flatMap((x) => {
      const f = index.get(`${x.t.source_api}:${x.t.id_api}`) ?? x.n.map((n) => index.get(n)).find(Boolean)
      return f?.genres.length ? [{ ...x, genres: new Set(f.genres) }] : []
    })
    const affinite = c.genres.map((_, g) => { const l = miens.filter((m) => m.genres.has(g)); return l.reduce((s, m) => s + m.g, 0) / (l.length + 1.5) })

    fiches.forEach((f, rang) => {
      if (deja(f)) return
      const nom = simplifier(f.titre), autre = f.autre ? simplifier(f.autre) : ''
      const connu = 1 - Math.log(rang + 2) / Math.log(PROFONDEUR + 2)
      const qualite = f.note ? (f.note - 72) / 55 : 0
      const hasard = (empreinte(graine + f.cle) % 100) / 400
      // la même histoire dans un autre format : la raison la plus parlante
      const jumeau = parNom.get(nom) ?? (autre ? parNom.get(autre) : undefined)
      if (jumeau && jumeau.t.type !== type) {
        const proche = Math.abs(Number(annee(jumeau.t) ?? 0) - f.annee) < 40
        // un film d'animation est rangé des deux côtés : c'est la même œuvre, pas une idée
        if ((type === 'film' || type === 'anime') && (jumeau.t.type === 'film' || jumeau.t.type === 'anime') && Math.abs(Number(annee(jumeau.t) ?? 0) - f.annee) < 2) return
        if (proche && nom.length > 3) return void trouvees.push({ f, raison: `T'as aimé ${LE[jumeau.t.type]} ${jumeau.t.titre === f.titre ? '' : `«\u00a0${jumeau.t.titre}\u00a0»`}`.trim(), genres: [], score: 1.5 + jumeau.g + connu * 0.4 + hasard })
      }
      // un autre volet : « Spider-Man: New Generation » → « Spider-Man: Across the Spider-Verse »
      const parent = miens.find((m) => m.g >= 0.3 && m.n.some((n) => n.length > 5 && n.includes(' ') && (nom.startsWith(`${n} `) || autre.startsWith(`${n} `))))
      if (parent) return void trouvees.push({ f, raison: `Dans la même saga que ${parent.t.titre}`, genres: [], score: 1.15 + parent.g + connu * 0.3 + hasard })
      if (!f.genres.length || miens.length < 2) return
      const a = f.genres.reduce((s, g) => s + affinite[g] * rare[g], 0) / Math.sqrt(f.genres.length)
      if (a <= 0.1) return
      let source: (typeof miens)[number] | null = null, meilleur = 0, communs: number[] = []
      for (const m of miens) if (m.g >= 0.2) {
        const c2 = f.genres.filter((g) => m.genres.has(g)), s = (c2.reduce((x, g) => x + rare[g], 0) * (0.5 + m.g)) / Math.sqrt(m.genres.size + f.genres.length)
        if (s > meilleur) { meilleur = s; source = m; communs = c2 }
      }
      if (!source || !communs.length) return
      trouvees.push({ f, raison: `Parce que t'as aimé ${source.t.titre}`, genres: communs.sort((x, y) => rare[y] - rare[x]).slice(0, 2).map((g) => c.genres[g]), score: Math.min(1.6, a * 0.5 + meilleur * 0.35) + connu * 0.75 + qualite + hasard })
    })
  }

  trouvees.sort((a, b) => b.score - a.score)
  if (!varie) return trouvees.slice(0, combien)
  // de la variété : deux idées par raison pour commencer, un peu plus si ça ne suffit pas, et jamais tout du même type
  const raisons = new Map<string, number>(), types = new Map<TypeOeuvre, number>(), noms = new Set<string>(), prises = new Set<string>(), liste: IdeePourToi[] = []
  const parType = Math.ceil((combien / Math.max(1, new Set(trouvees.map((x) => x.f.type)).size)) * 1.5)
  for (const max of [2, 4, 7]) for (const x of trouvees) {
    if (liste.length >= combien) return liste
    const r = raisons.get(x.raison) ?? 0, t = types.get(x.f.type) ?? 0, n = `${simplifier(x.f.titre).split(' ').slice(0, 2).join(' ')}|${x.f.type}`
    if (r >= max || t >= parType || noms.has(n) || prises.has(x.f.cle)) continue
    raisons.set(x.raison, r + 1); types.set(x.f.type, t + 1); noms.add(n); prises.add(x.f.cle)
    liste.push(x)
  }
  return liste
}

function empreinte(texte: string): number {
  let h = 2166136261
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619)
  return (h ^ (h >>> 13)) >>> 0
}

export const nomDuType = (t: TypeOeuvre) => NOM_TYPE[t].un
