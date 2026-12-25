/** « Plus ou moins » : deux affiches, laquelle est la plus vieille, la plus récente ou la mieux notée ? Une erreur et la série s'arrête. */
import { Check, Flame, Gem, RotateCcw, Trophy, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { gagnerAuJeu, useJeu } from '../cartes/album'
import { reveillerSons, sonRarete, sonRetourne } from '../cartes/sons'
import { catalogue, type Fiche } from '../catalogues/catalogue'
import { ICONE_TYPE } from '../composants/icones'
import { NOM_TYPE, TYPES, type TypeOeuvre } from '../modele'
import { retour } from '../route'
import { nouvelleManche, POINTS, PRIME, type Manche } from '../jeu'

type Jeu = Record<TypeOeuvre, Fiche[]>

const precharger = (f: Fiche) => new Promise<boolean>((ok) => {
  const i = new Image()
  i.referrerPolicy = 'no-referrer'
  i.onload = () => ok(true); i.onerror = () => ok(false)
  setTimeout(() => ok(false), 6000)
  i.src = f.image!
})

export function PlusOuMoins() {
  const [fiches, setFiches] = useState<Jeu | null>(null)
  const [panne, setPanne] = useState(false)
  const [type, setType] = useState<TypeOeuvre | null>(null)
  const [manche, setManche] = useState<Manche | null>(null)
  const [choix, setChoix] = useState<0 | 1 | null>(null)
  const [serie, setSerie] = useState(0)
  const [fin, setFin] = useState<{ serie: number; gagne: number; record: boolean } | null>(null)
  const { record, reste } = useJeu()
  const partie = useRef({ serie: 0, points: 0, record: 0 }), vues = useRef<string[]>([]), tour = useRef(0)

  useEffect(() => {
    let la = true
    void Promise.all(TYPES.map((t) => catalogue(t))).then((l) => { if (la) setFiches(Object.fromEntries(TYPES.map((t, i) => [t, l[i].fiches.filter((f) => f.image && f.annee)])) as Jeu) }, () => { if (la) setPanne(true) })
    return () => { la = false }
  }, [])

  /** Rend les éclats gagnés, une seule fois par partie. */
  const payer = useCallback(async () => {
    const { serie, points } = partie.current
    partie.current = { serie: 0, points: 0, record: 0 }
    return serie ? gagnerAuJeu(points, serie) : 0
  }, [])
  // quitter en pleine série ne fait rien perdre
  useEffect(() => () => { void payer() }, [])

  const suivante = useCallback(async (jeu: Jeu, t: TypeOeuvre | null, n: number) => {
    const ici = ++tour.current
    for (let essai = 0; essai < 6; essai++) {
      const m = nouvelleManche(jeu, t, n, vues.current)
      vues.current = [...vues.current, ...m.fiches.map((f) => f.cle)].slice(-160)
      const [a, b] = await Promise.all(m.fiches.map(precharger))
      if (ici !== tour.current) return
      if (a && b) { setManche(m); setChoix(null); return }
    }
    setPanne(true)
  }, [])
  const commencer = useCallback((jeu: Jeu, t: TypeOeuvre | null) => { setFin(null); setSerie(0); setManche(null); setPanne(false); void suivante(jeu, t, 0) }, [suivante])
  useEffect(() => { if (fiches) commencer(fiches, type) }, [fiches])

  async function repondre(i: 0 | 1) {
    if (!manche || choix !== null || !fiches) return
    reveillerSons()
    setChoix(i)
    if (i === manche.bonne) {
      const p = partie.current
      if (!p.serie) p.record = record
      p.serie++
      p.points += POINTS + (p.serie % 5 ? 0 : PRIME)
      setSerie(p.serie)
      if (p.serie % 5) sonRetourne(); else sonRarete(3)
      setTimeout(() => void suivante(fiches, type, p.serie), 1350)
    } else {
      navigator.vibrate?.(60)
      const { serie } = partie.current, record_ = serie > record
      const gagne = await payer()
      setTimeout(() => setFin({ serie, gagne, record: record_ }), 1500)
    }
  }
  function changerType(t: TypeOeuvre | null) {
    if (t === type) return
    setType(t)
    void payer()
    if (fiches) commencer(fiches, t)
  }

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') retour('#/boosters')
      else if (e.key === 'ArrowLeft') void repondre(0)
      else if (e.key === 'ArrowRight') void repondre(1)
      else return
      e.preventDefault()
    }
    addEventListener('keydown', touche)
    return () => removeEventListener('keydown', touche)
  })

  return (
    <div className="duel" style={{ '--teinte': '#1c1740', '--teinte-vive': '#4a2fb0' } as CSSProperties}>
      <button className="rond verre fermer" onClick={() => retour('#/boosters')} aria-label="Fermer"><X aria-hidden="true" /></button>
      <header>
        <div className="duel-score" aria-live="polite"><span><Flame aria-hidden="true" /> <b className="chiffres">{fin ? fin.serie : serie}</b> d'affilée</span><span className="doux"><Trophy aria-hidden="true" /> <span className="chiffres">{Math.max(record, serie)}</span></span></div>
        <div className="puces" role="group" aria-label="Jouer avec">
          <button className="puce" aria-pressed={!type} onClick={() => changerType(null)}><span>Tout</span></button>
          {TYPES.map((x) => <button key={x} className="puce" data-type={x} aria-pressed={type === x} onClick={() => changerType(x)}><span>{NOM_TYPE[x].plusieurs}</span></button>)}
        </div>
      </header>
      {panne ? <div className="duel-fin"><h1>Les affiches n'arrivent pas</h1><p>Il faut Internet pour jouer. Vérifie ta connexion.</p><button className="bouton fort grand" onClick={() => fiches ? commencer(fiches, type) : location.reload()}><RotateCcw aria-hidden="true" /> Réessayer</button></div>
        : fin ? (
          <div className="duel-fin" role="status">
            <h1>{fin.record ? 'Nouveau record !' : fin.serie ? `${fin.serie} d'affilée` : 'Raté !'}</h1>
            <p>{fin.gagne ? <><Gem aria-hidden="true" /> +{fin.gagne} éclat{fin.gagne > 1 ? 's' : ''}</> : fin.serie && reste <= 0 ? "T'as déjà gagné tous les éclats du jour, il reste le record." : 'Ça arrive aux meilleurs.'}</p>
            <div className="boutons"><button className="bouton fort grand" autoFocus onClick={() => commencer(fiches!, type)}><RotateCcw aria-hidden="true" /> Rejouer</button><button className="bouton verre grand" onClick={() => retour('#/boosters')}>Retour aux boosters</button></div>
          </div>
        ) : !manche ? <p className="duel-attente doux" role="status">Je mélange les affiches…</p> : (
          <>
            <h1 key={manche.cle}>{manche.question}</h1>
            <div className="duel-affiches" key={`d-${manche.cle}`}>
              {manche.fiches.map((f, i) => {
                const Icone = ICONE_TYPE[f.type], bon = i === manche.bonne
                return (
                  <button key={f.cle} className={choix === null ? '' : bon ? 'bon' : choix === i ? 'faux' : 'passe'} disabled={choix !== null} onClick={() => void repondre(i as 0 | 1)} aria-label={f.titre}>
                    <span className="duel-image"><img src={f.image!} alt="" referrerPolicy="no-referrer" draggable={false} />{choix !== null && <span className="duel-valeur">{manche.valeurs[i]}{(bon || choix === i) && <i>{bon ? <Check aria-label="Bonne réponse" /> : <X aria-label="Mauvaise réponse" />}</i>}</span>}</span>
                    <b>{f.titre}</b><span className="doux" data-type={f.type}><Icone aria-hidden="true" /> {NOM_TYPE[f.type].un}</span>
                  </button>
                )
              })}
              <span className="duel-ou" aria-hidden="true">ou</span>
            </div>
          </>
        )}
    </div>
  )
}
