/** La recherche rapide (Ctrl+K) : retrouver un de ses titres, une étagère ou un écran, d'où qu'on soit. */
import { CalendarDays, CircleUserRound, CornerDownLeft, House, LayoutGrid, Library, Plus, Search, Settings, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { etageresDuType, useCollection } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import { annee, cleDeTri, correspond, NOM_TYPE, nomStatut, simplifier, TYPES, type Titre } from '../modele'
import { etagereDuTitre } from '../rangement'
import { chercherPourAjouter } from '../ecrans/Ajouter'
import { aller } from '../route'
import { ICONE_TYPE } from './icones'
import { allerEtagere } from './OutilsBiblio'
import { Affiche } from './Vignette'

const ouverte = boite(false)
export const ouvrirRecherche = () => ouverte.changer(true)

const ECRANS: [string, string, LucideIcon][] = [
  ['Accueil', '#/', House], ['Calendrier', '#/calendrier', CalendarDays], ['Ton compte', '#/compte', CircleUserRound], ['Réglages', '#/reglages', Settings], ['Tout', '#/collec', LayoutGrid],
]

export function Recherche() {
  return useBoite(ouverte) ? <Fenetre /> : null
}

interface Ligne { cle: string; nom: string; info?: string; t?: Titre; Icone?: LucideIcon; faire: () => void }

/** d'abord les titres qui commencent par le texte, puis ceux qui le contiennent, puis le reste (acteur, genre) */
function score(t: Titre, q: string) {
  const noms = [simplifier(t.titre), cleDeTri(t.titre), simplifier(t.titre_original ?? '')]
  return noms.some((n) => n === q) ? 0 : noms.some((n) => n.startsWith(q)) ? 1 : noms.some((n) => n.includes(` ${q}`)) ? 2 : noms.some((n) => n.includes(q)) ? 3 : 4
}

function Fenetre() {
  const cadre = useRef<HTMLDialogElement>(null)
  const [texte, setTexte] = useState('')
  const [i, setI] = useState(0)
  const titres = useCollection()
  useEffect(() => { cadre.current?.showModal() }, [])
  const q = simplifier(texte)

  const lignes = useMemo((): Ligne[] => {
    const deTitre = (t: Titre): Ligne => ({ cle: t.id, nom: t.titre, info: [NOM_TYPE[t.type].un, annee(t), etagereDuTitre(t, etageresDuType(t.type)).nom].filter(Boolean).join(', '), t, faire: () => aller(`#/fiche/${t.id}`) })
    if (!q) return titres.filter((t) => t.statut === 'en_cours').sort((a, b) => (a.modifie_le < b.modifie_le ? 1 : -1)).slice(0, 6).map(deTitre)
    const trouves = titres.filter((t) => correspond(t, q)).map((t) => ({ t, s: score(t, q) })).sort((a, b) => a.s - b.s || (b.t.note ?? 0) - (a.t.note ?? 0)).slice(0, 8)
    const etageres = TYPES.flatMap((type) => etageresDuType(type)).filter((e) => simplifier(e.nom).includes(q)).slice(0, 4)
    return [
      ...trouves.map((x) => deTitre(x.t)),
      ...TYPES.filter((t) => simplifier(NOM_TYPE[t].plusieurs).startsWith(q)).map((t): Ligne => ({ cle: t, nom: NOM_TYPE[t].plusieurs, info: 'Bibliothèque', Icone: ICONE_TYPE[t], faire: () => aller(`#/biblio/${t}`) })),
      ...etageres.map((e): Ligne => ({ cle: e.id, nom: e.nom, info: `Étagère, ${NOM_TYPE[e.type].plusieurs.toLowerCase()}`, Icone: Library, faire: () => allerEtagere(e.type, e.id) })),
      ...ECRANS.filter(([nom]) => simplifier(nom).includes(q)).map(([nom, adresse, Icone]): Ligne => ({ cle: adresse, nom, Icone, faire: () => aller(adresse) })),
      { cle: 'ajouter', nom: `Ajouter «\u00a0${texte.trim()}\u00a0»`, info: 'Chercher sur Internet', Icone: Plus, faire: () => chercherPourAjouter(texte.trim()) },
    ]
  }, [q, titres, texte])
  useEffect(() => setI(0), [q])
  useEffect(() => { cadre.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [i])

  const fermer = () => ouverte.changer(false)
  const choisir = (l?: Ligne) => { if (l) { fermer(); l.faire() } }

  return (
    <dialog ref={cadre} className="recherche-rapide" aria-label="Chercher" onCancel={(e) => { e.preventDefault(); fermer() }} onPointerDown={(e) => { if (e.target === e.currentTarget) fermer() }}>
      <div className="recherche-cadre">
        <label className="recherche-champ">
          <Search aria-hidden="true" />
          <input id="recherche-rapide" type="text" role="combobox" aria-expanded="true" aria-controls="recherche-liste" aria-activedescendant={lignes[i] ? `recherche-${i}` : undefined} aria-label="Chercher dans ta collec'" placeholder="Un titre, un acteur, une étagère" autoComplete="off" spellCheck={false} autoFocus enterKeyHint="go"
            value={texte} onChange={(e) => setTexte(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') setI((n) => Math.min(lignes.length - 1, n + 1))
              else if (e.key === 'ArrowUp') setI((n) => Math.max(0, n - 1))
              else if (e.key === 'Enter') choisir(lignes[i])
              else return
              e.preventDefault()
            }} />
          <button className="lien" onClick={fermer}>Fermer</button>
        </label>
        {!q && lignes.length > 0 && <p className="recherche-titre">En ce moment</p>}
        <ul id="recherche-liste" role="listbox" aria-label="Résultats">
          {lignes.map((l, n) => (
            <li key={l.cle} id={`recherche-${n}`} role="option" aria-selected={n === i} onPointerMove={() => setI(n)} onClick={() => choisir(l)}>
              {l.t ? <Affiche t={l.t} /> : l.Icone && <span className="recherche-icone"><l.Icone aria-hidden="true" /></span>}
              <span className="recherche-texte"><b>{l.nom}</b>{l.info && <span className="doux">{l.info}</span>}</span>
              {l.t && <span className="recherche-etat">{l.t.note !== null ? `${l.t.note}/10` : nomStatut(l.t.statut, l.t.type)}</span>}
              <CornerDownLeft className="recherche-entree" aria-hidden="true" />
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  )
}
