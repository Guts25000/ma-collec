/** Les écritures des tranches. Chacune donne un caractère : épique, élégant, futuriste, shōnen… */
import '@fontsource/bebas-neue/latin-400.css'
import '@fontsource/bebas-neue/latin-ext-400.css'
import '@fontsource/anton/latin-400.css'
import '@fontsource/anton/latin-ext-400.css'
import '@fontsource/michroma/latin-400.css'
import '@fontsource/dela-gothic-one/latin-400.css'
import '@fontsource/dela-gothic-one/latin-ext-400.css'
import '@fontsource/reggae-one/latin-400.css'
import '@fontsource/zen-antique/latin-400.css'
import '@fontsource/zen-antique/latin-ext-400.css'
import '@fontsource/rocknroll-one/latin-400.css'
import '@fontsource/rocknroll-one/latin-ext-400.css'
import '@fontsource-variable/cinzel/index.css'
import '@fontsource-variable/bodoni-moda/index.css'
import '@fontsource-variable/fraunces/index.css'
import '@fontsource-variable/space-grotesk/index.css'
import '@fontsource-variable/unbounded/index.css'
import '@fontsource-variable/big-shoulders/index.css'
import type { Titre } from '../../modele'

export interface Police { nom: string; famille: string; graisse: number; capitales?: boolean; espace: number }

export const POLICES: Record<string, Police> = {
  affiche: { nom: 'Affiche', famille: 'Bebas Neue', graisse: 400, capitales: true, espace: 0.03 },
  impact: { nom: 'Impact', famille: 'Anton', graisse: 400, capitales: true, espace: 0.015 },
  fin: { nom: 'Gratte-ciel', famille: 'Big Shoulders Variable', graisse: 700, capitales: true, espace: 0.05 },
  epique: { nom: 'Épique', famille: 'Cinzel Variable', graisse: 700, capitales: true, espace: 0.05 },
  chic: { nom: 'Élégant', famille: 'Bodoni Moda Variable', graisse: 700, espace: 0.01 },
  conte: { nom: 'Conte', famille: 'Fraunces Variable', graisse: 650, espace: -0.005 },
  futur: { nom: 'Futur', famille: 'Michroma', graisse: 400, capitales: true, espace: 0.03 },
  tech: { nom: 'Tech', famille: 'Space Grotesk Variable', graisse: 700, espace: -0.01 },
  rond: { nom: 'Rond', famille: 'Unbounded Variable', graisse: 700, espace: -0.01 },
  manga: { nom: 'Gothique', famille: 'Dela Gothic One', graisse: 400, espace: 0 },
  shonen: { nom: 'Shōnen', famille: 'Reggae One', graisse: 400, espace: 0.01 },
  seinen: { nom: 'Seinen', famille: 'Zen Antique', graisse: 400, espace: 0.03 },
  pop: { nom: 'Pop', famille: 'RocknRoll One', graisse: 400, espace: 0 },
}

/** Un nombre stable tiré du titre : toujours le même pour le même texte. */
export function empreinte(texte: string): number {
  let h = 2166136261
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619)
  return (h ^ (h >>> 13)) >>> 0
}

/** Choisit une écriture qui va avec le genre. */
export function policeDe(t: Pick<Titre, 'type' | 'titre'> & Partial<Pick<Titre, 'genres' | 'dos'>>): Police {
  const choisie = t.dos?.police && POLICES[t.dos.police]
  if (choisie) return choisie
  const e = empreinte(t.titre)
  const a = (...mots: string[]) => t.genres?.some((g) => mots.some((m) => g.toLowerCase().includes(m)))
  const parmi = (...noms: string[]) => POLICES[noms[e % noms.length]]
  if (t.type === 'manga' || t.type === 'anime') {
    if (a('romance', 'drame', 'psycho', 'tranche') && !a('action')) return POLICES.seinen
    if (a('comédie') && !a('drame')) return POLICES.pop
    return parmi('shonen', 'manga')
  }
  if (a('science-fiction', 'cyber', 'space')) return parmi('futur', 'tech', 'affiche')
  if (a('fantas', 'aventure', 'histor', 'rpg', 'péplum')) return parmi('epique', 'affiche', 'conte')
  if (a('policier', 'thriller', 'action', 'guerre', 'horreur', 'crime')) return parmi('impact', 'affiche', 'fin')
  if (a('comédie', 'animation', 'famil')) return parmi('conte', 'rond', 'affiche')
  if (a('drame', 'romance', 'biograph', 'music')) return parmi('chic', 'fin', 'conte')
  return parmi('affiche', 'chic', 'tech', 'epique')
}

/** À attendre avant de dessiner les tranches : sinon les tailles seraient calculées avec une autre écriture. */
export const policesPretes = () =>
  Promise.all(Object.values(POLICES).map((p) => document.fonts.load(`${p.graisse} 20px "${p.famille}"`))).catch(() => [])
