/** Un meuble encore vide : un chat y dort, en attendant les livres. */
import type { CSSProperties, ReactNode } from 'react'
import { useMeuble } from '../donnees/collection'
import type { TypeOeuvre } from '../modele'
import { Chat } from './Chat'
import { LUMIERES } from './matieres'
import { DessinObjet, OBJETS, objetParDefaut } from './Objets'

/** `type` choisit le bois, la lumière et l'objet posé à droite ; ce qu'on met dedans s'affiche sur l'étagère du bas. */
export function MeubleVide({ type, children }: { type: TypeOeuvre; children: ReactNode }) {
  const style = useMeuble(type)
  const cle = objetParDefaut(type, 0)
  const objet = OBJETS[cle]
  return (
    <div className={`meuble meuble-vide matiere-${style.matiere}`} style={{ '--lampe': LUMIERES[style.lumiere]?.couleur ?? LUMIERES.chaude.couleur, '--allumee': style.lumiere === 'eteinte' ? 0 : 1, '--cote': '26px', '--fil': '-90px' } as CSSProperties}>
      <div className="corniche" aria-hidden="true" />
      <div className="montant gauche" aria-hidden="true" /><div className="montant droite" aria-hidden="true" />
      <div className="niche">
        <Chat />
        {style.objets && !objet.pendu && <span className="deco" aria-hidden="true" style={{ width: objet.l, height: objet.h }}><DessinObjet cle={cle} echelle={1} /></span>}
      </div>
      <div className="planche" aria-hidden="true"><div className="planche-dessus" /><div className="planche-chant" /></div>
      <div className="niche meuble-vide-texte" style={{ '--fil': '-420px' } as CSSProperties}>{children}</div>
      <div className="planche" aria-hidden="true"><div className="planche-dessus" /><div className="planche-chant" /></div>
    </div>
  )
}
