/** Une bibliothèque : son meuble avec les étagères, ou la grille des couvertures. */
import { Compass, LayoutGrid, Library, Paintbrush, Plus, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ouvrirFeuille } from '../composants/fenetre'
import { ICONE_TYPE } from '../composants/icones'
import { Idees } from '../composants/Idees'
import { Meuble } from '../composants/Meuble'
import { MeubleVide } from '../composants/MeubleVide'
import { OutilsBiblio, replierVraies } from '../composants/OutilsBiblio'
import { Page } from '../composants/Page'
import { Selection } from '../composants/Selection'
import { Vignette } from '../composants/Vignette'
import { changerEtagere, changerReglage, useCollection, useEtageres, useReglage } from '../donnees/collection'
import { boite } from '../donnees/etat'
import { correspond, NOM_TYPE, nomStatut, simplifier, TYPES, type TypeOeuvre } from '../modele'
import { contenuDesEtageres, estCalculee, REGROUPEMENTS, regrouper, type Etagere, type Regroupement } from '../rangement'
import { chercherPourAjouter, filtreType, voirApercu } from './Ajouter'

/** la dernière bibliothèque ouverte, pour y revenir depuis la barre du bas */
export const derniereBiblio = boite<TypeOeuvre>('film')

export function Bibliotheque({ type }: { type: TypeOeuvre }) {
  const tout = useCollection()
  const titres = useMemo(() => tout.filter((t) => t.type === type), [tout, type])
  const vue = useReglage('vue') ?? 'etageres'
  const [texte, setTexte] = useState('')
  const q = simplifier(texte)
  const { plusieurs, feminin } = NOM_TYPE[type]
  const finis = titres.filter((t) => t.statut === 'fini').length
  useEffect(() => derniereBiblio.changer(type), [type])

  // ce qu'on montre : tes étagères ou un regroupement calculé, et pendant une recherche seulement ce qui correspond
  const vraies = useEtageres(type)
  const choixPar = useReglage(`ranger_${type}`) as Regroupement | undefined
  const par = choixPar && choixPar in REGROUPEMENTS ? choixPar : 'etageres'
  const [repliees, setRepliees] = useState<ReadonlySet<string>>(new Set())
  const { etageres, contenu } = useMemo(() => {
    const vus = q ? titres.filter((t) => correspond(t, q)) : titres
    const x = par === 'etageres' ? { etageres: vraies, contenu: contenuDesEtageres(vraies, vus) } : regrouper(type, vus, par)
    // l'étagère des abandonnés ne se montre que si elle sert ; en cherchant, aucune étagère vide
    const montrees = x.etageres.filter((e) => x.contenu.get(e.id)?.length || (!q && e.statut !== 'abandonne'))
    return { contenu: x.contenu, etageres: montrees.map((e) => (q ? { ...e, repliee: false } : estCalculee(e) ? { ...e, repliee: repliees.has(e.id) } : e)) }
  }, [titres, q, par, vraies, repliees, type])
  const ids = useMemo(() => etageres.flatMap((e) => (contenu.get(e.id) ?? []).map((t) => t.id)), [etageres, contenu])
  const replier = (e: Etagere, oui: boolean) => {
    if (estCalculee(e)) setRepliees((r) => { const s = new Set(r); if (oui) s.add(e.id); else s.delete(e.id); return s })
    else void changerEtagere(vraies.find((x) => x.id === e.id)!, { repliee: oui })
  }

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
          <a className="rond" href={`#/catalogue/${type}`} aria-label={`Catalogue des ${plusieurs.toLowerCase()}`} title="Parcourir le catalogue"><Compass aria-hidden="true" /></a>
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
      ) : (
        <>
          <OutilsBiblio type={type} etageres={etageres} sansVides={vue === 'grille'} nombre={(e) => contenu.get(e.id)?.length ?? 0} par={par} changerPar={(r) => void changerReglage(`ranger_${type}`, r === 'etageres' ? null : r)}
            repliable={vue !== 'grille' && !q && titres.length > 12} replier={(oui) => (par === 'etageres' ? void replierVraies(etageres, oui) : setRepliees(new Set(oui ? etageres.map((e) => e.id) : [])))} />
          {q && !ids.length ? <div className="rien"><p>Rien ne correspond à « {texte.trim()} » ici.</p><button className="bouton" onClick={() => chercherPourAjouter(texte.trim())}><Plus aria-hidden="true" /> Chercher pour l'ajouter</button></div>
            : vue === 'grille' ? (
              <div className="grille-groupes">
                {etageres.map((e) => contenu.get(e.id)?.length ? (
                  <section key={e.id} data-etagere={e.id} aria-label={e.nom}>
                    <h2>{e.nom}<i className="chiffres">{contenu.get(e.id)!.length}</i></h2>
                    <ul className="grille">{contenu.get(e.id)!.map((t) => <li key={t.id}><Vignette t={t} choix /></li>)}</ul>
                  </section>
                ) : null)}
              </div>
            ) : <Meuble type={type} titres={titres} etageres={etageres} contenu={contenu} vraies={vraies} replier={replier} />}
          <Selection ids={ids} />
        </>
      )}
    </Page>
  )
}
