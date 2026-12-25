/** Le combat : on prépare une équipe de cinq cartes, puis on joue cinq manches. Les règles sont dans combat.ts. */
import { ArrowRight, Check, ChevronLeft, Link2, Lock, Search, Shield, Swords, Wand2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { gagnerCombat, useAlbum, useCartes, useNiveau } from '../cartes/album'
import { Carte, CartePenchee, Verso } from '../cartes/Carte'
import { RARETES, type Carte as Donnees } from '../cartes/cartes'
import { combosDe, type Combo } from '../cartes/combos'
import { Etincelles } from '../cartes/etincelles'
import { setsDe } from '../cartes/sets'
import { reveillerSons, sonDechire, sonRarete, sonRetourne } from '../cartes/sons'
import { adversaire, BONUS_COMBO, BONUS_LIEU, BONUS_OBJET, choixAdverse, equiper, estBoss, forceDeBase, forceIci, jouer, meilleureEquipe, NIVEAU_MAX, nouveauMatch, puissance, recompense, TAILLE, vainqueur, type Adversaire, type Combattant, type Match } from '../combat'
import { Page } from '../composants/Page'
import { changerProfil, useProfil } from '../donnees/collection'
import { simplifier } from '../modele'
import { retour } from '../route'

export function Combat() {
  const cartes = useCartes(), album = useAlbum(), gagnes = useNiveau(), { equipe: cles } = useProfil()
  const [match, setMatch] = useState<{ moi: Combattant[]; lui: Adversaire; niveau: number } | null>(null)
  const combos = useMemo(() => (cartes ? combosDe(cartes) : []), [cartes])
  const miennes = useMemo(() => (cartes ? [...cartes, ...setsDe(cartes).map((s) => s.ultime)].filter((c) => album.has(c.cle)) : []), [cartes, album])
  const niveau = Math.min(gagnes + 1, NIVEAU_MAX)
  const lui = useMemo(() => (cartes ? adversaire(niveau, setsDe(cartes), combos) : null), [cartes, combos, niveau])
  const equipe = useMemo(() => cles.flatMap((c) => miennes.find((x) => x.cle === c) ?? []).slice(0, TAILLE), [cles, miennes])
  const poser = (l: Donnees[]) => void changerProfil({ equipe: l.map((c) => c.cle) })

  if (match) return <Arene {...match} fermer={() => setMatch(null)} />
  if (!lui) return <Page titre="Combat"><p className="doux">Un instant…</p></Page>
  return <Preparation miennes={miennes} equipe={equipe} poser={poser} combos={combos} lui={lui} niveau={niveau} fini={gagnes >= NIVEAU_MAX} lancer={() => { reveillerSons(); setMatch({ moi: equiper(equipe, combos), lui, niveau }) }} />
}

function Preparation({ miennes, equipe, poser, combos, lui, niveau, fini, lancer }: { miennes: Donnees[]; equipe: Donnees[]; poser: (l: Donnees[]) => void; combos: Combo[]; lui: Adversaire; niveau: number; fini: boolean; lancer: () => void }) {
  const [texte, setTexte] = useState('')
  const [montrees, setMontrees] = useState(48)
  const [tousCombos, setTousCombos] = useState(false)
  const prets = useMemo(() => equiper(equipe, combos), [equipe, combos]), force = puissance(prets)
  const cles = new Set(miennes.map((c) => c.cle)), mesCombos = combos.filter((k) => k.cartes.every((c) => cles.has(c.cle)))
  const presque = combos.filter((k) => !mesCombos.includes(k) && k.cartes.some((c) => cles.has(c.cle)))
  const actifs = new Set(prets.flatMap((x) => x.combos))
  const q = simplifier(texte)
  const liste = useMemo(() => miennes.filter((c) => !q || simplifier(`${c.nom} ${c.univers}`).includes(q)).sort((a, b) => forceDeBase(b) - forceDeBase(a)), [miennes, q])
  const basculer = (c: Donnees) => poser(equipe.some((x) => x.cle === c.cle) ? equipe.filter((x) => x.cle !== c.cle) : equipe.length < TAILLE ? [...equipe, c] : [...equipe.slice(0, -1), c])
  /** Met le combo en tête et complète avec les plus fortes déjà choisies. */
  const prendreCombo = (k: Combo) => poser([...k.cartes, ...equipe.filter((c) => !k.cartes.some((x) => x.cle === c.cle))].slice(0, TAILLE))
  const boss = estBoss(niveau), ecart = force - lui.force

  if (miennes.length < TAILLE) return <Page titre="Combat" avant={<Retour />}><div className="rien"><p>Il te faut au moins {TAILLE} cartes pour monter une équipe.</p><a className="bouton fort" href="#/boosters">Ouvrir un booster</a></div></Page>
  return (
    <Page titre="Combat" className="combat" avant={<Retour />} sousTitre={fini ? `Les ${NIVEAU_MAX} niveaux sont gagnés, t'es le champion. Tu peux rejouer le dernier.` : `Niveau ${niveau} sur ${NIVEAU_MAX}`}>
      <section className={`face-a-face ${boss ? 'boss' : ''}`}>
        <div className="camp lui"><p>{boss ? 'Boss' : 'Adversaire'}</p><h2>{lui.nom}</h2><span className="camp-cartes" aria-hidden="true">{lui.equipe.map((_, i) => <span key={i} className="carte-objet"><Verso /></span>)}</span><b className="chiffres"><Shield aria-hidden="true" /> {lui.force}</b></div>
        <div className="camp moi"><p>Ton équipe</p>
          <ul className="equipe">
            {Array.from({ length: TAILLE }, (_, i) => { const x = prets[i]; return <li key={x?.c.cle ?? i}>{x ? <button onClick={() => basculer(x.c)} aria-label={`Enlever ${x.c.nom}, force ${x.force}`}><Carte c={x.c} /><Force x={x} /></button> : <span className="equipe-place" aria-hidden="true" />}</li> })}
          </ul>
          <div className="camp-bas">
            <b className="chiffres"><Shield aria-hidden="true" /> {force}</b>
            <span className="doux">{equipe.length < TAILLE ? `Encore ${TAILLE - equipe.length} carte${TAILLE - equipe.length > 1 ? 's' : ''}` : ecart > 18 ? 'T’es largement devant' : ecart > -8 ? 'C’est serré' : ecart > -30 ? 'Il est plus fort, joue malin' : 'Il est bien plus fort que toi'}</span>
            <button className="bouton" onClick={() => poser(meilleureEquipe(miennes, combos))}><Wand2 aria-hidden="true" /> Meilleure équipe</button>
            <button className="bouton fort grand" disabled={equipe.length < TAILLE} onClick={lancer}><Swords aria-hidden="true" /> Combattre</button>
          </div>
        </div>
      </section>
      <p className="doux combat-regle">La carte la plus forte gagne la manche, en cinq manches. Un <b>objet</b> donne +{BONUS_OBJET} à ta carte suivante, un <b>lieu</b> +{BONUS_LIEU} à toutes celles d'après. {fini ? '' : <>Victoire&nbsp;: {recompense(niveau)} éclats{boss && ' et un booster doré'}.</>}</p>

      <section>
        <div className="titre-section"><h2>Tes combos</h2><p className="doux chiffres">{mesCombos.length} sur {combos.length}, +{BONUS_COMBO} par carte</p></div>
        {mesCombos.length > 0 && <ul className="combos">{mesCombos.map((k) => <li key={k.cle}><button aria-pressed={actifs.has(k)} onClick={() => (actifs.has(k) ? poser(equipe.filter((c) => !k.cartes.some((x) => x.cle === c.cle))) : prendreCombo(k))}><span className="combo-cartes" aria-hidden="true">{k.cartes.map((c) => <span key={c.cle}><Carte c={c} /></span>)}</span><span><b>{k.nom}</b><i>{k.cartes.map((c) => c.nom).join(' + ')}</i></span></button></li>)}</ul>}
        {!mesCombos.length && <p className="doux">Aucun pour l'instant. Il faut avoir toutes les cartes d'un combo.</p>}
        {presque.length > 0 && <button className="lien" onClick={() => setTousCombos(!tousCombos)}>{tousCombos ? 'Cacher' : `Voir les ${presque.length} où il t'en manque`}</button>}
        {tousCombos && <ul className="combos manquants">{presque.map((k) => <li key={k.cle}><span><Lock aria-hidden="true" /><span><b>{k.nom}</b><i>{k.cartes.map((c) => (cles.has(c.cle) ? c.nom : `${c.nom} (à trouver)`)).join(' + ')}</i></span></span></li>)}</ul>}
      </section>

      <section>
        <div className="titre-section"><h2>Choisis tes cartes</h2><label className="champ-recherche biblio-recherche"><Search aria-hidden="true" /><input type="search" id="combat-recherche" placeholder="Carte ou univers" aria-label="Chercher une carte" value={texte} onChange={(e) => { setTexte(e.target.value); setMontrees(48) }} /></label></div>
        <ul className="album-grille combat-choix">{liste.slice(0, montrees).map((c) => { const pris = equipe.some((x) => x.cle === c.cle); return <li key={c.cle}><button className={pris ? 'pris' : ''} aria-pressed={pris} onClick={() => basculer(c)} aria-label={`${c.nom}, force ${forceDeBase(c)}`}><Carte c={c} /><span className="force chiffres">{forceDeBase(c)}</span>{pris && <span className="combat-pris"><Check aria-hidden="true" /></span>}</button></li> })}</ul>
        {liste.length > montrees && <button className="bouton combat-suite" onClick={() => setMontrees((n) => n + 48)}>Voir la suite</button>}
      </section>
    </Page>
  )
}
const Retour = () => <button className="rond" onClick={() => retour('#/boosters')} aria-label="Retour aux boosters"><ChevronLeft aria-hidden="true" /></button>
const Force = ({ x, ici }: { x: Combattant; ici?: number }) => <span className={`force chiffres ${x.combos.length ? 'combo' : (ici ?? x.force) > x.base ? 'plus' : ''}`}>{x.combos.length > 0 && <Link2 aria-hidden="true" />}{ici ?? x.force}</span>

// ——— le match ———

const dodo = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches

interface Table { moi: Combattant | null; lui: Combattant | null; a: number; b: number; phase: 'attente' | 'choc' | 'fini' }
const VIDE: Table = { moi: null, lui: null, a: 0, b: 0, phase: 'attente' }

function Arene({ moi, lui, niveau, fermer }: { moi: Combattant[]; lui: Adversaire; niveau: number; fermer: () => void }) {
  const [m, setM] = useState<Match>(() => nouveauMatch(moi, lui.equipe))
  const [table, setTable] = useState<Table>(VIDE)
  const [combo, setCombo] = useState<Combo | null>(null)
  const [resultats, setResultats] = useState<('moi' | 'lui' | 'nul')[]>([])
  const [fin, setFin] = useState<{ qui: 'moi' | 'lui' | 'nul'; paye: boolean } | null>(null)
  const occupe = useRef(false), vivant = useRef(true), toile = useRef<HTMLCanvasElement>(null), moteur = useRef<Etincelles | null>(null), vus = useRef(new Set<string>()), arene = useRef<HTMLDivElement>(null)

  useEffect(() => {
    vivant.current = true
    const e = new Etincelles(toile.current!), ajuster = () => e.ajuster()
    moteur.current = e
    addEventListener('resize', ajuster)
    return () => { vivant.current = false; e.arreter(); removeEventListener('resize', ajuster) }
  }, [])
  // quand c'est à lui d'ouvrir, sa carte arrive toute seule
  useEffect(() => {
    if (fin || m.premier !== 'lui' || table.lui || table.phase !== 'attente' || !m.lui.main.length) return
    const t = setTimeout(() => { sonRetourne(); setTable({ ...VIDE, lui: choixAdverse(m, null) }) }, calme() ? 0 : 650)
    return () => clearTimeout(t)
  }, [m, table, fin])
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') fermer() }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])

  async function poserCarte(x: Combattant) {
    if (occupe.current || table.moi || fin || (m.premier === 'lui' && !table.lui)) return
    occupe.current = true
    const sienne = table.lui ?? choixAdverse(m, x)
    sonRetourne()
    setTable({ ...VIDE, moi: x, lui: table.lui })
    await dodo(calme() ? 0 : 420)
    // le combo se montre une fois, quand sa première carte entre en jeu
    const k = x.combos.find((c) => !vus.current.has(c.cle))
    if (k && vivant.current) { vus.current.add(k.cle); setCombo(k); sonRarete(5); eclater(['#ffd66b', '#fff', '#ff8ec7'], 90); await dodo(1700); if (!vivant.current) return; setCombo(null) }
    if (!table.lui) { sonRetourne(); setTable({ ...VIDE, moi: x, lui: sienne }); await dodo(calme() ? 200 : 620) }
    if (!vivant.current) return
    const { match, a, b } = jouer(m, x, sienne)
    setTable({ moi: x, lui: sienne, a, b, phase: 'choc' })
    sonDechire(); navigator.vibrate?.(30)
    eclater(a >= b ? ['#fff', RARETES[x.c.rarete].couleur] : ['#fff', RARETES[sienne.c.rarete].couleur], 46)
    setResultats((r) => [...r, a > b ? 'moi' : b > a ? 'lui' : 'nul'])
    await dodo(1550)
    if (!vivant.current) return
    setM(match)
    setTable(VIDE)
    occupe.current = false
    if (!match.moi.main.length) {
      const qui = vainqueur(match)
      const paye = qui === 'moi' && (await gagnerCombat(niveau, recompense(niveau), estBoss(niveau)))
      if (!vivant.current) return
      if (qui === 'moi') { sonRarete(6); eclater(['#ffd66b', '#fff', '#b79bff', '#7dffb8'], 260) }
      setFin({ qui, paye })
    }
  }
  function eclater(couleurs: string[], n: number) { if (calme() || !arene.current) return; const r = arene.current.getBoundingClientRect(); moteur.current?.jeter(r.left + r.width / 2, r.top + r.height / 2, n, couleurs, { force: 620, duree: 1.1, taille: 3 }) }

  const aToi = !table.moi && (m.premier === 'moi' || !!table.lui)
  return (
    <div className="arene">
      <button className="rond verre fermer" onClick={fermer} aria-label="Quitter le combat"><X aria-hidden="true" /></button>
      <header><span>{estBoss(niveau) ? 'Boss' : `Niveau ${niveau}`}</span><b>{lui.nom}</b>
        <ol className="manches" aria-label={`Score : ${m.moi.points} à ${m.lui.points}`}>{Array.from({ length: TAILLE }, (_, i) => <li key={i} className={resultats[i] ?? ''} />)}</ol></header>
      <div className="main-lui" aria-label={`Il lui reste ${m.lui.main.length - (table.lui ? 1 : 0)} cartes`}>{m.lui.main.filter((x) => x !== table.lui).map((x) => <span key={x.c.cle} className="carte-objet"><Verso /></span>)}</div>
      <div className={`table ${table.phase}`} ref={arene} aria-live="polite">
        {(['moi', 'lui'] as const).map((q) => { const x = table[q], n = q === 'moi' ? table.a : table.b, autre = q === 'moi' ? table.b : table.a; return (
          <div key={q} className={`table-place ${q} ${table.phase === 'choc' ? (n > autre ? 'gagne' : n < autre ? 'perd' : 'egal') : ''}`}>
            {x ? <div className="table-carte" key={x.c.cle}><Carte c={x.c} /><Force x={x} ici={forceIci(x, m[q])} /></div> : <span className="table-vide" aria-hidden="true" />}
            {table.phase === 'choc' && <b className="table-nombre chiffres">{n}</b>}
          </div>) })}
        {combo && <div className="combo-eclat"><i>Combo</i><b>{combo.nom}</b><span>+{BONUS_COMBO} chacune</span></div>}
      </div>
      <p className="arene-mot" role="status">{fin ? '' : table.phase === 'choc' ? (table.a > table.b ? 'Manche gagnée\u00a0!' : table.a < table.b ? 'Manche perdue' : 'Égalité') : aToi ? (table.lui ? `Bats-le\u00a0: il a ${forceIci(table.lui, m.lui)}` : 'À toi d’ouvrir') : 'Il réfléchit…'}{!fin && (m.moi.arme > 0 || m.moi.terrain > 0) && table.phase !== 'choc' && <em>Bonus sur ta prochaine carte{'\u00a0'}: +{m.moi.arme + m.moi.terrain}</em>}</p>
      <div className={`ma-main ${aToi ? 'a-toi' : ''}`}>{m.moi.main.filter((x) => x !== table.moi).map((x, i, l) => <button key={x.c.cle} style={{ '--i': i - (l.length - 1) / 2 } as CSSProperties} disabled={!aToi} onClick={() => void poserCarte(x)} aria-label={`Jouer ${x.c.nom}, force ${forceIci(x, m.moi)}`}><CartePenchee force={8}><Carte c={x.c} /></CartePenchee><Force x={x} ici={forceIci(x, m.moi)} /></button>)}</div>
      <canvas ref={toile} aria-hidden="true" />
      {fin && (
        <div className={`arene-fin ${fin.qui}`} role="dialog" aria-label="Fin du combat">
          <h1>{fin.qui === 'moi' ? 'Victoire\u00a0!' : fin.qui === 'lui' ? 'Perdu' : 'Match nul'}</h1>
          <p className="chiffres">{m.moi.points} à {m.lui.points}</p>
          <p>{fin.paye ? `+${recompense(niveau)} éclats${estBoss(niveau) ? ' et un booster doré' : ''}` : fin.qui === 'moi' ? 'Bien joué.' : 'Change une carte, tente un combo, ou garde ta plus forte pour la fin.'}</p>
          <div className="boutons"><button className="bouton fort grand" autoFocus onClick={fermer}>{fin.qui === 'moi' ? <>Niveau suivant <ArrowRight aria-hidden="true" /></> : 'Revoir mon équipe'}</button></div>
        </div>
      )}
    </div>
  )
}
