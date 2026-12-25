/** Le petit « +1 booster » quand tu finis un titre, en haut de l'écran : il ne prend pas la place du bouton Annuler. */
import { Gift } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useOfferts } from '../cartes/album'
import { useTousLesTitres } from '../donnees/collection'
import { useRoute } from '../route'

export function Gagne() {
  const { finis, dores } = useOfferts()
  const charge = useTousLesTitres().length > 0
  const { ecran } = useRoute()
  const avant = useRef<{ finis: number; dores: number } | null>(null)
  const [gain, setGain] = useState<{ id: number; dore: boolean; n: number } | null>(null)
  useEffect(() => {
    const a = avant.current
    if (charge) avant.current = { finis: Math.max(finis, a?.finis ?? 0), dores: Math.max(dores, a?.dores ?? 0) }
    if (!a) return
    if (dores > a.dores) setGain({ id: Date.now(), dore: true, n: dores - a.dores })
    else if (finis > a.finis) setGain({ id: Date.now(), dore: false, n: finis - a.finis })
  }, [finis, dores, charge])
  useEffect(() => { if (!gain) return; const t = setTimeout(() => setGain(null), 5200); return () => clearTimeout(t) }, [gain])
  if (!gain || ecran === 'boosters') return null
  return <a key={gain.id} className={`gagne ${gain.dore ? 'dore' : ''}`} href="#/boosters" role="status" onClick={() => setGain(null)}><Gift aria-hidden="true" /><span><b>+{gain.n} booster{gain.n > 1 ? 's' : ''}{gain.dore ? ` doré${gain.n > 1 ? 's' : ''}` : ''}</b> {gain.dore ? 'pour tes notes' : 'pour l’avoir fini'}</span></a>
}
