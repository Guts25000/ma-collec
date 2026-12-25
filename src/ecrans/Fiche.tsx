/** La fiche d'un titre : tout ce que tu peux régler. Chaque changement est enregistré tout de suite. */
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { annoncer } from '../composants/annonces'
import { ChoixNote, ChoixProgression, ChoixStatut } from '../composants/champs'
import { couleursDeLAffiche } from '../composants/couleurs'
import { Formulaire } from '../composants/Formulaire'
import { Boitier, decor } from '../composants/objets'
import { modifier, restaurer, supprimer, useCollection } from '../donnees/collection'
import { estAuBout, PLATEFORMES, presentation, type Statut, type Titre } from '../modele'
import { retour } from '../route'
import { Resume } from './Ajouter'

export function Fiche({ id }: { id: string }) {
  const t = useCollection().find((x) => x.id === id)
  const [edition, setEdition] = useState(false)

  if (!t)
    return (
      <div className="page"><div className="rien"><p>Ce titre n'est plus dans ta collec'.</p><a className="bouton fort" href="#/collec">Voir ta collec'</a></div></div>
    )

  if (edition)
    return (
      <div className="page">
        <h1>Modifier les infos</h1>
        <Formulaire
          depart={t}
          bouton="Enregistrer"
          annuler={() => setEdition(false)}
          valider={(s) => void (async () => {
            const nouvelleAffiche = s.affiche !== t.affiche
            const resumeChange = s.resume !== t.resume
            await modifier(id, {
              ...s,
              ...(resumeChange ? { resume_source: null } : {}),
              ...(nouvelleAffiche ? { couleurs: s.affiche ? await couleursDeLAffiche(s.affiche) : null } : {}),
              ...(s.type === 'manga' && !t.unite ? { unite: 'tome' as const } : {}),
            })
            setEdition(false)
            annoncer('Infos enregistrées.')
          })()}
        />
      </div>
    )

  return <FicheOuverte t={t} modifierInfos={() => setEdition(true)} />
}

function FicheOuverte({ t, modifierInfos }: { t: Titre; modifierInfos: () => void }) {
  const changer = (c: Partial<Titre>) => void modifier(t.id, c)
  const zoneNote = useRef<HTMLElement>(null)

  function changerStatut(statut: Statut) {
    changer({ statut })
    if (statut === 'fini' && t.note === null) zoneNote.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  function effacer() {
    void supprimer(t.id)
    retour('#/collec')
    annoncer(`${t.titre} a été supprimé.`, { nom: 'Annuler', faire: () => void restaurer(t.id) })
  }

  return (
    <article className="fiche" style={decor(t)}>
      <header className="fiche-tete">
        <div className="fiche-barre">
          <button className="retour" onClick={() => retour('#/collec')}><ArrowLeft aria-hidden="true" /> Retour</button>
          <span className="pousse" />
          <button className="retour" onClick={modifierInfos}><Pencil aria-hidden="true" /> Modifier</button>
          <button className="retour" onClick={effacer}><Trash2 aria-hidden="true" /> Supprimer</button>
        </div>
        <Boitier key={t.id} t={t} />
        <div className="fiche-titre">
          <h1 className={t.titre.length > 34 ? 'long' : ''}>{t.titre}</h1>
          {t.titre_original && t.titre_original !== t.titre && <p className="fiche-original" lang="en">{t.titre_original}</p>}
          <p>{presentation(t)}</p>
          {t.genres.length > 0 && <p className="fiche-genres">{t.genres.join(', ')}</p>}
        </div>
      </header>

      <div className="fiche-corps">
        <div className="colonne">
          <section className="bloc bloc-statut" aria-label="Statut">
            <ChoixStatut valeur={t.statut} changer={changerStatut} />
            {t.type !== 'film' && t.statut !== 'a_faire' && (
              <>
                <h2>Où t'en es</h2>
                <ChoixProgression t={t} changer={changer} />
                {t.statut === 'en_cours' && estAuBout(t) && (
                  <p className="proposition">T'es arrivé au bout. <button className="bouton fort" onClick={() => changerStatut('fini')}>Ranger dans les finis</button></p>
                )}
              </>
            )}
          </section>

          <section className="bloc bloc-avis">
            <h2><label htmlFor="fiche-avis">Ton avis</label></h2>
            <Avis key={t.id} valeur={t.avis} enregistrer={(avis) => changer({ avis })} />
          </section>
        </div>

        <div className="colonne">
          <section className="bloc bloc-note" ref={zoneNote}>
            <h2>{t.statut === 'fini' && t.note === null ? 'Tu lui mets combien\u00a0?' : 'Ta note'}</h2>
            <ChoixNote valeur={t.note} changer={(note) => changer({ note })} />
          </section>

          <section className="bloc">
            <h2><label htmlFor="fiche-plateforme">{t.type === 'jeu' ? 'Tu y joues sur' : t.type === 'manga' ? 'Tu le lis en' : 'Dispo sur'}</label></h2>
            <Plateforme key={t.id} t={t} changer={(plateforme) => changer({ plateforme })} />
          </section>
        </div>

        {t.resume && (
          <section className="bloc large">
            <h2>Résumé</h2>
            <Resume t={t} />
          </section>
        )}

        <p className="fiche-dates doux">
          Ajouté le {jour(t.ajoute_le)}{t.fini_le && `, fini le ${jour(t.fini_le)}`}.
        </p>
      </div>
    </article>
  )
}

const jour = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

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
    <textarea ref={zone} id="fiche-avis" rows={3} value={texte} onBlur={sauver} onChange={(e) => setTexte(e.target.value)}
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
