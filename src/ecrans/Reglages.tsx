/** Les réglages : thème, clé TMDB, synchro, sauvegarde. */
import { Check, Copy, Download, ExternalLink, Monitor, Moon, RefreshCw, Smartphone, Sun, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { renderSVG } from 'uqr'
import scriptSql from '../../supabase/schema.sql?raw'
import { ABONNEMENTS, cleTmdbValide } from '../catalogues/tmdb'
import { copier, enregistrerFichier, ouvrirLien } from '../composants/actions'
import { annoncer } from '../composants/annonces'
import { Page } from '../composants/Page'
import { changerProfil, changerReglage, reglages, useCollection, useProfil, useReglage } from '../donnees/collection'
import { useBoite } from '../donnees/etat'
import { chercherMaj, etatMaj, installerMaj, versionInstallee } from '../donnees/maj'
import { dansTauri } from '../catalogues/http'
import { ImportSteam } from './ImportSteam'
import { creerSauvegarde, importer } from '../donnees/sauvegarde'
import { codeDeLiaison, etatSynchro, lireCodeDeLiaison, seConnecter, seDeconnecter, synchroniser } from '../synchro/moteur'

export function Reglages() {
  return (
    <Page titre="Réglages" className="reglages">
      <Apparence />
      <Synchro />
      <CleTmdb />
      <ImportSteam />
      <Sauvegarde />
      <Version />
      <Sources />
    </Page>
  )
}

const Lien = ({ url, children }: { url: string; children: string }) => (
  <a className="lien" href={url} onClick={(e) => { e.preventDefault(); void ouvrirLien(url) }}>{children}<ExternalLink aria-hidden="true" /></a>
)

/** Les mêmes couleurs que sur Mac. */
const ACCENTS = [['bleu', 'Bleu', '#0a84ff'], ['violet', 'Violet', '#a550f0'], ['rose', 'Rose', '#f0468f'], ['rouge', 'Rouge', '#f0423c'], ['orange', 'Orange', '#f0780a'], ['vert', 'Vert', '#28a849'], ['graphite', 'Graphite', '#7c7c84']] as const

function Apparence() {
  const theme = useReglage('theme') ?? 'sombre'
  const accent = useReglage('accent') ?? 'bleu'
  const choix = [['sombre', 'Sombre', Moon], ['clair', 'Clair', Sun], ['auto', 'Auto', Monitor]] as const
  return (
    <section>
      <h2>Apparence</h2>
      <div className="groupe">
        <div className="rangee-reglage">
          <b>Thème</b>
          <div className="segments" role="radiogroup" aria-label="Thème">
            {choix.map(([cle, nom, Icone]) => (
              <button key={cle} role="radio" aria-checked={theme === cle} onClick={() => void changerReglage('theme', cle)}><Icone aria-hidden="true" /> {nom}</button>
            ))}
          </div>
        </div>
        <div className="rangee-reglage">
          <b>Couleur des boutons</b>
          <div className="pastilles" role="radiogroup" aria-label="Couleur des boutons">
            {ACCENTS.map(([cle, nom, couleur]) => <button key={cle} role="radio" aria-checked={accent === cle} aria-pressed={accent === cle} aria-label={nom} title={nom} style={{ background: couleur }} onClick={() => void changerReglage('accent', cle)} />)}
          </div>
        </div>
      </div>
    </section>
  )
}

function CleTmdb() {
  const cle = useReglage('tmdb_cle')
  const [saisie, setSaisie] = useState('')
  const [etat, setEtat] = useState<'repos' | 'verif' | string>('repos')

  async function valider(e: FormEvent) {
    e.preventDefault()
    const propre = saisie.trim()
    if (!propre) return
    setEtat('verif')
    try {
      if (!(await cleTmdbValide(propre))) return setEtat("TMDB refuse cette clé. Vérifie que tu l'as copiée en entier.")
      await changerReglage('tmdb_cle', propre)
      setSaisie('')
      setEtat('repos')
      annoncer('Clé TMDB enregistrée.')
    } catch (err) {
      setEtat(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <section>
      <h2>Où regarder, et de plus belles images</h2>
      <div className="carte">
      {cle ? (
        <><p className="ok"><Check aria-hidden="true" /> TMDB est branché&nbsp;: affiches en haute définition et résumés en français. <button className="lien" onClick={() => void changerReglage('tmdb_cle', null)}>Retirer la clé</button></p><Abonnements /></>
      ) : (
        <>
          <p>Sans rien faire, les films viennent de Wikipédia et les séries de TVmaze. Avec une clé TMDB gratuite, tu sais <b>où regarder chaque titre</b> (Netflix, Prime, Disney+…), les épisodes ont leur nom français, et tu as des affiches plus nettes, les vrais logos sur les tranches et les photos de tous les acteurs.</p>
          <p><Lien url="https://www.themoviedb.org/settings/api">Créer ma clé sur TMDB</Lien></p>
          <form className="ligne" onSubmit={(e) => void valider(e)}>
            <input id="tmdb-cle" value={saisie} onChange={(e) => setSaisie(e.target.value)} placeholder="Colle ta clé ici" aria-label="Clé TMDB" autoComplete="off" spellCheck={false} />
            <button className="bouton fort" disabled={!saisie.trim() || etat === 'verif'}>{etat === 'verif' ? 'Vérification…' : 'Enregistrer'}</button>
          </form>
          {etat !== 'repos' && etat !== 'verif' && <p className="erreur" role="alert">{etat}</p>}
        </>
      )}
      </div>
    </section>
  )
}

/** Ce que tu paies déjà : sert à trier ta liste « à voir ». */
function Abonnements() {
  const { abonnements } = useProfil()
  const basculer = (n: string) => void changerProfil({ abonnements: abonnements.includes(n) ? abonnements.filter((x) => x !== n) : [...abonnements, n] })
  return (
    <div className="abonnements">
      <h3>Tes abonnements</h3>
      <p className="petit-texte">Coche-les&nbsp;: tu pourras voir d'un coup ce que t'as déjà payé dans ta liste «&nbsp;à voir&nbsp;».</p>
      <div className="puces">{ABONNEMENTS.map((n) => <button key={n} className="puce" aria-pressed={abonnements.includes(n)} onClick={() => basculer(n)}><span>{n}</span></button>)}</div>
    </div>
  )
}

function Synchro() {
  const etat = useBoite(etatSynchro)
  return (
    <section>
      <h2>Synchro PC et téléphone</h2>
      <div className="carte">{etat.phase === 'eteinte' ? <Connexion /> : <Connecte />}</div>
    </section>
  )
}

function CopierScript() {
  return (
    <button className="bouton" onClick={() => void copier(scriptSql).then((ok) => annoncer(ok ? 'Script copié.' : 'Copie impossible sur cet appareil.'))}>
      <Copy aria-hidden="true" /> Copier le script
    </button>
  )
}

function Connexion() {
  const r = useBoite(reglages)
  const [url, setUrl] = useState(r.synchro_url ?? '')
  const [cle, setCle] = useState(r.synchro_cle ?? '')
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [code, setCode] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null)
  // choix → premier (les 4 étapes) ou deuxieme (code de liaison) → compte (appli déjà reliée à un projet)
  const [mode, setMode] = useState<'choix' | 'premier' | 'deuxieme' | 'compte'>(r.synchro_url && r.synchro_cle ? 'compte' : 'choix')

  async function connecter(creer: boolean) {
    setMessage(null)
    const adresse = url.trim()
    if (!/^https?:\/\/[^\s/]+/.test(adresse)) return setMessage({ ok: false, texte: "L'adresse du projet ressemble à https://abcdefgh.supabase.co" })
    if (/^sb_secret_/.test(cle.trim())) return setMessage({ ok: false, texte: "C'est la clé secrète : garde-la pour toi et prends la clé « publishable »." })
    if (!cle.trim() || !email.trim() || !motDePasse) return setMessage({ ok: false, texte: 'Il manque la clé, ton email ou ton mot de passe.' })
    setOccupe(true)
    try {
      const suite = await seConnecter(adresse, cle.trim(), email.trim(), motDePasse, creer)
      if (suite === 'a_confirmer') {
        setMode('compte')
        setMessage({ ok: true, texte: "Compte créé. Ouvre le mail de Supabase et clique sur le lien. Si la page qui s'ouvre ne charge pas, c'est normal : ton compte est validé quand même. Reviens ensuite ici et clique sur « Se connecter »." })
      } else annoncer('Synchro activée.')
    } catch (e) {
      setMessage({ ok: false, texte: e instanceof Error ? e.message : String(e) })
    } finally {
      setOccupe(false)
    }
  }

  function utiliserCode() {
    try {
      const l = lireCodeDeLiaison(code)
      setUrl(l.url ?? '')
      setCle(l.cle ?? '')
      // retenus tout de suite : si on quitte l'écran avant de se connecter, le code n'est pas à recoller
      if (l.url) void changerReglage('synchro_url', l.url)
      if (l.cle) void changerReglage('synchro_cle', l.cle)
      if (l.tmdb) void changerReglage('tmdb_cle', l.tmdb)
      setMessage(null)
      setMode('compte')
      setCode('')
      annoncer('Code reconnu. Plus que ton email et ton mot de passe.')
    } catch (e) {
      setMessage({ ok: false, texte: e instanceof Error ? e.message : String(e) })
    }
  }

  const compte = (
    <>
      <label>Email<input id="synchro-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>Mot de passe<input id="synchro-mdp" type="password" autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} /></label>
    </>
  )

  if (mode === 'choix')
    return (
      <>
        <p>Ta collec' est enregistrée sur cet appareil. Pour la retrouver aussi sur ton autre appareil, il faut un petit serveur gratuit chez Supabase.</p>
        <div className="boutons">
          <button className="bouton fort" onClick={() => setMode('premier')}><RefreshCw aria-hidden="true" /> Activer la synchro</button>
          <button className="bouton" onClick={() => setMode('deuxieme')}><Smartphone aria-hidden="true" /> J'ai un code de liaison</button>
        </div>
      </>
    )

  if (mode === 'deuxieme')
    return (
      <>
        <p>Sur ton premier appareil, ouvre Réglages puis «&nbsp;Relier un autre appareil&nbsp;». Copie le code et colle-le ici.</p>
        <label>Code de liaison<textarea id="synchro-code" rows={3} value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} placeholder="MACOLLEC1.…" /></label>
        {message && <p className="erreur" role="alert">{message.texte}</p>}
        <div className="boutons">
          <button className="bouton fort" onClick={utiliserCode} disabled={!code.trim()}>Utiliser ce code</button>
          <button className="bouton" onClick={() => setMode('choix')}>Annuler</button>
        </div>
      </>
    )

  if (mode === 'compte')
    return (
      <>
        {message && <p className={message.ok ? 'ok' : 'erreur'} role="alert">{message.texte}</p>}
        <p>L'appli est reliée à ton projet Supabase. Mets le même email et le même mot de passe sur tes deux appareils.</p>
        {compte}
        <div className="boutons">
          <button className="bouton fort" disabled={occupe} onClick={() => void connecter(false)}>{occupe ? 'Connexion…' : 'Se connecter'}</button>
          <button className="bouton" disabled={occupe} onClick={() => { setMessage(null); setMode('premier') }}>Revoir les étapes</button>
        </div>
      </>
    )

  return (
    <ol className="etapes">
      <li>
        <h3>Crée ton projet</h3>
        <p>Gratuit, sans carte bancaire. <Lien url="https://supabase.com/dashboard/new">Ouvrir Supabase</Lien></p>
      </li>
      <li>
        <h3>Prépare la base</h3>
        <p>Dans Supabase, ouvre «&nbsp;SQL Editor&nbsp;», colle ce script et clique sur «&nbsp;Run&nbsp;».</p>
        <CopierScript />
      </li>
      <li>
        <h3>Relie l'appli</h3>
        <p>Les deux infos sont dans Supabase, bouton «&nbsp;Connect&nbsp;» en haut de la page du projet.</p>
        <label>Adresse du projet<input id="synchro-url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://abcdefgh.supabase.co" autoComplete="off" spellCheck={false} /></label>
        <label>Clé «&nbsp;publishable&nbsp;»<input id="synchro-cle" value={cle} onChange={(e) => setCle(e.target.value)} placeholder="sb_publishable_…" autoComplete="off" spellCheck={false} /></label>
      </li>
      <li>
        <h3>Ton compte</h3>
        <p>Mets l'email de ton compte Supabase (c'est le seul à qui il envoie le mail de validation) et invente un mot de passe. Tu remettras les mêmes sur ton autre appareil.</p>
        {compte}
        {message && <p className={message.ok ? 'ok' : 'erreur'} role="alert">{message.texte}</p>}
        <div className="boutons">
          <button className="bouton fort" disabled={occupe} onClick={() => void connecter(true)}>{occupe ? 'Connexion…' : 'Créer le compte'}</button>
          <button className="bouton" disabled={occupe} onClick={() => void connecter(false)}>Se connecter</button>
        </div>
      </li>
    </ol>
  )
}

