/** « Où le regarder » : les plateformes de chaque titre, demandées à TMDB et gardées une semaine. Il faut la clé TMDB. */
import { useEffect, useMemo } from 'react'
import { ouRegarder, type Dispo } from '../catalogues/tmdb'
import type { Titre } from '../modele'
import { reglages, stockage, useCollection, useProfil, useReglage } from './collection'
import { boite, useBoite } from './etat'

const SEMAINE = 7 * 864e5
const dispos = boite<ReadonlyMap<string, Dispo>>(new Map())
const demandes = new Set<string>()
export const seRegarde = (t: Titre) => t.type === 'film' || t.type === 'serie' || t.type === 'anime'

/** Vrai s'il a fallu Internet. */
async function charger(t: Titre): Promise<boolean> {
  const cle = reglages.lire().tmdb_cle
  if (!cle || demandes.has(t.id)) return false
  demandes.add(t.id)
  const reserve = `ou|${t.id}`
  const garde = JSON.parse((await stockage.lireReserve(reserve)) ?? 'null') as { le: number; d: Dispo } | null
  if (garde) dispos.changer(new Map(dispos.lire()).set(t.id, garde.d))
  if (garde && Date.now() - garde.le < SEMAINE) return false
  try {
    const d = await ouRegarder(cle, t, AbortSignal.timeout(15_000))
    dispos.changer(new Map(dispos.lire()).set(t.id, d))
    await stockage.ecrireReserve(reserve, JSON.stringify({ le: Date.now(), d }))
  } catch { setTimeout(() => demandes.delete(t.id), 60_000) }
  return true
}

export function useDispo(t: Titre): Dispo | null {
  const cle = useReglage('tmdb_cle')
  useEffect(() => { if (cle && seRegarde(t)) void charger(t) }, [t.id, cle])
  return useBoite(dispos).get(t.id) ?? null
}

let enCours = false
/** Les titres « à voir » compris dans tes abonnements. Renvoie null si on ne peut pas savoir (pas de clé, ou aucun abonnement coché). */
export function useSurMesAbonnements(): Set<string> | null {
  const titres = useCollection(), { abonnements } = useProfil(), cle = useReglage('tmdb_cle'), connus = useBoite(dispos)
  const actif = !!cle && abonnements.length > 0
  useEffect(() => {
    if (!actif || enCours) return
    enCours = true
    void (async () => {
      for (const t of titres) if (seRegarde(t) && t.statut === 'a_faire' && await charger(t)) await new Promise((suite) => setTimeout(suite, 250))
      enCours = false
    })()
  }, [actif, titres.length])
  return useMemo(() => (actif ? new Set([...connus].filter(([, d]) => d.inclus.some((s) => abonnements.includes(s.nom))).map(([id]) => id)) : null), [connus, abonnements, actif])
}
