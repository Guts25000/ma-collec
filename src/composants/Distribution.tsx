/** Les personnages et les acteurs d'une œuvre, en rangée. */
import { Pencil, UsersRound } from 'lucide-react'
import type { Titre } from '../modele'
import { Defilant } from './Defilant'
import { ouvrirFeuille } from './fenetre'
import { Portrait } from './Portrait'

export function Distribution({ t, etat, reessayer }: { t: Titre; etat: 'charge' | 'rate' | 'fini'; reessayer: () => void }) {
  const roles = t.distribution ?? []
  const titre = t.type === 'manga' || (roles.length > 0 && roles.every((r) => !r.acteur)) ? 'Personnages' : t.type === 'film' || t.type === 'serie' ? 'Acteurs et personnages' : 'Personnages et voix'
  if (!roles.length && etat === 'charge')
    return (
      <section className="distribution">
        <h2>{titre}</h2>
        <div className="roles">{Array.from({ length: 7 }, (_, i) => <div key={i} className="role"><span className="role-image fantome" /></div>)}</div>
      </section>
    )
  return (
    <section className="distribution">
      <div className="titre-section">
        <h2>{titre}</h2>
        <button className="lien" onClick={() => ouvrirFeuille({ sorte: 'roles', id: t.id })}><Pencil aria-hidden="true" /> {roles.length ? 'Corriger' : 'Ajouter'}</button>
      </div>
      {!roles.length ? (
        <p className="doux distribution-vide"><UsersRound aria-hidden="true" /> {etat === 'rate' ? <span>Le catalogue n'a pas répondu. <button className="lien" onClick={reessayer}>Réessayer</button></span> : 'Pas trouvé qui joue dedans. Tu peux ajouter les personnages toi-même.'}</p>
      ) : (
        <>
          <Defilant nom={titre} className="roles">
            {roles.map((r, i) => (
              <figure className="role" key={`${r.personnage}-${r.acteur}-${i}`}>
                <span className="role-image">
                  <Portrait src={r.image ?? r.photo} nom={r.personnage ?? r.acteur ?? '?'} />
                  {r.image && r.photo && <Portrait className="role-acteur" src={r.photo} nom={r.acteur ?? '?'} />}
                </span>
                <figcaption>
                  <b>{r.personnage ?? r.acteur}</b>
                  {r.personnage && r.acteur && <span>{r.acteur}</span>}
                  {r.vf && <span className="role-vf">VF&nbsp;: {r.vf}</span>}
                </figcaption>
              </figure>
            ))}
          </Defilant>
          {t.distribution_source && <p className="petit-texte">Source&nbsp;: {t.distribution_source}</p>}
        </>
      )}
    </section>
  )
}
