/** « Je sais pas quoi lancer » : l'appli choisit pour toi dans la liste « À faire ». */
import { Dices, Play, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Boitier, decor } from '../composants/objets'
import { modifier, useCollection } from '../donnees/collection'
import { NOM_TYPE, presentation, TYPES, type Titre, type TypeOeuvre } from '../modele'
import { aller, retour } from '../route'

export function Tirage() {
  const aFaire = useCollection().filter((t) => t.statut === 'a_faire')
  const [type, setType] = useState<TypeOeuvre | null>(null)
  const [tour, setTour] = useState(0)
  const [vus, setVus] = useState<string[]>([])

  // on ne retombe pas sur les mêmes tant que tout n'est pas passé
  const tire = useMemo(() => {
    const possibles = aFaire.filter((t) => !type || t.type === type)
    const neufs = possibles.filter((t) => !vus.includes(t.id))
    const pioche = neufs.length ? neufs : possibles.filter((t) => t.id !== vus.at(-1))
    return pioche[Math.floor(Math.random() * pioche.length)] ?? possibles[0]
  }, [tour, type])

  const presents = TYPES.filter((x) => aFaire.some((t) => t.type === x))

  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') retour('#/') }
    addEventListener('keydown', touche)
    return () => removeEventListener('keydown', touche)
  }, [])

  async function lancer(t: Titre) {
    await modifier(t.id, { statut: 'en_cours' })
    aller(`#/fiche/${t.id}`, true)
  }

  if (!tire) return <div className="page"><div className="rien"><p>Ta liste « À faire » est vide.</p><a className="bouton fort" href="#/ajouter">Ajouter un titre</a></div></div>

  return (
    <div className="tirage" style={decor(tire)}>
      <button className="rond fermer" onClick={() => retour('#/')} aria-label="Fermer"><X /></button>
      {presents.length > 1 && (
        <div className="puces" role="group" aria-label="Piocher dans">
          <button className="puce" aria-pressed={!type} onClick={() => setType(null)}><span>Tout</span></button>
          {presents.map((x) => (
            <button key={x} className="puce" data-type={x} aria-pressed={type === x} onClick={() => setType(x)}><span>{NOM_TYPE[x].plusieurs}</span></button>
          ))}
        </div>
      )}
      <Boitier key={`${tire.id}-${tour}`} t={tire} />
      <div className="tirage-texte" aria-live="polite">
        <h1>{tire.titre}</h1>
        <p>{presentation(tire)}</p>
        <div className="boutons">
          <button className="bouton fort" onClick={() => void lancer(tire)}><Play aria-hidden="true" /> On lance ça</button>
          <button className="bouton" onClick={() => { setVus((v) => [...v, tire.id]); setTour((n) => n + 1) }}><Dices aria-hidden="true" /> Un autre</button>
        </div>
      </div>
    </div>
  )
}
