/** L'accueil : ce que tu as en cours, quoi lancer ce soir, tes bibliothèques, ce qui sort bientôt. */
import { ArrowRight, CalendarDays, CalendarClock, Dices, Play, Plus, Search } from 'lucide-react'
import { useMemo, type CSSProperties } from 'react'
import imagePiece from '../piece/entree.webp'
import { cleJour } from '../activite'
import { annoncer } from '../composants/annonces'
import { AstuceIphone } from '../composants/AstuceIphone'
import { Jauge } from '../composants/champs'
import { Defilant } from '../composants/Defilant'
import { ICONE_TYPE } from '../composants/icones'
import { Idees } from '../composants/Idees'
import { Livre } from '../composants/livre/Livre'
import { menuTitre } from '../composants/menus'
import { MeubleVide } from '../composants/MeubleVide'
import { MiniMeuble } from '../composants/MiniMeuble'
import { useNombrePrets } from '../cartes/album'
import { CartePenchee } from '../cartes/Carte'
import { lancerBooster } from '../cartes/Ouverture'
import { Paquet } from '../cartes/Paquet'
import { Vitrine } from '../cartes/Vitrine'
import { Page } from '../composants/Page'
import { NouveauxEpisodes } from '../composants/NouveauxEpisodes'
import { PourToi } from '../composants/PourToi'
import { teinteFiche } from '../composants/teintes'
import { Vignette } from '../composants/Vignette'
import { useAVenir } from '../donnees/avenir'
import { modifier, useCollection, useEtageres, useProfil } from '../donnees/collection'
import { useAffiche, useLogo } from '../donnees/images'
import { voirApercu } from './Ajouter'
import { rangerSagas, TuileSaga, useSagas } from './Sagas'
import { anneeDeRetro, finisEn } from './Retro'
import { avancer, episodesDeLaSaison, estAuBout, nomStatut, progressionCourte, TYPES, type Titre } from '../modele'

const recents = (champ: 'modifie_le' | 'ajoute_le' | 'fini_le') => (a: Titre, b: Titre) => (b[champ] ?? '').localeCompare(a[champ] ?? '')

/** Des boosters attendent : on peut en ouvrir un d'ici. */
function BoostersPrets() {
  const n = useNombrePrets()
  if (!n) return null
  return (
    <section className="boosters-prets">
      <button onClick={() => void lancerBooster()} aria-label="Ouvrir un booster"><CartePenchee force={12}><Paquet n={n} /></CartePenchee></button>
      <div><h2>{n > 1 ? `${n} boosters t'attendent` : 'Un booster t’attend'}</h2><p>Six cartes dedans : des œuvres, des persos, des objets, des lieux.</p></div>
      <span className="boutons"><button className="bouton fort" onClick={() => void lancerBooster(false, n)}>{n > 1 ? `Ouvrir les ${n}` : 'Ouvrir'}</button><a className="bouton" href="#/boosters">Voir l'album</a></span>
    </section>
  )
}

/** Les sagas commencées et pas finies. */
function SagasEnCours() {
  const liste = useSagas()?.filter((e) => e.vus > 0 && e.vus < e.titres.length) ?? []
  if (!liste.length) return null
  return (
    <section>
      <div className="titre-section"><h2>Tes sagas</h2><a className="lien" href="#/sagas">Toutes les sagas</a></div>
      <Defilant nom="Tes sagas" className="sets-rangee">{rangerSagas(liste).slice(0, 12).map((e) => <TuileSaga key={e.s.cle} e={e} />)}</Defilant>
    </section>
  )
}

