/** L'ouverture d'un booster : on déchire l'emballage, les cartes sortent, on les retourne une par une. */
import { ChevronsRight, FastForward, Library, Star, Volume2, VolumeX, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as Pointeur } from 'react'
import { useProfil, useReglage } from '../donnees/collection'
import { aller, routeActuelle } from '../route'
import type { Theme } from './themes'
import { ouverture, ouvrirBooster, ouvrirTheme, useBoosters, useOuverture, type Tirage } from './album'
import { Carte, CartePenchee, preparerImage, Recto, Verso } from './Carte'
import { CarteEnGrand } from './CarteEnGrand'
import { NIVEAUX, NOM_GENRE, RARETES, type Carte as Donnees } from './cartes'
import { Etincelles } from './etincelles'
import { Paquet, robeDe } from './Paquet'
import { basculerSons, reveillerSons, sonCharge, sonCrisse, sonDechire, sonGlisse, sonRarete, sonRetourne } from './sons'

const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const dodo = (ms: number) => new Promise<void>((suite) => setTimeout(suite, ms))

/** Lance l'ouverture depuis n'importe quel bouton. */
export async function lancerBooster(dore = false, combien = 1) {
  reveillerSons()
  const t = await ouvrirBooster(dore, combien)
  if (!t) return
  // celles qu'on verra en premier, et celles où l'on peut sauter
  for (const { carte } of t.cartes.filter((x, i) => i < 8 || x.carte.rarete >= 5).slice(0, 30)) void preparerImage(carte)
  ouverture.changer(t)
}

