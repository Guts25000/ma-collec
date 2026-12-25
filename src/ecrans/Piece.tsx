/** L'écran de la pièce en 3D : les boutons et les gestes. La pièce elle-même est dans src/piece/. */
import { ArrowRight, ChevronLeft, ChevronRight, GalleryVerticalEnd, House, X, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useCartes } from '../cartes/album'
import { CarteEnGrand } from '../cartes/CarteEnGrand'
import type { Carte } from '../cartes/cartes'
import { useVitrine } from '../cartes/Vitrine'
import { ICONE_TYPE } from '../composants/icones'
import { useCollection, useEtageres, useMeuble } from '../donnees/collection'
import { useAffiche } from '../donnees/images'
import { annee, meilleurs, NOM_TYPE, nomStatut, TYPES, type Titre, type TypeOeuvre } from '../modele'
import { Piece as Scene, type Contenu, type Lieu, type Vise } from '../piece/scene'
import { contenuDesEtageres } from '../rangement'
import { aller, retour } from '../route'
import '../styles/piece.css'

/** en revenant d'une fiche, on se retrouve devant la même étagère */
let dernierLieu: Lieu = 'entree'
/** l'ordre du tour, de gauche à droite dans la pièce */
const TOUR: Lieu[] = ['entree', 'jeu', 'film', 'vitrine', 'serie', 'anime', 'manga']
const NOM: Record<Lieu, string> = { entree: 'La pièce', vitrine: 'Vitrine', ...Object.fromEntries(TYPES.map((t) => [t, NOM_TYPE[t].plusieurs])) as Record<TypeOeuvre, string> }
const ICONE: Record<Lieu, LucideIcon> = { entree: House, vitrine: GalleryVerticalEnd, ...ICONE_TYPE }
const estBiblio = (l: Lieu): l is TypeOeuvre => l !== 'entree' && l !== 'vitrine'
const cleDe = (v: Vise) => (!v ? '' : v.sorte === 'livre' ? v.t.id : v.sorte === 'carte' ? v.c.cle : v.lieu)

export default function Piece() {
  const contenu = useContenu()
  return <div className="piece">{contenu ? <Dedans contenu={contenu} /> : <Attente />}</div>
}
const Attente = () => <div className="piece-attente" role="status"><i aria-hidden="true" /><p>On allume la cheminée…</p></div>

function useContenu(): Contenu | null {
  const titres = useCollection(), cartes = useCartes(), { cartes: vitrine, cles } = useVitrine()
  const film = useBiblio('film', titres), serie = useBiblio('serie', titres), jeu = useBiblio('jeu', titres), manga = useBiblio('manga', titres), anime = useBiblio('anime', titres)
  const pret = !cles.length || !!cartes, [fige, figer] = useState<Contenu | null>(null)
  // la pièce se construit une fois en entrant ; ce que tu changes ailleurs se verra à la prochaine visite
  useEffect(() => {
    if (!pret || fige) return
    figer({ biblios: [film, serie, jeu, manga, anime], vitrine, premier: meilleurs(titres, null)[0] ?? titres.find((t) => t.affiche) ?? null })
  }, [pret])
  return fige
}
function useBiblio(type: TypeOeuvre, tous: Titre[]) {
  const etageres = useEtageres(type), { matiere, lumiere } = useMeuble(type)
  const titres = useMemo(() => { const c = contenuDesEtageres(etageres, tous.filter((t) => t.type === type)); return etageres.flatMap((e) => c.get(e.id) ?? []) }, [tous, etageres, type])
  return { type, matiere, lumiere, titres }
}

