/** Une bibliothèque : son meuble avec les étagères, ou la grille des couvertures. */
import { LayoutGrid, Library, Paintbrush, Plus, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ouvrirFeuille } from '../composants/fenetre'
import { ICONE_TYPE } from '../composants/icones'
import { Idees } from '../composants/Idees'
import { Meuble } from '../composants/Meuble'
import { MeubleVide } from '../composants/MeubleVide'
import { Page } from '../composants/Page'
import { Vignette } from '../composants/Vignette'
import { changerReglage, useCollection, useReglage } from '../donnees/collection'
import { boite } from '../donnees/etat'
import { NOM_TYPE, nomStatut, simplifier, TYPES, type Titre, type TypeOeuvre } from '../modele'
import { TRIS } from '../rangement'
import { filtreType, voirApercu } from './Ajouter'

/** la dernière bibliothèque ouverte, pour y revenir depuis la barre du bas */
export const derniereBiblio = boite<TypeOeuvre>('film')

export const correspond = (t: Titre, q: string) =>
  !q || simplifier([t.titre, t.titre_original, t.auteur, ...t.genres, ...(t.distribution ?? []).flatMap((r) => [r.acteur, r.personnage])].filter(Boolean).join(' ')).includes(q)

export function Bibliotheque({ type }: { type: TypeOeuvre }) {
  const tout = useCollection()
  const titres = useMemo(() => tout.filter((t) => t.type === type), [tout, type])
  const vue = useReglage('vue') ?? 'etageres'
  const [texte, setTexte] = useState('')
  const q = simplifier(texte)
  const { plusieurs, feminin } = NOM_TYPE[type]
  const finis = titres.filter((t) => t.statut === 'fini').length
  useEffect(() => derniereBiblio.changer(type), [type])

  return (
    <Page
      titre={plusieurs}
      className="bibliotheque"
      sousTitre={titres.length > 0 && `${titres.length} ${(titres.length > 1 ? plusieurs : NOM_TYPE[type].un).toLowerCase()}${finis ? `, dont ${finis} ${nomStatut('fini', type, finis > 1).toLowerCase()}` : ''}`}
      actions={titres.length > 0 && (
        <>
          <label className="champ-recherche biblio-recherche">
            <Search aria-hidden="true" />
            <input type="search" id="biblio-recherche" placeholder="Titre, acteur, genre" aria-label={`Chercher dans tes ${plusieurs.toLowerCase()}`} value={texte} onChange={(e) => setTexte(e.target.value)} />
            {texte && <button className="rond" aria-label="Effacer" onClick={() => setTexte('')}><X aria-hidden="true" /></button>}
          </label>
          <div className="segments" role="radiogroup" aria-label="Affichage">
            <button role="radio" aria-checked={vue !== 'grille'} aria-label="Étagères" title="Étagères" onClick={() => void changerReglage('vue', 'etageres')}><Library aria-hidden="true" /></button>
            <button role="radio" aria-checked={vue === 'grille'} aria-label="Grille" title="Grille" onClick={() => void changerReglage('vue', 'grille')}><LayoutGrid aria-hidden="true" /></button>
          </div>
          <button className="rond" aria-label="Décorer cette bibliothèque" title="Décorer" onClick={() => ouvrirFeuille({ sorte: 'meuble', type })}><Paintbrush aria-hidden="true" /></button>
          <a className="rond accent" href="#/ajouter" aria-label={`Ajouter ${feminin ? 'une' : 'un'} ${NOM_TYPE[type].un.toLowerCase()}`} title="Ajouter" onClick={() => filtreType.changer(type)}><Plus aria-hidden="true" /></a>
        </>
      )}
    >
      <nav className="onglets-types" aria-label="Bibliothèques">
        {TYPES.map((t) => {
          const Icone = ICONE_TYPE[t]
          return <a key={t} href={`#/biblio/${t}`} data-type={t} aria-current={t === type ? 'page' : undefined}><Icone aria-hidden="true" />{NOM_TYPE[t].plusieurs}</a>
        })}
      </nav>
      {!titres.length ? (
        <>
          <MeubleVide type={type}>
            <h2>Aucun{feminin ? 'e' : ''} {NOM_TYPE[type].un.toLowerCase()} pour l'instant</h2>
            <a className="bouton fort grand" href="#/ajouter" onClick={() => filtreType.changer(type)}><Plus aria-hidden="true" /> Ajouter {feminin ? 'ta première' : 'ton premier'} {NOM_TYPE[type].un.toLowerCase()}</a>
          </MeubleVide>
          <Idees key={type} type={type} titre="Pour commencer" nombre={21} ouvrir={voirApercu} />
        </>
      ) : vue === 'grille' ? (
        <ul className="grille">{titres.filter((t) => correspond(t, q)).sort(TRIS.titre.comparer).map((t) => <li key={t.id}><Vignette t={t} /></li>)}</ul>
      ) : (
        <Meuble type={type} titres={titres} cherche={(t) => correspond(t, q)} />
      )}
    </Page>
  )
}
