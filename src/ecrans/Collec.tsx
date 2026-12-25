/** La bibliothèque : tous les titres, avec recherche, filtres et tri. */
import { LayoutGrid, Library, Search, X } from 'lucide-react'
import { useMemo } from 'react'
import { Affiche, Tranche } from '../composants/objets'
import { useCollection } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import { annee, cleDeTri, NOM_STATUT, NOM_TYPE, simplifier, STATUTS, TYPES, type Statut, type Titre, type TypeOeuvre } from '../modele'

type Tri = 'ajout' | 'titre' | 'note' | 'sortie'
interface Filtres { texte: string; type: TypeOeuvre | null; statut: Statut | null; noteMin: number; tri: Tri }
export const FILTRES_VIDES: Filtres = { texte: '', type: null, statut: null, noteMin: 0, tri: 'ajout' }

/** gardés en mémoire : quand tu reviens d'une fiche, tu retrouves tes filtres */
export const filtres = boite<Filtres>(FILTRES_VIDES)
const vue = boite<'affiches' | 'tranches'>('affiches')

const TRIS: Record<Tri, { nom: string; comparer: (a: Titre, b: Titre) => number }> = {
  ajout: { nom: 'Ajoutés récemment', comparer: (a, b) => b.ajoute_le.localeCompare(a.ajoute_le) },
  titre: { nom: 'Titre, de A à Z', comparer: (a, b) => cleDeTri(a.titre).localeCompare(cleDeTri(b.titre), 'fr', { numeric: true }) },
  note: { nom: 'Mieux notés', comparer: (a, b) => (b.note ?? -1) - (a.note ?? -1) || cleDeTri(a.titre).localeCompare(cleDeTri(b.titre), 'fr') },
  sortie: { nom: 'Sortie récente', comparer: (a, b) => (b.date_sortie ?? '').localeCompare(a.date_sortie ?? '') },
}

export function Collec() {
  const titres = useCollection()
  const f = useBoite(filtres)
  const v = useBoite(vue)
  const changer = (c: Partial<Filtres>) => filtres.changer({ ...f, ...c })

  const liste = useMemo(() => {
    const q = simplifier(f.texte)
    return titres
      .filter((t) => !f.type || t.type === f.type)
      .filter((t) => !f.statut || t.statut === f.statut)
      .filter((t) => (t.note ?? 0) >= f.noteMin)
      .filter((t) => !q || simplifier([t.titre, t.titre_original, t.auteur, ...t.genres].filter(Boolean).join(' ')).includes(q))
      .sort(TRIS[f.tri].comparer)
  }, [titres, f])

  const filtre = f.texte !== '' || !!f.type || !!f.statut || f.noteMin > 0

  if (!titres.length)
    return (
      <div className="page">
        <h1>Ta collec'</h1>
        <div className="rien"><p>Aucun titre pour l'instant.</p><a className="bouton fort" href="#/ajouter">Ajouter un titre</a></div>
      </div>
    )

  return (
    <div className="page collec">
      <div className="page-tete">
        <h1>Ta collec'</h1>
        <div className="bascule" role="radiogroup" aria-label="Affichage">
          <button role="radio" aria-checked={v === 'affiches'} onClick={() => vue.changer('affiches')}><LayoutGrid aria-hidden="true" /> Affiches</button>
          <button role="radio" aria-checked={v === 'tranches'} onClick={() => vue.changer('tranches')}><Library aria-hidden="true" /> Tranches</button>
        </div>
      </div>

      <div className="filtres">
        <label className="champ-recherche">
          <Search aria-hidden="true" />
          <input id="collec-recherche" type="search" placeholder="Titre, auteur ou genre" aria-label="Chercher dans ta collec'" value={f.texte} onChange={(e) => changer({ texte: e.target.value })} />
        </label>
        <div className="puces" role="group" aria-label="Type">
          <button className="puce" aria-pressed={!f.type} onClick={() => changer({ type: null })}><span>Tous</span></button>
          {TYPES.map((t) => (
            <button key={t} className="puce" data-type={t} aria-pressed={f.type === t} onClick={() => changer({ type: f.type === t ? null : t })}><span>{NOM_TYPE[t].plusieurs}</span></button>
          ))}
        </div>
        <div className="filtres-listes">
          <select id="collec-statut" aria-label="Statut" value={f.statut ?? ''} onChange={(e) => changer({ statut: (e.target.value || null) as Statut | null })}>
            <option value="">Tous les statuts</option>
            {STATUTS.map((s) => <option key={s} value={s}>{NOM_STATUT[s]}</option>)}
          </select>
          <select id="collec-note" aria-label="Note minimum" value={f.noteMin} onChange={(e) => changer({ noteMin: Number(e.target.value) })}>
            <option value={0}>Toutes les notes</option>
            {[9, 8, 7, 6, 5].map((n) => <option key={n} value={n}>{n} et plus</option>)}
          </select>
          <select id="collec-tri" aria-label="Trier par" value={f.tri} onChange={(e) => changer({ tri: e.target.value as Tri })}>
            {Object.entries(TRIS).map(([k, t]) => <option key={k} value={k}>{t.nom}</option>)}
          </select>
        </div>
      </div>

      <p className="compte" aria-live="polite">
        {liste.length} titre{liste.length > 1 ? 's' : ''}
        {filtre && <button className="lien" onClick={() => filtres.changer({ ...FILTRES_VIDES, tri: f.tri })}><X aria-hidden="true" /> Enlever les filtres</button>}
      </p>

      {!liste.length ? (
        <div className="rien"><p>Aucun titre ne correspond à ces filtres.</p></div>
      ) : v === 'affiches' ? (
        <ul className="grille">
          {liste.map((t) => (
            <li key={t.id}>
              <a href={`#/fiche/${t.id}`} className={`vignette ${t.statut === 'abandonne' ? 'abandonne' : ''}`}>
                <span className="vignette-image">
                  <Affiche t={t} />
                  {t.note !== null && <span className="gommette-note" aria-label={`Note : ${t.note} sur 10`}>{t.note}</span>}
                </span>
                <span className="vignette-titre">{t.titre}</span>
                <span className="vignette-info" data-type={t.type}>{NOM_TYPE[t.type].un}{annee(t) && `, ${annee(t)}`}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="bibliotheque">{liste.map((t) => <Tranche key={t.id} t={t} note />)}</div>
      )}
    </div>
  )
}
