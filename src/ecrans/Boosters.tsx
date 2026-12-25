/** Les boosters qui t'attendent, posés sur leur étagère, et l'album de tes cartes. */
import { Check, ChevronRight, Gem, Gift, ImagePlus, Maximize2, Minus, Plus, Scale, Star, Search, Swords, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { ATTENTE, marquerVues, NOTES_POUR_UN_DORE, prendreDefi, PRIX_DEFI, PRIX_DORE, RESERVE, useAlbum, useBoosters, useCartes, useDefis, useEclats, useJeu, useNiveau, useOfferts, VOULUES, type Possedee } from '../cartes/album'
import { CartePenchee, ICONE_GENRE } from '../cartes/Carte'
import { CarteEnGrand } from '../cartes/CarteEnGrand'
import { NIVEAUX, NOM_GENRE, PATIENCE, RARETES, type Carte as Donnees, type Genre, type Rarete } from '../cartes/cartes'
import { themesDe } from '../cartes/themes'
import { lancerBooster, lancerTheme } from '../cartes/Ouverture'
import { Paquet } from '../cartes/Paquet'
import { Vitrine } from '../cartes/Vitrine'
import { basculerSons } from '../cartes/sons'
import { changerImageCarte } from '../cartes/autresImages'
import { annoncer } from '../composants/annonces'
import { ouvrirMenu } from '../composants/menu'
import { Chat } from '../composants/Chat'
import { Defilant } from '../composants/Defilant'
import { Page } from '../composants/Page'
import { useCollection, useProfil, useReglage } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import { simplifier } from '../modele'
import { CaseAlbum, TuileSet, useSets } from './Sets'

const duree = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

export function Boosters() {
  const cartes = useCartes()
  const album = useAlbum()
  const sons = useReglage('sons') !== '0'
  const possedees = useMemo(() => cartes?.filter((c) => album.has(c.cle)).length ?? 0, [cartes, album])
  return (
    <Page titre="Boosters" className="boosters" sousTitre={cartes ? `${possedees} carte${possedees > 1 ? 's' : ''} sur ${cartes.length.toLocaleString('fr-FR')}` : 'Un instant…'}
      actions={<button className="rond" aria-label={sons ? 'Couper le son' : 'Remettre le son'} title={sons ? 'Couper le son' : 'Remettre le son'} onClick={basculerSons}>{sons ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}</button>}>
      <Presentoir cartes={cartes} album={album} />
      <Gains eclats={useEclats(cartes, album)} />
      {cartes && <Themes cartes={cartes} album={album} />}
      <Defis />
      {cartes && <Recherchees cartes={cartes} album={album} />}
      <Vitrine invite />
      <ApercuSets />
      {cartes && <Album cartes={cartes} album={album} />}
    </Page>
  )
}

/** D'où viennent les boosters et les éclats : ta vraie collec', et le mini-jeu. */
function Gains({ eclats }: { eclats: number }) {
  const { versDore } = useOfferts()
  const { record, reste } = useJeu(), niveau = useNiveau()
  const encore = NOTES_POUR_UN_DORE - versDore
  return (
    <section className="gains">
      <div className="carte gain-collec">
        <Gift aria-hidden="true" />
        <div><h3>Ta collec' te rapporte</h3><p className="doux">Finis un film, un jeu, une série&nbsp;: un booster offert. Encore {encore} note{encore > 1 ? 's' : ''} à mettre et tu gagnes un doré.</p>
          <span className="gain-notes" aria-hidden="true">{Array.from({ length: NOTES_POUR_UN_DORE }, (_, i) => <i key={i} className={i < versDore ? 'oui' : ''} />)}</span></div>
      </div>
      <a className="carte gain-jeu" href="#/plus-ou-moins">
        <Scale aria-hidden="true" />
        <div><h3>Plus ou moins</h3><p className="doux">Deux affiches, une question. {reste > 0 ? <>Encore <span className="chiffres">{reste}</span> éclats à gagner aujourd'hui.</> : 'Éclats du jour tous gagnés, reste le record.'}{record > 0 && <> Ton record&nbsp;: <span className="chiffres">{record}</span>.</>}</p></div>
        <ChevronRight aria-hidden="true" />
      </a>
      <a className="carte gain-jeu gain-combat" href="#/combat">
        <Swords aria-hidden="true" />
        <div><h3>Combat</h3><p className="doux">Cinq de tes cartes contre une équipe. {niveau ? `Prochain\u00a0: niveau ${niveau + 1}.` : 'Negan avec sa batte, Po avec le Parchemin du Dragon… trouve les combos.'}</p></div>
        <ChevronRight aria-hidden="true" />
      </a>
      <p className="gain-eclats"><Gem aria-hidden="true" /> <b className="chiffres">{eclats.toLocaleString('fr-FR')}</b> éclat{eclats > 1 ? 's' : ''} <span className="doux">pour un booster doré, ou pour fabriquer une carte qui te manque.</span></p>
    </section>
  )
}

/** « J'en ouvre combien ? » De 1 à tout ce qui est prêt. */
function Combien({ max, pret }: { max: number; pret: boolean }) {
  // null = tous : le nombre suit tout seul quand un nouveau booster arrive
  const [choix, setChoix] = useState<number | null>(null)
  const [saisie, setSaisie] = useState<string | null>(null)
  const n = Math.min(choix ?? max, max)
  const choisir = (v: number) => { setSaisie(null); setChoix(v >= max ? null : Math.max(1, v)) }
  const taper = (v: string) => { setSaisie(v); const x = parseInt(v, 10); if (x > 0) setChoix(x >= max ? null : x) }
  return (
    <form className="combien" onSubmit={(e) => { e.preventDefault(); setSaisie(null); setChoix(null); void lancerBooster(false, n) }}>
      <label htmlFor="combien-nombre">En ouvrir</label>
      <span className="combien-choix">
        <button type="button" aria-label="Un de moins" disabled={n <= 1} onClick={() => choisir(n - 1)}><Minus aria-hidden="true" /></button>
        <input id="combien-nombre" inputMode="numeric" autoComplete="off" value={saisie ?? n} onFocus={(e) => e.target.select()} onChange={(e) => taper(e.target.value.replace(/\D/g, '').slice(0, 3))} onBlur={() => setSaisie(null)} />
        <button type="button" aria-label="Un de plus" disabled={n >= max} onClick={() => choisir(n + 1)}><Plus aria-hidden="true" /></button>
      </span>
      <input type="range" id="combien-barre" aria-label="Nombre de boosters à ouvrir" min={1} max={max} value={n} onChange={(e) => choisir(Number(e.target.value))} style={{ '--p': (n - 1) / (max - 1) } as CSSProperties} />
      <button className="bouton fort" disabled={!pret}>{n === max ? `Ouvrir les ${n}` : n > 1 ? `Ouvrir ${n} boosters` : 'Ouvrir 1 booster'}</button>
    </form>
  )
}

/** Un booster rien que sur les animés, ou rien que sur The Walking Dead. Ceux de tes univers passent devant. */
function Themes({ cartes, album }: { cartes: Donnees[]; album: Map<string, Possedee> }) {
  const eclats = useEclats(cartes, album), titres = useCollection()
  const themes = useMemo(() => {
    const noms = titres.flatMap((t) => [t.titre, t.titre_original]).flatMap((n) => (n ? [simplifier(n)] : []))
    const aimes = (cle: string) => noms.filter((n) => n === cle || n.startsWith(`${cle} `)).length
    const [types, univers] = [themesDe(cartes).slice(0, 4), themesDe(cartes).slice(4)]
    return [...types, ...univers.map((t, i) => ({ t, p: aimes(t.cle) * 100 - i })).sort((a, b) => b.p - a.p).map((x) => x.t)]
  }, [cartes, titres])
  return (
    <section>
      <div className="titre-section"><h2>Boosters à thème</h2><p className="doux chiffres">Tu as {eclats.toLocaleString('fr-FR')} éclats</p></div>
      <Defilant nom="Boosters à thème" className="themes">
        {themes.map((t) => (
          <button key={t.cle} className="theme" disabled={eclats < t.prix} onClick={() => void lancerTheme(t)} aria-label={`Booster ${t.nom}, ${t.prix} éclats${eclats < t.prix ? ', pas encore assez' : ''}`}>
            <CartePenchee force={10}><Paquet theme={t} /></CartePenchee>
            <span className="theme-prix chiffres"><Gem aria-hidden="true" /> {t.prix}</span>
            <span className="doux chiffres">{t.cartes.filter((c) => album.has(c.cle)).length} / {t.cartes.length}</span>
          </button>
        ))}
      </Defilant>
    </section>
  )
}

/** Trois petits défis par jour. */
function Defis() {
  const defis = useDefis()
  const tous = defis.every((d) => d.pris)
  async function prendre(cle: number) {
    const dernier = await prendreDefi(cle)
    if (dernier !== null) annoncer(dernier ? `+${PRIX_DEFI} éclats, et un booster doré pour avoir tout fini\u00a0!` : `+${PRIX_DEFI} éclats.`)
  }
  return (
    <section>
      <div className="titre-section"><h2>Défis du jour</h2><p className="doux">{tous ? 'Tout est fait, reviens demain.' : 'Les trois finis\u00a0: un booster doré.'}</p></div>
      <ul className="defis">
        {defis.map((d) => (
          <li key={d.cle} className={d.pris ? 'pris' : d.fait >= d.but ? 'reussi' : ''} style={{ '--p': d.fait / d.but } as CSSProperties}>
            <b>{d.nom}</b>
            {d.pris ? <span className="defi-fait"><Check aria-hidden="true" /> Récupéré</span> : d.fait >= d.but ? <button className="bouton fort" onClick={() => void prendre(d.cle)}>Récupérer {PRIX_DEFI} éclats</button> : <span className="doux chiffres">{d.fait} / {d.but}</span>}
            <i aria-hidden="true" />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Les cartes que tu cherches : elles sortent plus souvent. */
function Recherchees({ cartes, album }: { cartes: Donnees[]; album: Map<string, Possedee> }) {
  const { voulues } = useProfil()
  const [zoom, setZoom] = useState<Donnees | null>(null)
  const liste = cartes.filter((c) => voulues.includes(c.cle) && !album.has(c.cle))
  if (!album.size) return null
  return (
    <section>
      <h2>Tu recherches</h2>
      {liste.length ? <ul className="album-grille recherchees">{liste.map((c) => <li key={c.cle}><CaseAlbum c={c} voir={() => setZoom(c)} /></li>)}</ul>
        : <p className="doux">Ouvre une carte qui te manque et touche «&nbsp;<Star aria-label="étoile" /> Je la cherche&nbsp;»&nbsp;: elle sortira bien plus souvent. {VOULUES} au maximum. <button className="lien" onClick={() => { filtres.changer({ ...filtres.lire(), manquantes: true }); document.querySelector('.album')?.scrollIntoView({ behavior: 'smooth' }) }}>Voir les manquantes</button></p>}
      {zoom && <CarteEnGrand c={zoom} fermer={() => setZoom(null)} />}
    </section>
  )
}

function ApercuSets() {
  const sets = useSets()
  const liste = sets?.filter((e) => e.a > 0).slice(0, 12) ?? []
  if (!liste.length) return null
  return (
    <section>
      <div className="titre-section"><h2>Tes sets</h2><a className="lien" href="#/boosters/sets">Voir les {sets!.length}</a></div>
      <Defilant nom="Tes sets" className="sets-rangee">{liste.map((e) => <TuileSet key={e.s.cle} e={e} />)}</Defilant>
    </section>
  )
}

/** L'étagère aux boosters : un paquet arrive toutes les 3 minutes. */
function Presentoir({ cartes, album }: { cartes: Donnees[] | null; album: Map<string, Possedee> }) {
  const { n, plein, reste, ouverts, sansLegendaire, cadeaux } = useBoosters()
  const eclats = useEclats(cartes, album)
  const montres = Math.min(n, 5)
  const offerts = cadeaux.doresOfferts, assez = offerts > 0 || eclats >= PRIX_DORE
  return (
    <section className="presentoir meuble matiere-ebene" style={{ '--lampe': '#c9b6ff', '--allumee': 1, '--fil': '-260px', '--cote': '26px' } as CSSProperties} aria-label="Tes boosters">
      <div className="corniche" aria-hidden="true" />
      <div className="montant gauche" aria-hidden="true" /><div className="montant droite" aria-hidden="true" />
      <div className="niche">
        <div className="presentoir-paquets">
          {montres ? Array.from({ length: montres }, (_, i) => (
            <button key={ouverts + i} className="presentoir-paquet" style={{ '--i': i } as CSSProperties} aria-label={i ? 'Ouvrir un booster' : `Ouvrir un booster, il t'en reste ${n}`} disabled={!cartes} onClick={() => void lancerBooster()}><CartePenchee force={10}><Paquet n={ouverts + i} /></CartePenchee></button>
          )) : <div className="presentoir-vide"><Chat /></div>}
        </div>
        <button className={`presentoir-dore ${assez ? '' : 'pas-encore'}`} disabled={!assez} onClick={() => void lancerBooster(true)} aria-label={offerts ? `Ouvrir un booster doré offert, il t'en reste ${offerts}` : `Booster doré, ${PRIX_DORE} éclats. Tu en as ${eclats}`}>
          <CartePenchee force={10}><Paquet dore /></CartePenchee>
          {offerts > 0 && <i className="pastille">{offerts}</i>}
        </button>
      </div>
      <div className="planche">
        <div className="planche-dessus" />
        <div className="planche-chant">
          <span className="presentoir-texte" role="status">{n ? <><b>{n} booster{n > 1 ? 's' : ''} prêt{n > 1 ? 's' : ''}</b><i>{plein ? `Réserve pleine (${RESERVE})` : <>Prochain dans <span className="chiffres">{duree(reste)}</span></>}</i></> : <><b>Prochain booster dans <span className="chiffres">{duree(reste)}</span></b></>}</span>
          <span className="presentoir-eclats" title={`Tes doublons donnent des éclats. ${PRIX_DORE} éclats = un booster doré, avec une épique garantie.`}><b>{offerts > 1 ? `${offerts} dorés offerts` : offerts ? 'Doré offert' : assez ? 'Booster doré prêt' : 'Booster doré'}</b><i className="chiffres">{offerts ? 'cadeau' : `${Math.min(eclats, 9999)} / ${PRIX_DORE} éclats`}</i></span>
        </div>
        {!plein && <span className="presentoir-jauge" style={{ '--p': 1 - reste / ATTENTE } as CSSProperties} aria-hidden="true" />}
      </div>
      {n > 1 && <Combien max={n} pret={!!cartes} />}
      <p className="presentoir-mot">{ouverts ? `Légendaire garantie dans ${Math.max(1, PATIENCE - sansLegendaire)} booster${PATIENCE - sansLegendaire > 1 ? 's' : ''} au plus.` : 'Trois boosters offerts pour commencer. Touche un paquet\u00a0!'}</p>
    </section>
  )
}

interface Filtres { rarete: Rarete | null; genre: Genre | null; texte: string; tri: 'rarete' | 'univers' | 'recentes'; manquantes: boolean }
const filtres = boite<Filtres>({ rarete: null, genre: null, texte: '', tri: 'rarete', manquantes: false })
const PAR_PAGE = 60

function Album({ cartes, album }: { cartes: Donnees[]; album: Map<string, Possedee> }) {
  const f = useBoite(filtres)
  const [zoom, setZoom] = useState<Donnees | null>(null)
  const [montrees, setMontrees] = useState(PAR_PAGE)
  const changer = (c: Partial<Filtres>) => { filtres.changer({ ...f, ...c }); setMontrees(PAR_PAGE) }
  const q = simplifier(f.texte)
  const liste = useMemo(() => {
    const l = cartes.filter((c) => (f.manquantes || album.has(c.cle)) && (!f.rarete || c.rarete === f.rarete) && (!f.genre || c.genre === f.genre) && (!q || simplifier(`${c.univers} ${c.nom}`).includes(q)))
    const le = (c: Donnees) => album.get(c.cle)?.le ?? ''
    if (f.tri === 'recentes') return l.sort((a, b) => (le(a) < le(b) ? 1 : le(a) > le(b) ? -1 : b.rarete - a.rarete))
    if (f.tri === 'univers') return l.sort((a, b) => a.univers.localeCompare(b.univers, 'fr') || b.rarete - a.rarete || a.numero - b.numero)
    return l.sort((a, b) => b.rarete - a.rarete || a.numero - b.numero)
  }, [cartes, album, f, q])
  const parRarete = useMemo(() => NIVEAUX.map((r) => { const l = cartes.filter((c) => c.rarete === r); return { r, total: l.length, a: l.filter((c) => album.has(c.cle)).length } }), [cartes, album])
  // le point « nouvelle » s'efface une fois qu'on a vu l'album
  useEffect(() => { const neuves = [...album].filter(([, p]) => !p.vue).map(([cle]) => cle); if (!neuves.length) return; return () => marquerVues(neuves) }, [album.size])

  if (!album.size) return <section className="album"><h2>Ton album</h2><p className="doux">Il est vide pour l'instant. Ouvre ton premier booster&nbsp;: les cartes s'y rangent toutes seules.</p></section>
  return (
    <section className="album">
      <div className="titre-section">
        <h2>Ton album</h2>
        <label className="champ-recherche biblio-recherche"><Search aria-hidden="true" /><input type="search" id="album-recherche" placeholder="Carte ou univers" aria-label="Chercher dans l'album" value={f.texte} onChange={(e) => changer({ texte: e.target.value })} />{f.texte && <button className="rond" aria-label="Effacer" onClick={() => changer({ texte: '' })}><X aria-hidden="true" /></button>}</label>
      </div>
      <div className="album-raretes" role="group" aria-label="Rareté">
        {parRarete.map(({ r, a, total }) => (
          <button key={r} aria-pressed={f.rarete === r} style={{ '--r': RARETES[r].couleur, '--p': total ? a / total : 0 } as CSSProperties} onClick={() => changer({ rarete: f.rarete === r ? null : r })}>
            <b>{RARETES[r].plusieurs}</b><span className="chiffres">{a} / {total}</span><i />
          </button>
        ))}
      </div>
      <div className="filtres">
        <div className="puces" role="group" aria-label="Sorte de carte">
          <button className="puce" aria-pressed={!f.genre} onClick={() => changer({ genre: null })}><span>Toutes</span></button>
          {(Object.keys(NOM_GENRE) as Genre[]).map((g) => { const Icone = ICONE_GENRE[g]; return <button key={g} className="puce" aria-pressed={f.genre === g} onClick={() => changer({ genre: f.genre === g ? null : g })}><span><Icone aria-hidden="true" />{NOM_GENRE[g].plusieurs}</span></button> })}
        </div>
        <div className="filtres-listes">
          <select id="album-tri" aria-label="Trier" value={f.tri} onChange={(e) => changer({ tri: e.target.value as Filtres['tri'] })}><option value="rarete">Par rareté</option><option value="univers">Par univers</option><option value="recentes">Dernières obtenues</option></select>
          <button className="puce" aria-pressed={f.manquantes} onClick={() => changer({ manquantes: !f.manquantes })}><span>Avec les manquantes</span></button>
        </div>
      </div>
      {!liste.length ? <div className="rien"><p>{q && !f.manquantes ? `T'as pas encore de carte «\u00a0${f.texte.trim()}\u00a0».` : "Aucune carte ici pour l'instant."}</p>{!f.manquantes && <button className="bouton" onClick={() => changer({ manquantes: true })}>Chercher dans les manquantes</button>}</div> : (
        <ul className="album-grille">
          {liste.slice(0, montrees).map((c) => {
            return (
              <li key={c.cle} style={{ '--r': RARETES[c.rarete].couleur } as CSSProperties}>
                <CaseAlbum c={c} p={album.get(c.cle)} voir={() => setZoom(c)} menu={(e) => { e.preventDefault(); ouvrirMenu(e, [{ nom: 'Voir en grand', Icone: Maximize2, faire: () => setZoom(c) }, { nom: 'Changer l’image…', Icone: ImagePlus, faire: () => changerImageCarte(c) }], c.nom) }} />
              </li>
            )
          })}
        </ul>
      )}
      {liste.length > montrees && <Suite voir={() => setMontrees((m) => m + PAR_PAGE)} />}
      {zoom && <CarteEnGrand c={zoom} fermer={() => setZoom(null)} />}
    </section>
  )
}

/** arrivé en bas, on dessine la suite */
function Suite({ voir }: { voir: () => void }) {
  const [el, setEl] = useState<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (!el) return
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) voir() }, { rootMargin: '600px' })
    o.observe(el)
    return () => o.disconnect()
  })
  return <button ref={setEl} className="bouton" onClick={voir}>Voir la suite</button>
}