function Dedans({ contenu }: { contenu: Contenu }) {
  const toile = useRef<HTMLCanvasElement>(null), scene = useRef<Scene | null>(null), etiquette = useRef<HTMLDivElement>(null)
  const [pret, setPret] = useState(false), [panne, setPanne] = useState(false)
  const [lieu, setLieu] = useState<Lieu>(dernierLieu), [choisi, setChoisi] = useState<Titre | null>(null), [carte, setCarte] = useState<Carte | null>(null), [survol, setSurvol] = useState('')
  const [aide, setAide] = useState(true)
  const tactile = useMemo(() => matchMedia('(pointer: coarse)').matches, [])

  useEffect(() => {
    try { scene.current = new Scene(toile.current!, contenu, () => setPret(true), () => setPanne(true), dernierLieu) } catch { setPanne(true) }
    return () => { scene.current?.quitter(); scene.current = null }
  }, [contenu])

  function visiter(l: Lieu) {
    dernierLieu = l
    setLieu(l); setChoisi(null); setSurvol(''); setAide(false)
    scene.current?.allerA(l)
  }
  const voisin = (sens: 1 | -1) => visiter(TOUR[(TOUR.indexOf(lieu) + sens + TOUR.length) % TOUR.length])
  function choisir(t: Titre | null) { setChoisi(t); scene.current?.montrer(t && { sorte: 'livre', t }) }
  const ouvrir = (t: Titre) => aller(`#/fiche/${t.id}`)

  function toucher(v: Vise) {
    if (!v) return choisir(null)
    if (v.sorte === 'lieu') return visiter(v.lieu)
    if (v.sorte === 'carte') return setCarte(v.c)
    if (choisi?.id === v.t.id) ouvrir(v.t)
    else choisir(v.t)
  }

  // les gestes : glisser pour regarder, pincer ou la molette pour s'approcher, toucher pour choisir
  const suite = useRef({ toucher, choisi })
  suite.current = { toucher, choisi }
  useEffect(() => {
    const el = toile.current!, doigts = new Map<number, { x: number; y: number }>()
    let depart: { x: number; y: number } | null = null, bouge = false, cle = '', attente = 0
    const ecart = () => { const [a, b] = [...doigts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
    const bas = (e: PointerEvent) => {
      if (e.button) return
      el.setPointerCapture(e.pointerId)
      doigts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (doigts.size === 1) { depart = { x: e.clientX, y: e.clientY }; bouge = false } else bouge = true
    }
    const glisse = (e: PointerEvent) => {
      const s = scene.current, d = doigts.get(e.pointerId)
      if (!s) return
      if (!d) { if (e.pointerType === 'mouse' && !attente) attente = requestAnimationFrame(() => { attente = 0; survoler(e.clientX, e.clientY) }); return }
      const avant = doigts.size === 2 ? ecart() : 0, dx = e.clientX - d.x, dy = e.clientY - d.y
      if (!bouge && depart && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) < (e.pointerType === 'mouse' ? 5 : 10)) return
      if (!bouge) { bouge = true; setSurvol(''); setAide(false) }
      doigts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (doigts.size === 2) s.zoomer(avant / Math.max(1, ecart()))
      else if (doigts.size === 1) s.glisser(dx, dy)
    }
    const haut = (e: PointerEvent) => {
      const etait = doigts.delete(e.pointerId)
      if (etait && !bouge && !doigts.size && e.type === 'pointerup' && scene.current) suite.current.toucher(scene.current.sous(e.clientX, e.clientY))
    }
    const survoler = (x: number, y: number) => {
      const s = scene.current
      if (!s || doigts.size) return
      const v = s.sous(x, y), k = cleDe(v)
      if (etiquette.current) etiquette.current.style.translate = `${x}px ${y}px`
      if (k === cle) return
      cle = k
      el.style.cursor = v ? 'pointer' : 'grab'
      setSurvol(!v ? '' : v.sorte === 'livre' ? v.t.titre : v.sorte === 'carte' ? v.c.nom : NOM[v.lieu])
      const c = suite.current.choisi
      s.montrer(v && v.sorte !== 'lieu' ? v : c && { sorte: 'livre', t: c })
    }
    const sortir = () => { cle = ''; setSurvol('') }
    const roue = (e: WheelEvent) => { e.preventDefault(); scene.current?.zoomer(Math.exp(Math.max(-90, Math.min(90, e.deltaY)) * 0.0016)) }
    el.addEventListener('pointerdown', bas); el.addEventListener('pointermove', glisse); el.addEventListener('pointerup', haut); el.addEventListener('pointercancel', haut); el.addEventListener('pointerleave', sortir)
    el.addEventListener('wheel', roue, { passive: false })
    return () => { cancelAnimationFrame(attente); el.removeEventListener('pointerdown', bas); el.removeEventListener('pointermove', glisse); el.removeEventListener('pointerup', haut); el.removeEventListener('pointercancel', haut); el.removeEventListener('pointerleave', sortir); el.removeEventListener('wheel', roue) }
  }, [])

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open], .menu-voile') || carte) return
      if (e.key === 'ArrowRight') voisin(1)
      else if (e.key === 'ArrowLeft') voisin(-1)
      else if (e.key === 'Escape') { if (choisi) choisir(null); else if (lieu !== 'entree') visiter('entree'); else retour() }
      else return
      e.preventDefault()
    }
    addEventListener('keydown', touche)
    return () => removeEventListener('keydown', touche)
  })

  const total = estBiblio(lieu) ? contenu.biblios.find((b) => b.type === lieu)!.titres.length : 0
  const reste = pret && estBiblio(lieu) ? total - (scene.current?.ranges(lieu) ?? total) : 0
  if (panne) return <div className="piece-attente"><p>Cet appareil n'arrive pas à afficher la 3D.</p><button className="bouton fort" onClick={() => retour()}>Revenir</button></div>
  return (
    <>
      <canvas ref={toile} className={pret ? 'prete' : ''} role="img" aria-label="Ta bibliothèque en 3D. Les boutons du bas t'emmènent devant chaque étagère." />
      {!pret && <Attente />}
      {survol && !tactile && <div ref={etiquette} className="piece-etiquette" aria-hidden="true"><span>{survol}</span></div>}
      <div className="piece-haut">
        <button className="rond verre" onClick={() => (lieu === 'entree' ? retour() : visiter('entree'))} aria-label={lieu === 'entree' ? 'Sortir de la pièce' : 'Voir toute la pièce'}><ChevronLeft aria-hidden="true" /></button>
        {estBiblio(lieu) && <a className="bouton verre" href={`#/biblio/${lieu}`}>{reste > 0 ? `${reste} de plus dans l'appli` : 'Ranger cette étagère'}</a>}
        {lieu === 'vitrine' && <a className="bouton verre" href="#/boosters">{contenu.vitrine.length ? 'Changer les cartes' : 'Choisir des cartes'}</a>}
        <button className="rond verre piece-sortir" onClick={() => { dernierLieu = 'entree'; retour() }} aria-label="Sortir de la pièce"><X aria-hidden="true" /></button>
      </div>
      {pret && (
        <div className="piece-bas">
          {choisi ? <Choisi key={choisi.id} t={choisi} fermer={() => choisir(null)} ouvrir={() => ouvrir(choisi)} />
            : aide && <p className="piece-aide">{tactile ? 'Touche une étagère pour y aller, glisse pour regarder autour.' : 'Clique sur une étagère pour y aller, glisse pour regarder autour.'}</p>}
          {!choisi && estBiblio(lieu) && !total && <p className="piece-aide">Rien ici pour l'instant. <a href="#/ajouter">Ajouter un titre</a></p>}
          <nav className="piece-lieux" aria-label="Se déplacer">
            <button className="rond" onClick={() => voisin(-1)} aria-label="Précédent"><ChevronLeft aria-hidden="true" /></button>
            <div>{TOUR.map((l) => { const Icone = ICONE[l]; return <button key={l} aria-current={l === lieu ? 'true' : undefined} onClick={() => visiter(l)} data-type={estBiblio(l) ? l : undefined}><Icone aria-hidden="true" /><span>{NOM[l]}</span></button> })}</div>
            <button className="rond" onClick={() => voisin(1)} aria-label="Suivant"><ChevronRight aria-hidden="true" /></button>
          </nav>
        </div>
      )}
      {carte && <CarteEnGrand c={carte} fermer={() => setCarte(null)} />}
    </>
  )
}

/** Le livre que tu viens de sortir de l'étagère. */
function Choisi({ t, fermer, ouvrir }: { t: Titre; fermer: () => void; ouvrir: () => void }) {
  const affiche = useAffiche(t.affiche)
  return (
    <div className="piece-choisi">
      {affiche && <img src={affiche} alt="" />}
      <div><b>{t.titre}</b><span>{[annee(t), nomStatut(t.statut, t.type), t.note !== null && `${t.note}/10`].filter(Boolean).join(', ')}</span></div>
      <button className="bouton fort" onClick={ouvrir}>Ouvrir <ArrowRight aria-hidden="true" /></button>
      <button className="rond" onClick={fermer} aria-label="Ranger le livre"><X aria-hidden="true" /></button>
    </div>
  )
}
