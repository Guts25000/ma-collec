/** Les petits messages en bas de l'écran (« Supprimé — Annuler »). */
import { boite, useBoite } from '../donnees/etat'

interface Annonce { id: number; texte: string; action?: { nom: string; faire: () => void } }
const annonce = boite<Annonce | null>(null)
let minuteur: ReturnType<typeof setTimeout> | undefined

export function annoncer(texte: string, action?: Annonce['action']) {
  clearTimeout(minuteur)
  const id = Date.now()
  annonce.changer({ id, texte, action })
  minuteur = setTimeout(() => annonce.changer(null), action ? 7000 : 3500)
}

export function Annonces() {
  const a = useBoite(annonce)
  return (
    <div className="annonces" role="status" aria-live="polite">
      {a && (
        <div className="annonce" key={a.id}>
          <span>{a.texte}</span>
          {a.action && (
            <button onClick={() => { a.action!.faire(); annonce.changer(null) }}>{a.action.nom}</button>
          )}
        </div>
      )}
    </div>
  )
}
