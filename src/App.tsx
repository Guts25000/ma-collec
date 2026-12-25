import { CalendarDays, CircleUserRound, Compass, GalleryVerticalEnd, House, LayoutGrid, Library, Plus, RefreshCw, Search, Settings, TriangleAlert, type LucideIcon } from 'lucide-react'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { dansTauri } from './catalogues/http'
import { Annonces, annulerLeDernier } from './composants/annonces'
import { Ascenseur } from './composants/Ascenseur'
import { Avatar } from './composants/Avatar'
import { Feuilles } from './composants/Feuilles'
import { ICONE_TYPE } from './composants/icones'
import { Gagne } from './composants/Gagne'
import { GagneTrophee } from './composants/Trophees'
import { MenuFlottant } from './composants/menu'
import { ouvrirRecherche, Recherche } from './composants/Recherche'
import { useNombrePrets } from './cartes/album'
import { Ouverture } from './cartes/Ouverture'
import { useCollection, useProfil, useReglage } from './donnees/collection'
import { useBoite } from './donnees/etat'
import { Accueil } from './ecrans/Accueil'
import { Ajouter } from './ecrans/Ajouter'
import { Bibliotheque, derniereBiblio } from './ecrans/Bibliotheque'
import { Boosters } from './ecrans/Boosters'
import { Calendrier } from './ecrans/Calendrier'
import { Catalogue, dernierCatalogue } from './ecrans/Catalogue'
import { Combat } from './ecrans/Combat'
import { Collec } from './ecrans/Collec'
import { Compte } from './ecrans/Compte'
import { Fiche } from './ecrans/Fiche'
import { PlusOuMoins } from './ecrans/PlusOuMoins'
import { Sagas } from './ecrans/Sagas'
import { Sets } from './ecrans/Sets'
import { Reglages } from './ecrans/Reglages'
import { Retro } from './ecrans/Retro'
import { Tirage } from './ecrans/Tirage'
import { NOM_TYPE, TYPES, type TypeOeuvre } from './modele'
import { useRoute, type Ecran } from './route'
import { etatSynchro } from './synchro/moteur'

/** la 3D pèse lourd : elle ne se charge qu'en entrant dans la pièce */
const Piece = lazy(() => import('./ecrans/Piece'))

export function App() {
  const route = useRoute()
  const scene = useRef<HTMLElement>(null)
  useApparence()
  useRaccourcis()

  // chaque écran retrouve sa position quand on y revient
  const ecranCle = `${route.ecran}/${route.detail.replace(/\/?apercu$/, '')}`
  const positions = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const el = scene.current!
    el.scrollTop = route.sens === 'recule' ? (positions.current.get(ecranCle) ?? 0) : 0
    const suivre = () => {
      positions.current.set(ecranCle, el.scrollTop)
      el.toggleAttribute('data-defile', el.scrollTop > 30)
    }
    suivre()
    el.addEventListener('scroll', suivre, { passive: true })
    return () => el.removeEventListener('scroll', suivre)
  }, [ecranCle])

  const [debut] = route.detail.split('/')
  const type = TYPES.includes(debut as TypeOeuvre) ? (debut as TypeOeuvre) : 'film'

  return (
    <div className={`appli ecran-${route.ecran}`}>
      <BarreCote ecran={route.ecran} detail={route.detail} />
      <main className="scene" ref={scene}>
        {route.ecran === 'accueil' && <Accueil />}
        {route.ecran === 'biblio' && <Bibliotheque key={type} type={type} />}
        {route.ecran === 'collec' && <Collec />}
        {route.ecran === 'catalogue' && <Catalogue key={type} type={type} apercu={route.detail.endsWith('/apercu')} />}
        {route.ecran === 'boosters' && (/^sets(\/|$)/.test(route.detail) ? <Sets key={route.detail} cle={route.detail.slice(5)} /> : <Boosters />)}
        {route.ecran === 'ajouter' && <Ajouter detail={route.detail} />}
        {route.ecran === 'fiche' && <Fiche key={route.detail} id={route.detail} />}
        {route.ecran === 'calendrier' && <Calendrier />}
        {route.ecran === 'compte' && <Compte />}
        {route.ecran === 'reglages' && <Reglages />}
        {route.ecran === 'tirage' && <Tirage />}
        {route.ecran === 'piece' && <Suspense fallback={<div className="piece-noir" />}><Piece /></Suspense>}
        {route.ecran === 'combat' && <Combat />}
        {route.ecran === 'sagas' && <Sagas key={route.detail} cle={route.detail} />}
        {route.ecran === 'plus-ou-moins' && <PlusOuMoins />}
        {route.ecran === 'retro' && <Retro key={route.detail} annee={Number(route.detail) || new Date().getFullYear()} />}
      </main>
      <Ascenseur scene={scene} />
      <BarreBas ecran={route.ecran} />
      <Feuilles />
      <Recherche />
      <Ouverture />
      <MenuFlottant />
      <Annonces />
      <Gagne />
      <GagneTrophee />
    </div>
  )
}

