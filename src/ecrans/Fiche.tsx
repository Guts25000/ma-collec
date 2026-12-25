/** La fiche d'un titre : tout ce que tu peux régler. Chaque changement est enregistré tout de suite. */
import { ArrowLeft, Ellipsis, Image, Paintbrush, Pencil, Wallpaper, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { habiller } from '../catalogues/habillage'
import { imageVersAffiche } from '../composants/actions'
import { annoncer } from '../composants/annonces'
import { ChoixDate, ChoixNote, ChoixProgression, ChoixStatut } from '../composants/champs'
import { couleursDeLAffiche } from '../composants/couleurs'
import { Distribution } from '../composants/Distribution'
import { Episodes } from '../composants/Episodes'
import { OuRegarder } from '../composants/OuRegarder'
import { Revu } from '../composants/Revu'
import { Formulaire } from '../composants/Formulaire'
import { ouvrirFeuille } from '../composants/fenetre'
import { GrandLivre } from '../composants/livre/GrandLivre'
import { menuTitre } from '../composants/menus'
import { ouvrirMenu } from '../composants/menu'
import { Resume } from '../composants/Resume'
import { teinteFiche } from '../composants/teintes'
import { completerSansBruit, modifier, reglages, useCollection, useEtageres } from '../donnees/collection'
import { useAffiche, useLogo } from '../donnees/images'
import { raconter } from '../activite'
import { estAuBout, nomStatut, PLATEFORMES, presentation, type Statut, type Titre } from '../modele'
import { retour } from '../route'

export function Fiche({ id }: { id: string }) {
  const t = useCollection().find((x) => x.id === id)
  const [edition, setEdition] = useState(false)

  if (!t)
    return <div className="page"><div className="rien"><p>Ce titre n'est plus dans ta collec'.</p><a className="bouton fort" href="#/">Revenir à l'accueil</a></div></div>

  if (edition)
    return (
      <div className="page">
        <header className="page-barre"><div className="page-avant" /><div className="page-actions" /></header>
        <div className="page-titre"><h1>Modifier les infos</h1></div>
        <Formulaire depart={t} bouton="Enregistrer" annuler={() => setEdition(false)}
          valider={(s) => void (async () => {
            const nouvelleAffiche = s.affiche !== t.affiche
            await modifier(id, {
              ...s,
              ...(s.resume !== t.resume ? { resume_source: null } : {}),
              ...(nouvelleAffiche ? { couleurs: s.affiche ? await couleursDeLAffiche(s.affiche) : null, affiche_origine: t.affiche_origine ?? t.affiche } : {}),
              ...(s.type === 'manga' && !t.unite ? { unite: 'tome' as const } : {}),
            })
            setEdition(false)
            annoncer('Infos enregistrées.')
          })()} />
      </div>
    )

  return <FicheOuverte t={t} modifierInfos={() => setEdition(true)} />
}

/** À la première ouverture, on va chercher les acteurs, le logo et la grande image. */
function useHabillage(t: Titre): { etat: 'charge' | 'rate' | 'fini'; reessayer: () => void } {
  const [etat, setEtat] = useState<'charge' | 'rate'>('charge')
  const [essai, setEssai] = useState(0)
  useEffect(() => {
    if (t.distribution !== null) return
    const coupure = new AbortController()
    setEtat('charge')
    habiller(t, reglages.lire().tmdb_cle ?? null, coupure.signal)
      .then((h) => completerSansBruit(t.id, h))
      .catch(() => {})
      .finally(() => { if (!coupure.signal.aborted) setEtat('rate') }) // si tout va bien, la distribution est remplie
    return () => coupure.abort()
  }, [t.id, essai])
  return { etat: t.distribution !== null ? 'fini' : etat, reessayer: () => setEssai((n) => n + 1) }
}

function FicheOuverte({ t, modifierInfos }: { t: Titre; modifierInfos: () => void }) {
  const changer = (c: Partial<Titre>) => void modifier(t.id, c)
  const zoneNote = useRef<HTMLElement>(null)
  const champFond = useRef<HTMLInputElement>(null)
  const etageres = useEtageres(t.type)
  const { etat, reessayer } = useHabillage(t)
  const logo = useLogo(t.logo)
  const affiche = useAffiche(t.affiche)
  const petit = useEtroit()

  function changerStatut(statut: Statut) {
    changer({ statut })
    if (statut === 'fini' && t.note === null) zoneNote.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  const feminin = t.type === 'serie' ? 'e' : ''
  return (
    <article className="fiche" style={teinteFiche(t)}>
      <div className="fiche-fond" aria-hidden="true">
        {t.fond ? <img className="nette" src={t.fond} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : affiche && <img className="floue" src={affiche} alt="" />}
      </div>
      <header className="page-barre sur-image">
        <div className="page-avant"><button className="rond verre" onClick={() => retour(`#/biblio/${t.type}`)} aria-label="Retour"><ArrowLeft aria-hidden="true" /></button></div>
        <span className="page-petit" aria-hidden="true">{t.titre}</span>
        <div className="page-actions">
          <button className="rond verre" onClick={modifierInfos} aria-label="Modifier les infos" title="Modifier les infos"><Pencil aria-hidden="true" /></button>
          <button className="rond verre" onClick={(e) => menuTitre(e.currentTarget, t, etageres, true)} aria-label="Plus d'actions"><Ellipsis aria-hidden="true" /></button>
        </div>
      </header>

      <div className="fiche-tete">
        <div className="fiche-livre">
          <GrandLivre t={t} hauteur={petit ? 252 : 336} />
          <button className="bouton verre" onClick={(e) => ouvrirMenu(e.currentTarget, [
            { nom: 'Changer l’image…', Icone: Image, faire: () => ouvrirFeuille({ sorte: 'image', id: t.id }) },
            { nom: 'Personnaliser la tranche…', Icone: Paintbrush, faire: () => ouvrirFeuille({ sorte: 'dos', id: t.id }) },
            null,
            { nom: 'Choisir le fond…', Icone: Wallpaper, faire: () => champFond.current?.click() },
            !!t.fond && { nom: 'Retirer le fond', Icone: X, faire: () => { changer({ fond: null }); annoncer('Fond retiré.', { nom: 'Annuler', faire: () => changer({ fond: t.fond }) }) } },
          ])}><Paintbrush aria-hidden="true" /> Personnaliser</button>
          <input ref={champFond} hidden type="file" id="fiche-fond" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void imageVersAffiche(f, 1600).then((fond) => changer({ fond })).catch(() => annoncer("Cette image n'a pas pu être lue. Essaie avec un JPG ou un PNG.")) }} />
        </div>
        <div className="fiche-identite">
          {logo && t.logo ? <><img className="fiche-logo" src={logo.src} alt="" style={{ aspectRatio: `${logo.l} / ${logo.h}` }} data-sombre={logo.clarte < 0.35 || undefined} data-noir={logo.clarte < 0.14 || undefined} /><h1 className="invisible">{t.titre}</h1></> : <h1 className={t.titre.length > 34 ? 'long' : ''}>{t.titre}</h1>}
          {t.titre_original && t.titre_original !== t.titre && <p className="fiche-original" lang="en">{t.titre_original}</p>}
          <p className="fiche-presentation">{presentation(t)}</p>
          {t.genres.length > 0 && <ul className="fiche-genres" aria-label="Genres">{t.genres.map((g) => <li key={g}>{g}</li>)}</ul>}
          <ChoixStatut type={t.type} valeur={t.statut} changer={changerStatut} />
        </div>
      </div>

      <div className="fiche-corps">
        <div className="fiche-large">
          {t.resume && <section className="bloc-resume"><h2>Résumé</h2><Resume t={t} /></section>}
          <Episodes key={t.id} t={t} />
          <Distribution t={t} etat={etat} reessayer={reessayer} />
          <section className="bloc-avis">
            <h2><label htmlFor="fiche-avis">Ton avis</label></h2>
            <Avis key={t.id} valeur={t.avis} enregistrer={(avis) => changer({ avis })} />
          </section>
        </div>

        <div className="fiche-cote">
          <section className="carte bloc-note" ref={zoneNote}>
            <h3>{t.statut === 'fini' && t.note === null ? 'Tu lui mets combien\u00a0?' : 'Ta note'}</h3>
            <ChoixNote valeur={t.note} changer={(note) => changer({ note })} />
          </section>

          {t.type !== 'film' && t.statut !== 'a_faire' && (
            <section className="carte bloc-avance">
              <h3>Où t'en es</h3>
              <ChoixProgression t={t} changer={changer} />
              {t.statut === 'en_cours' && estAuBout(t) && <p className="proposition">T'es arrivé au bout. <button className="bouton fort" onClick={() => changerStatut('fini')}>Ranger dans «&nbsp;{nomStatut('fini', t.type, true)}&nbsp;»</button></p>}
            </section>
          )}

          {t.statut !== 'a_faire' && (
            <section className="carte">
              <h3>Dates</h3>
              {/* un film se regarde d'une traite : une seule date suffit */}
              {!(t.statut === 'fini' && (t.type === 'film' || t.visions)) && <ChoixDate nom={`Commencé${feminin} le`} valeur={t.commence_le} changer={(commence_le) => changer({ commence_le })} />}
              {t.statut === 'fini' && !t.visions && <ChoixDate nom={t.type === 'film' ? 'Vu le' : `Fini${feminin} le`} valeur={t.fini_le} changer={(fini_le) => changer(t.type === 'film' ? { fini_le, commence_le: fini_le } : { fini_le })} />}
              <Revu key={t.id} t={t} />
            </section>
          )}

          <OuRegarder t={t} />
          <section className="carte">
            <h3><label htmlFor="fiche-plateforme">{t.type === 'jeu' ? 'Tu y joues sur' : t.type === 'manga' ? 'Tu le lis en' : t.type === 'serie' ? 'Tu la regardes sur' : 'Tu le regardes sur'}</label></h3>
            <Plateforme key={t.id} t={t} changer={(plateforme) => changer({ plateforme })} />
          </section>

          {t.historique.length > 0 && (
            <section className="carte">
              <h3>Ton histoire avec</h3>
              <ol className="histoire">
                {[...t.historique].reverse().slice(0, 7).map((e, i) => <li key={i}><span>{raconter(e, t)}</span><time className="doux" dateTime={e.le}>{new Date(e.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: new Date(e.le).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })}</time></li>)}
              </ol>
            </section>
          )}
        </div>
      </div>
    </article>
  )
}

