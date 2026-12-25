/** Le cœur de la synchro : que garder quand deux appareils ont changé la même chose ? */
import type { Evenement, Titre } from '../modele'

/**
 * Compare ce qu'on a ici avec ce qui arrive, et renvoie seulement ce qu'il faut écrire ici.
 * Règle : pour chaque ligne, la modification la plus récente gagne.
 */
export function fusionner<T extends { id: string; modifie_le: string }>(ici: T[], recus: T[]): T[] {
  const parId = new Map(ici.map((t) => [t.id, t]))
  return recus.flatMap((r) => {
    const local = parId.get(r.id)
    if (!local) return [r]
    if (r.modifie_le <= local.modifie_le) return []
    return ['historique' in r ? { ...r, historique: reunir((local as unknown as Titre).historique, (r as unknown as Titre).historique) } : r]
  })
}

/** L'activité, elle, ne se remplace pas : on garde ce qui s'est passé des deux côtés. */
function reunir(a: Evenement[], b: Evenement[]): Evenement[] {
  const vus = new Map([...a, ...b].map((e) => [`${e.le}|${e.quoi}`, e]))
  return [...vus.values()].sort((x, y) => (x.le < y.le ? -1 : 1)).slice(-80)
}
