/** « Ça devrait te plaire », sur l'accueil : des idées tirées du catalogue, avec la raison à chaque fois. */
import { Bookmark, Check, ThumbsDown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { afficheTrouvee, demanderAffiche, useAffichesTrouvees } from '../catalogues/affiches'
import { catalogue, versResultat, type Catalogue } from '../catalogues/catalogue'
import { ideesPourToi, type IdeePourToi } from '../catalogues/idees'
import { voirApercu } from '../ecrans/Ajouter'
import { changerProfil, profilActuel, trouverSemblable, useCollection, useProfil } from '../donnees/collection'
import { imageChoisie, useImagesChoisies } from '../donnees/imagesChoisies'
import { NOM_TYPE, nomStatut, TYPES, type Statut, type Titre, type TypeOeuvre } from '../modele'
import { cleJour } from '../activite'
import { ajouterClassique } from './ajout'
import { annoncer } from './annonces'
import { Defilant } from './Defilant'
import { Affiche } from './Vignette'

const VISIBLES = 14
/** la liste du jour : elle ne se recalcule que si tes goûts ont bougé */
let gardee: { cle: string; idees: IdeePourToi[] } | null = null
const cleDesGouts = (titres: Titre[]) => `${cleJour(new Date())}|${titres.filter((t) => t.note !== null || t.statut !== 'a_faire').map((t) => `${t.id.slice(0, 6)}${t.note ?? t.statut[0]}`).join()}`

export function ecarter(cle: string, titre: string) {
  const { ecartes } = profilActuel()
  // les plus vieux refus s'oublient : on change d'avis
  void changerProfil({ ecartes: [...ecartes, cle].slice(-600) })
  annoncer(`${titre}\u00a0: je te le propose plus.`, { nom: 'Annuler', faire: () => void changerProfil({ ecartes: profilActuel().ecartes.filter((c) => c !== cle) }) })
}

export function PourToi() {
  const titres = useCollection(), { ecartes } = useProfil()
  const assez = titres.filter((t) => t.note !== null || t.statut === 'fini').length >= 3
  const cle = useMemo(() => cleDesGouts(titres), [titres])
  const [idees, setIdees] = useState<IdeePourToi[]>(gardee?.idees ?? [])
  const premiere = useRef(true)

  useEffect(() => {
    if (!assez || gardee?.cle === cle) return
    let la = true
    // l'accueil s'affiche d'abord, le calcul vient après
    const attente = setTimeout(async () => {
      const l = await Promise.all(TYPES.map((t) => catalogue(t).then((c) => [t, c] as const, () => null)))
      if (!la) return
      const c = Object.fromEntries(l.filter((x) => x !== null)) as Partial<Record<TypeOeuvre, Catalogue>>
      gardee = { cle, idees: ideesPourToi(titres, c, new Set(ecartes), cleJour(new Date()), 40) }
      setIdees(gardee.idees)
    }, premiere.current ? 700 : 2500)
    premiere.current = false
    return () => { la = false; clearTimeout(attente) }
  }, [cle, assez])

  const montrees = useMemo(() => idees.filter(({ f }) => !ecartes.includes(f.cle) && !trouverSemblable(titres, versResultat(f))).slice(0, VISIBLES), [idees, ecartes, titres])
  if (!assez || montrees.length < 3) return null
  return (
    <section className="pour-toi">
      <h2>Ça devrait te plaire</h2>
      <Defilant nom="Ça devrait te plaire" className="rangee">{montrees.map((x) => <Proposition key={x.f.cle} x={x} />)}</Defilant>
    </section>
  )
}

function Proposition({ x: { f, raison, genres } }: { x: IdeePourToi }) {
  const choisie = useImagesChoisies().get(f.cle), trouvee = useAffichesTrouvees().get(f.cle) ?? null
  const [parti, setParti] = useState<Statut | null>(null)
  useEffect(() => demanderAffiche(f), [f])
  const resultat = () => versResultat(f.image ? f : { ...f, image: afficheTrouvee(f.cle) }, imageChoisie(f.cle))
  function ranger(s: Statut) {
    if (parti) return
    setParti(s)
    setTimeout(() => void ajouterClassique(resultat(), s), 380)
  }
  return (
    <div className={`vignette idee proposition ${parti ? 'partie' : ''}`} style={{ '--rapport': 1.5 } as CSSProperties}>
      <button className="vignette-bouton" onClick={() => voirApercu(resultat(), '#/ajouter/apercu')} aria-label={`${f.titre}${f.annee ? `, ${f.annee}` : ''}. ${raison}`}><Affiche t={{ titre: f.titre, type: f.type, affiche: choisie ?? f.image ?? trouvee, logo: null, couleurs: null }} /></button>
      <button className="rond verre ecarter" onClick={() => ecarter(f.cle, f.titre)} aria-label={`${f.titre} : pas pour moi`} title="Pas pour moi"><ThumbsDown aria-hidden="true" /></button>
      <span className="idee-choix">
        {([['fini', Check], ['a_faire', Bookmark]] as const).map(([s, Icone]) => <button key={s} className={parti === s ? 'choisi' : ''} onClick={() => ranger(s)} aria-label={`${f.titre} : ${nomStatut(s, f.type)}`} title={nomStatut(s, f.type)}><Icone aria-hidden="true" /><span>{nomStatut(s, f.type)}</span></button>)}
      </span>
      <span className="vignette-titre">{f.titre}</span>
      <span className="vignette-info" data-type={f.type}>{[NOM_TYPE[f.type].un, f.annee || null].filter(Boolean).join(', ')}</span>
      <span className="proposition-raison">{raison}{genres.length > 0 && <i>{genres.join(', ')}</i>}</span>
    </div>
  )
}