function Connecte() {
  const etat = useBoite(etatSynchro)
  const r = useBoite(reglages)
  const [code, setCode] = useState(false)
  const liaison = useMemo(() => codeDeLiaison({ url: r.synchro_url, cle: r.synchro_cle, tmdb: r.tmdb_cle }), [r])
  if (etat.phase === 'eteinte') return null
  return (
    <>
      <p className={etat.phase === 'erreur' ? 'erreur' : etat.phase === 'attente' ? 'doux' : 'ok'} role="status">
        {etat.phase === 'erreur' || etat.phase === 'attente' ? etat.message : etat.phase === 'encours' ? 'Synchro en cours…' : <><Check aria-hidden="true" /> À jour, connecté avec {etat.email}.</>}
      </p>
      {etat.derniere && <p className="doux">Dernière synchro&nbsp;: {new Date(etat.derniere).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
      <div className="boutons">
        {etat.script && <CopierScript />}
        {etat.deconnecte ? (
          <button className="bouton fort" onClick={() => void seDeconnecter()}>Se reconnecter</button>
        ) : (
          <button className="bouton" onClick={() => void synchroniser()} disabled={etat.phase === 'encours'}><RefreshCw aria-hidden="true" /> Synchroniser maintenant</button>
        )}
        <button className="bouton" onClick={() => setCode(!code)} aria-expanded={code}><Smartphone aria-hidden="true" /> Relier un autre appareil</button>
        <button className="bouton" onClick={() => void seDeconnecter()}>Se déconnecter</button>
      </div>
      {code && (
        <div className="liaison">
          <div className="qr" role="img" aria-label="QR code du code de liaison" dangerouslySetInnerHTML={{ __html: renderSVG(liaison, { border: 2 }) }} />
          <div>
            <p>Scanne ce QR code avec l'autre appareil, ou envoie-toi le code. Ensuite, dans l'appli&nbsp;: Réglages, «&nbsp;J'ai un code de liaison&nbsp;».</p>
            <p className="code">{liaison}</p>
            <button className="bouton fort" onClick={() => void copier(liaison).then((ok) => annoncer(ok ? 'Code copié.' : 'Copie impossible sur cet appareil.'))}><Copy aria-hidden="true" /> Copier le code</button>
            <p className="doux">Il ne contient pas ton mot de passe.</p>
          </div>
        </div>
      )}
    </>
  )
}

function Sauvegarde() {
  const nombre = useCollection().length
  const fichier = useRef<HTMLInputElement>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  async function exporter() {
    setErreur(null)
    try {
      const nom = `ma-collec-${new Date().toLocaleDateString('sv-SE')}.json`
      if (await enregistrerFichier(nom, creerSauvegarde())) annoncer('Sauvegarde enregistrée.')
    } catch (e) {
      setErreur(`La sauvegarde n'a pas pu être enregistrée (${e instanceof Error ? e.message : String(e)}).`)
    }
  }

  async function lire(f: File | undefined) {
    if (!f) return
    setErreur(null)
    try {
      const { lus, ajoutes } = await importer(await f.text())
      annoncer(ajoutes ? `${ajoutes} titre${ajoutes > 1 ? 's' : ''} ajouté${ajoutes > 1 ? 's' : ''} ou mis à jour.` : `Rien de nouveau\u00a0: tes ${lus} titres étaient déjà là.`)
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e))
    }
    fichier.current!.value = ''
  }

  return (
    <section>
      <h2>Sauvegarde</h2>
      <div className="carte">
      <p>Un fichier avec tous tes titres, tes notes, tes avis et tes étagères. L'importer n'efface rien&nbsp;: il complète ta collec'.</p>
      <div className="boutons">
        <button className="bouton" onClick={() => void exporter()} disabled={!nombre}><Download aria-hidden="true" /> Exporter</button>
        <label className="bouton"><Upload aria-hidden="true" /> Importer<input ref={fichier} id="import-fichier" type="file" accept=".json,application/json" onChange={(e) => void lire(e.target.files?.[0])} /></label>
      </div>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </div>
    </section>
  )
}

