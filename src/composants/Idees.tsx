/** Des titres connus à cocher : de quoi remplir ses étagères en deux minutes. */
import { Bookmark, Check, Shuffle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { classiques, type Resultat } from '../catalogues'
import { trouverSemblable, useCollection } from '../donnees/collection'
import { NOM_TYPE, nomStatut, TYPES, type Statut, type TypeOeuvre } from '../modele'
import { ajouterClassique } from './ajout'
import { Affiche } from './Vignette'

const CONNUS: Record<TypeOeuvre, string> = { film: 'ceux que tu as vus', serie: 'celles que tu as vues', jeu: 'ceux que tu as finis', manga: 'ceux que tu as lus', anime: 'ceux que tu as vus' }

/** l'ordre change un peu à chaque lancement, mais les plus connus restent devant */
const melange = new Map<string, number>()
const place = (r: Resultat, i: number) => { if (!melange.has(r.cle)) melange.set(r.cle, i + Math.random() * 14); return melange.get(r.cle)! }

function useClassiques(type: TypeOeuvre | null): Resultat[] {
  const [listes, setListes] = useState<Record<TypeOeuvre, Resultat[]> | null>(null)
  useEffect(() => { let la = true; void classiques().then((l) => { if (la) setListes(l) }); return () => { la = false } }, [])
  return useMemo(() => {
    if (!listes) return []
    const range = (t: TypeOeuvre) => listes[t].map((r, i) => ({ r, p: place(r, i) })).sort((a, b) => a.p - b.p).map((x) => x.r)
    if (type) return range(type)
    // tout mélangé : un film, une série, un jeu, un manga, un animé, et on recommence
    const parType = TYPES.map(range)
    return Array.from({ length: Math.max(...parType.map((l) => l.length)) }, (_, i) => parType.flatMap((l) => l[i] ?? [])).flat()
  }, [listes, type])
}

export function Idees({ type, nombre = 24, titre, ouvrir }: { type: TypeOeuvre | null; nombre?: number; titre: string; ouvrir: (r: Resultat) => void }) {
  const collection = useCollection()
  const tous = useClassiques(type)
  const [visibles, setVisibles] = useState<string[]>([])
  const [parti, setParti] = useState<Record<string, Statut>>({})
  const passes = useRef(new Set<string>())
  const parCle = useMemo(() => new Map(tous.map((r) => [r.cle, r])), [tous])
  const libre = (r: Resultat) => !passes.current.has(r.cle) && !trouverSemblable(collection, r)

  const autres = () => {
    let l = tous.filter(libre)
    if (!l.length) { passes.current.clear(); l = tous.filter(libre) } // on a tout vu : on repart du début
    l = l.slice(0, nombre)
    for (const r of l) passes.current.add(r.cle)
    setVisibles(l.map((r) => r.cle))
  }
  useEffect(() => { passes.current.clear(); if (tous.length) autres() }, [tous])

  function ranger(r: Resultat, statut: Statut) {
    if (parti[r.cle]) return
    setParti((p) => ({ ...p, [r.cle]: statut }))
    void ajouterClassique(r, statut)
    // il s'en va, et le suivant prend sa place : rien ne bouge autour
    setTimeout(() => {
      const suivant = tous.find((x) => x.cle !== r.cle && libre(x))
      if (suivant) passes.current.add(suivant.cle)
      setVisibles((v) => v.flatMap((c) => (c !== r.cle ? [c] : suivant ? [suivant.cle] : [])))
      setParti(({ [r.cle]: _, ...reste }) => reste)
    }, 620)
  }

  if (!visibles.length) return null
  return (
    <section className="idees">
      <div className="titre-section">
        <div><h2>{titre}</h2><p className="doux">Coche <Check aria-label="Fini" /> {type ? CONNUS[type] : 'ceux que tu connais déjà'}, <Bookmark aria-label="À faire" /> {type === 'serie' ? 'celles' : 'ceux'} qui te tentent.</p></div>
        <button className="bouton idees-autres" onClick={autres}><Shuffle aria-hidden="true" /> <span>D'autres idées</span></button>
      </div>
      <ul className="grille">
        {visibles.map((c) => { const r = parCle.get(c); return r && <li key={c}><Idee r={r} parti={parti[c]} avecType={!type} ouvrir={() => ouvrir(r)} ranger={(s) => ranger(r, s)} /></li> })}
      </ul>
    </section>
  )
}

function Idee({ r, parti, avecType, ouvrir, ranger }: { r: Resultat; parti?: Statut; avecType: boolean; ouvrir: () => void; ranger: (s: Statut) => void }) {
  return (
    <div className={`vignette idee ${parti ? 'partie' : ''}`}>
      <button className="vignette-bouton" onClick={ouvrir} aria-label={`${r.titre}${r.annee ? `, ${r.annee}` : ''}`}><Affiche t={{ titre: r.titre, type: r.type, affiche: r.affiche, logo: r.infos.logo, couleurs: null }} /></button>
      <span className="idee-choix">
        {([['fini', Check], ['a_faire', Bookmark]] as const).map(([s, Icone]) => (
          <button key={s} className={parti === s ? 'choisi' : ''} onClick={() => ranger(s)} aria-label={`${r.titre} : ${nomStatut(s, r.type)}`} title={nomStatut(s, r.type)}><Icone aria-hidden="true" /><span>{nomStatut(s, r.type)}</span></button>
        ))}
      </span>
      <span className="vignette-titre">{r.titre}</span>
      <span className="vignette-info" data-type={avecType ? r.type : undefined}>{[avecType && NOM_TYPE[r.type].un, r.annee].filter(Boolean).join(', ')}</span>
    </div>
  )
}
