import { createRoot } from 'react-dom/client'
import './styles/base.css'
import './styles/cadre.css'
import './styles/livre.css'
import './styles/meuble.css'
import './styles/ecrans.css'
import './styles/selection.css'
import './styles/cartes.css'
import './styles/plus.css'
import './styles/suivi.css'
import './styles/combat.css'
import { App } from './App'
import { policesPretes } from './composants/livre/polices'
import { dansTauri } from './catalogues/http'
import { ouvrirFeuille } from './composants/fenetre'
import { verifierLesVitres } from './composants/vitres'
import { changerReglage, chargerCollection, reglages, tousLesTitres } from './donnees/collection'
import { enrichirLaCollec } from './donnees/enrichir'
import { chercherMaj } from './donnees/maj'
import { assurerCompteur } from './cartes/album'
import { demarrerSynchro } from './synchro/moteur'

const racine = createRoot(document.getElementById('racine')!)
verifierLesVitres()

// les titres sont mesurés pour tenir sur les tranches : il faut d'abord que les écritures soient là
Promise.all([chargerCollection(), Promise.race([policesPretes(), new Promise((suite) => setTimeout(suite, 1500))])])
  .then(() => {
    racine.render(<App />)
    demarrerSynchro()
    assurerCompteur()
    // après la grosse mise à jour, on présente une fois ce qui a changé (pas à quelqu'un qui découvre l'appli)
    if (reglages.lire().nouveautes !== '3.3') {
      if (tousLesTitres().some((t) => !t.supprime)) setTimeout(() => ouvrirFeuille({ sorte: 'nouveautes' }), 900)
      else void changerReglage('nouveautes', '3.3')
    }
    void enrichirLaCollec()
    setTimeout(() => void chercherMaj(true), 9000)
    if (!dansTauri && import.meta.env.PROD) {
      // version web : l'appli s'ouvre même sans Internet, et le navigateur s'engage à garder la collec'
      void navigator.serviceWorker?.register('./sw.js').catch(() => {})
      void navigator.storage?.persist?.().catch(() => {})
    }
  })
  .catch((e: unknown) => {
    // la base ne s'ouvre pas : on le dit clairement plutôt que d'afficher une page blanche
    racine.render(
      <div className="panne">
        <h1>Ta collec' n'a pas pu s'ouvrir</h1>
        <p>Ferme l'appli et relance-la. Si ça continue, garde ce message&nbsp;:</p>
        <pre>{e instanceof Error ? e.message : String(e)}</pre>
      </div>,
    )
  })
