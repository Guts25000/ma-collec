/** L'ouverture d'un booster : on déchire l'emballage, les cartes sortent, on les retourne une par une. */
import { ChevronsRight, Library, Volume2, VolumeX, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as Pointeur } from 'react'
import { useReglage } from '../donnees/collection'
import { aller, routeActuelle } from '../route'
import { ouverture, ouvrirBooster, useBoosters, useOuverture, type Tirage } from './album'
import { Carte, CartePenchee, preparerImage, Recto, Verso } from './Carte'
import { CarteEnGrand } from './CarteEnGrand'
import { NOM_GENRE, RARETES, type Carte as Donnees } from './cartes'
import { Etincelles } from './etincelles'
import { Paquet, robeDe } from './Paquet'
import { basculerSons, reveillerSons, sonCharge, sonCrisse, sonDechire, sonGlisse, sonRarete, sonRetourne } from './sons'

const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const dodo = (ms: number) => new Promise<void>((suite) => setTimeout(suite, ms))

/** Lance l'ouverture depuis n'importe quel bouton. */
export async function lancerBooster(dore = false) {
  reveillerSons()
  const t = await ouvrirBooster(dore)
  if (!t) return
  for (const { carte } of t.cartes) void preparerImage(carte)
  ouverture.changer(t)
}

/** Montre une carte fabriquée ou la récompense d'un set. */
export function montrerTirage(t: Tirage | null) {
  if (!t) return
  reveillerSons()
  for (const { carte } of t.cartes) void preparerImage(carte)
  ouverture.changer(t)
}

export function Ouverture() {
  const t = useOuverture()
  return t && <Scene key={t.cartes.map((c) => c.carte.cle + c.n).join()} t={t} />
}

type Phase = 'paquet' | 'cartes' | 'bilan'

function Scene({ t }: { t: Tirage }) {
  const [phase, setPhase] = useState<Phase>(t.sansPaquet ? 'cartes' : 'paquet')
  const boite = useRef<HTMLDialogElement>(null)
  const toile = useRef<HTMLCanvasElement>(null)
  const moteur = useRef<Etincelles | null>(null)
  const sons = useReglage('sons') !== '0'
  const { n: prets, ouverts } = useBoosters()

  useLayoutEffect(() => {
    boite.current?.showModal()
    const m = new Etincelles(toile.current!)
    moteur.current = m
    const ajuster = () => m.ajuster()
    addEventListener('resize', ajuster)
    return () => { m.arreter(); removeEventListener('resize', ajuster) }
  }, [])

  const fermer = () => ouverture.changer(null)
  const jeter: Etincelles['jeter'] = useCallback((...a) => moteur.current?.jeter(...a), [])

  return (
    <dialog ref={boite} className={`ouverture phase-${phase}`} aria-label={t.sansPaquet ? 'Ta nouvelle carte' : "Ouverture d'un booster"} style={{ ...robeDe(ouverts - 1, t.dore), '--lueur': RARETES[t.meilleure].couleur } as CSSProperties}
      // Échap ne jette rien : les cartes sont déjà à toi, on passe juste au bilan
      onCancel={(e) => { e.preventDefault(); if (phase === 'bilan') fermer(); else setPhase('bilan') }}>
      <span className="ouverture-halo" aria-hidden="true" />
      {phase === 'paquet' && <ADechirer t={t} robe={ouverts - 1} jeter={jeter} suite={() => setPhase('cartes')} />}
      {phase === 'cartes' && <UneParUne t={t} jeter={jeter} suite={() => setPhase('bilan')} />}
      {phase === 'bilan' && <Bilan t={t} prets={prets} fermer={fermer} />}
      <canvas ref={toile} aria-hidden="true" />
      <span className="ouverture-boutons">
        <button className="rond verre" aria-label={sons ? 'Couper le son' : 'Remettre le son'} title={sons ? 'Couper le son' : 'Remettre le son'} onClick={() => { basculerSons(); reveillerSons() }}>{sons ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}</button>
        {phase === 'bilan' ? <button className="rond verre" aria-label="Fermer" onClick={fermer}><X aria-hidden="true" /></button>
          : <button className="bouton verre" onClick={() => setPhase('bilan')}><ChevronsRight aria-hidden="true" /> Passer</button>}
      </span>
    </dialog>
  )
}