function Lien({ adresse, nom, Icone, actif, type, nombre, pastille }: { pastille?: number; adresse: string; nom: string; Icone: LucideIcon; actif: boolean; type?: TypeOeuvre; nombre?: number }) {
  return (
    <li>
      <a href={adresse} data-type={type} aria-current={actif ? 'page' : undefined}>
        <Icone aria-hidden="true" /><span>{nom}</span>{!!nombre && <i className="chiffres">{nombre}</i>}{!!pastille && <i className="pastille">{pastille}</i>}
      </a>
    </li>
  )
}

/** Sur PC : la barre de côté, comme dans Musique ou Livres sur Mac. */
function BarreCote({ ecran, detail }: { ecran: Ecran; detail: string }) {
  const titres = useCollection()
  const profil = useProfil()
  const prets = useNombrePrets()
  const typeCatalogue = useBoite(dernierCatalogue)
  const nombres = useMemo(() => {
    const n = Object.fromEntries(TYPES.map((t) => [t, 0])) as Record<TypeOeuvre, number>
    for (const t of titres) n[t.type]++
    return n
  }, [titres])
  // sur une fiche, on garde allumée la bibliothèque d'où elle vient
  const typeOuvert = ecran === 'biblio' ? detail : ecran === 'fiche' ? titres.find((t) => t.id === detail)?.type : null

  return (
    <nav className="barre-cote" aria-label="Menu">
      <p className="logo"><img src="./icone.png" alt="" /> Ma Collec'</p>
      <button className="barre-recherche" onClick={ouvrirRecherche}><Search aria-hidden="true" /><span>Rechercher</span><kbd>{/Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd></button>
      <ul>
        <Lien adresse="#/" nom="Accueil" Icone={House} actif={['accueil', 'tirage', 'retro', 'piece'].includes(ecran)} />
        <Lien adresse="#/ajouter" nom="Ajouter" Icone={Plus} actif={ecran === 'ajouter'} />
        <Lien adresse={`#/catalogue/${typeCatalogue}`} nom="Catalogue" Icone={Compass} actif={ecran === 'catalogue' || ecran === 'sagas'} />
        <Lien adresse="#/boosters" nom="Boosters" Icone={GalleryVerticalEnd} actif={['boosters', 'plus-ou-moins', 'combat'].includes(ecran)} pastille={prets} />
        <Lien adresse="#/calendrier" nom="Calendrier" Icone={CalendarDays} actif={ecran === 'calendrier'} />
      </ul>
      <h2 id="menu-biblio">Bibliothèques</h2>
      <ul aria-labelledby="menu-biblio">
        {TYPES.map((t) => <Lien key={t} adresse={`#/biblio/${t}`} nom={NOM_TYPE[t].plusieurs} Icone={ICONE_TYPE[t]} type={t} nombre={nombres[t]} actif={typeOuvert === t} />)}
        <Lien adresse="#/collec" nom="Tout" Icone={LayoutGrid} nombre={titres.length} actif={ecran === 'collec'} />
      </ul>
      <div className="barre-bas-cote">
        <a className="puce-profil" href="#/compte" aria-current={ecran === 'compte' ? 'page' : undefined}>
          <Avatar profil={profil} taille={34} />
          <span><b>{profil.pseudo || 'Ton compte'}</b><VoyantSynchro /></span>
        </a>
        <a className="rond" href="#/reglages" aria-label="Réglages" aria-current={ecran === 'reglages' ? 'page' : undefined}><Settings aria-hidden="true" /></a>
      </div>
    </nav>
  )
}

/** Sur iPhone : la barre d'onglets flottante. */
function BarreBas({ ecran }: { ecran: Ecran }) {
  const biblio = useBoite(derniereBiblio)
  const prets = useNombrePrets()
  const onglets: [string, string, LucideIcon, Ecran[]][] = [
    ['#/', 'Accueil', House, ['accueil', 'tirage', 'retro', 'calendrier', 'piece']],
    [`#/biblio/${biblio}`, 'Étagères', Library, ['biblio', 'collec', 'fiche']],
    ['#/ajouter', 'Ajouter', Plus, ['ajouter', 'catalogue', 'sagas']],
    ['#/boosters', 'Boosters', GalleryVerticalEnd, ['boosters', 'plus-ou-moins', 'combat']],
    ['#/compte', 'Compte', CircleUserRound, ['compte', 'reglages']],
  ]
  return (
    <nav className="barre-bas" aria-label="Menu">
      {onglets.map(([adresse, nom, Icone, ecrans]) => (
        <a key={nom} href={adresse} aria-current={ecrans.includes(ecran) ? 'page' : undefined}><Icone aria-hidden="true" /><span>{nom}</span>{nom === 'Boosters' && prets > 0 && <i className="pastille">{prets}</i>}</a>
      ))}
    </nav>
  )
}

function VoyantSynchro() {
  const etat = useBoite(etatSynchro)
  if (etat.phase === 'eteinte') return <i>Sur cet appareil</i>
  const [Icone, texte] = { ok: [RefreshCw, 'Synchronisé'], encours: [RefreshCw, 'Synchro…'], attente: [RefreshCw, 'En attente de réseau'], erreur: [TriangleAlert, 'Synchro en panne'] }[etat.phase] as [LucideIcon, string]
  return <i className={`voyant ${etat.phase}`}><Icone aria-hidden="true" />{texte}</i>
}

function useApparence() {
  const choix = useReglage('theme') ?? 'sombre'
  const accent = useReglage('accent') ?? 'bleu'
  useEffect(() => { document.documentElement.dataset.accent = accent }, [accent])
  useEffect(() => {
    const clairSysteme = matchMedia('(prefers-color-scheme: light)')
    const appliquer = () => {
      const theme = choix === 'auto' ? (clairSysteme.matches ? 'clair' : 'sombre') : choix
      document.documentElement.dataset.theme = theme
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'clair' ? '#f5f5f7' : '#0d0d0f')
      // la barre de titre de la fenêtre suit aussi
      if (dansTauri) void import('@tauri-apps/api/window').then((w) => w.getCurrentWindow().setTheme(theme === 'clair' ? 'light' : 'dark')).catch(() => {})
    }
    appliquer()
    clairSysteme.addEventListener('change', appliquer)
    return () => clairSysteme.removeEventListener('change', appliquer)
  }, [choix])
}

/** Sur PC : « / » ou Ctrl+K ouvre la recherche, Ctrl+Z défait le dernier rangement. */
function useRaccourcis() {
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const ici = e.target as HTMLElement
      if (document.querySelector('dialog[open], .menu-voile')) return
      const ecrit = ici.closest?.('input, textarea, select')
      const ctrl = e.ctrlKey || e.metaKey
      if ((e.key.toLowerCase() === 'k' && ctrl) || (e.key === '/' && !ecrit)) ouvrirRecherche()
      else if (!(e.key.toLowerCase() === 'z' && ctrl && !e.shiftKey && !ecrit && annulerLeDernier())) return
      e.preventDefault()
    }
    addEventListener('keydown', touche)
    return () => removeEventListener('keydown', touche)
  }, [])
}