function useEtroit(): boolean {
  const [etroit, setEtroit] = useState(() => matchMedia('(max-width: 760px)').matches)
  useEffect(() => {
    const m = matchMedia('(max-width: 760px)')
    const f = () => setEtroit(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return etroit
}

/** Zone de texte qui grandit avec le texte et s'enregistre toute seule quand tu fais une pause. */
function Avis({ valeur, enregistrer }: { valeur: string | null; enregistrer: (v: string | null) => void }) {
  const [texte, setTexte] = useState(valeur ?? '')
  const zone = useRef<HTMLTextAreaElement>(null)
  const dernier = useRef(valeur ?? '')
  const courant = useRef(texte)
  courant.current = texte

  const sauver = () => {
    if (courant.current === dernier.current) return
    dernier.current = courant.current
    enregistrer(courant.current.trim() ? courant.current : null)
  }
  const sauverRef = useRef(sauver)
  sauverRef.current = sauver

  useEffect(() => {
    const m = setTimeout(() => sauverRef.current(), 700)
    return () => clearTimeout(m)
  }, [texte])
  useEffect(() => () => sauverRef.current(), []) // en quittant la fiche, on n'oublie rien

  // l'avis a changé sur l'autre appareil pendant que la fiche est ouverte
  useEffect(() => {
    if ((valeur ?? '') !== dernier.current && document.activeElement !== zone.current) {
      dernier.current = valeur ?? ''
      setTexte(valeur ?? '')
    }
  }, [valeur])

  useEffect(() => {
    const z = zone.current!
    z.style.height = 'auto'
    z.style.height = `${z.scrollHeight + 2}px`
  }, [texte])

  return (
    <textarea ref={zone} id="fiche-avis" rows={4} value={texte} onBlur={sauver} onChange={(e) => setTexte(e.target.value)}
      placeholder="Ce que t'en as pensé, ce que t'as aimé ou pas" />
  )
}

function Plateforme({ t, changer }: { t: Titre; changer: (p: string | null) => void }) {
  const connues = PLATEFORMES[t.type]
  const autre = t.plateforme && !connues.includes(t.plateforme) ? t.plateforme : ''
  const [libre, setLibre] = useState(autre)
  return (
    <div className="puces">
      {connues.map((p) => (
        <button key={p} className="puce" aria-pressed={t.plateforme === p} onClick={() => { setLibre(''); changer(t.plateforme === p ? null : p) }}><span>{p}</span></button>
      ))}
      <input id="fiche-plateforme" className={`puce-libre ${autre ? 'actif' : ''}`} placeholder="Autre" value={libre}
        onChange={(e) => setLibre(e.target.value)}
        onBlur={() => { if (libre.trim() !== autre) changer(libre.trim() || null) }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    </div>
  )
}
