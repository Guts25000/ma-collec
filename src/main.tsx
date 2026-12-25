import { createRoot } from 'react-dom/client'
import './styles/base.css'
import './styles/cadre.css'
import './styles/livre.css'
import './styles/meuble.css'
import './styles/ecrans.css'
import { App } from './App'
import { policesPretes } from './composants/livre/polices'
import { dansTauri } from './catalogues/http'
import { chargerCollection } from './donnees/collection'
import { enrichirLaCollec } from './donnees/enrichir'
import { chercherMaj } from './donnees/maj'
import { demarrerSynchro } from './synchro/moteur'

const racine = createRoot(document.getElementById('racine')!)

// les titres sont mesurés pour tenir sur les tranches : il faut d'abord que les écritures soient là
Promise.all([chargerCollection(), Promise.race([policesPretes(), new Promise((suite) => setTimeout(suite, 1500))])])
  .then(() => {
    racine.render(<App />)
    demarrerSynchro()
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
