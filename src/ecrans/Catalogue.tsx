/** Le catalogue : se balader parmi tout ce qui existe, et cocher ce qu'on a vu. */
import { Bookmark, Check, EyeOff, ImagePlus, Layers, Search, X, Zap } from 'lucide-react'
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { catalogue, cataloguePret, versResultat, type Catalogue as Donnees, type Fiche } from '../catalogues/catalogue'
import { ideesPourToi } from '../catalogues/idees'
import { afficheTrouvee, demanderAffiche, useAffichesTrouvees } from '../catalogues/affiches'
import { changerImageFiche } from '../cartes/autresImages'
import { ouvrirMenu } from '../composants/menu'
import { imageChoisie, useImagesChoisies } from '../donnees/imagesChoisies'
import { ajouterClassique } from '../composants/ajout'
import { annoncer } from '../composants/annonces'
import { ICONE_TYPE } from '../composants/icones'
import { ICONE_STATUT, menuTitre } from '../composants/menus'
import { Page } from '../composants/Page'
import { Affiche } from '../composants/Vignette'
import { changerReglage, etageresDuType, profilActuel, tousLesTitres, restaurer, supprimer, useCollection, useReglage } from '../donnees/collection'
import { boite, useBoite } from '../donnees/etat'
import { annee, NOM_TYPE, nomStatut, simplifier, TYPES, type Statut, type Titre, type TypeOeuvre } from '../modele'
import { aller, routeActuelle } from '../route'
import { ApercuOuvert, chercherPourAjouter, voirApercu } from './Ajouter'

type Tri = 'pourtoi' | 'connus' | 'notes' | 'recents' | 'anciens' | 'titre'
const TRIS: Record<Tri, string> = { pourtoi: 'Pour toi', connus: 'Les plus connus', notes: 'Les mieux notés', recents: 'Les plus récents', anciens: 'Les plus anciens', titre: 'De A à Z' }
interface Filtres { texte: string; genre: number | null; decennie: number | null; tri: Tri }
const VIDE: Filtres = { texte: '', genre: null, decennie: null, tri: 'connus' }
/** gardés en mémoire : en revenant d'un aperçu, on retrouve ses filtres */
const memoire = Object.fromEntries(TYPES.map((t) => [t, boite<Filtres>(VIDE)])) as Record<TypeOeuvre, ReturnType<typeof boite<Filtres>>>
export const dernierCatalogue = boite<TypeOeuvre>('film')

const FINI: Record<TypeOeuvre, string> = { film: 'Vu', serie: 'Vue', jeu: 'Fait', manga: 'Lu', anime: 'Vu' }
const nombre = (n: number) => n.toLocaleString('fr-FR')

const avecAffiche = (f: Fiche): Fiche => (f.image ? f : { ...f, image: afficheTrouvee(f.cle) })

/** Retrouve d'un coup d'œil si une fiche est déjà dans la collec' (même source, ou même nom la même année). */
function usePossedes(type: TypeOeuvre) {
  const titres = useCollection()
  return useMemo(() => {
    const parCle = new Map<string, Titre>(), parNom = new Map<string, Titre>()
    for (const t of titres) if (t.type === type) {
      parCle.set(`${t.source_api}:${t.id_api}`, t)
      for (const n of [t.titre, t.titre_original]) if (n) { parNom.set(`${simplifier(n)}|${annee(t) ?? ''}`, t) }
    }
    return (f: Fiche) => parCle.get(f.cle) ?? parNom.get(`${simplifier(f.titre)}|${f.annee || ''}`) ?? (f.autre ? parNom.get(`${simplifier(f.autre)}|${f.annee || ''}`) : undefined)
  }, [titres, type])
}

