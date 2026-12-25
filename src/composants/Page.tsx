/** Le cadre commun des écrans : grand titre, puis petite barre dépolie quand on descend. */
import type { ReactNode } from 'react'

export function Page({ titre, sousTitre, actions, avant, className = '', children }: { titre: string; sousTitre?: ReactNode; actions?: ReactNode; avant?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={`page ${className}`}>
      <header className="page-barre">
        <div className="page-avant">{avant}</div>
        <span className="page-petit" aria-hidden="true">{titre}</span>
        <div className="page-actions">{actions}</div>
      </header>
      <div className="page-titre">
        <h1>{titre}</h1>
        {sousTitre && <p className="doux">{sousTitre}</p>}
      </div>
      {children}
    </div>
  )
}
