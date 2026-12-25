import type { Titre } from '../modele'
import { ouvrirLien } from './actions'

export function Resume({ t, court }: { t: Pick<Titre, 'resume' | 'resume_source' | 'lien'>; court?: boolean }) {
  return (
    <div className={`resume ${court ? 'court' : ''}`}>
      {t.resume!.split('\n').map((p, i) => <p key={i}>{p}</p>)}
      {t.resume_source && (
        <p className="petit-texte">
          Source&nbsp;: {t.lien ? <a className="lien" href={t.lien} onClick={(e) => { e.preventDefault(); void ouvrirLien(t.lien!) }}>{t.resume_source}</a> : t.resume_source}
        </p>
      )}
    </div>
  )
}
