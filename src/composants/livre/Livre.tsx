/**
 * Un livre de l'étagère. Rangé, on ne voit que sa tranche ; quand on le choisit,
 * il sort de l'étagère et pivote à 45° pour montrer sa couverture.
 */
import { Clapperboard, Gamepad2, MonitorPlay, Sparkles } from 'lucide-react'
import { memo, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useAffiche, useLogo, type Logo } from '../../donnees/images'
import { couleursDe, encreSur, luminosite, melanger } from '../couleurs'
import { composer, gabarit, type Visuel } from './composition'

/** La petite marque en bas de la tranche. */
const MARQUE = { film: Clapperboard, serie: MonitorPlay, jeu: Gamepad2, anime: Sparkles, manga: null }

/** Le bandeau en haut des boîtes de jeu, selon la machine. */
function bandeau(plateforme: string | null | undefined): { nom: string; fond: string; encre: string } {
  const p = plateforme ?? ''
  if (/^PS5/i.test(p)) return { nom: 'PS5', fond: 'linear-gradient(#fff, #dfe3e9)', encre: '#16181c' }
  if (/^PS/i.test(p)) return { nom: p, fond: 'linear-gradient(#2f6fd6, #1c4fae)', encre: '#fff' }
  if (/switch 2/i.test(p)) return { nom: 'SWITCH 2', fond: 'linear-gradient(#e8434a, #b81d25)', encre: '#fff' }
  if (/switch/i.test(p)) return { nom: 'SWITCH', fond: 'linear-gradient(#e8434a, #b81d25)', encre: '#fff' }
  if (/xbox/i.test(p)) return { nom: 'XBOX', fond: 'linear-gradient(#3f9b4b, #23702f)', encre: '#fff' }
  return { nom: p && p.length < 8 ? p.toUpperCase() : 'PC', fond: 'linear-gradient(#4a4d55, #26282d)', encre: '#e9ebef' }
}

/** La couleur de base, assez foncée (ou claire) pour que le titre ou le logo se lise bien. */
export function teinteDuDos(t: Visuel, logo: Logo | null): { fond: string; encre: string } {
  let fond = t.dos?.couleur ?? couleursDe(t)[0]
  if (logo) {
    for (let i = 0; i < 8 && logo.clarte > 0.42 && luminosite(fond) > 0.13; i++) fond = melanger(fond, '#0c0d10', 0.22)
    for (let i = 0; i < 8 && logo.clarte <= 0.42 && luminosite(fond) < 0.42; i++) fond = melanger(fond, '#fffaf2', 0.2)
  }
  return { fond, encre: encreSur(fond) }
}

export function variablesDuLivre(t: Visuel, echelle: number, affiche: string | null, logo: Logo | null): CSSProperties {
  const g = gabarit(t, echelle)
  const { fond, encre } = teinteDuDos(t, logo)
  return {
    '--l': `${g.epaisseur}px`, '--h': `${g.hauteur}px`, '--p': `${g.largeur}px`,
    '--fond-dos': fond, '--encre-dos': encre, '--image': affiche ? `url("${affiche}")` : 'none',
  } as CSSProperties
}

export function useHabits(t: Visuel) {
  const affiche = useAffiche(t.affiche)
  const logo = useLogo(t.type !== 'manga' && t.dos?.logo !== false ? (t.logo ?? null) : null)
  return { affiche, logo }
}

/** La tranche imprimée : bord de l'affiche, titre ou vrai logo, reflet. */
export function Dos({ t, echelle, affiche, logo }: { t: Visuel; echelle: number; affiche: string | null; logo: Logo | null }) {
  const g = gabarit(t, echelle)
  if (t.type === 'manga' && t.dos?.fond !== 'uni') {
    return (
      <span className="dos dos-manga">
        <span className="dos-image" />
        {!affiche && <Titre t={t} longueur={g.hauteur - 40 * echelle} epaisseur={Math.min(g.epaisseur, 44 * echelle)} haut={8} bas={24} />}
        <span className="dos-tomes">{Array.from({ length: g.tomes }, (_, i) => <b key={i}>{g.tomes > 1 ? i + 1 : ''}</b>)}</span>
      </span>
    )
  }
  const haut = (t.type === 'jeu' ? 23 : 11) * echelle
  const bas = 29 * echelle
  const longueur = g.hauteur - haut - bas - 8 * echelle
  const b = t.type === 'jeu' ? bandeau(t.plateforme) : null
  const Marque = MARQUE[t.type]
  return (
    <span className={`dos dos-${t.type}`}>
      {t.dos?.fond !== 'uni' && <span className="dos-image" />}
      <span className="dos-teinte" />
      {logo ? <LogoDuDos logo={logo} longueur={longueur} epaisseur={g.epaisseur} haut={haut} bas={bas} /> : <Titre t={t} longueur={longueur} epaisseur={g.epaisseur} haut={haut} bas={bas} />}
      <span className="dos-lumiere" />
      {b && <span className="dos-bandeau" style={{ background: b.fond, color: b.encre }}>{b.nom}</span>}
      <span className="dos-marque">{t.note != null ? <b>{t.note}</b> : Marque && <Marque aria-hidden="true" />}</span>
    </span>
  )
}

