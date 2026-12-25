/** « Où le regarder », sur la fiche d'un film, d'une série ou d'un animé. */
import { ExternalLink } from 'lucide-react'
import { useProfil, useReglage } from '../donnees/collection'
import { seRegarde, useDispo } from '../donnees/plateformes'
import type { Titre } from '../modele'
import { ouvrirLien } from './actions'

export function OuRegarder({ t }: { t: Titre }) {
  const cle = useReglage('tmdb_cle'), { abonnements } = useProfil(), d = useDispo(t)
  if (!seRegarde(t)) return null
  if (!cle) return t.statut === 'fini' ? null : <section className="carte ou"><h3>Où le regarder</h3><p className="petit-texte">Netflix, Prime, Disney+… Pour le savoir, il faut une clé TMDB gratuite. <a className="lien" href="#/reglages">La brancher</a></p></section>
  if (!d) return null
  // les tiens d'abord
  const inclus = [...d.inclus].sort((a, b) => Number(abonnements.includes(b.nom)) - Number(abonnements.includes(a.nom)))
  if (!inclus.length && !d.payant.length) return t.statut === 'fini' ? null : <section className="carte ou"><h3>Où le regarder</h3><p className="petit-texte">Sur aucune plateforme en France pour l'instant.</p></section>
  return (
    <section className="carte ou">
      <h3>Où le regarder</h3>
      {inclus.length > 0 && <ul>{inclus.map((s) => <li key={s.nom} className={abonnements.includes(s.nom) ? 'a-moi' : ''}>{s.logo ? <img src={s.logo} alt="" /> : <span className="ou-sans-logo" aria-hidden="true">{s.nom[0]}</span>}<span>{s.nom}{abonnements.includes(s.nom) && <i>Dans tes abonnements</i>}</span></li>)}</ul>}
      {d.payant.length > 0 && <p className="petit-texte">{inclus.length ? 'Aussi à louer ou acheter\u00a0: ' : 'À louer ou acheter\u00a0: '}{d.payant.join(', ')}</p>}
      <p className="petit-texte ou-source">En France, d'après {d.lien ? <button className="lien" onClick={() => void ouvrirLien(d.lien!)}>JustWatch <ExternalLink aria-hidden="true" /></button> : 'JustWatch'}</p>
    </section>
  )
}
