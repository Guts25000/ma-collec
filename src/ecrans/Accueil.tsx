/** L'accueil : ton étagère. Ce qui est en cours montre sa couverture, le reste est rangé par la tranche. */
import { Dices, Plus, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { Defilant } from '../composants/Defilant'
import { Affiche, Tranche } from '../composants/objets'
import { modifier, useCollection } from '../donnees/collection'
import { avancer, estAuBout, NOM_TYPE, progressionCourte, type Titre } from '../modele'
import { annoncer } from '../composants/annonces'
import { Chat } from '../composants/Chat'
import { filtres, FILTRES_VIDES } from './Collec'

const recents = (champ: 'modifie_le' | 'ajoute_le' | 'fini_le') => (a: Titre, b: Titre) => (b[champ] ?? '').localeCompare(a[champ] ?? '')

export function Accueil() {
  const titres = useCollection()
  const enCours = titres.filter((t) => t.statut === 'en_cours').sort(recents('modifie_le'))
  const aFaire = titres.filter((t) => t.statut === 'a_faire').sort(recents('ajoute_le'))
  const finis = titres.filter((t) => t.statut === 'fini').sort(recents('fini_le'))

  if (!titres.length) return <EtagereVide />

  return (
    <div className="accueil">
      <LienRecherche />
      <h1 className="invisible">Ton étagère</h1>

      <Planche nom="En cours" compte={enCours.length} vide={!enCours.length && 'Rien en cours. Pioche dans «\u00a0À faire\u00a0» pour commencer quelque chose.'}>
        {enCours.map((t) => <EnFacade key={t.id} t={t} />)}
      </Planche>

      <Planche
        nom="À faire"
        compte={aFaire.length}
        vide={!aFaire.length && 'Ta liste est vide. Ajoute ce que tu veux voir, jouer ou lire plus tard.'}
        action={aFaire.length > 1 && <a className="bouton fort" href="#/tirage"><Dices aria-hidden="true" /> Je sais pas quoi lancer</a>}
      >
        {aFaire.map((t) => <Tranche key={t.id} t={t} />)}
      </Planche>

      {finis.length > 0 && (
        <Planche
          nom="Finis"
          compte={finis.length}
          action={
            <a className="bouton" href="#/collec" onClick={() => filtres.changer({ ...FILTRES_VIDES, statut: 'fini' })}>Tout voir</a>
          }
        >
          {finis.slice(0, 60).map((t) => <Tranche key={t.id} t={t} note />)}
        </Planche>
      )}
    </div>
  )
}

const LienRecherche = () => (
  <a className="lien-recherche" href="#/ajouter">
    <Search aria-hidden="true" />
    <span>Film, série, jeu, manga, animé</span>
  </a>
)

function Planche({ nom, compte, action, vide, children }: { nom: string; compte: number; action?: ReactNode; vide?: string | false; children: ReactNode }) {
  return (
    <section className="planche" aria-label={nom}>
      <div className="planche-nom">
        <h2>{nom}</h2>
        {compte > 0 && <span className="planche-compte">{compte}</span>}
        {action && <div className="planche-action">{action}</div>}
      </div>
      {vide ? <p className="planche-vide">{vide}</p> : <Defilant nom={nom} className="rayon">{children}</Defilant>}
      <div className="bois" aria-hidden="true" />
    </section>
  )
}

/** Un titre en cours : couverture visible, et une étiquette au bord de la planche pour avancer d'un cran. */
function EnFacade({ t }: { t: Titre }) {
  const progression = progressionCourte(t)
  const auBout = estAuBout(t)

  async function plusUn() {
    const suite = avancer(t)
    await modifier(t.id, suite)
    if (estAuBout({ ...t, ...suite })) {
      annoncer(`${t.titre}\u00a0: c'était le dernier\u00a0!`, {
        nom: 'Ranger dans les finis',
        faire: () => void modifier(t.id, { statut: 'fini' }),
      })
    }
  }

  return (
    <div className="facade">
      <a href={`#/fiche/${t.id}`} aria-label={t.titre}><Affiche t={t} /></a>
      <div className="etiquette" data-type={t.type}>
        <span>{progression ?? NOM_TYPE[t.type].un}</span>
        {progression && !auBout && (
          <button onClick={() => void plusUn()} aria-label={`${t.titre} : avancer d'un`}><Plus aria-hidden="true" /></button>
        )}
      </div>
    </div>
  )
}

function EtagereVide() {
  return (
    <div className="accueil accueil-vide">
      <div className="bienvenue">
        <h1>Ton étagère est vide</h1>
        <p>Cherche un premier titre&nbsp;: l'affiche, le résumé et la date se remplissent tout seuls.</p>
        <LienRecherche />
      </div>
      <div className="planche">
        <div className="rayon rayon-vide"><Chat /></div>
        <div className="bois" aria-hidden="true" />
      </div>
      <div className="planche">
        <div className="rayon rayon-vide" />
        <div className="bois" aria-hidden="true" />
      </div>
    </div>
  )
}
