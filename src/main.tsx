import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/cinzel/latin-ext-700.css'
import '@fontsource/dela-gothic-one/latin-400.css'
import '@fontsource/dela-gothic-one/latin-ext-400.css'
import './styles/base.css'
import './styles/objets.css'
import './styles/ecrans.css'
import { App } from './App'
import { chargerCollection } from './donnees/collection'
import { demarrerSynchro } from './synchro/moteur'

const racine = createRoot(document.getElementById('racine')!)

chargerCollection()
  .then(() => {
    racine.render(<App />)
    demarrerSynchro()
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
