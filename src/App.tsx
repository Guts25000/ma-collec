import { Library, LayoutGrid, Plus, RefreshCw, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { dansTauri } from './catalogues/http'
import { Annonces } from './composants/annonces'
import { useReglage } from './donnees/collection'
import { useBoite } from './donnees/etat'
import { Accueil } from './ecrans/Accueil'
import { Ajouter } from './ecrans/Ajouter'
import { Collec } from './ecrans/Collec'
import { Fiche } from './ecrans/Fiche'
import { Reglages } from './ecrans/Reglages'
import { Tirage } from './ecrans/Tirage'
import { aller, useRoute } from './route'
import { etatSynchro } from './synchro/moteur'

const MENU = [
  { ecran: 'accueil', nom: 'Étagère', adresse: '#/', Icone: Library },
  { ecran: 'collec', nom: "Collec'", adresse: '#/collec', Icone: LayoutGrid },
  { ecran: 'ajouter', nom: 'Ajouter', adresse: '#/ajouter', Icone: Plus },
  { ecran: 'reglages', nom: 'Réglages', adresse: '#/reglages', Icone: SlidersHorizontal },
] as const

export function App() {
  const route = useRoute()
  const scene = useRef<HTMLElement>(null)
  useTheme()
  useRaccourcis()

  // chaque écran retrouve sa position quand on y revient
  const ecranCle = route.ecran === 'ajouter' && route.detail === 'apercu' ? 'ajouter/' : `${route.ecran}/${route.detail}`
  const positions = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const el = scene.current!
    el.scrollTop = route.sens === 'recule' ? (positions.current.get(ecranCle) ?? 0) : 0
    const retenir = () => positions.current.set(ecranCle, el.scrollTop)
    el.addEventListener('scroll', retenir, { passive: true })
    return () => el.removeEventListener('scroll', retenir)
  }, [ecranCle])

  const actif = route.ecran === 'fiche' ? 'collec' : route.ecran === 'tirage' ? 'accueil' : route.ecran

  return (
    <div className={`appli ecran-${route.ecran}`}>
      <nav className="menu" aria-label="Menu">
        <p className="logo" aria-hidden="true">Ma<br />Collec'</p>
        <ul>
          {MENU.map(({ ecran, nom, adresse, Icone }) => (
            <li key={ecran}><a href={adresse} aria-current={actif === ecran ? 'page' : undefined}><Icone aria-hidden="true" /><span>{nom}</span></a></li>
          ))}
        </ul>
        <VoyantSynchro />
      </nav>
      <main className="scene" ref={scene} key="scene">
        {route.ecran === 'accueil' && <Accueil />}
        {route.ecran === 'collec' && <Collec />}
        {route.ecran === 'ajouter' && <Ajouter detail={route.detail} />}
        {route.ecran === 'fiche' && <Fiche key={route.detail} id={route.detail} />}
        {route.ecran === 'reglages' && <Reglages />}
        {route.ecran === 'tirage' && <Tirage />}
      </main>
      <Annonces />
    </div>
  )
}

function VoyantSynchro() {
  const etat = useBoite(etatSynchro)
  if (etat.phase === 'eteinte') return null
  return (
    <a className={`voyant ${etat.phase}`} href="#/reglages">
      {etat.phase === 'erreur' ? <TriangleAlert aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
      <span>{{ ok: 'Synchronisé', encours: 'Synchro…', attente: 'En attente de réseau', erreur: 'Synchro en panne' }[etat.phase]}</span>
    </a>
  )
}

function useTheme() {
  const choix = useReglage('theme') ?? 'sombre'
  useEffect(() => {
    const clairSysteme = matchMedia('(prefers-color-scheme: light)')
    const appliquer = () => {
      const theme = choix === 'auto' ? (clairSysteme.matches ? 'clair' : 'sombre') : choix
      document.documentElement.dataset.theme = theme
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'clair' ? '#bcd6d2' : '#08262e')
      // la barre de titre de la fenêtre suit aussi
      if (dansTauri) void import('@tauri-apps/api/window').then((w) => w.getCurrentWindow().setTheme(theme === 'clair' ? 'light' : 'dark')).catch(() => {})
    }
    appliquer()
    clairSysteme.addEventListener('change', appliquer)
    return () => clairSysteme.removeEventListener('change', appliquer)
  }, [choix])
}

/** Sur PC : « / » ouvre la recherche. */
function useRaccourcis() {
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const ici = e.target as HTMLElement
      if (e.key !== '/' || ici.closest('input, textarea, select') || document.querySelector('dialog[open]')) return
      e.preventDefault()
      aller('#/ajouter')
      requestAnimationFrame(() => document.getElementById('ajouter-recherche')?.focus())
    }
    addEventListener('keydown', touche)
    return () => removeEventListener('keydown', touche)
  }, [])
}