export function Catalogue({ type, apercu }: { type: TypeOeuvre; apercu: boolean }) {
  const [donnees, setDonnees] = useState<Donnees | null>(cataloguePret(type))
  const [panne, setPanne] = useState(false)
  const f = useBoite(memoire[type])
  const changer = (c: Partial<Filtres>) => { memoire[type].changer({ ...memoire[type].lire(), ...c }); document.querySelector('.scene')?.scrollTo({ top: 0 }) }
  const possede = usePossedes(type)
  const cacher = useReglage('catalogue_cacher') === '1'
  const rapide = useReglage('catalogue_rapide') === '1'
  useEffect(() => { dernierCatalogue.changer(type); let la = true; catalogue(type).then((d) => { if (la) setDonnees(d) }, () => { if (la) setPanne(true) }); return () => { la = false } }, [type])

  const q = useDeferredValue(simplifier(f.texte))
  // en cachant ce qu'on a, ce qu'on vient de cocher reste là jusqu'au prochain filtre : rien ne bouge sous la souris
  const caches = useRef(possede)
  const cleFiltres = `${q}|${f.genre}|${f.decennie}|${f.tri}|${cacher}`
  const derniereCle = useRef(cleFiltres)
  if (derniereCle.current !== cleFiltres) { derniereCle.current = cleFiltres; caches.current = possede }

  // « Pour toi » : calculé une fois en le choisissant, pour que rien ne bouge pendant qu'on coche
  const pourToi = useMemo(() => (donnees && f.tri === 'pourtoi' ? new Map(ideesPourToi(tousLesTitres(), { [type]: donnees }, new Set(profilActuel().ecartes), '', 500, false).map((x) => [x.f, x.raison])) : null), [donnees, f.tri])
  const { liste, decennies } = useMemo(() => {
    if (!donnees) return { liste: [], decennies: [] as number[] }
    const vues = new Set<number>()
    for (const x of donnees.fiches) if (x.annee) vues.add(Math.floor(x.annee / 10) * 10)
    let l = donnees.fiches.filter((x) => (f.genre === null || x.genres.includes(f.genre)) && (f.decennie === null || Math.floor(x.annee / 10) * 10 === f.decennie) && (!q || x.noms.includes(q)) && (!cacher || !caches.current(x)))
    if (q) { const debut = (x: Fiche) => (x.noms === q ? 0 : x.noms.startsWith(q) ? 1 : x.noms.includes(` ${q}`) ? 2 : 3); l = l.map((x, i) => ({ x, i, d: debut(x) })).sort((a, b) => a.d - b.d || a.i - b.i).map((y) => y.x) }
    else if (pourToi) { const ici = new Set(l); l = [...pourToi.keys()].filter((x) => ici.has(x)) }
    else if (f.tri === 'notes') l = l.filter((x) => x.note).sort((a, b) => b.note - a.note)
    else if (f.tri === 'recents') l = l.filter((x) => x.annee).sort((a, b) => b.annee - a.annee)
    else if (f.tri === 'anciens') l = l.filter((x) => x.annee).sort((a, b) => a.annee - b.annee)
    else if (f.tri === 'titre') l = [...l].sort((a, b) => a.titre.localeCompare(b.titre, 'fr'))
    return { liste: l, decennies: [...vues].sort((a, b) => b - a) }
  }, [donnees, q, f, cacher, pourToi])
  const aDesNotes = useMemo(() => !!donnees?.fiches.some((x) => x.note), [donnees])
  const deja = useMemo(() => donnees?.fiches.reduce((n, x) => n + (possede(x) ? 1 : 0), 0) ?? 0, [donnees, possede])
  const filtre = !!f.texte || f.genre !== null || f.decennie !== null
  const { plusieurs, feminin } = NOM_TYPE[type]

  function ranger(x: Fiche, statut: Statut) {
    const t = possede(x)
    if (!t) void ajouterClassique(versResultat(avecAffiche(x), imageChoisie(x.cle)), statut)
    else { void supprimer(t.id); annoncer(`${t.titre} n'est plus dans ta collec'.`, { nom: 'Annuler', faire: () => void restaurer(t.id) }) }
  }

  return (
    <Page titre="Catalogue" className="catalogue" sousTitre={donnees ? `${nombre(liste.length)} ${plusieurs.toLowerCase()}${filtre ? ` sur ${nombre(donnees.fiches.length)}` : ''}, tu en as ${nombre(deja)}` : 'Un instant…'}
      actions={
        <label className="champ-recherche biblio-recherche">
          <Search aria-hidden="true" />
          <input type="search" id="catalogue-recherche" placeholder={`Chercher ${feminin ? 'une' : 'un'} ${NOM_TYPE[type].un.toLowerCase()}`} aria-label="Chercher dans le catalogue" value={f.texte} onChange={(e) => changer({ texte: e.target.value })} />
          {f.texte && <button className="rond" aria-label="Effacer" onClick={() => changer({ texte: '' })}><X aria-hidden="true" /></button>}
        </label>
      }>
      <nav className="catalogue-types" aria-label="Type">
        {TYPES.map((t) => { const Icone = ICONE_TYPE[t]; return <a key={t} href={`#/catalogue/${t}`} data-type={t} aria-current={t === type ? 'page' : undefined}><Icone aria-hidden="true" />{NOM_TYPE[t].plusieurs}</a> })}
        <a className="vers-sagas" href="#/sagas"><Layers aria-hidden="true" />Sagas</a>
      </nav>
      <div className="outils-biblio catalogue-outils">
        <select id="catalogue-tri" aria-label="Trier" value={f.tri} onChange={(e) => changer({ tri: e.target.value as Tri })}>
          {(Object.keys(TRIS) as Tri[]).filter((t) => t !== 'notes' || aDesNotes).map((t) => <option key={t} value={t}>{TRIS[t]}</option>)}
        </select>
        <select id="catalogue-decennie" aria-label="Années" value={f.decennie ?? ''} onChange={(e) => changer({ decennie: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Toutes les années</option>
          {decennies.map((d) => <option key={d} value={d}>Années {d}</option>)}
        </select>
        <div className="rail" role="group" aria-label="Genre">
          <button aria-current={f.genre === null || undefined} onClick={() => changer({ genre: null })}>Tous les genres</button>
          {donnees?.genres.map((g, i) => <button key={g} aria-current={f.genre === i || undefined} onClick={() => changer({ genre: f.genre === i ? null : i })}>{g}</button>)}
        </div>
        <span className="outils-droite">
          <button className="rond" aria-pressed={cacher} aria-label="Cacher ceux que j'ai déjà" title="Cacher ceux que j'ai déjà" onClick={() => void changerReglage('catalogue_cacher', cacher ? null : '1')}><EyeOff aria-hidden="true" /></button>
          <button className="bouton bouton-selection" aria-pressed={rapide} title="Un clic sur l'affiche l'ajoute direct" onClick={() => void changerReglage('catalogue_rapide', rapide ? null : '1')}><Zap aria-hidden="true" /> Mode rapide</button>
        </span>
      </div>
      {rapide && <p className="catalogue-astuce doux"><Zap aria-hidden="true" /> Touche une affiche pour la marquer «&nbsp;{FINI[type].toLowerCase()}&nbsp;», retouche-la pour l'enlever.</p>}
      {panne ? <div className="rien"><p>Le catalogue n'a pas pu s'ouvrir. Vérifie ta connexion et réessaie.</p></div>
        : donnees && pourToi && !pourToi.size ? <div className="rien"><p>Note quelques {plusieurs.toLowerCase()} de ta collec' et reviens&nbsp;: je te sortirai des idées qui y ressemblent.</p></div>
        : donnees && !liste.length ? (
          <div className="rien"><p>{cacher && !filtre ? 'Tu as tout coché, respect.' : 'Rien ici avec ces filtres.'}</p>
            {f.texte.trim().length > 1 && <button className="bouton fort" onClick={() => chercherPourAjouter(f.texte.trim())}><Search aria-hidden="true" /> Chercher «&nbsp;{f.texte.trim()}&nbsp;» sur Internet</button>}
          </div>
        ) : <Mur key={type} type={type} liste={liste} possede={possede} rapide={rapide} ranger={ranger} raisons={pourToi} />}
      {apercu && <ApercuOuvert />}
    </Page>
  )
}


/** où on en était dans chaque catalogue, pour y revenir après une fiche */
const hauteurs = new Map<TypeOeuvre, number>()

/** La grille : seules les rangées visibles sont dessinées, dix mille affiches défilent sans ramer. */
function Mur({ type, liste, possede, rapide, ranger, raisons }: { raisons: Map<Fiche, string> | null; type: TypeOeuvre; liste: Fiche[]; possede: (f: Fiche) => Titre | undefined; rapide: boolean; ranger: (f: Fiche, s: Statut) => void }) {
  const cadre = useRef<HTMLDivElement>(null)
  const [largeur, setLargeur] = useState(0)
  const [vue, setVue] = useState<[number, number]>([0, 0])
  const replace = useRef(false)
  const petit = largeur < 600
  const [gx, gy] = petit ? [12, 16] : [20, 24]
  const colonnes = petit ? 3 : Math.max(3, Math.floor((largeur + gx) / (158 + gx)))
  const l = (largeur - gx * (colonnes - 1)) / colonnes
  const pas = Math.round(l * 1.5) + (petit ? 50 : 54) + gy
  const rangees = Math.ceil(liste.length / colonnes)

  useLayoutEffect(() => {
    const el = cadre.current!
    const o = new ResizeObserver(() => setLargeur(el.clientWidth))
    setLargeur(el.clientWidth)
    o.observe(el)
    return () => o.disconnect()
  }, [])
  useLayoutEffect(() => {
    if (!largeur) return
    const el = cadre.current!, scene = el.closest('.scene')!
    if (routeActuelle().sens === 'recule' && !replace.current) scene.scrollTop = hauteurs.get(type) ?? 0
    replace.current = true
    const mesurer = () => {
      hauteurs.set(type, scene.scrollTop)
      const haut = scene.getBoundingClientRect().top - el.getBoundingClientRect().top
      const a = Math.max(0, Math.floor(haut / pas) - 1), b = Math.ceil((haut + scene.clientHeight) / pas) + 2
      setVue((v) => (v[0] === a && v[1] === b ? v : [a, b]))
    }
    mesurer()
    scene.addEventListener('scroll', mesurer, { passive: true })
    addEventListener('resize', mesurer)
    return () => { scene.removeEventListener('scroll', mesurer); removeEventListener('resize', mesurer) }
  }, [largeur, pas, liste])

  const debut = vue[0] * colonnes
  return (
    <div ref={cadre} className="mur" style={{ height: Math.max(0, rangees * pas) }}>
      <ul>
        {largeur > 0 && liste.slice(debut, vue[1] * colonnes).map((f, i) => {
          const n = debut + i
          return (
            <li key={f.cle} style={{ width: l, transform: `translate(${(n % colonnes) * (l + gx)}px, ${Math.floor(n / colonnes) * pas}px)` }}>
              <Case f={f} t={possede(f)} type={type} rapide={rapide} ranger={ranger} raison={raisons?.get(f)} />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Case({ f, t, type, rapide, ranger, raison }: { raison?: string; f: Fiche; t: Titre | undefined; type: TypeOeuvre; rapide: boolean; ranger: (f: Fiche, s: Statut) => void }) {
  // dans ta collec', c'est ton affiche ; sinon celle que tu as choisie ici, ou celle du catalogue
  const choisie = useImagesChoisies().get(f.cle)
  const trouvee = useAffichesTrouvees().get(f.cle) ?? null
  const visuel = { titre: f.titre, type, affiche: t?.affiche ?? choisie ?? f.image ?? trouvee, logo: null, couleurs: null }
  const Icone = t && ICONE_STATUT[t.statut]
  useEffect(() => demanderAffiche(f), [f])
  return (
    <div className={`vignette idee case ${t ? 'prise' : ''}`} style={{ '--rapport': 1.5 } as CSSProperties} onContextMenu={(e) => { e.preventDefault(); if (t) menuTitre(e, t, etageresDuType(type)); else ouvrirMenu(e, [{ nom: nomStatut('fini', type), Icone: Check, faire: () => ranger(f, 'fini') }, { nom: nomStatut('a_faire', type), Icone: Bookmark, faire: () => ranger(f, 'a_faire') }, null, { nom: 'Changer l’image…', Icone: ImagePlus, faire: () => changerImageFiche(f) }], f.titre) }}>
      <button className="vignette-bouton" aria-pressed={rapide ? !!t : undefined} aria-label={`${f.titre}${f.annee ? `, ${f.annee}` : ''}`} onClick={() => (rapide ? ranger(f, 'fini') : t ? aller(`#/fiche/${t.id}`) : voirApercu(versResultat(avecAffiche(f), imageChoisie(f.cle)), `#/catalogue/${type}/apercu`))}><Affiche t={visuel} /></button>
      {t && Icone ? (
        <button className="case-prise" data-statut={t.statut} aria-label={`${f.titre} : ${nomStatut(t.statut, type)}, enlever`} title="Enlever de ta collec'" onClick={() => ranger(f, 'fini')}><Icone aria-hidden="true" /><span>{nomStatut(t.statut, type)}</span></button>
      ) : !rapide && (
        <span className="idee-choix">
          <button onClick={() => ranger(f, 'fini')} aria-label={`${f.titre} : ${FINI[type]}`} title={FINI[type]}><Check aria-hidden="true" /><span>{FINI[type]}</span></button>
          <button onClick={() => ranger(f, 'a_faire')} aria-label={`${f.titre} : ${nomStatut('a_faire', type)}`} title={nomStatut('a_faire', type)}><Bookmark aria-hidden="true" /><span>{nomStatut('a_faire', type)}</span></button>
        </span>
      )}
      <span className="vignette-titre">{f.titre}</span>
      <span className="vignette-info" title={raison}>{raison ?? [f.annee || null, f.note ? `${f.note} %` : null].filter(Boolean).join(', ')}</span>
    </div>
  )
}