export function Accueil() {
  const titres = useCollection()
  const profil = useProfil()
  const aVenir = useAVenir()
  const enCours = useMemo(() => titres.filter((t) => t.statut === 'en_cours').sort(recents('modifie_le')), [titres])
  const aFaire = useMemo(() => titres.filter((t) => t.statut === 'a_faire').sort(recents('ajoute_le')), [titres])
  const finis = useMemo(() => titres.filter((t) => t.statut === 'fini' && t.fini_le).sort(recents('fini_le')), [titres])

  if (!titres.length) return <Bienvenue />

  const annee = anneeDeRetro()
  const h = new Date().getHours()
  const salut = `${h >= 18 || h < 5 ? 'Bonsoir' : 'Salut'}${profil.pseudo ? ` ${profil.pseudo}` : ''}`

  return (
    <Page titre={salut} className="accueil" sousTitre={new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase())}
      actions={<><a className="rond seul-tel" href="#/calendrier" aria-label="Calendrier"><CalendarDays aria-hidden="true" /></a><a className="bouton" href="#/ajouter"><Search aria-hidden="true" /> Ajouter un titre</a></>}>
      <AstuceIphone />
      <NouveauxEpisodes />
      <BoostersPrets />
      {enCours.length > 0 && (
        <section>
          <h2>Reprendre</h2>
          <Defilant nom="Reprendre" className="reprises">{enCours.map((t) => <Reprise key={t.id} t={t} />)}</Defilant>
        </section>
      )}

      <section>
        <h2>Tes bibliothèques</h2>
        <div className="mini-meubles">{TYPES.map((type) => { const l = titres.filter((t) => t.type === type); return l.length ? <MiniMeuble key={type} type={type} titres={l} /> : null })}</div>
      </section>

      <a className="entrer-piece" href="#/piece">
        <img src={imagePiece} alt="" draggable={false} />
        <span><span><b>Entre dans ta bibliothèque</b><span className="doux">Tes étagères et ta vitrine dans une vraie pièce, au coin du feu.</span></span><span className="bouton verre grand">Entrer <ArrowRight aria-hidden="true" /></span></span>
      </a>

      <Vitrine />

      {annee && finisEn(titres, annee).length > 2 && <AnnonceRetro annee={annee} titres={finisEn(titres, annee)} />}

      {aFaire.length > 1 && <Pioche titres={aFaire} />}

      <PourToi />

      <SagasEnCours />

      {aVenir.length > 0 && (
        <section>
          <div className="titre-section"><h2>Bientôt</h2><a className="lien" href="#/calendrier">Voir le calendrier</a></div>
          <ul className="groupe a-venir">
            {aVenir.slice(0, 5).map(({ t, le, nom }) => {
              const Icone = ICONE_TYPE[t.type]
              return (
                <li key={t.id}><a href={`#/fiche/${t.id}`}><span className="a-venir-icone" data-type={t.type}><Icone aria-hidden="true" /></span><span><b>{t.titre}</b><i>{nom}</i></span><time dateTime={le}><CalendarClock aria-hidden="true" /> {dans(le)}</time></a></li>
              )
            })}
          </ul>
        </section>
      )}

      {finis.length > 0 && (
        <section>
          <h2>Terminés récemment</h2>
          <Defilant nom="Terminés récemment" className="rangee">{finis.slice(0, 24).map((t) => <Vignette key={t.id} t={t} avecType />)}</Defilant>
        </section>
      )}
    </Page>
  )
}

/** « demain », « samedi », « 12 janvier » */
export function dans(jour: string): string {
  const d = new Date(`${jour}T12:00:00`)
  const n = Math.round((Date.parse(`${jour}T12:00:00`) - Date.parse(`${cleJour(new Date())}T12:00:00`)) / 86_400_000)
  if (n === 0) return "aujourd'hui"
  if (n === 1) return 'demain'
  if (n < 7) return d.toLocaleDateString('fr-FR', { weekday: 'long' })
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
}

export const partFaite = (t: Titre): number | null => {
  const p = t.progression ?? 0
  if (t.type === 'serie') { const max = episodesDeLaSaison(t); return max ? p / max : null }
  return t.type !== 'jeu' && t.total ? p / t.total : null
}

