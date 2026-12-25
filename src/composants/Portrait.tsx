/** La photo d'un personnage ou d'un acteur ; si elle manque ou ne charge pas, son initiale. */
import { useState } from 'react'

export function Portrait({ src, nom, className }: { src: string | null; nom: string; className?: string }) {
  const [rate, setRate] = useState<string | null>(null)
  if (src && rate !== src) return <img className={className} src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setRate(src)} />
  if (className) return null
  return <i>{nom.replace(/^(Dr|Pr|M\.|Mme|Le|La|L')\s*/i, '')[0]?.toUpperCase()}</i>
}
