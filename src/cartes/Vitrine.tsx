/** La vitrine : tes plus belles cartes, debout sur une planche éclairée. */
import { Images, Plus } from 'lucide-react'
import { useMemo, useState, type CSSProperties } from 'react'
import { ouvrirFeuille } from '../composants/fenetre'
import { changerProfil, useProfil } from '../donnees/collection'
import { annoncer } from '../composants/annonces'
import { useAlbum, useCartes } from './album'
import { Carte, CartePenchee } from './Carte'
import { CarteEnGrand } from './CarteEnGrand'
import { RARETES, type Carte as Donnees } from './cartes'
import { setsDe } from './sets'

export const PLACES = 7

/** Les cartes exposées, dans l'ordre. Une carte ultime en fait partie comme les autres. */
export function useVitrine(): { cartes: Donnees[]; cles: string[] } {
  const { vitrine } = useProfil(), album = useAlbum(), toutes = useCartes()
  return useMemo(() => {
    if (!toutes || !vitrine.length) return { cartes: [], cles: vitrine }
    const parCle = new Map([...toutes, ...setsDe(toutes).map((s) => s.ultime)].map((c) => [c.cle, c]))
    return { cartes: vitrine.filter((c) => album.has(c)).flatMap((c) => parCle.get(c) ?? []), cles: vitrine }
  }, [toutes, vitrine, album])
}

export async function exposer(c: Donnees, cles: string[]) {
  if (cles.includes(c.cle)) {
    await changerProfil({ vitrine: cles.filter((x) => x !== c.cle) })
    annoncer(`${c.nom} n'est plus en vitrine.`, { nom: 'Annuler', faire: () => void changerProfil({ vitrine: cles }) })
  } else if (cles.length >= PLACES) annoncer(`Ta vitrine est pleine (${PLACES} cartes). Retires-en une d'abord.`)
  else {
    await changerProfil({ vitrine: [...cles, c.cle] })
    annoncer(`${c.nom} est en vitrine.`)
  }
}
export function deplacer(cle: string, sens: 1 | -1, cles: string[]) {
  const i = cles.indexOf(cle), j = i + sens
  if (i < 0 || j < 0 || j >= cles.length) return
  const l = [...cles]
  ;[l[i], l[j]] = [l[j], l[i]]
  void changerProfil({ vitrine: l })
}

/** `invite` : même vide, elle explique comment la remplir. */
export function Vitrine({ invite, titre = 'Ta vitrine' }: { invite?: boolean; titre?: string }) {
  const { cartes } = useVitrine()
  const album = useAlbum()
  const [zoom, setZoom] = useState<Donnees | null>(null)
  if (!cartes.length && !(invite && album.size)) return null
  return (
    <section className="vitrine-bloc">
      <div className="titre-section"><h2>{titre}</h2>{cartes.length > 0 && <button className="lien" onClick={() => ouvrirFeuille({ sorte: 'partage', quoi: { quoi: 'vitrine' } })}><Images aria-hidden="true" /> En faire une image</button>}</div>
      <div className="vitrine meuble matiere-noyer" style={{ '--lampe': '255 214 160', '--allumee': 1, '--fil': '-420px', '--cote': '10px' } as CSSProperties}>
        <div className="corniche" aria-hidden="true" />
        <div className="niche">
          <ul>
            {cartes.map((c, i) => (
              <li key={c.cle} style={{ '--r': RARETES[c.rarete].couleur, '--i': i } as CSSProperties}>
                <button onClick={() => setZoom(c)} aria-label={`${c.nom}, ${RARETES[c.rarete].nom.toLowerCase()}`}><CartePenchee force={11}><Carte c={c} /></CartePenchee></button>
              </li>
            ))}
            {!cartes.length && Array.from({ length: 5 }, (_, i) => <li key={i} className="vitrine-place" aria-hidden="true"><Plus /></li>)}
          </ul>
        </div>
        <div className="planche" aria-hidden="true"><div className="planche-dessus" /><div className="planche-chant" /></div>
      </div>
      {!cartes.length && <p className="doux">Ouvre une carte de ton album et touche «&nbsp;Mettre en vitrine&nbsp;». Il y a {PLACES} places.</p>}
      {zoom && <CarteEnGrand c={zoom} fermer={() => setZoom(null)} />}
    </section>
  )
}
