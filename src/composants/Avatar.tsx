import { UserRound } from 'lucide-react'
import type { Profil } from '../donnees/collection'

/** La photo de profil, ou les initiales, ou une silhouette. */
export function Avatar({ profil, taille }: { profil: Profil; taille: number }) {
  const initiales = profil.pseudo.trim().split(/\s+/).slice(0, 2).map((m) => [...m][0]).join('').toUpperCase()
  return (
    <span className="avatar" style={{ width: taille, height: taille, fontSize: taille * 0.4 }}>
      {profil.photo ? <img src={profil.photo} alt="" /> : initiales || <UserRound aria-hidden="true" style={{ width: taille * 0.56, height: taille * 0.56 }} />}
    </span>
  )
}
