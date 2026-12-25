import { Check } from 'lucide-react'

/** Le rond à cocher posé sur un titre pendant la sélection. */
export const Coche = ({ oui }: { oui: boolean }) => <span className={`coche ${oui ? 'oui' : ''}`} aria-hidden="true">{oui && <Check />}</span>
