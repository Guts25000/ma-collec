/** Le contenu des menus d'un titre et d'une étagère. */
import {
  ArrowDown, ArrowDownUp, ArrowUp, BookOpen, Bookmark, Check, ChevronsDownUp, ChevronsUpDown, CircleDashed, Library, ListChecks, Flower2, FolderInput, Image, Paintbrush, PanelsTopLeft, Pencil, Play, Plus, Trash2, X,
} from 'lucide-react'
import { changerEtagere, decalerEtagere, modifier, poser, restaurer, restaurerEtagere, supprimer, supprimerEtagere, tousLesTitres, trierEtagere } from '../donnees/collection'
import { avancer, estAuBout, nomStatut, STATUTS, type Titre } from '../modele'
import { estCalculee, etagereDuTitre, TRIS, type Etagere, type Tri } from '../rangement'
import { aller } from '../route'
import { annoncer } from './annonces'
import { ouvrirFeuille } from './fenetre'
import { ouvrirMenu, type Entree } from './menu'
import { versNouvelleEtagere } from './paquet'
import { basculer, selectionner } from './selection'
import { OBJETS, objetParDefaut } from './Objets'

export const ICONE_STATUT = { a_faire: Bookmark, en_cours: Play, fini: Check, abandonne: X }

type Ou = { clientX: number; clientY: number } | Element

export function effacer(t: Titre) {
  void supprimer(t.id)
  annoncer(`${t.titre} a été supprimé.`, { nom: 'Annuler', faire: () => void restaurer(t.id) })
}

export function menuTitre(ou: Ou, t: Titre, etageres: Etagere[], depuisLaFiche = false, choix = false) {
  const ici = etagereDuTitre(t, etageres)
  const face = t.de_face ?? ici.face
  const suite: (Entree | null | false)[] = [
    !depuisLaFiche && { nom: 'Ouvrir la fiche', Icone: BookOpen, faire: () => aller(`#/fiche/${t.id}`) },
    choix && { nom: 'Sélectionner', Icone: ListChecks, faire: () => basculer(t.id, true) },
    { nom: 'Statut', Icone: CircleDashed, sous: STATUTS.map((s) => ({ nom: nomStatut(s, t.type), Icone: ICONE_STATUT[s], coche: t.statut === s, faire: () => void modifier(t.id, { statut: s }) })) },
    t.statut === 'en_cours' && t.type !== 'film' && !estAuBout(t) && { nom: t.type === 'jeu' ? 'Ajouter une heure' : t.type === 'manga' ? 'Avancer d’un tome' : 'Avancer d’un épisode', Icone: Plus, faire: () => void modifier(t.id, avancer(t)) },
    {
      nom: 'Déplacer vers', Icone: FolderInput,
      sous: etageres.map((e) => ({ nom: e.nom, coche: e.id === ici.id, faire: () => void poser(t.id, e, 0) })).concat({ nom: 'Nouvelle étagère…', coche: false, faire: () => void versNouvelleEtagere([t.id]) }),
    },
    null,
    { nom: 'Changer l’image…', Icone: Image, faire: () => ouvrirFeuille({ sorte: 'image', id: t.id }) },
    { nom: 'Personnaliser la tranche…', Icone: Paintbrush, faire: () => ouvrirFeuille({ sorte: 'dos', id: t.id }) },
    { nom: face ? 'Ranger par la tranche' : 'Montrer la couverture', Icone: PanelsTopLeft, faire: () => void modifier(t.id, { de_face: !face }) },
    null,
    { nom: 'Supprimer', Icone: Trash2, danger: true, faire: () => { effacer(t); if (depuisLaFiche) history.back() } },
  ]
  ouvrirMenu(ou, suite, t.titre)
}

/** Choisir l'objet déco d'une étagère. */
const choixObjet = (e: Etagere, actuel: string | null): Entree[] => [
  ...Object.entries(OBJETS).map(([cle, o]) => ({ nom: o.nom, coche: actuel === cle, faire: () => void changerEtagere(e, { deco: cle }) })),
  { nom: 'Aucun', coche: actuel === null, faire: () => void changerEtagere(e, { deco: 'rien' }) },
]
export const menuObjet = (ou: Ou, e: Etagere, actuel: string | null) => ouvrirMenu(ou, choixObjet(e, actuel), 'Objet déco')

export function menuEtagere(ou: Ou, e: Etagere, etageres: Etagere[], dessus: string[], replier: () => void) {
  const debut: (Entree | null)[] = [
    { nom: 'Tout sélectionner', Icone: ListChecks, inactif: !dessus.length, faire: () => selectionner(dessus) },
    { nom: e.repliee ? 'Déplier' : 'Replier', Icone: e.repliee ? ChevronsUpDown : ChevronsDownUp, inactif: !dessus.length, faire: replier },
  ]
  // une étagère calculée (par genre, par note…) n'a rien à elle : on peut juste s'en servir, ou en faire une vraie
  if (estCalculee(e)) return ouvrirMenu(ou, [...debut, null, { nom: 'En faire une vraie étagère', Icone: Library, faire: () => void versNouvelleEtagere(dessus, e.nom) }], e.nom)
  const i = etageres.findIndex((x) => x.id === e.id)
  ouvrirMenu(ou, [
    ...debut,
    null,
    { nom: 'Renommer', Icone: Pencil, faire: () => requestAnimationFrame(() => dispatchEvent(new CustomEvent('renommer-etagere', { detail: e.id }))) },
    { nom: 'Trier', Icone: ArrowDownUp, sous: (Object.keys(TRIS) as Tri[]).map((t) => ({ nom: TRIS[t].nom, faire: () => void trierEtagere(e, t) })) },
    { nom: e.face ? 'Ranger par la tranche' : 'Montrer les couvertures', Icone: PanelsTopLeft, faire: () => void changerEtagere(e, { face: !e.face }) },
    { nom: 'Objet déco', Icone: Flower2, sous: choixObjet(e, e.deco === 'rien' ? null : (e.deco ?? objetParDefaut(e.type, i))) },
    null,
    { nom: 'Monter', Icone: ArrowUp, inactif: i <= 0, faire: () => void decalerEtagere(e, -1, etageres) },
    { nom: 'Descendre', Icone: ArrowDown, inactif: i >= etageres.length - 1, faire: () => void decalerEtagere(e, 1, etageres) },
    !e.statut && null,
    !e.statut && {
      nom: 'Supprimer l’étagère', Icone: Trash2, danger: true,
      faire: () => {
        const dessus = tousLesTitres().filter((t) => t.etagere === e.id).map((t) => t.id)
        void supprimerEtagere(e)
        annoncer(`Étagère «\u00a0${e.nom}\u00a0» supprimée.${dessus.length ? ' Ses titres sont retournés à leur place.' : ''}`, { nom: 'Annuler', faire: () => void restaurerEtagere(e, dessus) })
      },
    },
  ], e.nom)
}