/** Une grande carte, comme « À suivre » sur Apple TV. */
function Reprise({ t }: { t: Titre }) {
  const etageres = useEtageres(t.type)
  const affiche = useAffiche(t.affiche)
  const logo = useLogo(t.logo)
  const part = partFaite(t)
  const place = progressionCourte(t)

  async function plusUn() {
    const suite = avancer(t)
    await modifier(t.id, suite)
    if (estAuBout({ ...t, ...suite })) annoncer(`${t.titre}\u00a0: c'était le dernier\u00a0!`, { nom: `Ranger dans «\u00a0${nomStatut('fini', t.type, true)}\u00a0»`, faire: () => void modifier(t.id, { statut: 'fini' }) })
  }

  return (
    <div className="reprise" style={teinteFiche(t)} onContextMenu={(e) => { e.preventDefault(); menuTitre(e, t, etageres) }}>
      <a href={`#/fiche/${t.id}`} aria-label={t.titre}>
        {t.fond ? <img className="reprise-fond" src={t.fond} alt="" draggable={false} /> : affiche && <><img className="reprise-fond floue" src={affiche} alt="" draggable={false} /><img className="reprise-affiche" src={affiche} alt="" draggable={false} /></>}
        <span className="reprise-texte">
          {logo && logo.clarte > 0.35 ? <img src={logo.src} alt="" style={{ aspectRatio: `${logo.l} / ${logo.h}` }} draggable={false} /> : <b>{t.titre}</b>}
          {place && <span>{place}</span>}
          {part !== null && <Jauge part={part} />}
        </span>
      </a>
      {place && !estAuBout(t) && <button className="rond verre" onClick={() => void plusUn()} aria-label={`${t.titre} : avancer d'un`} title={t.type === 'jeu' ? 'Une heure de plus' : t.type === 'manga' ? 'Un tome de plus' : 'Un épisode de plus'}><Plus aria-hidden="true" /></button>}
    </div>
  )
}

/** En décembre et en janvier : le résumé de l'année. */
function AnnonceRetro({ annee, titres }: { annee: number; titres: Titre[] }) {
  const meilleur = [...titres].sort((a, b) => (b.note ?? 0) - (a.note ?? 0))[0]
  return (
    <a className="annonce-retro" href={`#/retro/${annee}`} style={teinteFiche(meilleur)}>
      <span className="annonce-retro-annee" aria-hidden="true">{annee}</span>
      <span className="annonce-retro-texte"><b>Ta rétro {annee} est prête</b><span>{titres.length} titres finis, ton podium, ton mois le plus chargé…</span></span>
      <span className="bouton verre grand"><Play aria-hidden="true" /> Regarder</span>
    </a>
  )
}

/** « Je sais pas quoi lancer » : un éventail de livres pris dans la liste. */
function Pioche({ titres }: { titres: Titre[] }) {
  const cinq = useMemo(() => [...titres].sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, 5), [titres.length])
  return (
    <a className="pioche" href="#/tirage">
      <span className="pioche-livres" aria-hidden="true" style={{ '--n': cinq.length } as CSSProperties}>{cinq.map((t, i) => <span key={t.id} style={{ '--i': i - (cinq.length - 1) / 2 } as CSSProperties}><Livre t={t} echelle={0.62} face /></span>)}</span>
      <span className="pioche-texte"><b>Tu sais pas quoi lancer&nbsp;?</b><span className="doux">{titres.length} titres attendent sur tes étagères.</span></span>
      <span className="bouton fort grand"><Dices aria-hidden="true" /> Choisis pour moi</span>
    </a>
  )
}

/** La toute première ouverture. */
function Bienvenue() {
  return (
    <Page titre="Ma Collec'" className="bienvenue" sousTitre="Tes films, séries, jeux, mangas et animés, rangés comme de vrais livres.">
      <AstuceIphone />
      <MeubleVide type="film">
        <h2>Ta bibliothèque t'attend</h2>
        <a className="bouton fort grand" href="#/ajouter"><Search aria-hidden="true" /> Chercher un premier titre</a>
        <p>Déjà une collec' sur un autre appareil&nbsp;? <a href="#/reglages">Relie les deux</a></p>
      </MeubleVide>
      <Idees type={null} titre="Pour commencer" nombre={21} ouvrir={voirApercu} />
    </Page>
  )
}
