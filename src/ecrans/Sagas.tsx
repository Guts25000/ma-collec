/** Les sagas : tout dans l'ordre, et ce qui te manque en gris. */
import { Bookmark, Check, ChevronLeft } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { afficheTrouvee, demanderAffiche, useAffichesTrouvees } from '../catalogues/affiches'
import { versResultat, type Fiche } from '../catalogues/catalogue'
import { ajouterClassique } from '../composants/ajout'
import { ICONE_STATUT } from '../composants/menus'
import { Page } from '../composants/Page'
import { Affiche } from '../composants/Vignette'
import { useCollection } from '../donnees/collection'
import { imageChoisie, useImagesChoisies } from '../donnees/imagesChoisies'
import { NOM_TYPE, nomStatut, type Titre } from '../modele'
import { aller, retour } from '../route'
import { chercheurDeVolets, sagas, type Saga } from '../sagas'
import { voirApercu } from './Ajouter'

export interface EtatSaga { s: Saga; titres: (Titre | undefined)[]; vus: number; a: number }
export function useSagas(): EtatSaga[] | null {
  const titres = useCollection()
  const [liste, setListe] = useState<Saga[] | null>(null)
  useEffect(() => { let la = true; void sagas().then((l) => { if (la) setListe(l) }, () => {}); return () => { la = false } }, [])
  return useMemo(() => {
    if (!liste) return null
    const trouver = chercheurDeVolets(titres)
    return liste.map((s) => { const l = s.volets.map((v) => trouver(v.f)); return { s, titres: l, vus: l.filter((t) => t?.statut === 'fini').length, a: l.filter(Boolean).length } })
  }, [liste, titres])
}
/** Celles que tu as commencées d'abord, les plus avancées en tête, les terminées après. */
export const rangerSagas = (l: EtatSaga[]) => [...l].sort((x, y) => { const p = (e: EtatSaga) => (e.vus === e.titres.length ? 0.5 : e.vus || e.a ? 1 + e.vus / e.titres.length + e.a / 1000 : 0); return p(y) - p(x) })

const Retour = ({ vers, nom }: { vers: string; nom: string }) => <button className="rond" onClick={() => retour(vers)} aria-label={`Retour, ${nom}`}><ChevronLeft aria-hidden="true" /></button>

function Visuel({ f, t }: { f: Fiche; t?: Titre }) {
  const choisie = useImagesChoisies().get(f.cle), trouvee = useAffichesTrouvees().get(f.cle) ?? null
  useEffect(() => demanderAffiche(f), [f])
  return <Affiche t={{ titre: f.titre, type: f.type, affiche: t?.affiche ?? choisie ?? f.image ?? trouvee, logo: null, couleurs: t?.couleurs ?? null }} />
}

export function TuileSaga({ e }: { e: EtatSaga }) {
  // tes volets devant, les autres derrière
  const trois = e.s.volets.map((v, i) => ({ v, t: e.titres[i] })).sort((x, y) => Number(!!y.t) - Number(!!x.t)).slice(0, 3)
  return (
    <a className={`set saga ${e.vus === e.titres.length ? 'pris' : ''}`} href={`#/sagas/${encodeURIComponent(e.s.cle)}`} style={{ '--p': e.vus / e.titres.length } as CSSProperties}>
      <span className="set-eventail" aria-hidden="true">{trois.map(({ v, t }, i) => <span key={v.f.cle} className={t ? '' : 'manque'} style={{ '--i': i - (trois.length - 1) / 2, zIndex: 3 - i } as CSSProperties}><Visuel f={v.f} t={t} /></span>)}</span>
      <b>{e.s.nom}</b>
      <span className="doux chiffres">{e.vus === e.titres.length ? 'Terminée' : `${e.vus} / ${e.titres.length}`}</span>
      <i className="set-jauge" aria-hidden="true" />
    </a>
  )
}

