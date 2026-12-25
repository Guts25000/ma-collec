/** Les mesures d'un livre et la mise en page de son titre sur la tranche. */
import type { Titre } from '../../modele'
import { empreinte, policeDe, type Police } from './polices'

export type Visuel = Pick<Titre, 'titre' | 'type' | 'affiche' | 'couleurs'> &
  Partial<Pick<Titre, 'genres' | 'saisons' | 'total' | 'logo' | 'dos' | 'plateforme' | 'note' | 'progression' | 'unite'>>

export interface Gabarit { epaisseur: number; hauteur: number; largeur: number; tomes: number }

/** Chaque support a son format, et chaque titre une petite différence : comme sur une vraie étagère. */
export function gabarit(t: Visuel, echelle = 1): Gabarit {
  const e = empreinte(t.titre)
  const jeu = (e % 7) - 3
  let epaisseur = 38, hauteur = 212 + jeu, tomes = 0
  switch (t.type) {
    case 'film': epaisseur = 37 + ((e >> 3) % 6); break
    case 'serie': epaisseur = 43 + Math.min(24, (t.saisons?.length ?? 1) * 3); hauteur += 4; break
    case 'jeu': epaisseur = 42 + ((e >> 3) % 5); hauteur -= 6; break
    case 'anime': epaisseur = 40 + Math.min(16, Math.round((t.total ?? 12) / 6)); hauteur -= 2; break
    case 'manga': {
      // une série de mangas = plusieurs tomes côte à côte, dont les dos forment une image
      const nb = t.unite === 'chapitre' ? 24 : (t.total ?? 12)
      tomes = nb <= 1 ? 1 : Math.min(6, Math.max(2, Math.round(nb / 6)))
      epaisseur = tomes * 15.5
      hauteur -= 24
    }
  }
  return { epaisseur: Math.round(epaisseur * echelle), hauteur: Math.round(hauteur * echelle), largeur: Math.round(hauteur * 0.675 * echelle), tomes }
}

// ——— le titre ———

const crayon = document.createElement('canvas').getContext('2d')!
const mesures = new Map<string, number>()
/** largeur du texte quand les lettres font 1 px */
function largeur(texte: string, p: Police): number {
  const cle = `${p.famille}|${texte}`
  let l = mesures.get(cle)
  if (l === undefined) {
    crayon.font = `${p.graisse} 100px "${p.famille}"`
    l = crayon.measureText(texte).width / 100 + p.espace * texte.length
    mesures.set(cle, l)
  }
  return l
}

export interface Ligne { texte: string; corps: number; petite?: boolean }

/** Cherche la mise en page la plus grande : une ligne, deux lignes, ou titre + sous-titre. */
export function composer(t: Visuel, longueur: number, epaisseur: number): { police: Police; lignes: Ligne[] } {
  const police = policeDe(t)
  const ecrire = (s: string) => (police.capitales ? s.toUpperCase() : s)
  // écrits à la verticale, les guillemets et apostrophes courbes prennent la place d'une lettre entière
  const titre = t.titre.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/\s+[-–—]\s+/g, ' : ').trim()
  const corps = (s: string) => longueur / largeur(ecrire(s), police)

  const deux = titre.match(/^(.{3,}?)\s*:\s*(.{3,})$/)
  if (deux) {
    // « The Legend of Zelda : Breath of the Wild » : le plus court des deux en grand
    const inverse = deux[1].length > deux[2].length * 1.6 && deux[1].length > 14
    const [grand, petit] = inverse ? [deux[2], deux[1]] : [deux[1], deux[2]]
    const g = Math.min(corps(grand), epaisseur * 0.5)
    const lignes: Ligne[] = [{ texte: ecrire(grand), corps: g }, { texte: ecrire(petit), corps: Math.min(corps(petit), epaisseur * 0.23, g * 0.52), petite: true }]
    return { police, lignes: inverse ? lignes.reverse() : lignes }
  }

  const mots = titre.split(' ')
  let mieux = { taille: Math.min(corps(titre), epaisseur * 0.64), lignes: [titre] }
  for (let i = 1; i < mots.length; i++) {
    const essai = [mots.slice(0, i).join(' '), mots.slice(i).join(' ')]
    const taille = Math.min(...essai.map(corps), epaisseur * 0.4)
    if (taille > mieux.taille * 1.08) mieux = { taille, lignes: essai }
  }
  return { police, lignes: mieux.lignes.map((s) => ({ texte: ecrire(s), corps: mieux.taille })) }
}