export async function lancerTheme(theme: Theme) {
  reveillerSons()
  const t = await ouvrirTheme(theme)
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
  return t && <Scene key={t.cartes.slice(0, 12).map((c) => c.carte.cle + c.n).join() + t.cartes.length} t={t} />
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
    <dialog ref={boite} className={`ouverture phase-${phase}`} aria-label={t.sansPaquet ? 'Ta nouvelle carte' : "Ouverture d'un booster"} style={{ ...robeDe(ouverts - 1, t.dore, t.theme), '--lueur': RARETES[t.meilleure].couleur } as CSSProperties}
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
          <span className="dechire-bas"><Paquet n={robe} dore={t.dore} theme={t.theme} /></span>
          <span className="dechire-reste"><Paquet n={robe} dore={t.dore} theme={t.theme} /></span>
          <span className="dechire-lambeau"><Paquet n={robe} dore={t.dore} theme={t.theme} /></span>
          <span className="dechire-lumiere" />
        </CartePenchee>
      </div>
      <p className="ouverture-aide">{(t.boosters ?? 1) > 1 ? `Déchire celui-là, les ${t.boosters} s'ouvrent ensemble` : 'Déchire le haut du paquet'}</p>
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
  const plusieurs = (t.boosters ?? 1) > 1, voulues = useProfil().voulues, voulue = nouvelle && voulues.includes(c.cle)
  // les images des suivantes arrivent pendant qu'on regarde celle-ci
  useEffect(() => { for (const x of t.cartes.slice(i + 1, i + 5)) void preparerImage(x.carte) }, [i])
  useEffect(() => { vivant.current = true; const m = setTimeout(() => { occupe.current = false }, 420); carte.current?.focus({ preventScroll: true }); return () => { vivant.current = false; clearTimeout(m) } }, [])

  /** Retourne la carte numéro k, avec le spectacle qui va avec sa rareté. */
  async function reveler(k: number) {
    const { rarete } = t.cartes[k].carte, teinte = RARETES[rarete].couleur
    if (rarete >= 4 && !calme()) {
      // une grosse carte se fait attendre
      const attente = rarete === 4 ? 520 : rarete === 5 ? 1050 : rarete === 6 ? 1500 : 1900
      setEtat('charge')
      sonCharge(attente / 1000)
      await dodo(attente)
      if (!vivant.current) return
    }
    setEtat('face')
    sonRetourne()
    await dodo(calme() ? 0 : 210)
    if (!vivant.current) return
    sonRarete(rarete)
    if (rarete >= 3) {
      const r = carte.current!.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
      const teintes = rarete >= 6 ? ['#ff4f7b', '#ffbf3c', '#7dffb0', '#6bc7ff', '#c58bff', '#fff'] : [teinte, '#fff', teinte]
      jeter(x, y, [0, 0, 0, 26, 70, 190, 340, 420][rarete], teintes, { force: [0, 0, 0, 420, 640, 950, 1200, 1300][rarete], duree: 0.8 + rarete * 0.18, taille: 2.6 + rarete * 0.3, poids: 180 })
      if (rarete >= 5) navigator.vibrate?.([30, 40, 60])
    }
    await dodo(rarete >= 5 ? 700 : 200)
  }
  /** Pose la carte et fait venir la numéro k, face cachée. */
  async function passerA(k: number) {
    setEtat('part')
    sonGlisse()
    await dodo(calme() ? 0 : 230)
    if (!vivant.current) return
    if (k >= t.cartes.length) return suite()
    setI(k)
    setEtat('dos')
    await dodo(120)
  }
  async function toucher() {
    if (occupe.current) return
    occupe.current = true
    await (etat === 'dos' ? reveler(i) : passerA(i + 1))
    occupe.current = false
  }
  /** Saute à la prochaine légendaire ou mieux (ou à une carte recherchée). S'il n'y en a plus, on va au bilan. */
  async function sauter() {
    if (occupe.current) return
    occupe.current = true
    const debut = etat === 'dos' ? i : i + 1
    const k = t.cartes.findIndex((x, j) => j >= debut && (x.carte.rarete >= 5 || (x.nouvelle && voulues.includes(x.carte.cle))))
    if (k < 0) return suite()
    if (k !== i) { await passerA(k); await dodo(calme() ? 0 : 260) }
    if (vivant.current) await reveler(k)
    occupe.current = false
  }

  const montree = etat === 'face' || etat === 'part'
  return (
    <div className={`etape-cartes ${etat} rarete-${c.rarete}`} style={{ '--r': couleur } as CSSProperties} onClick={(e) => { if (e.target === e.currentTarget) void toucher() }}>
      {c.rarete >= 4 && etat !== 'dos' && <span className="rayons" aria-hidden="true" />}
      {c.rarete >= 5 && etat === 'face' && <span className="eclair" aria-hidden="true" />}
      <div className="pile">
        {t.cartes.slice(i + 1, i + 6).map((_, k) => <span key={k} className="pile-dessous carte-objet" style={{ '--k': k + 1 } as CSSProperties}><Verso /></span>).reverse()}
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
          <><b style={{ color: couleur }}>{RARETES[c.rarete].nom}</b><span>{c.rarete === 7 ? 'Set complet' : NOM_GENRE[c.genre].un}{voulue ? <em className="voulue"><Star aria-hidden="true" /> Tu la cherchais</em> : nouvelle ? <em>Nouvelle</em> : <span className="doublon">Tu l'as {n} fois, +{RARETES[c.rarete].eclats} éclat{RARETES[c.rarete].eclats > 1 ? 's' : ''}</span>}</span></>
        ) : <span className="ouverture-aide">{i === 0 ? 'Touche la carte pour la retourner' : `Carte ${i + 1} sur ${t.cartes.length}`}</span>}
      </div>
      {plusieurs && <p className="etape-lequel chiffres">Booster {Math.floor(i / 6) + 1} sur {t.boosters}</p>}
      <ol className="etape-points" aria-hidden="true">{t.cartes.slice(Math.floor(i / 6) * 6, Math.floor(i / 6) * 6 + 6).map((x, k) => <li key={k} className={k < i % 6 || (k === i % 6 && montree) ? 'vue' : ''} style={{ '--r': RARETES[x.carte.rarete].couleur } as CSSProperties} />)}</ol>
      {!t.sansPaquet && <button className="bouton verre sauter" onClick={() => void sauter()}><FastForward aria-hidden="true" /> Prochaine légendaire ou mieux</button>}
    </div>
  )
}