type Jeter = Etincelles['jeter']

/** L'emballage : on tire sur le haut, de gauche à droite (ou l'inverse), et la lumière sort par la fente. */
function ADechirer({ t, robe, jeter, suite }: { t: Tirage; robe: number; jeter: Jeter; suite: () => void }) {
  const el = useRef<HTMLDivElement>(null)
  const geste = useRef<{ x0: number; sens: 1 | -1 | 0; p: number } | null>(null)
  const [ouvert, setOuvert] = useState(false)
  const fini = useRef(false)
  const couleurs = [RARETES[t.meilleure].couleur, '#fff', 'white']

  const avancer = (p: number, sens: 1 | -1) => {
    const s = el.current!.style
    s.setProperty('--p', String(p))
    s.setProperty('--sens', String(sens))
    el.current!.dataset.sens = sens > 0 ? 'droite' : 'gauche'
  }
  const eclat = (p: number, sens: 1 | -1) => {
    const r = el.current!.querySelector('.dechire-bas')!.getBoundingClientRect()
    jeter(sens > 0 ? r.left + r.width * p : r.right - r.width * p, r.top + r.height * 0.115, 4, couleurs, { force: 260, ouverture: 2.4, duree: 0.7, taille: 2.2 })
  }

  async function terminer(p0: number, sens: 1 | -1) {
    if (fini.current) return
    fini.current = true
    const duree = calme() ? 1 : 420 * (1 - p0) + 60
    await new Promise<void>((ok) => {
      const t0 = performance.now()
      let crisse = 0
      const pas = (t: number) => {
        const k = Math.min(1, (t - t0) / duree), p = p0 + (1 - p0) * k
        avancer(p, sens)
        if (p - crisse > 0.09) { crisse = p; sonCrisse(); eclat(p, sens) }
        if (k < 1) requestAnimationFrame(pas); else ok()
      }
      requestAnimationFrame(pas)
    })
    setOuvert(true)
    sonDechire()
    navigator.vibrate?.(20)
    const r = el.current!.getBoundingClientRect()
    jeter(r.left + r.width / 2, r.top + r.height * 0.12, 90, couleurs, { force: 760, ouverture: 2.6, duree: 1.3 })
    await dodo(calme() ? 0 : 760)
    suite()
  }

  const bouger = (e: Pointeur) => {
    const g = geste.current
    if (!g || fini.current) return
    const dx = e.clientX - g.x0
    if (!g.sens) { if (Math.abs(dx) < 6) return; g.sens = dx > 0 ? 1 : -1 }
    const p = Math.min(1, Math.max(g.p, (dx * g.sens) / (el.current!.clientWidth * 0.92)))
    if (p - g.p > 0.045) { sonCrisse(); eclat(p, g.sens); g.p = p } else g.p = Math.max(g.p, p)
    avancer(g.p, g.sens)
    if (g.p > 0.78) { const s = g.sens; geste.current = null; void terminer(g.p, s) }
  }
  const lacher = () => {
    const g = geste.current
    geste.current = null
    // un simple clic : il se déchire tout seul ; un geste commencé reste où il en est, on peut reprendre
    if (g && !fini.current && (!g.sens || g.p > 0.35)) void terminer(g.p, g.sens || 1)
    else if (g && !fini.current) avancer(0, g.sens || 1)
  }

  return (
    <div className="etape-paquet">
      <div ref={el} className={`a-dechirer ${ouvert ? 'ouvert' : ''}`} role="button" tabIndex={0} aria-label="Déchirer le booster" data-sens="droite"
        onPointerDown={(e) => { reveillerSons(); e.currentTarget.setPointerCapture(e.pointerId); geste.current = { x0: e.clientX, sens: 0, p: 0 } }} onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={lacher}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveillerSons(); void terminer(0, 1) } }}>
        <CartePenchee force={9}>
          <span className="dechire-bas"><Paquet n={robe} dore={t.dore} /></span>
          <span className="dechire-reste"><Paquet n={robe} dore={t.dore} /></span>
          <span className="dechire-lambeau"><Paquet n={robe} dore={t.dore} /></span>
          <span className="dechire-lumiere" />
        </CartePenchee>
      </div>
      <p className="ouverture-aide">Déchire le haut du paquet</p>
    </div>
  )
}

