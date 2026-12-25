/** Le calendrier : quand tu as commencé et fini chaque chose, et ce qui sort bientôt. */
import { CalendarClock, Check, ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { useMemo, useState, type CSSProperties } from 'react'
import { cleJour, minuit, raconter } from '../activite'
import { disposer } from '../composants/disposition'
import { ouvrirFeuille } from '../composants/fenetre'
import { useSansDate } from '../composants/Feuilles'
import { gabarit } from '../composants/livre/composition'
import { Livre } from '../composants/livre/Livre'
import { Page } from '../composants/Page'
import { Affiche } from '../composants/Vignette'
import { useAVenir, type AVenir } from '../donnees/avenir'
import { useCollection } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import { NOM_TYPE, nomStatut, type Titre } from '../modele'

/** gardé en mémoire : en revenant d'une fiche, on retrouve le même mois */
const mois = boite(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
const vue = boite<'mois' | 'annee'>('mois')

const JOURS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']
const jourPlus = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** Une période : du début à la fin. `ouverte` = toujours en cours. */
interface Periode { t: Titre; debut: number; fin: number; ouverte: boolean; debutConnu: boolean; finConnue: boolean }

function periodes(titres: Titre[]): Periode[] {
  const aujourdhui = minuit(new Date())
  return titres.flatMap((t) => {
    if (t.statut === 'a_faire') return []
    const arret = t.statut === 'abandonne' ? t.historique.findLast((e) => e.quoi === 'abandon')?.le : null
    const debut = t.commence_le ? minuit(new Date(t.commence_le)) : null
    const fin = t.fini_le ?? arret ? minuit(new Date((t.fini_le ?? arret)!)) : null
    if (debut === null && fin === null) return []
    const ouverte = t.statut === 'en_cours'
    const a = debut ?? fin!
    return [{ t, debut: a, fin: Math.max(a, ouverte ? aujourdhui : (fin ?? a)), ouverte, debutConnu: debut !== null, finConnue: !ouverte && fin !== null }]
  })
}

export function Calendrier() {
  const m = useBoite(mois)
  const v = useBoite(vue)
  const titres = useCollection()
  const aVenir = useAVenir()
  const sansDate = useSansDate()
  const toutes = useMemo(() => periodes(titres), [titres])
  const [choisi, setChoisi] = useState(cleJour(new Date()))
  const aller = (n: number) => mois.changer(new Date(m.getFullYear() + (v === 'annee' ? n : 0), m.getMonth() + (v === 'annee' ? 0 : n), 1))
  const nom = v === 'annee' ? String(m.getFullYear()) : m.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase())

  return (
    <Page titre={nom} className="calendrier"
      actions={
        <>
          <div className="segments" role="radiogroup" aria-label="Vue">
            <button role="radio" aria-checked={v === 'mois'} onClick={() => vue.changer('mois')}>Mois</button>
            <button role="radio" aria-checked={v === 'annee'} onClick={() => vue.changer('annee')}>Année</button>
          </div>
          <button className="bouton" onClick={() => { const d = new Date(); mois.changer(new Date(d.getFullYear(), d.getMonth(), 1)); setChoisi(cleJour(d)) }}>Aujourd'hui</button>
          <button className="rond" onClick={() => aller(-1)} aria-label={v === 'annee' ? 'Année précédente' : 'Mois précédent'}><ChevronLeft aria-hidden="true" /></button>
          <button className="rond" onClick={() => aller(1)} aria-label={v === 'annee' ? 'Année suivante' : 'Mois suivant'}><ChevronRight aria-hidden="true" /></button>
        </>
      }>
      {v === 'mois' ? (
        <div className="calendrier-mois">
          <Mois m={m} periodes={toutes} aVenir={aVenir} choisi={choisi} choisir={setChoisi} />
          <div className="calendrier-cote">
            <JourChoisi jour={choisi} titres={titres} periodes={toutes} aVenir={aVenir} />
            {sansDate.length > 0 && (
              <div className="carte sans-date">
                <h3>{sansDate.length} titre{sansDate.length > 1 ? 's' : ''} sans date</h3>
                <p className="petit-texte">Tu te souviens quand c'était&nbsp;? {sansDate.length > 1 ? 'Ils viendront se placer' : 'Il viendra se placer'} dans le calendrier.</p>
                <button className="bouton" onClick={() => ouvrirFeuille({ sorte: 'dates' })}>Compléter</button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <Annee annee={m.getFullYear()} titres={titres} />
      )}
    </Page>
  )
}

const LIGNES = 3

function Mois({ m, periodes, aVenir, choisi, choisir }: { m: Date; periodes: Periode[]; aVenir: AVenir[]; choisi: string; choisir: (j: string) => void }) {
  const depart = jourPlus(m, -((m.getDay() + 6) % 7)) // le lundi de la première semaine
  const semaines = Math.ceil(((m.getDay() + 6) % 7 + new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()) / 7)
  const aujourdhui = cleJour(new Date())

  return (
    <div className="mois" role="grid" aria-label={m.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}>
      <div className="mois-jours" aria-hidden="true">{JOURS.map((j) => <span key={j}>{j}</span>)}</div>
      {Array.from({ length: semaines }, (_, s) => {
        const jours = Array.from({ length: 7 }, (_, j) => jourPlus(depart, s * 7 + j))
        const lundi = jours[0].getTime(), dimanche = jours[6].getTime()
        // chaque barre prend la première ligne libre, les plus longues d'abord
        const occupe: boolean[][] = []
        const barres = periodes
          .filter((p) => p.fin >= lundi && p.debut <= dimanche)
          .sort((a, b) => a.debut - b.debut || b.fin - a.fin)
          .map((p) => {
            const de = jours.findIndex((d) => d.getTime() >= Math.max(p.debut, lundi))
            const a = jours.findLastIndex((d) => d.getTime() <= p.fin)
            let l = 0
            while (occupe[l]?.slice(de, a + 1).some(Boolean)) l++
            occupe[l] ??= Array(7).fill(false)
            for (let j = de; j <= a; j++) occupe[l][j] = true
            return { p, de, a, l }
          })
        const restants = jours.map((_, j) => occupe.slice(LIGNES).filter((o) => o[j]).length)
        return (
          <div className="semaine" role="row" key={s}>
            {jours.map((d, j) => {
              const cle = cleJour(d)
              const sorties = aVenir.filter((x) => x.le === cle)
              return (
                <button key={cle} role="gridcell" className={`jour ${d.getMonth() !== m.getMonth() ? 'autre-mois' : ''} ${cle === aujourdhui ? 'aujourdhui' : ''}`} aria-selected={cle === choisi} onClick={() => choisir(cle)}
                  aria-label={d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}>
                  <span className="jour-chiffre">{d.getDate()}</span>
                  {sorties.length > 0 && <CalendarClock className="jour-sortie" aria-label={`${sorties.length} sortie`} />}
                  {restants[j] > 0 && <span className="jour-reste">+{restants[j]}</span>}
                </button>
              )
            })}
            <div className="barres">
              {barres.filter((b) => b.l < LIGNES).map(({ p, de, a, l }) => {
                const commence = p.debut >= lundi, finit = p.fin <= dimanche
                return (
                  <a key={p.t.id} href={`#/fiche/${p.t.id}`} data-type={p.t.type} className={`barre ${commence ? 'debut' : ''} ${finit ? 'fin' : ''} ${p.ouverte && finit ? 'ouverte' : ''}`}
                    style={{ gridColumn: `${de + 1} / ${a + 2}`, gridRow: l + 1 }} title={`${p.t.titre} : ${phrase(p)}`}>
                    {(commence || de === 0) && <span className="barre-image"><Affiche t={p.t} /></span>}
                    <span className="barre-nom">{p.t.titre}</span>
                    {finit && p.finConnue && a > de && <Check aria-hidden="true" />}
                  </a>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

const court = (ms: number) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
function phrase(p: Periode): string {
  if (p.ouverte) return `en cours depuis le ${court(p.debut)}`
  if (!p.debutConnu) return `${nomStatut(p.t.statut, p.t.type).toLowerCase()} le ${court(p.fin)}`
  return p.debut === p.fin ? `le ${court(p.debut)}` : `du ${court(p.debut)} au ${court(p.fin)}`
}

/** Tout ce qui s'est passé le jour choisi. */
function JourChoisi({ jour, titres, periodes, aVenir }: { jour: string; titres: Titre[]; periodes: Periode[]; aVenir: AVenir[] }) {
  const d = new Date(`${jour}T12:00:00`)
  const ms = minuit(d)
  const lignes = useMemo(() => {
    const l: { t: Titre; texte: string; Icone: typeof Play }[] = []
    for (const p of periodes) {
      if (p.debutConnu && p.debut === ms && p.fin !== ms) l.push({ t: p.t, texte: `Commencé${NOM_TYPE[p.t.type].feminin ? 'e' : ''}`, Icone: Play })
      if (p.finConnue && p.fin === ms) l.push({ t: p.t, texte: nomStatut(p.t.statut, p.t.type), Icone: Check })
    }
    for (const t of titres) for (const e of t.historique) if ((e.quoi === 'progres' || e.quoi === 'note') && cleJour(e.le) === jour) l.push({ t, texte: raconter(e, t), Icone: Play })
    for (const x of aVenir) if (x.le === jour) l.push({ t: x.t, texte: x.nom, Icone: CalendarClock })
    return l
  }, [jour, titres, periodes, aVenir])
  const enCours = periodes.filter((p) => p.debut < ms && (p.fin > ms || (p.ouverte && p.fin === ms)))

  return (
    <aside className="jour-choisi carte" aria-live="polite">
      <h2>{d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase())}</h2>
      {!lignes.length && !enCours.length && <p className="doux">Rien ce jour-là.</p>}
      <ul>
        {lignes.map((l, i) => <LigneJour key={i} t={l.t} texte={l.texte} />)}
      </ul>
      {enCours.length > 0 && (
        <>
          <h3 className="doux">En cours ce jour-là</h3>
          <ul>{enCours.map((p) => <LigneJour key={p.t.id} t={p.t} texte={phrase(p).replace(/^./, (c) => c.toUpperCase())} />)}</ul>
        </>
      )}
    </aside>
  )
}

export function LigneJour({ t, texte, quand }: { t: Titre; texte: string; quand?: string }) {
  return (
    <li>
      <a className="ligne-titre" href={`#/fiche/${t.id}`}>
        <span className="ligne-image"><Affiche t={t} /></span>
        <span className="ligne-texte"><b>{t.titre}</b><i data-type={t.type}>{texte}</i></span>
        {quand && <time className="petit-texte">{quand}</time>}
      </a>
    </li>
  )
}

/** L'année d'un coup d'œil : une petite étagère par mois, avec ce que tu y as fini. */
function Annee({ annee, titres }: { annee: number; titres: Titre[] }) {
  const parMois = useMemo(() => {
    const m: Titre[][] = Array.from({ length: 12 }, () => [])
    for (const t of titres) if (t.statut === 'fini' && t.fini_le && new Date(t.fini_le).getFullYear() === annee) m[new Date(t.fini_le).getMonth()].push(t)
    for (const l of m) l.sort((a, b) => (a.fini_le! < b.fini_le! ? -1 : 1))
    return m
  }, [annee, titres])
  const total = parMois.reduce((s, l) => s + l.length, 0)
  const quand = annee === new Date().getFullYear() ? 'cette année' : `en ${annee}`
  return (
    <>
      <p className="doux annee-total">{total ? `${total} titre${total > 1 ? 's' : ''} fini${total > 1 ? 's' : ''} ${quand}.` : `Rien de fini ${quand}.`}</p>
      <div className="annee">
        {parMois.map((l, i) => {
          const d = disposer(l.map((t) => { const g = gabarit(t, 0.46); return { id: t.id, l: g.epaisseur, h: g.hauteur, face: false } }), 236)
          return (
            <button key={i} className="annee-mois meuble matiere-noyer" style={{ '--lampe': '255 212 156', '--allumee': l.length ? 1 : 0.25, '--fil': `${-i * 83}px`, '--cote': '8px' } as CSSProperties}
              onClick={() => { mois.changer(new Date(annee, i, 1)); vue.changer('mois') }} aria-label={`${new Date(annee, i, 1).toLocaleDateString('fr-FR', { month: 'long' })} : ${l.length} fini${l.length > 1 ? 's' : ''}`}>
              <span className="niche">{d.places.filter((p) => p.rang === 0).map((p) => <span key={p.id} className="mini-place" style={{ left: 9 + p.x, width: p.l, height: p.h }}><Livre t={l.find((t) => t.id === p.id)!} echelle={0.46} /></span>)}</span>
              <span className="planche"><span className="planche-dessus" /><span className="planche-chant"><b>{new Date(annee, i, 1).toLocaleDateString('fr-FR', { month: 'long' }).replace(/^./, (c) => c.toUpperCase())}</b>{l.length > 0 && <i className="chiffres">{l.length}</i>}</span></span>
            </button>
          )
        })}
      </div>
    </>
  )
}
