/** La rétro de l'année : une petite histoire en plusieurs écrans, avec ce que tu as fini. */
import { ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { couleursDe } from '../composants/couleurs'
import { disposer } from '../composants/disposition'
import { ICONE_TYPE } from '../composants/icones'
import { gabarit } from '../composants/livre/composition'
import { Livre } from '../composants/livre/Livre'
import { teinteFiche } from '../composants/teintes'
import { useCollection } from '../donnees/collection'
import { NOM_TYPE, TYPES, type Titre } from '../modele'
import { retour } from '../route'

const DUREE = 7000

/** L'année à raconter : celle qui se termine, ou celle qui vient de finir quand on est en janvier. */
export function anneeDeRetro(d = new Date()): number | null {
  if (d.getMonth() === 11) return d.getFullYear()
  return d.getMonth() === 0 ? d.getFullYear() - 1 : null
}
export const finisEn = (titres: Titre[], annee: number) =>
  titres.filter((t) => t.statut === 'fini' && t.fini_le && new Date(t.fini_le).getFullYear() === annee).sort((a, b) => (a.fini_le! < b.fini_le! ? -1 : 1))

export function Retro({ annee }: { annee: number }) {
  const collection = useCollection()
  const titres = useMemo(() => finisEn(collection, annee), [collection, annee])
  const pages = useMemo(() => construire(titres, annee), [titres, annee])
  const [i, setI] = useState(0)
  const [pause, setPause] = useState(false)
  const derniere = i >= pages.length - 1
  const presse = useRef(0)

  useEffect(() => {
    if (pause || derniere) return
    const m = setTimeout(() => setI((n) => n + 1), DUREE)
    return () => clearTimeout(m)
  }, [i, pause, derniere])
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') retour('#/')
      if (e.key === 'ArrowRight' || e.key === ' ') setI((n) => Math.min(n + 1, pages.length - 1))
      if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0))
    }
    addEventListener('keydown', touche)
    return () => removeEventListener('keydown', touche)
  }, [pages.length])

  if (!titres.length) return <div className="page"><div className="rien"><p>Rien de fini en {annee}.</p><a className="bouton fort" href="#/">Revenir à l'accueil</a></div></div>
  const page = pages[Math.min(i, pages.length - 1)]

  return (
    <div className={`retro ${pause ? 'en-pause' : ''}`} style={teinteFiche(page.teinte)}
      onPointerDown={(e) => { if ((e.target as Element).closest('button, a')) return; presse.current = Date.now(); setPause(true) }}
      onPointerUp={(e) => {
        if ((e.target as Element).closest('button, a')) return
        setPause(false)
        // un appui court avance ou recule ; un appui long met juste en pause
        if (Date.now() - presse.current < 260) setI((n) => (e.clientX < innerWidth * 0.36 ? Math.max(0, n - 1) : Math.min(n + 1, pages.length - 1)))
      }}
      onPointerCancel={() => setPause(false)}>
      <div className="retro-barres" aria-hidden="true">{pages.map((_, k) => <i key={k} className={k < i ? 'faite' : k === i ? (derniere ? 'faite' : 'en-cours') : ''} style={{ '--duree': `${DUREE}ms` } as CSSProperties} />)}</div>
      <button className="rond verre fermer" onClick={() => retour('#/')} aria-label="Fermer"><X aria-hidden="true" /></button>
      <div className="retro-page" key={i} aria-live="polite">{page.contenu}</div>
      <div className="retro-pied">
        <button className="rond verre" disabled={i === 0} onClick={() => setI(i - 1)} aria-label="Précédent"><ChevronLeft aria-hidden="true" /></button>
        {derniere ? <button className="bouton verre" onClick={() => setI(0)}><RotateCcw aria-hidden="true" /> Revoir</button> : <button className="rond verre" onClick={() => setI(i + 1)} aria-label="Suivant"><ChevronRight aria-hidden="true" /></button>}
      </div>
    </div>
  )
}

/** 0 = gris, 1 = couleur franche */
function vivacite(t: Titre): number {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(couleursDe(t)[0].slice(i, i + 2), 16))
  return (Math.max(r, v, b) - Math.min(r, v, b)) / 255
}

