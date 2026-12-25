/** Les sets : toutes les cartes d'un univers. Complet, il donne sa carte ultime. */
import { ChevronLeft, Crown, Star } from 'lucide-react'
import { useMemo, useState, type CSSProperties } from 'react'
import { recupererUltime, useAlbum, useCartes, type Possedee } from '../cartes/album'
import { Carte, CartePenchee, Recto, Verso } from '../cartes/Carte'
import { CarteEnGrand } from '../cartes/CarteEnGrand'
import { montrerTirage } from '../cartes/Ouverture'
import { RARETES, type Carte as Donnees } from '../cartes/cartes'
import { setsDe, type SetDeCartes } from '../cartes/sets'
import { Page } from '../composants/Page'
import { useProfil } from '../donnees/collection'
import { retour } from '../route'

export interface EtatDuSet { s: SetDeCartes; a: number; total: number; complet: boolean; pris: boolean }
export const etatDuSet = (s: SetDeCartes, album: Map<string, Possedee>): EtatDuSet => {
  const a = s.cartes.filter((c) => album.has(c.cle)).length
  return { s, a, total: s.cartes.length, complet: a === s.cartes.length, pris: album.has(s.ultime.cle) }
}
/** D'abord ceux dont la récompense attend, puis les plus avancés ; les terminés à la fin. */
export function useSets(): EtatDuSet[] | null {
  const cartes = useCartes(), album = useAlbum()
  return useMemo(() => cartes && setsDe(cartes).map((s) => etatDuSet(s, album)).sort((x, y) =>
    Number(x.pris) - Number(y.pris) || Number(y.complet) - Number(x.complet) || y.a / y.total - x.a / x.total || y.a - x.a || y.total - x.total), [cartes, album])
}

export function TuileSet({ e }: { e: EtatDuSet }) {
  const album = useAlbum()
  const { s } = e
  const devant = e.pris ? [s.ultime] : s.cartes.filter((c) => album.has(c.cle)).slice(0, 3)
  const eventail: (Donnees | null)[] = e.pris ? devant : [...devant, null, null, null].slice(0, 3)
  return (
    <a className={`set ${e.pris ? 'pris' : e.complet ? 'complet' : ''}`} href={`#/boosters/sets/${encodeURIComponent(s.cle)}`} style={{ '--p': e.a / e.total, '--r': RARETES[devant[0]?.rarete ?? 1].couleur } as CSSProperties}>
      <span className="set-eventail" aria-hidden="true" style={{ '--n': eventail.length } as CSSProperties}>{eventail.map((c, i) => <span key={i} style={{ '--i': i - (eventail.length - 1) / 2, zIndex: 3 - i } as CSSProperties}>{c ? <Carte c={c} /> : <span className="carte-objet"><Verso /></span>}</span>)}</span>
      <b>{s.nom}</b>
      <span className="doux chiffres">{e.pris ? 'Terminé' : e.complet ? 'Ta carte ultime t’attend' : `${e.a} / ${e.total}`}</span>
      <i className="set-jauge" aria-hidden="true" />
    </a>
  )
}

export function Sets({ cle }: { cle: string }) {
  const sets = useSets()
  const e = cle ? sets?.find((x) => x.s.cle === cle) : null
  if (e) return <UnSet e={e} />
  const finis = sets?.filter((x) => x.pris).length ?? 0
  return (
    <Page titre="Sets" className="sets" avant={<Retour vers="#/boosters" nom="Boosters" />} sousTitre={sets ? `${finis} terminé${finis > 1 ? 's' : ''} sur ${sets.length}. Un set complet donne une carte ultime, introuvable dans les boosters.` : 'Un instant…'}>
      {sets && <ul className="sets-grille">{sets.map((x) => <li key={x.s.cle}><TuileSet e={x} /></li>)}</ul>}
    </Page>
  )
}

const Retour = ({ vers, nom }: { vers: string; nom: string }) => <button className="rond" onClick={() => retour(vers)} aria-label={`Retour, ${nom}`}><ChevronLeft aria-hidden="true" /></button>

function UnSet({ e }: { e: EtatDuSet }) {
  const album = useAlbum()
  const [zoom, setZoom] = useState<Donnees | null>(null)
  const { s, a, total, complet, pris } = e
  return (
    <Page titre={s.nom} className="un-set" avant={<Retour vers="#/boosters/sets" nom="Sets" />} sousTitre={<span className="chiffres">{a} / {total} cartes</span>}>
      <section className={`ultime ${pris ? 'pris' : complet ? 'prete' : ''}`} style={{ '--p': a / total } as CSSProperties}>
        <button className="ultime-carte" disabled={!pris} onClick={() => setZoom(s.ultime)} aria-label={pris ? `Voir la carte ultime ${s.nom}` : 'Carte ultime, pas encore débloquée'}>
          <CartePenchee force={12}><span className="carte-objet">{pris ? <Recto c={s.ultime} vivante /> : <Verso />}</span></CartePenchee>
        </button>
        <div>
          <h2><Crown aria-hidden="true" /> Carte ultime</h2>
          <p className="doux">{pris ? 'Set terminé. Celle-là, personne ne peut la tirer dans un booster.' : complet ? 'T’as toutes les cartes. Viens la chercher\u00a0!' : `Encore ${total - a} carte${total - a > 1 ? 's' : ''} et elle est à toi. Tu peux aussi fabriquer celles qui manquent.`}</p>
          {complet && !pris && <button className="bouton fort grand" onClick={() => void recupererUltime(s).then(montrerTirage)}>Récupérer ma carte</button>}
          {!complet && <i className="set-jauge" aria-hidden="true" />}
        </div>
      </section>
      <ul className="album-grille">
        {s.cartes.map((c) => <li key={c.cle} style={{ '--r': RARETES[c.rarete].couleur } as CSSProperties}><CaseAlbum c={c} p={album.get(c.cle)} voir={() => setZoom(c)} /></li>)}
      </ul>
      {zoom && <CarteEnGrand c={zoom} fermer={() => setZoom(null)} />}
    </Page>
  )
}

/** Une carte dans une grille : la tienne, ou son dos avec son nom s'il te la manque encore. */
export function CaseAlbum({ c, p, voir, menu }: { c: Donnees; p?: Possedee; voir: () => void; menu?: (e: React.MouseEvent) => void }) {
  const rarete = RARETES[c.rarete].nom.toLowerCase(), voulue = useProfil().voulues.includes(c.cle)
  return p ? <button onClick={voir} onContextMenu={menu} aria-label={`${c.nom}, ${rarete}`}><CartePenchee force={12}><Carte c={c} /></CartePenchee>{p.n > 1 && <span className="album-nombre">×{p.n}</span>}{!p.vue && <span className="album-neuve" aria-label="nouvelle" />}</button>
    : <button className="album-manque" onClick={voir} aria-label={`Il te manque ${c.nom}, ${rarete}${voulue ? ', recherchée' : ''}`}>{voulue && <Star className="album-voulue" aria-hidden="true" />}<span className="carte-objet"><Verso /></span><span><b>{c.nom}</b>{c.univers !== c.nom && c.univers}</span></button>
}