function Bilan({ t, prets, fermer }: { t: Tirage; prets: number; fermer: () => void }) {
  const [zoom, setZoom] = useState<Donnees | null>(null)
  const gagnes = t.cartes.reduce((s, x) => s + (x.nouvelle ? 0 : RARETES[x.carte.rarete].eclats), 0)
  const nouvelles = t.cartes.filter((x) => x.nouvelle).length
  // plusieurs boosters : une carte tirée deux fois ne s'affiche qu'une fois, les plus belles d'abord, les nouvelles devant
  const groupees = useMemo(() => {
    const m = new Map<string, { carte: Donnees; nouvelle: boolean; n: number; gain: number }>()
    for (const x of t.cartes) { const a = m.get(x.carte.cle); m.set(x.carte.cle, { carte: x.carte, nouvelle: x.nouvelle || !!a?.nouvelle, n: x.n, gain: (a?.gain ?? 0) + (x.nouvelle ? 0 : RARETES[x.carte.rarete].eclats) }) }
    return [...m.values()].sort((a, b) => b.carte.rarete - a.carte.rarete || Number(b.nouvelle) - Number(a.nouvelle))
  }, [t])
  const raretes = NIVEAUX.map((r) => ({ r, n: t.cartes.filter((x) => x.carte.rarete === r).length })).filter((x) => x.n).reverse()
  return (
    <div className={`etape-bilan ${groupees.length > 6 ? 'long' : ''}`}>
      <h2>{t.sansPaquet ? (t.meilleure === 7 ? `Set ${t.cartes[0].carte.nom} terminé\u00a0!` : 'Elle est à toi') : nouvelles === t.cartes.length ? 'Que des nouvelles !' : nouvelles ? `${nouvelles} nouvelle${nouvelles > 1 ? 's' : ''} carte${nouvelles > 1 ? 's' : ''}` : 'Que des doublons, ça arrive'}</h2>
      {(t.boosters ?? 1) > 1 && <p className="bilan-raretes">{raretes.map(({ r, n }) => <span key={r} style={{ '--r': RARETES[r].couleur } as CSSProperties}><b className="chiffres">{n}</b> {(n > 1 ? RARETES[r].plusieurs : RARETES[r].nom).toLowerCase()}</span>)}</p>}
      <ul>
        {groupees.map(({ carte, nouvelle, n, gain }, i) => (
          <li key={carte.cle} style={{ '--i': Math.min(i, 14), '--r': RARETES[carte.rarete].couleur } as CSSProperties}>
            <button onClick={() => setZoom(carte)} aria-label={`Voir ${carte.nom}`}><CartePenchee force={11}><Carte c={carte} /></CartePenchee></button>
            <span className="bilan-legende">{nouvelle ? <em>Nouvelle{n > 1 && ` ×${n}`}</em> : <span>×{n}, +{gain}</span>}</span>
          </li>
        ))}
      </ul>
      {gagnes > 0 && <p className="doux">Tes doublons te rapportent {gagnes} éclat{gagnes > 1 ? 's' : ''}.</p>}
      <div className="boutons">
        {prets > 0 && !t.sansPaquet && !t.theme && <button className="bouton fort grand" autoFocus onClick={() => void lancerBooster()}>Ouvrir le suivant <i className="chiffres">{prets}</i></button>}
        <button className="bouton grand" autoFocus={!prets} onClick={() => { fermer(); if (routeActuelle().ecran !== 'boosters') aller('#/boosters') }}><Library aria-hidden="true" /> {t.sansPaquet ? 'Parfait' : routeActuelle().ecran === 'boosters' ? 'Ranger dans l’album' : 'Voir l’album'}</button>
      </div>
      {zoom && <CarteEnGrand c={zoom} fermer={() => setZoom(null)} />}
    </div>
  )
}