function LogoDuDos({ logo, longueur, epaisseur, haut, bas }: { logo: Logo; longueur: number; epaisseur: number; haut: number; bas: number }) {
  const k = Math.min(longueur / logo.l, (epaisseur * 0.82) / logo.h)
  return <span className="dos-logo" style={{ '--haut': `${haut}px`, '--bas': `${bas}px` } as CSSProperties}><img src={logo.src} alt="" style={{ width: logo.l * k, height: logo.h * k }} draggable={false} /></span>
}

function Titre({ t, longueur, epaisseur, haut, bas }: { t: Visuel; longueur: number; epaisseur: number; haut: number; bas: number }) {
  const { police, lignes } = useMemo(() => composer(t, longueur, epaisseur), [t.titre, t.type, t.genres, t.dos, longueur, epaisseur])
  return (
    <span className="dos-titre" style={{ '--haut': `${haut}px`, '--bas': `${bas}px`, fontFamily: `"${police.famille}"`, fontWeight: police.graisse, letterSpacing: `${police.espace}em` } as CSSProperties}>
      {lignes.map((l) => <span key={l.texte} className={l.petite ? 'petite' : ''} style={{ fontSize: `${l.corps.toFixed(1)}px` }}>{l.texte}</span>)}
    </span>
  )
}

/** La couverture ; sans image, on en compose une avec le titre. */
export function Couverture({ t, affiche, grande }: { t: Visuel; affiche: string | null; grande?: string | null }) {
  if (affiche || grande) return <span className="couverture">{affiche && <img src={affiche} alt="" draggable={false} />}{grande && <img className="grande" src={grande} alt="" draggable={false} onError={(e) => { e.currentTarget.style.display = 'none' }} />}</span>
  return <span className="couverture sans-image"><Compose t={t} /></span>
}
function Compose({ t }: { t: Visuel }) {
  const logo = useLogo(t.logo ?? null)
  if (logo) return <span className="couverture-logo"><img src={logo.src} alt="" draggable={false} /></span>
  const { police, lignes } = composer({ ...t, titre: t.titre }, 100, 60)
  return <span className="couverture-titre" style={{ fontFamily: `"${police.famille}"`, fontWeight: police.graisse }}>{lignes.map((l) => <span key={l.texte} className={l.petite ? 'petite' : ''}>{l.texte}</span>)}</span>
}

type Etat = 'range' | 'pret' | 'sorti'
/** Les autres faces ne sont dessinées que quand le livre bouge : une grande bibliothèque reste fluide. */
function useSortie(sorti: boolean): Etat {
  const [etat, setEtat] = useState<Etat>('range')
  useEffect(() => {
    if (sorti) {
      setEtat((e) => (e === 'range' ? 'pret' : 'sorti'))
      let r = requestAnimationFrame(() => { r = requestAnimationFrame(() => setEtat('sorti')) })
      return () => cancelAnimationFrame(r)
    }
    setEtat((e) => (e === 'sorti' ? 'pret' : e))
    const m = setTimeout(() => setEtat('range'), 560)
    return () => clearTimeout(m)
  }, [sorti])
  return etat
}

export const Livre = memo(function Livre({ t, echelle = 1, sorti = false, ouvre = false, face = false }: { t: Visuel; echelle?: number; sorti?: boolean; ouvre?: boolean; face?: boolean }) {
  const { affiche, logo } = useHabits(t)
  const etat = useSortie(sorti && !face)
  return (
    <span className={`livre livre-${t.type} ${etat} ${ouvre ? 'ouvre' : ''} ${face ? 'de-face' : ''}`} style={variablesDuLivre(t, echelle, affiche, logo)}>
      <span className="livre-ombre" />
      <span className="volume">
        {face ? (
          <Couverture t={t} affiche={affiche} />
        ) : (
          <>
            {etat !== 'range' && <><span className="face-haut" /><span className="face-couverture"><Couverture t={t} affiche={affiche} /></span></>}
            <Dos t={t} echelle={echelle} affiche={affiche} logo={logo} />
          </>
        )}
      </span>
    </span>
  )
})
