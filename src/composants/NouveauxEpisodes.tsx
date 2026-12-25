/** Sur l'accueil : ce qui vient de sortir dans les séries que tu suis. */
import { Check, Play, X } from 'lucide-react'
import { ilYA } from '../activite'
import { changerProfil, modifier, profilActuel } from '../donnees/collection'
import { useNouveauxEpisodes, type Nouveau } from '../donnees/avenir'
import { annoncer } from './annonces'
import { Affiche } from './Vignette'

const taire = (x: Nouveau) => void changerProfil({ alertes: { ...profilActuel().alertes, [x.t.id]: x.cle } })

export function NouveauxEpisodes() {
  const liste = useNouveauxEpisodes().slice(0, 6)
  if (!liste.length) return null
  function vu(x: Nouveau) {
    const { statut, saison, progression, fini_le } = x.t
    void modifier(x.t.id, x.t.type === 'serie' ? { saison: x.s, progression: x.n } : { progression: x.n })
    annoncer(`${x.t.titre}\u00a0: c'est coché.`, { nom: 'Annuler', faire: () => void modifier(x.t.id, { statut, saison, progression, fini_le }) })
  }
  return (
    <section className="nouveaux">
      <h2>{liste.length > 1 ? 'Nouveaux épisodes' : 'Nouvel épisode'}</h2>
      <ul>
        {liste.map((x) => (
          <li key={x.t.id}>
            <a href={`#/fiche/${x.t.id}`}><span className="nouveaux-affiche"><Affiche t={x.t} /></span>
              <span><b>{x.t.titre}</b><span>{x.saison && x.n === 1 ? `La saison ${x.s} commence` : `${x.t.type === 'serie' ? `Saison ${x.s}, é` : 'É'}pisode ${x.n}`}{x.titre && `, «\u00a0${x.titre}\u00a0»`}</span><i>Sorti {quand(x.le)}</i></span></a>
            <span className="nouveaux-actions">
              {x.t.statut === 'fini' ? <button className="bouton" onClick={() => void modifier(x.t.id, { statut: 'en_cours', saison: x.s, progression: 0 })}><Play aria-hidden="true" /> Reprendre</button>
                : <button className="bouton" onClick={() => vu(x)}><Check aria-hidden="true" /> Vu</button>}
              <button className="rond" aria-label={`${x.t.titre} : ne plus l'annoncer`} title="Ne plus l'annoncer" onClick={() => taire(x)}><X aria-hidden="true" /></button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
const quand = (jour: string) => { const x = ilYA(`${jour}T12:00:00`, new Date(new Date().setHours(12, 1, 0, 0))); return /instant|min|h$/.test(x) ? "aujourd'hui" : /^\d/.test(x) ? `le ${x}` : /^(hier|il)/.test(x) ? x : `${x} dernier` }
