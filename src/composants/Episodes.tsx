/** Les épisodes, sur la fiche. Replié, c'est une seule ligne : où t'en es et ce qui vient après. */
import { Check, ChevronDown, ListVideo } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cleJour } from '../activite'
import { modifier } from '../donnees/collection'
import { aDesEpisodes, useEpisodes, type Episode } from '../donnees/episodes'
import { nomStatut, positionSerie, type Titre } from '../modele'
import { annoncer } from './annonces'
import { Jauge } from './champs'

/** Un animé très long se découpe en tranches, comme des saisons. */
const TRANCHE = 50
interface Groupe { nom: string; court: string; liste: Episode[] }

export function Episodes({ t }: { t: Titre }) {
  const { liste } = useEpisodes(t)
  const [ouvert, setOuvert] = useState(false)
  if (!aDesEpisodes(t) || !liste || liste.length < 2) return null
  return <Suivi t={t} liste={liste} ouvert={ouvert} basculer={() => setOuvert(!ouvert)} />
}

function Suivi({ t, liste, ouvert, basculer }: { t: Titre; liste: Episode[]; ouvert: boolean; basculer: () => void }) {
  const serie = t.type === 'serie'
  const [s, n] = serie ? positionSerie(t) : [1, t.statut === 'fini' ? Infinity : (t.progression ?? 0)]
  const vu = (e: Episode) => e.s < s || (e.s === s && e.n <= n)
  const jour = cleJour(new Date())
  const sorti = (e: Episode) => !e.le || e.le <= jour
  const suivant = liste.find((e) => !vu(e)), sortis = liste.filter(sorti), vus = liste.filter(vu).length
  const nom = (e: Episode) => `${serie ? `S${e.s} ` : ''}É${e.n}`

  const groupes = useMemo<Groupe[]>(() => {
    if (serie) return [...new Set(liste.map((e) => e.s))].map((x) => ({ nom: `Saison ${x}`, court: `Saison ${x}`, liste: liste.filter((e) => e.s === x) }))
    if (liste.length <= TRANCHE + 10) return [{ nom: 'Épisodes', court: '', liste }]
    return Array.from({ length: Math.ceil(liste.length / TRANCHE) }, (_, i) => { const l = liste.slice(i * TRANCHE, (i + 1) * TRANCHE); return { nom: `Épisodes ${l[0].n} à ${l.at(-1)!.n}`, court: `${l[0].n} à ${l.at(-1)!.n}`, liste: l } })
  }, [liste, serie])
  const [choisi, setChoisi] = useState<number | null>(null)
  const ici = Math.max(0, groupes.findIndex((g) => g.liste.some((e) => e === (suivant ?? liste.at(-1)))))
  const actif = Math.min(choisi ?? ici, groupes.length - 1)
  const rail = useRef<HTMLDivElement>(null)
  useEffect(() => { if (ouvert) rail.current?.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [ouvert])

  /** Cocher un épisode coche tout ce qui le précède ; le décocher revient juste avant. */
  function aller(e: Episode) {
    const avant = { statut: t.statut, saison: t.saison, progression: t.progression, commence_le: t.commence_le, fini_le: t.fini_le }
    const i = liste.indexOf(e), cible = vu(e) ? liste[i - 1] : e
    const place = serie ? { saison: cible?.s ?? 1, progression: cible?.n ?? 0 } : { progression: cible?.n ?? 0 }
    const dernier = cible === sortis.at(-1)
    void modifier(t.id, { ...place, ...(t.statut === 'en_cours' || (t.statut === 'fini' && dernier) ? {} : { statut: 'en_cours' as const }) })
    const annuler = { nom: 'Annuler', faire: () => void modifier(t.id, avant) }
    if (!vu(e) && dernier && t.statut !== 'fini') annoncer(`${t.titre}\u00a0: t'as tout vu\u00a0!`, { nom: `Ranger dans «\u00a0${nomStatut('fini', t.type, true)}\u00a0»`, faire: () => void modifier(t.id, { statut: 'fini' }) })
    else if (vu(e)) annoncer(cible ? `Tu en es à ${nom(cible)}.` : 'Retour au début.', annuler)
    else if (suivant !== e) annoncer(`Tout est coché jusqu'à ${nom(e)}.`, annuler)
  }

  const g = groupes[actif]
  return (
    <section className={`episodes ${ouvert ? 'ouvert' : ''}`}>
      <div className="episodes-tete">
        <button className="episodes-ligne" aria-expanded={ouvert} onClick={() => { setChoisi(null); basculer() }}>
          <ListVideo aria-hidden="true" />
          <span className="episodes-texte"><b>{suivant && sorti(suivant) ? `${vus ? 'À suivre' : 'Pour commencer'}\u00a0: ${nom(suivant)}${suivant.titre ? `, «\u00a0${suivant.titre}\u00a0»` : ''}` : suivant ? `À jour. ${nom(suivant)} ${suivant.le ? `le ${enClair(suivant.le)}` : 'bientôt'}` : 'Tous les épisodes sont vus'}</b>
            <span className="episodes-jauge"><Jauge part={vus / liste.length} /><i className="chiffres">{Math.min(vus, liste.length)} / {liste.length}</i></span></span>
          <ChevronDown className="episodes-fleche" aria-hidden="true" />
        </button>
        {suivant && sorti(suivant) && t.statut !== 'a_faire' && <button className="bouton verre" onClick={() => aller(suivant)}><Check aria-hidden="true" /> Vu</button>}
      </div>
      {ouvert && (
        <div className="episodes-corps">
          {groupes.length > 1 && <div className="rail" ref={rail} role="group" aria-label="Saison">{groupes.map((x, i) => <button key={x.nom} aria-current={i === actif || undefined} onClick={() => setChoisi(i)}>{x.liste.every(vu) && <Check aria-label="vue" />}{x.court}</button>)}</div>}
          <ol aria-label={g.nom}>
            {g.liste.map((e) => (
              <li key={`${e.s}-${e.n}`} className={vu(e) ? 'vu' : e === suivant ? 'suivant' : ''}>
                <button role="checkbox" aria-checked={vu(e)} disabled={!sorti(e)} onClick={() => aller(e)}>
                  <span className="episodes-coche" aria-hidden="true">{vu(e) && <Check />}</span>
                  <i className="chiffres">{e.n}</i>
                  <span>{e.titre ?? `Épisode ${e.n}`}</span>
                  {e.le && <time className="doux" dateTime={e.le}>{sorti(e) ? enClair(e.le) : `le ${enClair(e.le)}`}</time>}
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}

const enClair = (jour: string) => new Date(`${jour}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: jour.slice(0, 4) === String(new Date().getFullYear()) ? undefined : 'numeric' })
