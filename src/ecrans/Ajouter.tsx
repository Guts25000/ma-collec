/** Chercher un titre dans les catalogues et l'ajouter, ou l'ajouter à la main. */
import { ArrowLeft, Check, Plus, Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { chercher, completer, type Resultat } from '../catalogues'
import { ouvrirLien } from '../composants/actions'
import { annoncer } from '../composants/annonces'
import { ChoixStatut } from '../composants/champs'
import { couleursDeLAffiche } from '../composants/couleurs'
import { Defilant } from '../composants/Defilant'
import { Formulaire } from '../composants/Formulaire'
import { Affiche, Boitier, decor } from '../composants/objets'
import { ajouter, modifier, reglages, supprimer, trouver, trouverSemblable, useCollection, useReglage } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import { NOM_STATUT, NOM_TYPE, nouveauTitre, presentation, TYPES, type Statut, type Titre, type TypeOeuvre } from '../modele'
import { aller, retour } from '../route'

/** gardés en mémoire pour retrouver sa recherche en revenant d'une fiche */
const saisie = boite('')
const filtreType = boite<TypeOeuvre | null>(null)
const choisi = boite<Resultat | null>(null)

export function Ajouter({ detail }: { detail: string }) {
  const texte = useBoite(saisie)
  const type = useBoite(filtreType)
  const apercu = useBoite(choisi)
  const champ = useRef<HTMLInputElement>(null)
  const cherche = useRetard(texte.trim(), 350)

  useEffect(() => {
    if (matchMedia('(pointer: fine)').matches || !saisie.lire()) champ.current?.focus()
  }, [])

  if (detail === 'main') return <AjoutALaMain />

  return (
    <div className="page ajouter">
      <h1 className="invisible">Ajouter un titre</h1>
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
        <p className="ajouter-aide">Tape un nom&nbsp;: les cinq catalogues sont fouillés en même temps.</p>
      ) : (
        <Resultats key={type ?? 'tout'} recherche={cherche} types={type ? [type] : TYPES} />
      )}

      <p className="ajouter-main">
        Tu ne le trouves pas&nbsp;? <a className="lien" href="#/ajouter/main">Ajoute-le à la main</a>
      </p>

      {detail === 'apercu' && apercu && <Apercu r={apercu} />}
    </div>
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

const Fantomes = () => <>{Array.from({ length: 6 }, (_, i) => <div key={i} className="vignette fantome"><span className="vignette-image" /></div>)}</>

function Carte({ r }: { r: Resultat }) {
  const present = trouverSemblable(useCollection(), r)
  const visuel = { titre: r.titre, type: r.type, affiche: r.affiche, couleurs: null }
  const ouvrir = () => {
    if (present) return aller(`#/fiche/${present.id}`)
    choisi.changer(r)
    aller('#/ajouter/apercu')
  }
  return (
    <div className="vignette resultat">
      <button className="vignette-image" onClick={ouvrir} aria-label={`${r.titre}${r.annee ? `, ${r.annee}` : ''}`}><Affiche t={visuel} /></button>
      {present ? (
        <span className="rond present" title={`Déjà dans ta collec'\u00a0: ${NOM_STATUT[present.statut]}`}><Check aria-hidden="true" /></span>
      ) : (
        <button className="rond" onClick={() => void ajouterVite(r)} aria-label={`Ajouter ${r.titre} à faire`} title="Ajouter à faire"><Plus aria-hidden="true" /></button>
      )}
      <span className="vignette-titre">{r.titre}</span>
      <span className="vignette-info">{[r.annee, r.precision].filter(Boolean).join(', ')}</span>
    </div>
  )
}

/** Ajoute tout de suite avec ce qu'on sait, puis complète (résumé français, couleurs…) en arrière-plan. */
async function enregistrer(r: Resultat, statut: Statut, dejaComplet?: Partial<Titre>): Promise<Titre> {
  const cleTmdb = reglages.lire().tmdb_cle ?? null
  const t = await ajouter({ ...r.infos, ...dejaComplet, type: r.type, titre: dejaComplet?.titre ?? r.titre, statut })
  void (async () => {
    const [infos, couleurs] = await Promise.all([
      dejaComplet ? {} : completer(r, cleTmdb).catch(() => ({})),
      t.couleurs ? null : r.affiche ? couleursDeLAffiche(r.affiche) : null,
    ])
    const plus = { ...infos, ...(couleurs ? { couleurs } : {}) }
    if (Object.keys(plus).length && trouver(t.id)) await modifier(t.id, plus)
  })()
  return t
}

async function ajouterVite(r: Resultat) {
  const t = await enregistrer(r, 'a_faire')
  annoncer(`${t.titre} est dans «\u00a0À faire\u00a0».`, { nom: 'Annuler', faire: () => void supprimer(t.id) })
}

/** La fiche avant ajout : tu vérifies que c'est le bon, puis tu choisis où le ranger. */
function Apercu({ r }: { r: Resultat }) {
  const boite = useRef<HTMLDialogElement>(null)
  const cleTmdb = useReglage('tmdb_cle')
  const [infos, setInfos] = useState<Partial<Titre> | null>(null)
  const [couleurs, setCouleurs] = useState<string[] | null>(null)

  useEffect(() => {
    boite.current?.showModal()
    const coupure = new AbortController()
    completer(r, cleTmdb, coupure.signal)
      .catch(() => ({}))
      .then((i) => { if (!coupure.signal.aborted) setInfos(i) })
    if (r.affiche) void couleursDeLAffiche(r.affiche).then((c) => { if (!coupure.signal.aborted) setCouleurs(c) })
    return () => coupure.abort()
  }, [r, cleTmdb])

  const t = nouveauTitre({ ...r.infos, ...infos, type: r.type, titre: infos?.titre ?? r.titre, couleurs })

  async function ranger(statut: Statut) {
    const cree = await enregistrer(r, statut, infos ? { ...infos, couleurs } : undefined)
    if (statut === 'a_faire') {
      annoncer(`${cree.titre} est dans «\u00a0À faire\u00a0».`, { nom: 'Voir la fiche', faire: () => aller(`#/fiche/${cree.id}`) })
      retour('#/ajouter')
    } else aller(`#/fiche/${cree.id}`, true)
  }

  return (
    <dialog ref={boite} className="apercu" style={decor(t)} onCancel={(e) => { e.preventDefault(); retour('#/ajouter') }}
      onClick={(e) => { if (e.target === e.currentTarget) retour('#/ajouter') }}>
      <div className="apercu-contenu">
        <button className="rond fermer" onClick={() => retour('#/ajouter')} aria-label="Fermer"><X /></button>
        <Boitier key={r.cle} t={{ ...t, affiche: r.affiche }} />
        <div className="apercu-texte">
          <h2>{t.titre}</h2>
          <p className="apercu-info">{presentation(t)}</p>
          {infos === null ? <p className="attente-texte" aria-label="Chargement du résumé"><i /><i /><i /></p> : t.resume && <Resume t={t} court />}
          <p className="apercu-question">Tu le ranges où&nbsp;?</p>
          <ChoixStatut nom="Ajouter dans" valeur={null} changer={(s) => void ranger(s)} />
        </div>
      </div>
    </dialog>
  )
}

export function Resume({ t, court }: { t: Titre; court?: boolean }) {
  return (
    <div className={`resume ${court ? 'court' : ''}`}>
      {t.resume!.split('\n').map((p, i) => <p key={i}>{p}</p>)}
      {t.resume_source && (
        <p className="doux">
          Source&nbsp;: {t.lien ? <a className="lien" href={t.lien} onClick={(e) => { e.preventDefault(); void ouvrirLien(t.lien!) }}>{t.resume_source}</a> : t.resume_source}
        </p>
      )}
    </div>
  )
}

function AjoutALaMain() {
  const type = filtreType.lire() ?? 'film'
  return (
    <div className="page">
      <button className="retour" onClick={() => retour('#/ajouter')}><ArrowLeft aria-hidden="true" /> Retour à la recherche</button>
      <h1>Ajouter à la main</h1>
      <Formulaire
        depart={{ type, titre: saisie.lire().trim(), date_sortie: null, auteur: null, genres: [], resume: null, affiche: null }}
        bouton="Ajouter"
        annuler={() => retour('#/ajouter')}
        valider={(s) => void (async () => {
          const couleurs = s.affiche ? await couleursDeLAffiche(s.affiche) : null
          const t = await ajouter({ ...s, couleurs })
          annoncer(`${t.titre} est dans «\u00a0À faire\u00a0».`)
          aller(`#/fiche/${t.id}`, true)
        })()}
      />
    </div>
  )
}
