/** Toute la collec' d'un coup : recherche, filtres et tri. */
import { Plus, Search, X } from 'lucide-react'
import { useMemo } from 'react'
import { Chat } from '../composants/Chat'
import { Page } from '../composants/Page'
import { BoutonSelection, Selection } from '../composants/Selection'
import { Vignette } from '../composants/Vignette'
import { useCollection } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import { useSurMesAbonnements } from '../donnees/plateformes'
import { correspond, NOM_STATUT, NOM_TYPE, simplifier, STATUTS, TYPES, type Statut, type TypeOeuvre } from '../modele'
import { TRIS, type Tri } from '../rangement'

interface Filtres { texte: string; type: TypeOeuvre | null; statut: Statut | null; noteMin: number; tri: Tri; abonnes: boolean }
const FILTRES_VIDES: Filtres = { texte: '', type: null, statut: null, noteMin: 0, tri: 'ajout', abonnes: false }

/** gardés en mémoire : quand tu reviens d'une fiche, tu retrouves tes filtres */
const filtres = boite<Filtres>(FILTRES_VIDES)

export function Collec() {
  const titres = useCollection()
  const f = useBoite(filtres)
  const changer = (c: Partial<Filtres>) => filtres.changer({ ...f, ...c })

  const chezMoi = useSurMesAbonnements()
  const liste = useMemo(() => {
    const q = simplifier(f.texte)
    return titres
      .filter((t) => (!f.type || t.type === f.type) && (!f.statut || t.statut === f.statut) && (t.note ?? 0) >= f.noteMin && (!f.abonnes || !chezMoi || chezMoi.has(t.id)) && correspond(t, q))
      .sort(TRIS[f.tri].comparer)
  }, [titres, f, chezMoi])
  const ids = useMemo(() => liste.map((t) => t.id), [liste])
  const filtre = f.texte !== '' || !!f.type || !!f.statut || f.noteMin > 0 || f.abonnes

  if (!titres.length)
    return (
      <Page titre="Tout">
        <div className="biblio-vide"><Chat /><div className="biblio-vide-planche" aria-hidden="true" /><h2>Aucun titre pour l'instant</h2><a className="bouton fort grand" href="#/ajouter"><Plus aria-hidden="true" /> Ajouter un titre</a></div>
      </Page>
    )

  return (
    <Page titre="Tout" className="collec" sousTitre={`${liste.length} titre${liste.length > 1 ? 's' : ''}${filtre ? ` sur ${titres.length}` : ''}`}
      actions={
        <label className="champ-recherche biblio-recherche">
          <Search aria-hidden="true" />
          <input id="collec-recherche" type="search" placeholder="Titre, acteur, genre" aria-label="Chercher dans ta collec'" value={f.texte} onChange={(e) => changer({ texte: e.target.value })} />
          {f.texte && <button className="rond" aria-label="Effacer" onClick={() => changer({ texte: '' })}><X aria-hidden="true" /></button>}
        </label>
      }>
      <div className="filtres">
        <div className="puces" role="group" aria-label="Type">
          <button className="puce" aria-pressed={!f.type} onClick={() => changer({ type: null })}><span>Tous</span></button>
          {TYPES.map((t) => <button key={t} className="puce" data-type={t} aria-pressed={f.type === t} onClick={() => changer({ type: f.type === t ? null : t })}><span>{NOM_TYPE[t].plusieurs}</span></button>)}
        </div>
        <div className="filtres-listes">
          {chezMoi && <button className="puce" aria-pressed={f.abonnes} onClick={() => changer(f.abonnes ? { abonnes: false } : { abonnes: true, statut: 'a_faire' })}><span>Sur mes abonnements</span></button>}
          <select id="collec-statut" aria-label="Statut" value={f.statut ?? ''} onChange={(e) => changer({ statut: (e.target.value || null) as Statut | null })}>
            <option value="">Tous les statuts</option>
            {STATUTS.map((s) => <option key={s} value={s}>{NOM_STATUT[s]}</option>)}
          </select>
          <select id="collec-note" aria-label="Note minimum" value={f.noteMin} onChange={(e) => changer({ noteMin: Number(e.target.value) })}>
            <option value={0}>Toutes les notes</option>
            {[9, 8, 7, 6, 5].map((n) => <option key={n} value={n}>{n} et plus</option>)}
          </select>
          <select id="collec-tri" aria-label="Trier" value={f.tri} onChange={(e) => changer({ tri: e.target.value as Tri })}>
            {(Object.keys(TRIS) as Tri[]).map((k) => <option key={k} value={k}>{TRIS[k].nom}</option>)}
          </select>
          {filtre && <button className="lien" onClick={() => filtres.changer({ ...FILTRES_VIDES, tri: f.tri })}><X aria-hidden="true" /> Enlever les filtres</button>}
          <BoutonSelection />
        </div>
      </div>
      {!liste.length ? <div className="rien"><p>Aucun titre ne correspond à ces filtres.</p></div> : <ul className="grille">{liste.map((t) => <li key={t.id}><Vignette t={t} avecType={!f.type} choix /></li>)}</ul>}
      <Selection ids={ids} />
    </Page>
  )
}
