/** Ajouter un titre trouvé dans un catalogue ou dans la liste des classiques. */
import { completer, identifier, retrouver, type Resultat } from '../catalogues'
import { ajouter, modifier, reglages, supprimer, trouver } from '../donnees/collection'
import { nomStatut, type Statut, type Titre } from '../modele'
import { annoncer } from './annonces'
import { couleursDeLAffiche } from './couleurs'

/** L'image choisie dans le catalogue passe avant celle que les sites renvoient. */
export const gardeImage = (r: Resultat, infos: Partial<Titre>): Partial<Titre> =>
  r.infos.affiche_origine ? { ...infos, affiche: r.infos.affiche, affiche_origine: r.infos.affiche_origine } : infos

/** Ajoute tout de suite avec ce qu'on sait, puis complète (résumé français, couleurs…) en arrière-plan. */
export async function enregistrer(trouve: Resultat, statut: Statut, dejaComplet?: Partial<Titre>, fini_le?: string | null): Promise<Titre> {
  const cleTmdb = reglages.lire().tmdb_cle ?? null
  const r = trouve.classique ? await retrouver(trouve, cleTmdb).catch(() => trouve) : await identifier(trouve)
  const t = await ajouter({ ...r.infos, ...dejaComplet, type: r.type, titre: dejaComplet?.titre ?? r.titre, statut, ...(fini_le === undefined ? {} : { fini_le, commence_le: r.type === 'film' ? fini_le : null }) })
  void (async () => {
    const [infos, couleurs] = await Promise.all([
      dejaComplet ? {} : completer(r, cleTmdb).catch(() => ({})),
      t.couleurs ? null : r.affiche ? couleursDeLAffiche(r.affiche) : null,
    ])
    const plus = { ...infos, ...(couleurs ? { couleurs } : {}) }
    if (Object.keys(plus).length && trouver(t.id)) await modifier(t.id, plus)
  })()
  return t
}

const annoncerAjout = (t: Titre) =>
  annoncer(`${t.titre} est dans «\u00a0${nomStatut(t.statut, t.type, t.statut === 'fini' || t.statut === 'abandonne')}\u00a0».`, { nom: 'Annuler', faire: () => void supprimer(t.id) })

export async function ajouterVite(r: Resultat, statut: Statut = 'a_faire') {
  annoncerAjout(await enregistrer(r, statut))
}

/**
 * Un classique coché dans la liste : il est sur l'étagère à l'instant, même sans Internet.
 * Son résumé, ses acteurs et son logo arrivent après, un titre à la fois (voir donnees/enrichir.ts).
 */
export async function ajouterClassique(classique: Resultat, statut: Statut) {
  const cleTmdb = reglages.lire().tmdb_cle ?? null
  // avec une clé TMDB, c'est lui qui reconnaît les films et les séries : on lui demande avant d'enregistrer
  const video = classique.type === 'film' || classique.type === 'serie'
  const r = cleTmdb && video ? await retrouver(classique, cleTmdb).catch(() => classique) : classique
  // on ne sait pas quand tu l'as fini : il ne va pas dans le calendrier
  annoncerAjout(await ajouter({ ...gardeImage(classique, r.infos), type: r.type, titre: r.titre, statut, ...(statut === 'fini' ? { fini_le: null, commence_le: null } : {}) }))
}
