/** Les objets de l'étagère : l'affiche, la tranche, et le boîtier en 3D de la fiche. */
import { useState, type CSSProperties } from 'react'
import { cote, NOM_TYPE, type Titre } from '../modele'
import { couleursDe, empreinte, encreSur, luminosite, melanger } from './couleurs'

type Visuel = Pick<Titre, 'titre' | 'type' | 'affiche' | 'couleurs'>

/** L'affiche. S'il n'y en a pas (ou plus d'Internet), on en compose une avec le titre. */
export function Affiche({ t, grande }: { t: Visuel; grande?: boolean }) {
  const [cassee, setCassee] = useState<string | null>(null)
  if (t.affiche && cassee !== t.affiche) {
    return <img className="affiche" src={t.affiche} alt="" loading={grande ? 'eager' : 'lazy'} decoding="async" draggable={false} onError={() => setCassee(t.affiche)} />
  }
  const [un, deux] = couleursDe(t)
  return (
    <span className={`affiche affiche-composee lettres-${t.type}`} style={{ '--un': un, '--deux': deux, '--encre-sur': encreSur(un) } as CSSProperties}>
      <span>{t.titre}</span>
    </span>
  )
}

/** Un film n'a pas la même épaisseur qu'un coffret de série : chaque type a son gabarit. */
const GABARIT: Record<Titre['type'], { l: number; h: number }> = {
  film: { l: 30, h: 190 },
  serie: { l: 44, h: 196 },
  jeu: { l: 34, h: 182 },
  manga: { l: 36, h: 162 },
  anime: { l: 38, h: 186 },
}

function dessin(t: Visuel) {
  const e = empreinte(t.titre)
  const g = GABARIT[t.type]
  return { e, l: g.l + (e % 7) - 2, h: g.h + ((e >> 4) % 9) - 4, motif: (e >> 8) % 4 }
}

/** largeur moyenne d'une lettre, par rapport à sa hauteur, pour chaque style de lettres */
const LARGEUR_LETTRE: Record<Titre['type'], number> = { film: 0.78, serie: 0.56, jeu: 0.7, manga: 0.76, anime: 0.76 }

/** Coupe un titre long en deux lignes les plus égales possible. */
export function deuxLignes(titre: string): [string, string] | null {
  const mots = titre.split(' ')
  let meilleur: [string, string] | null = null
  for (let i = 1; i < mots.length; i++) {
    const essai: [string, string] = [mots.slice(0, i).join(' '), mots.slice(i).join(' ')]
    if (!meilleur || Math.max(...essai.map((l) => l.length)) < Math.max(...meilleur.map((l) => l.length))) meilleur = essai
  }
  return meilleur
}

/** Une ou deux lignes ? On garde ce qui permet d'écrire le plus gros sans dépasser. */
function lettrage(t: Visuel, note: boolean): { lignes: string[]; taille: number } {
  // écrits à la verticale, les guillemets et apostrophes courbes prennent la place d'une lettre entière
  const titre = t.titre.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...')
  const { l, h, motif } = dessin(t)
  const place = h - 60 - (motif === 2 ? l * 1.15 : (motif === 3 ? 12 : 0) + (note ? 25 : 0))
  const taille = (lignes: string[]) =>
    Math.min((l - 7) / lignes.length / 1.05, place / (Math.max(...lignes.map((x) => x.length)) * LARGEUR_LETTRE[t.type]), 18)
  const une = [titre]
  const deux = deuxLignes(titre)
  const lignes = deux && taille(deux) > taille(une) ? deux : une
  return { lignes, taille: Math.max(7, taille(lignes)) }
}

/** Le dos imprimé : titre à la verticale et étiquette de médiathèque en bas. */
export function Dos({ t, note = false }: { t: Visuel; note?: boolean }) {
  const { motif } = dessin(t)
  const { lignes, taille } = lettrage(t, note)
  return (
    <span className={`dos dos-${motif} lettres-${t.type}`} style={{ '--taille': `${taille.toFixed(1)}px` } as CSSProperties} aria-hidden="true">
      {motif === 2 && t.affiche && <span className="dos-image" style={{ backgroundImage: `url("${t.affiche}")` }} />}
      <span className="dos-titre">{lignes.map((x) => <span key={x}>{x}</span>)}</span>
      <span className="dos-cote" data-type={t.type}>
        <b>{NOM_TYPE[t.type].cote}</b>
        {cote(t.titre)}
      </span>
    </span>
  )
}

export function styleDos(t: Visuel): CSSProperties {
  const [un, deux] = couleursDe(t)
  const d = dessin(t)
  return {
    '--un': un,
    '--deux': deux,
    '--encre-sur': encreSur(un),
    '--l': `${d.l}px`,
    '--h': d.h,
  } as CSSProperties
}

/** Une tranche rangée sur l'étagère. Au survol, on la tire et l'affiche apparaît. */
export function Tranche({ t, note }: { t: Titre; note?: boolean }) {
  const montrerNote = !!note && t.note !== null
  return (
    <a className={`tranche ${montrerNote ? 'notee' : ''}`} href={`#/fiche/${t.id}`} style={styleDos(t)} aria-label={`${t.titre}, ${NOM_TYPE[t.type].un.toLowerCase()}`}>
      <span className="tranche-dos">
        <Dos t={t} note={montrerNote} />
        {montrerNote && <span className="gommette-note" aria-hidden="true">{t.note}</span>}
      </span>
      <span className="tranche-face" aria-hidden="true"><Affiche t={t} /></span>
    </a>
  )
}

/** Le boîtier en 3D : il arrive par la tranche, puis se tourne vers toi. */
export function Boitier({ t }: { t: Visuel }) {
  return (
    <div className="boitier" style={styleDos(t)} aria-hidden="true">
      <div className="boitier-volume">
        <div className="boitier-face"><Affiche t={t} grande /></div>
        <div className="boitier-dos"><Dos t={t} /></div>
      </div>
    </div>
  )
}

/** Les couleurs du décor de la fiche, tirées de l'affiche. */
export function decor(t: Visuel): CSSProperties {
  const [un] = couleursDe(t)
  // on fonce les couleurs trop claires pour que le titre blanc reste lisible
  const l = luminosite(un)
  const fond = l > 0.16 ? melanger(un, '#06181d', Math.min(0.72, 0.3 + l * 0.7)) : un
  return { '--decor': fond, '--decor-2': melanger(fond, '#06181d', 0.45) } as CSSProperties
}