export function Sagas({ cle }: { cle: string }) {
  const liste = useSagas()
  const rangees = useMemo(() => (liste ? rangerSagas(liste) : []), [liste])
  const e = cle ? liste?.find((x) => x.s.cle === cle) : null
  if (e) return <UneSaga e={e} />
  return (
    <Page titre="Sagas" className="sagas" avant={<Retour vers="#/catalogue/film" nom="Catalogue" />} sousTitre={liste ? `${liste.length} sagas, dans l'ordre. ${liste.filter((x) => x.vus === x.titres.length).length} terminée${liste.filter((x) => x.vus === x.titres.length).length > 1 ? 's' : ''}.` : 'Un instant…'}>
      <ul className="sets-grille">{rangees.map((x) => <li key={x.s.cle}><TuileSaga e={x} /></li>)}</ul>
    </Page>
  )
}

function UneSaga({ e }: { e: EtatSaga }) {
  const [histoire, setHistoire] = useState(false)
  const volets = e.s.volets.map((v, i) => ({ ...v, t: e.titres[i] }))
  if (histoire) volets.sort((a, b) => a.histoire! - b.histoire!)
  const suivant = volets.find((v) => v.t?.statut !== 'fini')
  return (
    <Page titre={e.s.nom} className="une-saga" avant={<Retour vers="#/sagas" nom="Sagas" />} sousTitre={<span className="chiffres">{e.vus} sur {e.titres.length}{suivant && e.vus > 0 && `. À suivre\u00a0: ${suivant.f.titre}`}</span>}>
      {e.s.deuxOrdres && (
        <div className="segments saga-ordre" role="radiogroup" aria-label="Ordre">
          <button role="radio" aria-checked={!histoire} onClick={() => setHistoire(false)}>Ordre de sortie</button>
          <button role="radio" aria-checked={histoire} onClick={() => setHistoire(true)}>Ordre de l'histoire</button>
        </div>
      )}
      <ol className="grille saga-volets">
        {volets.map(({ f, t }, i) => {
          const Icone = t && ICONE_STATUT[t.statut]
          return (
            <li key={f.cle}>
              <div className={`vignette idee volet ${t ? 'prise' : 'manque'} ${f === suivant?.f ? 'suivant' : ''}`} style={{ '--rapport': 1.5 } as CSSProperties}>
                <button className="vignette-bouton" aria-label={`${i + 1}. ${f.titre}, ${f.annee}${t ? `, ${nomStatut(t.statut, t.type).toLowerCase()}` : ', pas dans ta collec’'}`} onClick={() => (t ? aller(`#/fiche/${t.id}`) : voirApercu(versResultat(f.image ? f : { ...f, image: afficheTrouvee(f.cle) }, imageChoisie(f.cle))))}><Visuel f={f} t={t} /></button>
                <span className="volet-numero chiffres" aria-hidden="true">{i + 1}</span>
                {t && Icone ? <span className="case-prise" data-statut={t.statut}><Icone aria-hidden="true" /><span>{nomStatut(t.statut, t.type)}</span></span> : (
                  <span className="idee-choix">
                    {([['fini', Check], ['a_faire', Bookmark]] as const).map(([s, I]) => <button key={s} onClick={() => void ajouterClassique(versResultat(f.image ? f : { ...f, image: afficheTrouvee(f.cle) }, imageChoisie(f.cle)), s)} aria-label={`${f.titre} : ${nomStatut(s, f.type)}`} title={nomStatut(s, f.type)}><I aria-hidden="true" /><span>{nomStatut(s, f.type)}</span></button>)}
                  </span>
                )}
                <span className="vignette-titre">{f.titre}</span>
                <span className="vignette-info">{[f.type !== volets[0].f.type || volets.some((v) => v.f.type !== f.type) ? NOM_TYPE[f.type].un : null, f.annee].filter(Boolean).join(', ')}</span>
              </div>
            </li>
          )
        })}
      </ol>
    </Page>
  )
}
