/** Une carte en grand : on la penche, on la retourne, et si c'est une œuvre on peut l'ajouter à sa collec'. */
import { Bookmark, BookOpen, ChevronLeft, ChevronRight, Hammer, ImagePlus, RotateCw, Share2, Star, Store, X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { versResultat } from '../catalogues/catalogue'
import { ajouterClassique } from '../composants/ajout'
import { trouverSemblable, useCollection, useProfil } from '../donnees/collection'
import { nomStatut, simplifier } from '../modele'
import { aller } from '../route'
import { ouvrirFeuille } from '../composants/fenetre'
import { chercherCarte, fabriquer, ouverture, useAlbum, useCartes, useEclats, VOULUES } from './album'
import { annoncer } from '../composants/annonces'
import { CartePenchee, Recto, Verso } from './Carte'
import { changerImageCarte } from './autresImages'
import { estOeuvre, NOM_GENRE, PRIX, RARETES, type Carte } from './cartes'
import { reveillerSons } from './sons'
import { deplacer, exposer, useVitrine } from './Vitrine'

const enResultat = (c: Carte) => estOeuvre(c.genre) && c.oeuvre
  ? versResultat({ cle: `${c.oeuvre.source}:${c.oeuvre.id}`, type: c.genre, source: c.oeuvre.source, id: c.oeuvre.id, titre: c.nom, autre: null, annee: c.oeuvre.annee, image: c.image, genres: [], note: 0, page: null, noms: '' })
  : null

export function CarteEnGrand({ c, fermer }: { c: Carte; fermer: () => void }) {
  const boite = useRef<HTMLDialogElement>(null)
  const [dos, setDos] = useState(false)
  const titres = useCollection()
  const album = useAlbum(), eclats = useEclats(useCartes(), album), { cles } = useVitrine()
  const voulue = useProfil().voulues.includes(c.cle)
  const p = album.get(c.cle), place = cles.indexOf(c.cle), prix = PRIX[c.rarete]
  useEffect(() => { boite.current?.showModal() }, [])
  const r = enResultat(c)
  // l'œuvre elle-même, ou celle d'où vient le personnage
  const u = simplifier(c.univers)
  const t = r ? trouverSemblable(titres, r) : titres.find((x) => [x.titre, x.titre_original].some((n) => n && (simplifier(n) === u || simplifier(n).startsWith(`${u} `))))
  const voir = () => { fermer(); ouverture.changer(null); aller(`#/fiche/${t!.id}`) }
  async function fabrique() {
    reveillerSons()
    const tirage = await fabriquer(c)
    if (!tirage) return
    fermer()
    ouverture.changer(tirage)
  }
  const { nom, couleur } = RARETES[c.rarete]
  return (
    <dialog ref={boite} className={`carte-en-grand ${p ? '' : 'manquante'}`} aria-label={c.nom} style={{ '--r': couleur } as CSSProperties} onCancel={(e) => { e.preventDefault(); e.stopPropagation(); fermer() }} onClick={(e) => { if (!(e.target as Element).closest('button')) fermer() }}>
      <button className="grande-carte" aria-label={dos ? "Voir l'avant" : 'Voir le dos'} onClick={() => setDos(!dos)}>
        <CartePenchee force={17}><span className={`deux-faces carte-objet ${dos ? '' : 'devant'}`}><Verso /><Recto c={c} vivante /></span></CartePenchee>
      </button>
      <div className="grande-infos">
        <b style={{ color: couleur }}>{nom}</b>
        <h2>{c.nom}</h2>
        <p className="doux">{c.rarete === 7 ? 'La récompense du set complet' : <>{NOM_GENRE[c.genre].un}{c.univers !== c.nom && `, ${c.univers}`}</>}</p>
        {p && <p className="doux">{p.n > 1 ? `Tu l'as ${p.n} fois, depuis` : 'Obtenue'} le {new Date(p.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</p>}
        {!p && (
          <div className="fabrique">
            <button className="bouton fort grand" disabled={eclats < prix} onClick={() => void fabrique()}><Hammer aria-hidden="true" /> Fabriquer pour {prix.toLocaleString('fr-FR')} éclats</button>
            <p className="doux">{eclats < prix ? `Il te manque ${(prix - eclats).toLocaleString('fr-FR')} éclats. Tes doublons et «\u00a0Plus ou moins\u00a0» en rapportent.` : `Tu as ${eclats.toLocaleString('fr-FR')} éclats.`}</p>
          </div>
        )}
        <div className="boutons">
          {!p && <button className="bouton" aria-pressed={voulue} onClick={() => void chercherCarte(c.cle).then((ok) => annoncer(!ok ? `Tu en cherches déjà ${VOULUES}. Enlèves-en une d'abord.` : voulue ? `Tu ne cherches plus ${c.nom}.` : `${c.nom} sortira plus souvent de tes boosters.`))}><Star aria-hidden="true" fill={voulue ? 'currentColor' : 'none'} /> {voulue ? 'Ne plus la chercher' : 'Je la cherche'}</button>}
          {p && <button className="bouton" aria-pressed={place >= 0} onClick={() => void exposer(c, cles)}><Store aria-hidden="true" /> {place >= 0 ? 'Retirer de la vitrine' : 'Mettre en vitrine'}</button>}
          {place >= 0 && cles.length > 1 && <span className="deplacer"><button className="rond verre" aria-label="Vers la gauche dans la vitrine" disabled={!place} onClick={() => deplacer(c.cle, -1, cles)}><ChevronLeft aria-hidden="true" /></button><button className="rond verre" aria-label="Vers la droite dans la vitrine" disabled={place === cles.length - 1} onClick={() => deplacer(c.cle, 1, cles)}><ChevronRight aria-hidden="true" /></button></span>}
          {t ? <button className="bouton" onClick={voir}><BookOpen aria-hidden="true" /> {r ? 'Voir la fiche' : `Voir ${t.titre}`}</button>
            : r && <button className="bouton" onClick={() => void ajouterClassique(r, 'a_faire')}><Bookmark aria-hidden="true" /> {nomStatut('a_faire', r.type)}</button>}
          {p && <button className="bouton" onClick={() => ouvrirFeuille({ sorte: 'partage', quoi: { quoi: 'carte', carte: c } })}><Share2 aria-hidden="true" /> Partager</button>}
          <button className="bouton" onClick={() => setDos(!dos)}><RotateCw aria-hidden="true" /> Retourner</button>
          <button className="bouton" onClick={() => changerImageCarte(c)}><ImagePlus aria-hidden="true" /> Changer l'image</button>
        </div>
      </div>
      <button className="rond verre fermer" aria-label="Fermer" onClick={fermer}><X aria-hidden="true" /></button>
    </dialog>
  )
}
