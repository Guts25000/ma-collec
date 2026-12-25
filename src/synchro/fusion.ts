/** Le cœur de la synchro : que garder quand deux appareils ont changé la même chose ? */
import type { Titre } from '../modele'

/**
 * Compare ce qu'on a ici avec ce qui arrive, et renvoie seulement ce qu'il faut écrire ici.
 * Règle : pour chaque titre, la modification la plus récente gagne.
 */
export function fusionner(ici: Titre[], recus: Titre[]): Titre[] {
  const parId = new Map(ici.map((t) => [t.id, t]))
  return recus.filter((r) => {
    const local = parId.get(r.id)
    return !local || r.modifie_le > local.modifie_le
  })
}
