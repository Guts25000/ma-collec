/** Chercher un titre dans les catalogues et l'ajouter, ou l'ajouter à la main. */
import { ArrowLeft, Check, ImagePlus, Plus, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { chercher, completer, identifier, retrouver, type Resultat } from '../catalogues'
import { ajouterVite, enregistrer, gardeImage } from '../composants/ajout'
import { annoncer } from '../composants/annonces'
import { ChoixStatut, depuisJour } from '../composants/champs'
import { couleursDeLAffiche } from '../composants/couleurs'
import { Defilant } from '../composants/Defilant'
import { Formulaire } from '../composants/Formulaire'
import { Idees } from '../composants/Idees'
import { GrandLivre } from '../composants/livre/GrandLivre'
import { Page } from '../composants/Page'
import { Resume } from '../composants/Resume'
import { ouvrirMenu } from '../composants/menu'
import { ICONE_STATUT } from '../composants/menus'
import { ICONE_TYPE } from '../composants/icones'
import { TAILLES_CATALOGUE } from '../catalogues/tailles'
import { changerImageResultat } from '../cartes/autresImages'
import { useImagesChoisies } from '../donnees/imagesChoisies'
import { teinteFiche } from '../composants/teintes'
import { Affiche, Vignette } from '../composants/Vignette'
import { ajouter, trouverSemblable, useCollection, useReglage } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import { NOM_TYPE, nomStatut, nouveauTitre, presentation, STATUTS, TYPES, type Statut, type Titre, type TypeOeuvre } from '../modele'
import { aller, retour } from '../route'

/** gardés en mémoire pour retrouver sa recherche en revenant d'une fiche */
const saisie = boite('')
export const filtreType = boite<TypeOeuvre | null>(null)
const choisi = boite<Resultat | null>(null)

/** Ouvre l'écran Ajouter avec cette recherche déjà lancée. */
export function chercherPourAjouter(texte: string) {
  filtreType.changer(null)
  saisie.changer(texte)
  aller('#/ajouter')
}

/** Ouvre l'aperçu d'un titre avant de l'ajouter. */
export function voirApercu(r: Resultat, adresse = '#/ajouter/apercu') {
  choisi.changer(r)
  aller(adresse)
}
/** L'aperçu par-dessus un autre écran (le catalogue). */
export function ApercuOuvert() {
  const r = useBoite(choisi)
  const choisie = useImagesChoisies().get(r?.cle ?? '')
  // une image changée depuis l'aperçu se voit tout de suite, et suit le titre dans la collec'
  const avecImage = useMemo(() => r && (choisie && choisie !== r.affiche ? { ...r, affiche: choisie, infos: { ...r.infos, affiche: choisie, affiche_origine: r.infos.affiche_origine ?? r.infos.affiche ?? null } } : r), [r, choisie])
  return avecImage && <Apercu r={avecImage} changer={() => changerImageResultat(avecImage)} />
}

export function Ajouter({ detail }: { detail: string }) {
  const texte = useBoite(saisie)
  const type = useBoite(filtreType)
  const apercu = useBoite(choisi)
  const champ = useRef<HTMLInputElement>(null)
  const cherche = useRetard(texte.trim(), 350)
  const collection = useCollection()
  const derniers = useMemo(() => collection.filter((t) => !type || t.type === type).sort((a, b) => (a.ajoute_le < b.ajoute_le ? 1 : -1)).slice(0, 14), [collection, type])

  useEffect(() => {
    if (matchMedia('(pointer: fine)').matches || !saisie.lire()) champ.current?.focus()
  }, [])

  if (detail === 'main') return <AjoutALaMain />

  return (
    <Page titre="Ajouter" className="ajouter">
      <div className="ajouter-tete">
        <label className="champ-recherche grand">
          <Search aria-hidden="true" />
          <input
            ref={champ}
            id="ajouter-recherche"
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            placeholder="Film, série, jeu, manga, animé"
            aria-label="Chercher un titre à ajouter"
            value={texte}
            onChange={(e) => saisie.changer(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          />
          {texte && <button className="rond" aria-label="Effacer la recherche" onClick={() => { saisie.changer(''); champ.current?.focus() }}><X /></button>}
        </label>
        <div className="puces" role="group" aria-label="Chercher seulement">
          <button className="puce" aria-pressed={!type} onClick={() => filtreType.changer(null)}><span>Tout</span></button>
          {TYPES.map((t) => (
            <button key={t} className="puce" data-type={t} aria-pressed={type === t} onClick={() => filtreType.changer(type === t ? null : t)}><span>{NOM_TYPE[t].plusieurs}</span></button>
          ))}
        </div>
      </div>

      {cherche.length < 2 ? (
        <>
          <p className="ajouter-aide doux">Tape un nom&nbsp;: films, séries, jeux, mangas et animés sont fouillés en même temps.</p>
          <VersCatalogue />
          {derniers.length > 0 && <section className="derniers"><h2>Tes derniers ajouts</h2><Defilant nom="Tes derniers ajouts" className="rangee">{derniers.map((t) => <Vignette key={t.id} t={t} avecType />)}</Defilant></section>}
          <Idees key={type ?? 'tout'} type={type} titre="Pour remplir tes étagères" ouvrir={voirApercu} />
        </>
      ) : (
        <Resultats key={type ?? 'tout'} recherche={cherche} types={type ? [type] : TYPES} />
      )}

      <p className="ajouter-main">
        Tu ne le trouves pas&nbsp;? <a className="lien" href="#/ajouter/main">Ajoute-le à la main</a>
      </p>

      {detail === 'apercu' && apercu && <Apercu r={apercu} />}
    </Page>
  )
}

/** Pas besoin de se rappeler des noms : on se balade. */
export function VersCatalogue() {
  return (
    <section className="derniers">
      <h2>Te balader dans le catalogue</h2>
      <nav className="vers-catalogue" aria-label="Catalogues">
        {TYPES.map((t) => { const Icone = ICONE_TYPE[t]; return <a key={t} href={`#/catalogue/${t}`} data-type={t}><Icone aria-hidden="true" /><b>{NOM_TYPE[t].plusieurs}</b><span>{TAILLES_CATALOGUE[t]}</span></a> })}
      </nav>
    </section>
  )
}

/** Attend que tu aies fini de taper avant de lancer la recherche. */
function useRetard(valeur: string, ms: number): string {
  const [v, setV] = useState(valeur)
  useEffect(() => {
    const t = setTimeout(() => setV(valeur), ms)
    return () => clearTimeout(t)
  }, [valeur, ms])
  return v
}

type Etat = { phase: 'attente' } | { phase: 'ok'; liste: Resultat[] } | { phase: 'erreur'; message: string }

function Resultats({ recherche, types }: { recherche: string; types: TypeOeuvre[] }) {
  const [etats, setEtats] = useState<Partial<Record<TypeOeuvre, Etat>>>({})
  const [essai, setEssai] = useState(0)
  const cleTmdb = useReglage('tmdb_cle')

  useEffect(() => {
    const coupure = new AbortController() // si tu retapes, on abandonne les recherches en cours
    setEtats({})
    for (const type of types) {
      chercher(type, recherche, cleTmdb, coupure.signal)
        .then((liste): Etat => ({ phase: 'ok', liste }))
        .catch((e: unknown): Etat => ({ phase: 'erreur', message: e instanceof Error ? e.message : String(e) }))
        .then((etat) => { if (!coupure.signal.aborted) setEtats((avant) => ({ ...avant, [type]: etat })) })
    }
    return () => coupure.abort()
  }, [recherche, types.join(), cleTmdb, essai])

  const lire = (t: TypeOeuvre): Etat => etats[t] ?? { phase: 'attente' }
  const fini = types.every((t) => lire(t).phase !== 'attente')
  const trouves = types.filter((t) => { const e = lire(t); return e.phase === 'ok' && e.liste.length > 0 })

  if (fini && !trouves.length && types.every((t) => lire(t).phase === 'ok'))
    return <div className="rien"><p>Rien trouvé pour «&nbsp;{recherche}&nbsp;». Vérifie l'orthographe, ou essaie le titre original.</p></div>

  return (
    <div className="resultats">
      {types.map((type) => {
        const etat = lire(type)
        if (etat.phase === 'ok' && !etat.liste.length) return null
        return (
          <section key={type} aria-label={NOM_TYPE[type].plusieurs}>
            <h2 data-type={type}>{NOM_TYPE[type].plusieurs}</h2>
            {etat.phase === 'erreur' ? (
              <p className="erreur">Ce catalogue n'a pas répondu. {etat.message} <button className="lien" onClick={() => setEssai((n) => n + 1)}>Réessayer</button></p>
            ) : types.length === 1 ? (
              <div className="grille">{etat.phase === 'attente' ? <Fantomes /> : etat.liste.map((r) => <Carte key={r.cle} r={r} />)}</div>
            ) : (
              <Defilant nom={NOM_TYPE[type].plusieurs} className="rangee">{etat.phase === 'attente' ? <Fantomes /> : etat.liste.map((r) => <Carte key={r.cle} r={r} />)}</Defilant>
            )}
          </section>
        )
      })}
    </div>
  )
}

const Fantomes = () => <>{Array.from({ length: 7 }, (_, i) => <div key={i} className="vignette"><span className="affiche fantome" /></div>)}</>

function Carte({ r }: { r: Resultat }) {
  const present = trouverSemblable(useCollection(), r)
  const visuel = { titre: r.titre, type: r.type, affiche: r.affiche, logo: r.infos.logo, couleurs: null }
  const ouvrir = () => {
    if (present) return aller(`#/fiche/${present.id}`)
    voirApercu(r)
  }
  return (
    <div className="vignette resultat" onContextMenu={(e) => {
      if (present) return
      e.preventDefault()
      ouvrirMenu(e, STATUTS.map((s) => ({ nom: nomStatut(s, r.type, s === 'fini' || s === 'abandonne'), Icone: ICONE_STATUT[s], faire: () => void ajouterVite(r, s) })), 'Ajouter dans')
    }}>
      <button className="vignette-bouton" onClick={ouvrir} aria-label={`${r.titre}${r.annee ? `, ${r.annee}` : ''}`}><Affiche t={visuel} /></button>
      {present ? (
        <span className="rond verre present" title={`Déjà dans ta collec'\u00a0: ${nomStatut(present.statut, present.type)}`}><Check aria-hidden="true" /></span>
      ) : (
        <button className="rond verre" onClick={() => void ajouterVite(r)} aria-label={`Ajouter ${r.titre} dans « ${nomStatut('a_faire', r.type)} »`} title={`Ajouter dans « ${nomStatut('a_faire', r.type)} »`}><Plus aria-hidden="true" /></button>
      )}
      <span className="vignette-titre">{r.titre}</span>
      <span className="vignette-info">{[r.annee, r.precision].filter(Boolean).join(', ')}</span>
    </div>
  )
}

/** La fiche avant ajout : tu vérifies que c'est le bon, puis tu choisis où le ranger. */
function Apercu({ r, changer }: { r: Resultat; changer?: () => void }) {
  const boite = useRef<HTMLDialogElement>(null)
  const cleTmdb = useReglage('tmdb_cle')
  const [infos, setInfos] = useState<Partial<Titre> | null>(null)
  const [couleurs, setCouleurs] = useState<string[] | null>(null)
  // un titre fini il y a longtemps ne doit pas atterrir à la date d'aujourd'hui dans le calendrier
  const [quand, setQuand] = useState(false)
  const [date, setDate] = useState('')

  useEffect(() => {
    boite.current?.showModal()
    const coupure = new AbortController()
    const entier = r.classique ? retrouver(r, cleTmdb, coupure.signal) : identifier(r)
    entier.then(async (x) => ({ ...(r.classique ? x.infos : {}), ...(await completer(x, cleTmdb, coupure.signal).catch(() => ({}))) }))
      .catch(() => ({}))
      .then((i) => { if (!coupure.signal.aborted) setInfos(gardeImage(r, i)) })
    if (r.affiche) void couleursDeLAffiche(r.affiche).then((c) => { if (!coupure.signal.aborted) setCouleurs(c) })
    return () => coupure.abort()
  }, [r, cleTmdb])

  const t = nouveauTitre({ ...r.infos, ...infos, type: r.type, titre: infos?.titre ?? r.titre, couleurs })

  async function ranger(statut: Statut, fini_le?: string | null) {
    const cree = await enregistrer(r, statut, infos ? { ...infos, couleurs } : undefined, fini_le)
    if (statut === 'a_faire') {
      annoncer(`${cree.titre} est dans «\u00a0${nomStatut('a_faire', cree.type)}\u00a0».`, { nom: 'Voir la fiche', faire: () => aller(`#/fiche/${cree.id}`) })
      retour('#/ajouter')
    } else aller(`#/fiche/${cree.id}`, true)
  }

  return (
    <dialog ref={boite} className="apercu" style={teinteFiche(t)} onCancel={(e) => { e.preventDefault(); retour('#/ajouter') }}
      onClick={(e) => { if (e.target === e.currentTarget) retour('#/ajouter') }}>
      <div className="apercu-contenu">
        <button className="rond verre fermer" onClick={() => retour('#/ajouter')} aria-label="Fermer"><X aria-hidden="true" /></button>
        <div className="apercu-livre"><GrandLivre key={r.cle} t={{ ...t, affiche: r.affiche }} hauteur={286} />{changer && <button className="bouton verre" onClick={changer}><ImagePlus aria-hidden="true" /> Changer l'image</button>}</div>
        <div className="apercu-texte">
          <h2>{t.titre}</h2>
          <p className="apercu-info">{presentation(t)}</p>
          {infos === null ? <p className="attente-texte" aria-label="Chargement du résumé"><i /><i /><i /></p> : t.resume && <Resume t={t} court />}
          <p className="apercu-question">{quand ? `${nomStatut('fini', r.type)} quand\u00a0?` : `Tu ${r.type === 'serie' ? 'la' : 'le'} ranges où\u00a0?`}</p>
          {quand ? (
            <div className="puces">
              <button className="puce" onClick={() => void ranger('fini', new Date().toISOString())}><span>Aujourd'hui</span></button>
              <button className="puce" onClick={() => void ranger('fini', new Date(Date.now() - 864e5).toISOString())}><span>Hier</span></button>
              <button className="puce" onClick={() => void ranger('fini', null)}><span>Y a longtemps, je sais plus</span></button>
              <label className="puce apercu-date"><span>Le</span><input type="date" aria-label="Date de fin" value={date} max={new Date().toLocaleDateString('sv-SE')} onChange={(e) => setDate(e.target.value)} />{date && <button className="rond accent" aria-label="Valider la date" onClick={(e) => { e.preventDefault(); void ranger('fini', depuisJour(date)) }}><Check aria-hidden="true" /></button>}</label>
            </div>
          ) : (
            <ChoixStatut type={r.type} nom="Ajouter dans" valeur={null} changer={(s) => (s === 'fini' ? setQuand(true) : void ranger(s))} />
          )}
        </div>
      </div>
    </dialog>
  )
}

function AjoutALaMain() {
  const type = filtreType.lire() ?? 'film'
  return (
    <Page titre="Ajouter à la main" avant={<button className="rond" aria-label="Retour à la recherche" onClick={() => retour('#/ajouter')}><ArrowLeft aria-hidden="true" /></button>}>
      <Formulaire
        depart={{ type, titre: saisie.lire().trim(), date_sortie: null, auteur: null, genres: [], resume: null, affiche: null }}
        bouton="Ajouter"
        annuler={() => retour('#/ajouter')}
        valider={(s) => void (async () => {
          const couleurs = s.affiche ? await couleursDeLAffiche(s.affiche) : null
          const t = await ajouter({ ...s, couleurs })
          annoncer(`${t.titre} est dans «\u00a0${nomStatut('a_faire', t.type)}\u00a0».`)
          aller(`#/fiche/${t.id}`, true)
        })()}
      />
    </Page>
  )
}
