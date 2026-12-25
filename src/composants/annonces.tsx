/** Les petits messages en bas de l'écran (« Supprimé — Annuler »). */
import { boite, useBoite } from '../donnees/etat'

interface Annonce { id: number; texte: string; action?: { nom: string; faire: () => void } }
const annonce = boite<Annonce | null>(null)
let minuteur: ReturnType<typeof setTimeout> | undefined

/** les derniers gestes qu'on peut défaire avec Ctrl+Z */
const annulations: (() => void)[] = []
export function retenirAnnulation(faire: () => void) {
  annulations.push(faire)
  if (annulations.length > 30) annulations.shift()
}
export function annulerLeDernier() {
  const faire = annulations.pop()
  if (!faire) return false
  faire()
  annoncer('Annulé.')
  return true
}

export function annoncer(texte: string, action?: Annonce['action']) {
  if (action?.nom === 'Annuler') retenirAnnulation(action.faire)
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
            <button onClick={() => { const { faire } = a.action!; const i = annulations.lastIndexOf(faire); if (i >= 0) annulations.splice(i, 1); faire(); annonce.changer(null) }}>{a.action.nom}</button>
          )}
        </div>
      )}
    </div>
  )
}
