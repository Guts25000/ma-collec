/** Le formulaire d'un titre : pour l'ajout à la main et pour « Modifier les infos ». */
import { ImagePlus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { NOM_TYPE, TYPES, type Titre, type TypeOeuvre } from '../modele'
import { imageVersAffiche } from './actions'
import { Affiche } from './objets'

export type Saisie = Pick<Titre, 'type' | 'titre' | 'date_sortie' | 'auteur' | 'genres' | 'resume' | 'affiche'>

const AUTEUR: Record<TypeOeuvre, string> = {
  film: 'Réalisation', serie: 'Création', jeu: 'Studio', manga: 'Mangaka', anime: 'Studio',
}

export function Formulaire({ depart, bouton, valider, annuler }: { depart: Saisie; bouton: string; valider: (s: Saisie) => void; annuler: () => void }) {
  const [s, setS] = useState(depart)
  const [genres, setGenres] = useState(depart.genres.join(', '))
  const [erreur, setErreur] = useState<string | null>(null)
  const changer = (c: Partial<Saisie>) => setS((avant) => ({ ...avant, ...c }))

  function envoyer(e: FormEvent) {
    e.preventDefault()
    const titre = s.titre.trim()
    if (!titre) return setErreur('Il manque le titre.')
    const an = s.date_sortie?.trim() ?? ''
    if (an && !/^\d{4}(-\d\d){0,2}$/.test(an)) return setErreur("L'année doit avoir 4 chiffres, par exemple 2014.")
    valider({
      ...s,
      titre,
      date_sortie: an || null,
      auteur: s.auteur?.trim() || null,
      resume: s.resume?.trim() || null,
      genres: genres.split(',').map((g) => g.trim()).filter(Boolean),
    })
  }

  async function choisirImage(fichier: File | undefined) {
    if (!fichier) return
    try {
      changer({ affiche: await imageVersAffiche(fichier) })
      setErreur(null)
    } catch {
      setErreur("Cette image n'a pas pu être lue. Essaie avec un JPG ou un PNG.")
    }
  }

  // on garde la date complète tant que l'année n'est pas modifiée
  const anneeDepart = depart.date_sortie?.slice(0, 4) ?? ''

  return (
    <form className="formulaire" onSubmit={envoyer} noValidate>
      <div className="formulaire-affiche">
        <Affiche t={{ ...s, titre: s.titre || 'Titre', couleurs: null }} grande />
        <label className="bouton">
          <ImagePlus aria-hidden="true" /> Choisir une image
          <input id="saisie-image" type="file" accept="image/*" onChange={(e) => void choisirImage(e.target.files?.[0])} />
        </label>
        {s.affiche && <button type="button" className="lien" onClick={() => changer({ affiche: null })}><Trash2 aria-hidden="true" /> Retirer l'affiche</button>}
      </div>
      <div className="formulaire-champs">
        <fieldset>
          <legend>Type</legend>
          <div className="puces">
            {TYPES.map((t) => (
              <label key={t} className="puce" data-type={t}>
                <input type="radio" name="type" checked={s.type === t} onChange={() => changer({ type: t })} />
                <span>{NOM_TYPE[t].un}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label>Titre<input id="saisie-titre" value={s.titre} onChange={(e) => changer({ titre: e.target.value })} autoFocus={!depart.titre} /></label>
        <div className="cote-a-cote">
          <label>Année<input id="saisie-annee" inputMode="numeric" maxLength={4} defaultValue={anneeDepart}
            onChange={(e) => changer({ date_sortie: e.target.value === anneeDepart ? depart.date_sortie : e.target.value })} /></label>
          <label>{AUTEUR[s.type]}<input id="saisie-auteur" value={s.auteur ?? ''} onChange={(e) => changer({ auteur: e.target.value })} /></label>
        </div>
        <label>Genres, séparés par des virgules<input id="saisie-genres" value={genres} onChange={(e) => setGenres(e.target.value)} /></label>
        <label>Résumé<textarea id="saisie-resume" rows={5} value={s.resume ?? ''} onChange={(e) => changer({ resume: e.target.value })} /></label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <div className="boutons">
          <button className="bouton fort" type="submit">{bouton}</button>
          <button className="bouton" type="button" onClick={annuler}>Annuler</button>
        </div>
      </div>
    </form>
  )
}