function Version() {
  const etat = useBoite(etatMaj)
  const [version, setVersion] = useState('')
  useEffect(() => { void versionInstallee().then(setVersion) }, [])
  return (
    <section>
      <h2>Mises à jour</h2>
      <div className="groupe">
        <div className="rangee-reglage">
          <span>
            <b>Ma Collec' {version}</b>
            <span className={etat.phase === 'erreur' ? 'petit-texte erreur' : 'petit-texte'} role="status">
              {!dansTauri ? 'La version web se met à jour toute seule.'
                : etat.phase === 'prete' ? `La version ${etat.version} est disponible.${etat.notes ? ` ${etat.notes}` : ''}`
                : etat.phase === 'telecharge' ? `Téléchargement${etat.part === null ? '…' : `\u00a0: ${Math.round(etat.part * 100)}\u00a0%`}`
                : etat.phase === 'installe' ? "Installation… L'appli va redémarrer."
                : etat.phase === 'erreur' ? etat.message
                : etat.phase === 'a_jour' ? 'Tu as la dernière version.'
                : 'Vérifiées à chaque ouverture.'}
            </span>
          </span>
          {dansTauri && (etat.phase === 'prete'
            ? <button className="bouton fort" onClick={() => void installerMaj()}>Mettre à jour</button>
            : <button className="bouton" disabled={['cherche', 'telecharge', 'installe'].includes(etat.phase)} onClick={() => void chercherMaj()}>{etat.phase === 'cherche' ? 'Vérification…' : 'Vérifier'}</button>)}
        </div>
      </div>
    </section>
  )
}

function Sources() {
  return (
    <section className="sources">
      <h2>D'où viennent les infos</h2>
      <p>
        Films, acteurs et résumés&nbsp;: <Lien url="https://fr.wikipedia.org">Wikipédia</Lien> (textes sous licence CC BY-SA). Séries&nbsp;: <Lien url="https://www.tvmaze.com">TVmaze</Lien>. Jeux&nbsp;: <Lien url="https://store.steampowered.com">Steam</Lien>.
        Mangas et animés&nbsp;: <Lien url="https://anilist.co">AniList</Lien> et <Lien url="https://myanimelist.net">MyAnimeList</Lien>. Si tu ajoutes une clé&nbsp;: ce produit utilise l'API de <Lien url="https://www.themoviedb.org">TMDB</Lien> mais n'est ni approuvé ni certifié par TMDB.
      </p>
    </section>
  )
}
