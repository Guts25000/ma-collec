/**
 * Le meuble : les étagères d'une bibliothèque, avec leurs livres.
 *  - survol : le livre sort et pivote ; clic : il s'ouvre ;
 *  - glisser (ou appui long au doigt) : on le range où on veut ;
 *  - clic droit (ou appui long sans bouger) : le menu.
 */
import { Ellipsis, Plus } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as Pointeur } from 'react'
import { createPortal } from 'react-dom'
import { changerEtagere, creerEtagere, modifier, poser, useEtageres, useMeuble } from '../donnees/collection'
import { avancer, annee, estAuBout, NOM_TYPE, nomStatut, progressionCourte, type Titre, type TypeOeuvre } from '../modele'
import { contenuDesEtageres, type Etagere } from '../rangement'
import { aller } from '../route'
import { annoncer } from './annonces'
import { casiers, disposer, indexSous, PENTE, type ALivre } from './disposition'
import { gabarit } from './livre/composition'
import { Livre } from './livre/Livre'
import { LUMIERES } from './matieres'
import { menuEtagere, menuObjet, menuTitre } from './menus'
import { DessinObjet, OBJETS, objetParDefaut } from './Objets'

const TAILLES = { S: 0.8, M: 1, L: 1.24 }
/** l'épaisseur des planches verticales entre deux étagères voisines */
const MONTANT = 16

interface Cible { etagere: string; index: number }
interface Geste { id: string; x0: number; y0: number; dx: number; dy: number; pointeur: number; doigt: boolean; actif: boolean; leve: boolean; minuteur?: ReturnType<typeof setTimeout>; vitesse: number; x: number; y: number }