function construire(titres: Titre[], annee: number): { teinte: Titre; contenu: ReactNode }[] {
  if (!titres.length) return []
  const somme = (f: (t: Titre) => number) => titres.reduce((s, t) => s + f(t), 0)
  const pluriel = (n: number) => (n > 1 ? 's' : '')
  const notes = titres.filter((t) => t.note !== null).sort((a, b) => b.note! - a.note! || b.fini_le!.localeCompare(a.fini_le!))
  // les affiches les plus colorées d'abord : elles font de plus beaux fonds
  const teintes = [...titres].sort((a, b) => vivacite(b) - vivacite(a))
  const teinte = (n: number) => teintes[n % teintes.length]
  const pages: { teinte: Titre; contenu: ReactNode }[] = []

  pages.push({
    teinte: teinte(0),
    contenu: (
      <>
        <p className="retro-petit">Ton année</p>
        <p className="retro-geant">{annee}</p>
        <Rayon titres={titres} />
        <p className="retro-phrase">T'as fini <b>{titres.length} titre{pluriel(titres.length)}</b>. On rembobine&nbsp;?</p>
      </>
    ),
  })

  const temps = [
    { n: somme((t) => (t.type === 'jeu' ? (t.progression ?? 0) : 0)), mot: 'heures de jeu', type: 'jeu' as const },
    { n: Math.round(somme((t) => (t.type === 'film' ? (t.duree ?? 0) : 0)) / 60), mot: 'heures de films', type: 'film' as const },
    { n: somme((t) => (t.type === 'serie' ? (t.saisons?.reduce((a, b) => a + b, 0) ?? 0) : t.type === 'anime' ? (t.total ?? 0) : 0)), mot: 'épisodes', type: 'serie' as const },
    { n: somme((t) => (t.type === 'manga' && t.unite !== 'chapitre' ? (t.total ?? t.progression ?? 0) : 0)), mot: 'tomes', type: 'manga' as const },
  ].filter((x) => x.n > 0)
  if (temps.length)
    pages.push({
      teinte: teinte(1),
      contenu: (
        <>
          <p className="retro-phrase">T'as pas chômé.</p>
          <ul className="retro-chiffres">{temps.map((x, k) => { const Icone = ICONE_TYPE[x.type]; return <li key={x.mot} style={{ '--k': k } as CSSProperties}><Icone aria-hidden="true" /><b><Compte jusqua={x.n} /></b><span>{x.mot}</span></li> })}</ul>
        </>
      ),
    })

  const parMois = Array.from({ length: 12 }, (_, m) => titres.filter((t) => new Date(t.fini_le!).getMonth() === m).length)
  const max = Math.max(...parMois), m = parMois.indexOf(max)
  const nomMois = (k: number) => new Date(annee, k, 1).toLocaleDateString('fr-FR', { month: 'long' })
  if (max > 1)
    pages.push({
      teinte: teinte(2),
      contenu: (
        <>
          <p className="retro-petit">Ton mois le plus chargé</p>
          <p className="retro-grand">{nomMois(m).replace(/^./, (c) => c.toUpperCase())}</p>
          <div className="retro-mois" aria-hidden="true">{parMois.map((n, k) => <span key={k} className={k === m ? 'max' : ''} style={{ '--k': k } as CSSProperties}><i style={{ height: `${(n / max) * 100}%` }} /><small>{nomMois(k)[0].toUpperCase()}</small></span>)}</div>
          <p className="retro-phrase"><b>{max} titres</b> finis en un mois.</p>
        </>
      ),
    })

  const genres = [...titres.flatMap((t) => t.genres).reduce((c, g) => c.set(g, (c.get(g) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, 5)
  if (genres.length > 2)
    pages.push({
      teinte: teinte(3),
      contenu: (
        <>
          <p className="retro-petit">Ce que t'aimes, c'est</p>
          <ol className="retro-genres">{genres.map(([g, n], k) => <li key={g} style={{ '--k': k, '--part': n / genres[0][1] } as CSSProperties}><b>{g}</b><span>{n}</span></li>)}</ol>
        </>
      ),
    })

  if (notes.length > 2)
    pages.push({
      teinte: notes[0],
      contenu: (
        <>
          <p className="retro-petit">Ton podium</p>
          <ol className="retro-podium">{[1, 0, 2].map((k) => <li key={k} className={`place-${k + 1}`}><span className="retro-livre"><Livre t={notes[k]} face echelle={k === 0 ? 1.12 : 0.92} /></span><span className="retro-marche"><b>{k + 1}</b></span><span className="retro-nom">{notes[k].titre}<i>{notes[k].note}/10</i></span></li>)}</ol>
        </>
      ),
    })

  const types = TYPES.map((type) => ({ type, n: titres.filter((t) => t.type === type).length })).filter((x) => x.n)
  pages.push({
    teinte: teinte(4),
    contenu: (
      <>
        <p className="retro-phrase"><b>{annee}</b> tient sur une étagère.</p>
        <Rayon titres={titres} />
        <p className="retro-petit">{types.map(({ type, n }) => `${n} ${(n > 1 ? NOM_TYPE[type].plusieurs : NOM_TYPE[type].un).toLowerCase()}`).join(', ')}.</p>
      </>
    ),
  })
  return pages
}

/** Un nombre qui monte. */
function Compte({ jusqua }: { jusqua: number }) {
  const [n, setN] = useState(matchMedia('(prefers-reduced-motion: reduce)').matches ? jusqua : 0)
  useEffect(() => {
    if (n === jusqua) return
    const debut = performance.now()
    let r = requestAnimationFrame(function monter(t) {
      const p = Math.min(1, (t - debut) / 1500)
      setN(Math.round(jusqua * (1 - (1 - p) ** 4)))
      if (p < 1) r = requestAnimationFrame(monter)
    })
    return () => cancelAnimationFrame(r)
  }, [jusqua])
  return <>{n.toLocaleString('fr-FR')}</>
}

/** Les livres de l'année tombent un par un sur l'étagère. */
function Rayon({ titres }: { titres: Titre[] }) {
  const cadre = useRef<HTMLDivElement>(null)
  const [largeur, setLargeur] = useState(0)
  useEffect(() => { setLargeur(cadre.current!.clientWidth) }, [])
  const { places, echelle, hauteur } = useMemo(() => {
    const utile = largeur - 28
    const total = titres.reduce((s, t) => s + gabarit(t).epaisseur + 2, 0)
    // une planche si ça tient, sinon deux ou trois
    const rangs = Math.min(3, Math.max(1, Math.ceil((total * 0.62) / Math.max(1, utile))))
    const ranger = (k: number) => disposer(titres.map((t) => { const g = gabarit(t, k); return { id: t.id, l: g.epaisseur, h: g.hauteur, face: false } }), utile)
    let echelle = Math.min(0.86, (utile * rangs) / total)
    // un livre ne se coupe pas en deux : on réduit un peu jusqu'à ce que tout tienne
    while (echelle > 0.26 && ranger(echelle).rangees > rangs) echelle *= 0.97
    return { places: ranger(echelle), echelle, hauteur: Math.round(236 * echelle) }
  }, [largeur, titres])
  const [c1] = couleursDe(titres[0])
  return (
    <div ref={cadre} className="retro-rayon meuble matiere-noyer" style={{ '--lampe': '255 212 156', '--allumee': 1, '--fil': '-90px', '--cote': '10px', '--c1': c1 } as CSSProperties}>
      <div className="corniche" />
      {largeur > 0 && Array.from({ length: places.rangees }, (_, r) => (
        <div key={r} className="retro-planche" style={{ '--fil': `${-90 - r * 170}px` } as CSSProperties}>
          <div className="niche" style={{ height: hauteur }}>
            {places.places.filter((p) => p.rang === r).map((p) => { const k = titres.findIndex((t) => t.id === p.id); return <span key={p.id} className="mini-place retro-chute" style={{ left: 14 + p.x, width: p.l, height: p.h, '--k': k } as CSSProperties}><Livre t={titres[k]} echelle={echelle} /></span> })}
          </div>
          <div className="planche" style={{ height: 24 }}><div className="planche-dessus" /><div className="planche-chant" /></div>
        </div>
      ))}
    </div>
  )
}
