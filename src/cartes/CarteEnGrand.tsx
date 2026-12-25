/** Une carte en grand : on la penche, on la retourne, et si c'est une œuvre on peut l'ajouter à sa collec'. */
import { Bookmark, BookOpen, ImagePlus, RotateCw, X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { versResultat } from '../catalogues/catalogue'
import { ajouterClassique } from '../composants/ajout'
import { trouverSemblable, useCollection } from '../donnees/collection'
import { nomStatut, simplifier } from '../modele'
import { aller } from '../route'
import { ouverture, useAlbum } from './album'
import { CartePenchee, Recto, Verso } from './Carte'
import { changerImageCarte } from './autresImages'
import { estOeuvre, NOM_GENRE, RARETES, type Carte } from './cartes'

const enResultat = (c: Carte) => estOeuvre(c.genre) && c.oeuvre
  ? versResultat({ cle: `${c.oeuvre.source}:${c.oeuvre.id}`, type: c.genre, source: c.oeuvre.source, id: c.oeuvre.id, titre: c.nom, autre: null, annee: c.oeuvre.annee, image: c.image, genres: [], note: 0, page: null, noms: '' })
  : null

export function CarteEnGrand({ c, fermer }: { c: Carte; fermer: () => void }) {
  const boite = useRef<HTMLDialogElement>(null)
  const [dos, setDos] = useState(false)
  const titres = useCollection()
  const p = useAlbum().get(c.cle)
  useEffect(() => { boite.current?.showModal() }, [])
  const r = enResultat(c)
  // l'œuvre elle-même, ou celle d'où vient le personnage
  const u = simplifier(c.univers)
  const t = r ? trouverSemblable(titres, r) : titres.find((x) => [x.titre, x.titre_original].some((n) => n && (simplifier(n) === u || simplifier(n).startsWith(`${u} `))))
  const voir = () => { fermer(); ouverture.changer(null); aller(`#/fiche/${t!.id}`) }
  const { nom, couleur } = RARETES[c.rarete]
  return (
    <dialog ref={boite} className="carte-en-grand" aria-label={c.nom} style={{ '--r': couleur } as CSSProperties} onCancel={(e) => { e.preventDefault(); e.stopPropagation(); fermer() }} onClick={(e) => { if (!(e.target as Element).closest('button')) fermer() }}>
      <button className="grande-carte" aria-label={dos ? "Voir l'avant" : 'Voir le dos'} onClick={() => setDos(!dos)}>
        <CartePenchee force={17}><span className={`deux-faces carte ${dos ? '' : 'devant'}`}><Verso /><Recto c={c} vivante /></span></CartePenchee>
      </button>
      <div className="grande-infos">
        <b style={{ color: couleur }}>{nom}</b>
        <h2>{c.nom}</h2>
        <p className="doux">{NOM_GENRE[c.genre].un}{c.univers !== c.nom && `, ${c.univers}`}</p>
        {p && <p className="doux">{p.n > 1 ? `Tu l'as ${p.n} fois, depuis` : 'Obtenue'} le {new Date(p.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</p>}
        <div className="boutons">
          {t ? <button className="bouton" onClick={voir}><BookOpen aria-hidden="true" /> {r ? 'Voir la fiche' : `Voir ${t.titre}`}</button>
            : r && <button className="bouton" onClick={() => void ajouterClassique(r, 'a_faire')}><Bookmark aria-hidden="true" /> {nomStatut('a_faire', r.type)}</button>}
          <button className="bouton" onClick={() => setDos(!dos)}><RotateCw aria-hidden="true" /> Retourner</button>
          <button className="bouton" onClick={() => changerImageCarte(c)}><ImagePlus aria-hidden="true" /> Changer l'image</button>
        </div>
      </div>
      <button className="rond verre fermer" aria-label="Fermer" onClick={fermer}><X aria-hidden="true" /></button>
    </dialog>
  )
}
