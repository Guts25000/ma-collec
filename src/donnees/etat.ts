/**
 * Une mini « boîte à état » : on y range une valeur, et les écrans qui la lisent
 * se redessinent tout seuls quand elle change.
 */
import { useSyncExternalStore } from 'react'

export interface Boite<T> {
  lire(): T
  changer(valeur: T): void
  ecouter(fonction: () => void): () => void
}

export function boite<T>(depart: T): Boite<T> {
  let valeur = depart
  const abonnes = new Set<() => void>()
  return {
    lire: () => valeur,
    changer(v) {
      valeur = v
      abonnes.forEach((f) => f())
    },
    ecouter(f) {
      abonnes.add(f)
      return () => abonnes.delete(f)
    },
  }
}

export const useBoite = <T,>(b: Boite<T>) => useSyncExternalStore(b.ecouter, b.lire)