/** Les cartes, face cachée : on retourne, on admire, on passe à la suivante. */
function UneParUne({ t, jeter, suite }: { t: Tirage; jeter: Jeter; suite: () => void }) {
  const [i, setI] = useState(0)
  const [etat, setEtat] = useState<'dos' | 'charge' | 'face' | 'part'>('dos')
  const occupe = useRef(true)
  const vivant = useRef(true)
  const carte = useRef<HTMLButtonElement>(null)
  const { carte: c, nouvelle, n } = t.cartes[i]
  const { couleur } = RARETES[c.rarete]
  useEffect(() => { vivant.current = true; const m = setTimeout(() => { occupe.current = false }, 420); carte.current?.focus({ preventScroll: true }); return () => { vivant.current = false; clearTimeout(m) } }, [])

  async function toucher() {
    if (occupe.current) return
    occupe.current = true
    if (etat === 'dos') {
      if (c.rarete >= 4 && !calme()) {
        // une grosse carte se fait attendre
        const attente = c.rarete === 4 ? 520 : c.rarete === 5 ? 1050 : c.rarete === 6 ? 1500 : 1900
        setEtat('charge')
        sonCharge(attente / 1000)
        await dodo(attente)
        if (!vivant.current) return
      }
      setEtat('face')
      sonRetourne()
      await dodo(calme() ? 0 : 210)
      if (!vivant.current) return
      sonRarete(c.rarete)
      if (c.rarete >= 3) {
        const r = carte.current!.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
        const teintes = c.rarete >= 6 ? ['#ff4f7b', '#ffbf3c', '#7dffb0', '#6bc7ff', '#c58bff', '#fff'] : [couleur, '#fff', couleur]
        jeter(x, y, [0, 0, 0, 26, 70, 190, 340, 420][c.rarete], teintes, { force: [0, 0, 0, 420, 640, 950, 1200, 1300][c.rarete], duree: 0.8 + c.rarete * 0.18, taille: 2.6 + c.rarete * 0.3, poids: 180 })
        if (c.rarete >= 5) navigator.vibrate?.([30, 40, 60])
      }
      await dodo(c.rarete >= 5 ? 700 : 200)
    } else {
      setEtat('part')
      sonGlisse()
      await dodo(calme() ? 0 : 230)
      if (!vivant.current) return
      if (i === t.cartes.length - 1) return suite()
      setI(i + 1)
      setEtat('dos')
      await dodo(120)
    }
    occupe.current = false
  }

  const montree = etat === 'face' || etat === 'part'
  return (
    <div className={`etape-cartes ${etat} rarete-${c.rarete}`} style={{ '--r': couleur } as CSSProperties} onClick={(e) => { if (e.target === e.currentTarget) void toucher() }}>
      {c.rarete >= 4 && etat !== 'dos' && <span className="rayons" aria-hidden="true" />}
      {c.rarete >= 5 && etat === 'face' && <span className="eclair" aria-hidden="true" />}
      <div className="pile">
        {t.cartes.slice(i + 1).map((x, k) => <span key={x.carte.cle} className="pile-dessous carte-objet" style={{ '--k': k + 1 } as CSSProperties}><Verso /></span>).reverse()}
        <button key={i} ref={carte} className={`a-retourner ${montree ? 'retournee' : ''} ${etat}`} onClick={() => void toucher()} onKeyDown={(e) => { if (e.key === 'ArrowRight') void toucher() }} aria-label={montree ? `${c.nom}, ${RARETES[c.rarete].nom.toLowerCase()}. Suivante` : `Retourner la carte ${i + 1} sur ${t.cartes.length}`} autoFocus>
          <CartePenchee force={montree ? 15 : 8}>
            <span className="deux-faces carte-objet">
              <Verso />
              <Recto c={c} vivante />
            </span>
          </CartePenchee>
        </button>
      </div>
      <div className="etape-legende" aria-live="polite">
        {montree ? (
          <><b style={{ color: couleur }}>{RARETES[c.rarete].nom}</b><span>{c.rarete === 7 ? 'Set complet' : NOM_GENRE[c.genre].un}{nouvelle ? <em>Nouvelle</em> : <span className="doublon">Tu l'as {n} fois, +{RARETES[c.rarete].eclats} éclat{RARETES[c.rarete].eclats > 1 ? 's' : ''}</span>}</span></>
        ) : <span className="ouverture-aide">{i === 0 ? 'Touche la carte pour la retourner' : `Carte ${i + 1} sur ${t.cartes.length}`}</span>}
      </div>
      <ol className="etape-points" aria-hidden="true">{t.cartes.map((x, k) => <li key={x.carte.cle} className={k < i || (k === i && montree) ? 'vue' : ''} style={{ '--r': RARETES[x.carte.rarete].couleur } as CSSProperties} />)}</ol>
    </div>
  )
}

function Bilan({ t, prets, fermer }: { t: Tirage; prets: number; fermer: () => void }) {
  const [zoom, setZoom] = useState<Donnees | null>(null)
  const gagnes = t.cartes.reduce((s, x) => s + (x.nouvelle ? 0 : RARETES[x.carte.rarete].eclats), 0)
  const nouvelles = t.cartes.filter((x) => x.nouvelle).length
  return (
    <div className="etape-bilan">
      <h2>{t.sansPaquet ? (t.meilleure === 7 ? `Set ${t.cartes[0].carte.nom} terminé\u00a0!` : 'Elle est à toi') : nouvelles === 6 ? 'Que des nouvelles !' : nouvelles ? `${nouvelles} nouvelle${nouvelles > 1 ? 's' : ''} carte${nouvelles > 1 ? 's' : ''}` : 'Que des doublons, ça arrive'}</h2>
      <ul>
        {[...t.cartes].reverse().map(({ carte, nouvelle, n }, i) => (
          <li key={carte.cle} style={{ '--i': i, '--r': RARETES[carte.rarete].couleur } as CSSProperties}>
            <button onClick={() => setZoom(carte)} aria-label={`Voir ${carte.nom}`}><CartePenchee force={11}><Carte c={carte} /></CartePenchee></button>
            <span className="bilan-legende">{nouvelle ? <em>Nouvelle</em> : <span>×{n}, +{RARETES[carte.rarete].eclats}</span>}</span>
          </li>
        ))}
      </ul>
      {gagnes > 0 && <p className="doux">Tes doublons te rapportent {gagnes} éclat{gagnes > 1 ? 's' : ''}.</p>}
      <div className="boutons">
        {prets > 0 && !t.sansPaquet && <button className="bouton fort grand" autoFocus onClick={() => void lancerBooster()}>Ouvrir le suivant <i className="chiffres">{prets}</i></button>}
        <button className="bouton grand" autoFocus={!prets} onClick={() => { fermer(); if (routeActuelle().ecran !== 'boosters') aller('#/boosters') }}><Library aria-hidden="true" /> {t.sansPaquet ? 'Parfait' : routeActuelle().ecran === 'boosters' ? 'Ranger dans l’album' : 'Voir l’album'}</button>
      </div>
      {zoom && <CarteEnGrand c={zoom} fermer={() => setZoom(null)} />}
    </div>
  )
}
