/** Dans Safari sur iPhone : comment installer l'appli sur l'écran d'accueil. */
import { Share, SquarePlus, X } from 'lucide-react'
import { dansTauri } from '../catalogues/http'
import { changerReglage, useReglage } from '../donnees/collection'

/** un iPad récent se présente comme un Mac, mais avec un écran tactile */
const surIphone = !dansTauri && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1))
const installee = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function AstuceIphone() {
  const vue = useReglage('astuce_iphone')
  if (!surIphone || installee || vue) return null
  return (
    <aside className="astuce carte">
      <img src="./icone-iphone.png" alt="" />
      <div>
        <b>Installe Ma Collec' sur ton iPhone</b>
        <p className="doux">Touche <Share aria-label="Partager" /> Partager, puis <SquarePlus aria-hidden="true" /> «&nbsp;Sur l'écran d'accueil&nbsp;». Fais-le avant d'ajouter des titres&nbsp;: l'appli installée ne partage pas sa mémoire avec Safari.</p>
      </div>
      <button className="rond" aria-label="Fermer" onClick={() => void changerReglage('astuce_iphone', 'vue')}><X aria-hidden="true" /></button>
    </aside>
  )
}