export function Meuble({ type, titres, cherche }: { type: TypeOeuvre; titres: Titre[]; cherche: (t: Titre) => boolean }) {
  const etageres = useEtageres(type)
  const style = useMeuble(type)
  const boiteRef = useRef<HTMLDivElement>(null)
  const [largeur, setLargeur] = useState(0)
  useLayoutEffect(() => {
    const el = boiteRef.current!
    setLargeur(el.clientWidth)
    const o = new ResizeObserver(() => setLargeur(el.clientWidth))
    o.observe(el)
    return () => o.disconnect()
  }, [])

  // seules les rangées proches de l'écran sont dessinées : une énorme collec' reste fluide
  const [fenetre, setFenetre] = useState<[number, number]>([-600, 2400])
  useEffect(() => {
    const el = boiteRef.current!, scene = el.closest('.scene')!
    const mesurer = () => {
      const haut = Math.floor((scene.getBoundingClientRect().top - el.getBoundingClientRect().top) / 300) * 300 - 600
      const bas = haut + scene.clientHeight + 1500
      setFenetre((f) => (f[0] === haut && f[1] === bas ? f : [haut, bas]))
    }
    mesurer()
    scene.addEventListener('scroll', mesurer, { passive: true })
    addEventListener('resize', mesurer)
    return () => { scene.removeEventListener('scroll', mesurer); removeEventListener('resize', mesurer) }
  }, [])
  const proche = (y: number, h: number) => y + h > fenetre[0] && y < fenetre[1]

  const petit = largeur < 600
  const k = TAILLES[style.taille] * (petit ? 0.8 : 1)
  const cote = petit ? 9 : 26
  const niche = Math.round(256 * k)
  const planche = petit ? 40 : 46
  const pas = niche + planche

  const contenu = useMemo(() => contenuDesEtageres(etageres, titres), [etageres, titres])
  // l'étagère des abandonnés ne se montre que si elle sert
  const visibles = useMemo(() => etageres.filter((e) => e.statut !== 'abandonne' || contenu.get(e.id)?.length), [etageres, contenu])

  const [survole, setSurvole] = useState<string | null>(null)
  const [ouvre, setOuvre] = useState<string | null>(null)
  const [glisse, setGlisse] = useState<{ id: string; cible: Cible | null } | null>(null)
  const geste = useRef<Geste | null>(null)
  const clone = useRef<HTMLDivElement>(null)
  const parId = useMemo(() => new Map(titres.map((t) => [t.id, t])), [titres])

  const mesurer = useCallback((t: Titre, e: Etagere): ALivre => {
    const g = gabarit(t, k)
    const face = t.de_face ?? e.face
    return { id: t.id, l: face ? g.largeur : g.epaisseur, h: g.hauteur, face }
  }, [k])

  /** qui partage sa planche avec qui : ne bouge pas pendant qu'on range */
  const places = useMemo(() => {
    const besoins = visibles.map((e) => {
      const livres = (contenu.get(e.id) ?? []).map((t) => mesurer(t, e))
      return Math.max(280, livres.reduce((s, l) => s + l.l + (l.face ? 20 : 2), 0) + cote * 2 + 70)
    })
    return casiers(besoins, largeur, MONTANT, petit ? 1 : largeur > 1500 ? 3 : 2)
  }, [visibles, contenu, mesurer, largeur, cote, petit])

  /** la disposition de chaque étagère, avec un trou là où on s'apprête à poser le livre */
  const plan = useMemo(() => {
    const pris = glisse && parId.get(glisse.id)
    const etages = visibles.map((e, i) => {
      const casier = places[i]
      const utile = casier.l - cote * 2
      const livres = (contenu.get(e.id) ?? []).filter((t) => t.id !== glisse?.id).map((t) => mesurer(t, e))
      const vise = pris && glisse.cible?.etagere === e.id ? { index: glisse.cible.index, livre: mesurer(pris, e) } : null
      const d = disposer(livres, utile, vise)
      return { ...casier, e, livres, d, utile, fixe: vise ? disposer(livres, utile) : d, haut: 0, rangees: 1, niche, pas }
    })
    // les étagères d'une même ligne ont la même hauteur ; une ligne vide se fait toute petite
    let haut = 0
    for (let ligne = 0; ligne <= (etages.at(-1)?.ligne ?? -1); ligne++) {
      const voisines = etages.filter((x) => x.ligne === ligne)
      const rangees = Math.max(...voisines.map((x) => x.d.rangees))
      const vide = voisines.every((x) => !x.d.places.length && !x.d.trou)
      const n = vide ? Math.round(88 * k) : niche
      for (const v of voisines) Object.assign(v, { haut, rangees, niche: n, pas: n + planche })
      haut += rangees * (n + planche)
    }
    return { etages, haut }
  }, [visibles, places, contenu, cote, niche, planche, pas, k, glisse, parId, mesurer])
  const planRef = useRef(plan)
  planRef.current = plan

  // ——— prendre, glisser, poser ———

  const viser = (x: number, y: number): Cible | null => {
    const r = boiteRef.current!.getBoundingClientRect()
    const { etages } = planRef.current
    const ligne = (etages.find((p) => y - r.top < p.haut + p.rangees * p.pas) ?? etages.at(-1))?.ligne
    const etage = etages.findLast((p) => p.ligne === ligne && (p.x === 0 || x - r.left >= p.x - MONTANT / 2))
    if (!etage) return null
    const rang = Math.max(0, Math.min(etage.fixe.rangees - 1, Math.floor((y - r.top - etage.haut) / pas)))
    // le trou s'ouvre sous le livre qu'on tient, pas à côté
    const t = geste.current && parId.get(geste.current.id)
    const demi = t ? mesurer(t, etage.e).l / 2 : 0
    return { etagere: etage.e.id, index: indexSous(etage.fixe.places, x - r.left - etage.x - cote - demi, rang) }
  }

  const suivre = useCallback((g: Geste) => {
    if (clone.current) clone.current.style.transform = `translate3d(${g.x - g.dx}px, ${g.y - g.dy}px, 0) rotate(${Math.max(-9, Math.min(9, g.vitesse * 0.5))}deg)`
  }, [])

  function commencer(g: Geste) {
    g.actif = true
    setSurvole(null)
    setGlisse({ id: g.id, cible: viser(g.x, g.y) })
    document.documentElement.classList.add('en-train-de-ranger')
  }

  function finir() {
    const g = geste.current
    if (g) clearTimeout(g.minuteur)
    geste.current = null
    setGlisse(null)
    document.documentElement.classList.remove('en-train-de-ranger')
  }

  async function lacher(g: Geste) {
    const cible = viser(g.x, g.y)
    const etage = cible && planRef.current.etages.find((p) => p.e.id === cible.etagere)
    const t = parId.get(g.id)
    if (!cible || !etage || !t) return finir()
    // le livre glisse jusqu'à sa place avant d'être posé
    const r = boiteRef.current!.getBoundingClientRect()
    const place = disposer(etage.livres, etage.utile, { index: cible.index, livre: mesurer(t, etage.e) }).trou!
    const x = r.left + etage.x + cote + place.x, y = r.top + etage.haut + place.rang * pas + niche - place.h
    await clone.current?.animate([{ transform: clone.current.style.transform }, { transform: `translate3d(${x}px, ${y}px, 0) rotate(0deg)` }], { duration: 190, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }).finished.catch(() => {})
    const avant = { statut: t.statut, etagere: t.etagere, rang: t.rang, commence_le: t.commence_le, fini_le: t.fini_le }
    await poser(g.id, etage.e, cible.index)
    finir()
    if (etage.e.statut && etage.e.statut !== t.statut) {
      annoncer(`${t.titre} passe dans «\u00a0${etage.e.nom}\u00a0».`, { nom: 'Annuler', faire: () => void modifier(t.id, avant) })
    }
  }

  function appuyer(e: Pointeur, t: Titre) {
    if (e.button !== 0 || geste.current) return
    const r = (e.currentTarget as Element).getBoundingClientRect()
    const g: Geste = { id: t.id, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, pointeur: e.pointerId, doigt: e.pointerType === 'touch', actif: false, leve: false, vitesse: 0 }
    if (g.doigt) {
      g.minuteur = setTimeout(() => { g.leve = true; navigator.vibrate?.(12); setSurvole(t.id) }, 340)
      // une fois le livre en main, la page ne doit plus défiler sous le doigt. On écoute l'élément touché lui-même :
      // il quitte l'étagère pendant le geste, et ses événements ne remontent alors plus jusqu'à la page.
      const touche = e.target as Element
      const retenir = (ev: Event) => { if (g.leve && ev.cancelable) ev.preventDefault() }
      const lacheTout = () => { touche.removeEventListener('touchmove', retenir); touche.removeEventListener('touchend', lacheTout); touche.removeEventListener('touchcancel', lacheTout) }
      touche.addEventListener('touchmove', retenir, { passive: false })
      touche.addEventListener('touchend', lacheTout)
      touche.addEventListener('touchcancel', lacheTout)
    }
    geste.current = g
  }

  useEffect(() => {
    const bouger = (e: PointerEvent) => {
      const g = geste.current
      if (!g || e.pointerId !== g.pointeur) return
      g.vitesse = g.vitesse * 0.8 + (e.clientX - g.x) * 0.2 * 3
      g.x = e.clientX
      g.y = e.clientY
      const ecart = Math.hypot(g.x - g.x0, g.y - g.y0)
      if (!g.actif) {
        if (g.doigt && !g.leve) { if (ecart > 9) { clearTimeout(g.minuteur); geste.current = null } return }
        if (ecart < (g.doigt ? 10 : 6)) return
        commencer(g)
      }
      suivre(g)
      const c = viser(g.x, g.y)
      setGlisse((avant) => (avant?.cible?.etagere === c?.etagere && avant?.cible?.index === c?.index ? avant : { id: g.id, cible: c }))
    }
    const relacher = (e: PointerEvent) => {
      const g = geste.current
      if (!g || e.pointerId !== g.pointeur) return
      clearTimeout(g.minuteur)
      if (g.actif) { bloquerClic(); void lacher(g) }
      else {
        // appui long sans bouger : le menu
        if (g.leve) { bloquerClic(); setSurvole(null); const t = parId.get(g.id); if (t) menuTitre({ clientX: g.x, clientY: g.y }, t, etageres) }
        geste.current = null
      }
    }
    const annuler = (e: PointerEvent) => { if (geste.current?.pointeur === e.pointerId) finir() }
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape' && geste.current?.actif) { e.stopPropagation(); bloquerClic(); finir() } }
    addEventListener('pointermove', bouger)
    addEventListener('pointerup', relacher)
    addEventListener('pointercancel', annuler)
    addEventListener('keydown', touche, true)
    return () => {
      removeEventListener('pointermove', bouger)
      removeEventListener('pointerup', relacher)
      removeEventListener('pointercancel', annuler)
      removeEventListener('keydown', touche, true)
    }
  })

  // près du bord, l'écran défile tout seul
  useEffect(() => {
    if (!glisse) return
    const scene = boiteRef.current!.closest('.scene')!
    let r = 0
    const tourner = () => {
      const g = geste.current
      if (g?.actif) {
        const haut = 90 - g.y, bas = g.y - (innerHeight - 90)
        if (haut > 0) scene.scrollTop -= haut / 7
        else if (bas > 0) scene.scrollTop += bas / 7
      }
      r = requestAnimationFrame(tourner)
    }
    r = requestAnimationFrame(tourner)
    return () => cancelAnimationFrame(r)
  }, [!!glisse])
  useLayoutEffect(() => { if (glisse && geste.current) suivre(geste.current) }, [glisse, suivre])

  function ouvrir(t: Titre) {
    if (ouvre) return
    const calme = matchMedia('(prefers-reduced-motion: reduce)').matches
    const dejaSorti = survole === t.id
    setSurvole(t.id)
    // au doigt, le livre sort d'abord de l'étagère, puis s'ouvre
    setTimeout(() => setOuvre(t.id), calme || dejaSorti ? 0 : 230)
    setTimeout(() => aller(`#/fiche/${t.id}`), calme ? 0 : dejaSorti ? 210 : 460)
  }

  const montre = survole && !glisse ? parId.get(survole) : null
  const pris = glisse && parId.get(glisse.id)

  return (
    <div className={`meuble matiere-${style.matiere} ${petit ? 'petit' : ''}`} style={{ '--lampe': LUMIERES[style.lumiere]?.couleur ?? LUMIERES.chaude.couleur, '--allumee': style.lumiere === 'eteinte' ? 0 : 1, '--cote': `${cote}px` } as CSSProperties}>
      <div className="corniche" aria-hidden="true" />
      <div className="montant gauche" aria-hidden="true" /><div className="montant droite" aria-hidden="true" />
      <div ref={boiteRef} className="etageres" style={{ height: plan.haut }}>
        {largeur > 0 && plan.etages.map(({ e, d, haut, x, l, ligne, rangees, niche, pas }, i) => (
          <section key={e.id} className={`etagere ${glisse?.cible?.etagere === e.id ? 'visee' : ''} ${x > 0 ? 'suivante' : ''}`} aria-label={e.nom} style={{ transform: `translate(${x}px, ${haut}px)`, width: l, height: rangees * pas, '--x': `${-x}px` } as CSSProperties}>
            {Array.from({ length: rangees }, (_, r) => {
              if (!proche(haut + r * pas, pas)) return null
              const info = montre && d.places.find((p) => p.id === montre.id)?.rang === r ? montre : null
              return (
                <div key={r} className="rangee-bois" style={{ top: r * pas, '--fil': `${-(ligne * 137 + r * 211) % 700}px` } as CSSProperties}>
                  <div className="niche" style={{ height: niche }}>{x > 0 && <div className="montant milieu" aria-hidden="true" />}</div>
                  <div className="planche" style={{ height: planche }}>
                    <div className="planche-dessus" />
                    <div className="planche-chant">
                      {r === 0 ? <NomEtagere e={e} nombre={contenu.get(e.id)?.length ?? 0} /> : <span className="nom-suite" aria-hidden="true">{r < d.rangees && `${e.nom}, suite`}</span>}
                      <span className={`plaque ${info ? 'visible' : ''}`} aria-hidden="true">{info && <>{info.titre}<i>{[annee(info), info.note !== null && `${info.note}/10`].filter(Boolean).join('  ')}</i></>}</span>
                      {r === 0 && <button className="planche-menu" aria-label={`Options de l'étagère ${e.nom}`} onClick={(ev) => menuEtagere(ev.currentTarget, e, visibles)}><Ellipsis aria-hidden="true" /></button>}
                    </div>
                  </div>
                </div>
              )
            })}
            <Deco e={e} i={i} montrer={style.objets} k={k} l={l} niche={niche} cote={cote} pris={Math.max(0, ...[...d.places, ...(d.trou ? [d.trou] : [])].filter((p) => p.rang === rangees - 1).map((p) => p.x + p.l))} haut={(rangees - 1) * pas} />
            {!d.places.length && !d.trou && <p className="etagere-vide" style={{ height: niche }}>{e.statut === 'en_cours' ? 'Rien en cours' : `Glisse ${type === 'serie' ? 'des séries' : `des ${NOM_TYPE[type].plusieurs.toLowerCase()}`} ici`}</p>}
            {d.trou && <span className="trou" style={{ width: d.trou.l, height: d.trou.h, transform: `translate(${cote + d.trou.x}px, ${d.trou.rang * pas + niche - d.trou.h}px)` }} />}
            <ul className="livres">
              {d.places.map((p) => {
                if (!proche(haut + p.rang * pas, pas) && survole !== p.id) return null
                const t = parId.get(p.id)!
                const face = t.de_face ?? e.face
                return (
                  <li key={p.id} className={`place ${survole === p.id ? 'survolee' : ''} ${cherche(t) ? '' : 'estompee'} ${t.statut === 'abandonne' ? 'abandonnee' : ''}`}
                    style={{ width: p.l, height: p.h, transform: `translate(${cote + p.x}px, ${p.rang * pas + niche - p.h}px)${p.penche && survole !== p.id ? ` rotate(-${PENTE}deg)` : ''}` }}
                    onPointerEnter={(ev) => { if (ev.pointerType === 'mouse' && !geste.current && !ouvre) setSurvole(p.id) }}
                    onPointerLeave={(ev) => { if (ev.pointerType === 'mouse' && !ouvre) setSurvole((s) => (s === p.id ? null : s)) }}
                    onPointerDown={(ev) => appuyer(ev, t)}
                    onContextMenu={(ev) => { ev.preventDefault(); if (!geste.current?.doigt) menuTitre(ev, t, etageres) }}>
                    <a href={`#/fiche/${t.id}`} draggable={false} aria-label={`${t.titre}, ${NOM_TYPE[t.type].un.toLowerCase()}`}
                      onFocus={(ev) => ev.currentTarget.matches(':focus-visible') && setSurvole(p.id)}
                      onBlur={() => setSurvole((s) => (s === p.id ? null : s))}
                      onClick={(ev) => { if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return; ev.preventDefault(); ouvrir(t) }}>
                      <Livre t={t} echelle={k} sorti={survole === p.id} ouvre={ouvre === p.id} face={face} />
                    </a>
                    {face && t.statut === 'en_cours' && <Avancement t={t} />}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
      <div className="socle"><AjouterEtagere type={type} /></div>
      {pris && createPortal(
        <div ref={clone} className="livre-en-main" aria-hidden="true"><Livre t={pris} echelle={k} sorti={!mesurer(pris, visibles[0]).face} face={mesurer(pris, etageres.find((e) => e.id === glisse.cible?.etagere) ?? visibles[0]).face} /></div>,
        document.body,
      )}
    </div>
  )
}

/** L'objet posé (ou suspendu) à droite, s'il reste assez de place. Un clic dessus pour en changer. */
function Deco({ e, i, montrer, k, l, niche, cote, pris, haut }: { e: Etagere; i: number; montrer: boolean; k: number; l: number; niche: number; cote: number; pris: number; haut: number }) {
  const cle = e.deco ?? objetParDefaut(e.type, i)
  const o = OBJETS[cle]
  if (!montrer || !o || niche < o.h * k + 24) return null
  const place = l - cote - o.l * k - 16 * k
  return (
    <button className={`deco ${o.pendu ? 'pendu' : ''} ${place > cote + pris + 34 ? '' : 'cachee'}`} aria-label={`Objet déco : ${o.nom}`} title={`${o.nom} (clique pour changer)`}
      style={{ width: o.l * k, height: o.h * k, left: place, top: haut + (o.pendu ? 0 : niche - o.h * k) }} onClick={(ev) => menuObjet(ev.currentTarget, e, cle)}>
      <DessinObjet cle={cle} echelle={k} />
    </button>
  )
}

/** après un déplacement, le navigateur envoie quand même un clic : on l'ignore */
function bloquerClic() {
  const stop = (e: Event) => { e.stopPropagation(); e.preventDefault() }
  addEventListener('click', stop, { capture: true, once: true })
  setTimeout(() => removeEventListener('click', stop, true), 60)
}

function Avancement({ t }: { t: Titre }) {
  const p = progressionCourte(t)
  if (!p) return null
  return (
    <div className="avancement" onPointerDown={(e) => e.stopPropagation()}>
      <span>{p}</span>
      {!estAuBout(t) && (
        <button aria-label={`${t.titre} : avancer d'un`} onClick={() => void (async () => {
          const suite = avancer(t)
          await modifier(t.id, suite)
          if (estAuBout({ ...t, ...suite })) annoncer(`${t.titre}\u00a0: c'était le dernier\u00a0!`, { nom: `Ranger dans «\u00a0${nomStatut('fini', t.type, true)}\u00a0»`, faire: () => void modifier(t.id, { statut: 'fini' }) })
        })()}><Plus aria-hidden="true" /></button>
      )}
    </div>
  )
}

function NomEtagere({ e, nombre }: { e: Etagere; nombre: number }) {
  const [edition, setEdition] = useState(false)
  const champ = useRef<HTMLInputElement>(null)
  // le menu « Renommer » passe par ici
  useEffect(() => {
    const ecouter = (ev: Event) => { if ((ev as CustomEvent<string>).detail === e.id) setEdition(true) }
    addEventListener('renommer-etagere', ecouter)
    return () => removeEventListener('renommer-etagere', ecouter)
  }, [e.id])
  useEffect(() => { if (edition) champ.current?.select() }, [edition])

  if (edition)
    return (
      <input ref={champ} className="nom-champ" defaultValue={e.nom} maxLength={40} aria-label="Nom de l'étagère" autoFocus
        onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); if (ev.key === 'Escape') { ev.currentTarget.value = e.nom; ev.currentTarget.blur() } }}
        onBlur={(ev) => { const nom = ev.target.value.trim(); setEdition(false); if (nom && nom !== e.nom) void changerEtagere(e, { nom }) }} />
    )
  return <button className="nom" title="Renommer" onClick={() => setEdition(true)}>{e.nom}<i>{nombre}</i></button>
}

function AjouterEtagere({ type }: { type: TypeOeuvre }) {
  return (
    <button className="ajouter-etagere" onClick={() => void creerEtagere(type, 'Nouvelle étagère').then((id) => requestAnimationFrame(() => requestAnimationFrame(() => dispatchEvent(new CustomEvent('renommer-etagere', { detail: id })))))}>
      <Plus aria-hidden="true" /> Ajouter une étagère
    </button>
  )
}
