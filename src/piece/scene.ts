/** La pièce : une bibliothèque la nuit, avec tes vrais livres sur les étagères et tes cartes dans la vitrine. */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Carte } from '../cartes/cartes'
import { carteEnToile } from '../cartes/affichePartage'
import { gabarit } from '../composants/livre/composition'
import { teinteDuDos } from '../composants/livre/Livre'
import { POLICES } from '../composants/livre/polices'
import { LUMIERES } from '../composants/matieres'
import { afficheEnBitmap } from '../donnees/images'
import { NOM_TYPE, TYPES, type Titre, type TypeOeuvre } from '../modele'
import { bibelot, boite, fauteuil, feu, fondre, LAITON, planche, plante, pose, souder } from './construire'
import { COTE, enTexture, halo, lueurDeNiche, METRE, mur, nuit, parquet, peindreTranche, placerTranches, plaque, tapis, toile, type Livre3D } from './textures'

const BOIS = import.meta.glob<string>('../bois/*.webp', { eager: true, query: '?url', import: 'default' })
const boisDe = (m: string) => BOIS[`../bois/${m}.webp`] ?? BOIS['../bois/noyer.webp']

export interface Contenu { biblios: { type: TypeOeuvre; matiere: string; lumiere: string; titres: Titre[] }[]; vitrine: Carte[]; premier: Titre | null }
export type Lieu = 'entree' | 'vitrine' | TypeOeuvre
export type Vise = { sorte: 'livre'; t: Titre } | { sorte: 'carte'; c: Carte } | { sorte: 'lieu'; lieu: Lieu } | null

// la pièce, en mètres
const L = 11, P = 8.8, H = 3.5
const MEUBLE = { l: 2.7, h: 3.0, p: 0.36 }, ETAGE = 0.415, SOCLE = 0.16
/** où va chaque bibliothèque : position du dos, et vers où elle regarde */
const PLACES: Record<TypeOeuvre, { x: number; z: number; r: number }> = {
  film: { x: -3.55, z: -P / 2, r: 0 }, serie: { x: 3.55, z: -P / 2, r: 0 }, jeu: { x: -L / 2, z: -1.3, r: Math.PI / 2 }, anime: { x: L / 2, z: -1.3, r: -Math.PI / 2 }, manga: { x: L / 2, z: 1.85, r: -Math.PI / 2 },
}
const doux = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)
const borner = THREE.MathUtils.clamp

interface Regard { p: THREE.Vector3; c: THREE.Vector3 }
interface Bloc { groupe: THREE.Group; type: TypeOeuvre; livres: Livre3D[]; dos: THREE.Mesh[]; corps: THREE.Mesh | null; faces: THREE.Mesh[]; bas: number; haut: number; pages: { d: CanvasRenderingContext2D; x: THREE.CanvasTexture }[] }

export class Piece {
  private rendu: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60)
  private blocs: Bloc[] = []
  private cartes: THREE.Mesh[] = []
  private viseur = new THREE.Raycaster()
  private horloge = new THREE.Timer()
  private image = 0
  private vivant = true
  private flammes: { value: number } | null = null
  private lueurFeu: THREE.PointLight | null = null
  private neige: THREE.Points | null = null
  private tireLivre: { b: Bloc; i: number } | null = null
  private pousses = new Map<string, { b: Bloc; i: number; v: number; but: number }>()
  private carteVisee: THREE.Mesh | null = null
  lieu: Lieu = 'entree'
  /** où l'on regarde depuis ce lieu : de côté, en hauteur, et la distance */
  private u = 0; private v = 0; private d = 1
  private regard: Regard
  private trajet: { de: Regard; t: number; duree: number } | null = null
  private calme = matchMedia('(prefers-reduced-motion: reduce)').matches
  private observateur: ResizeObserver

  constructor(private toileHtml: HTMLCanvasElement, private contenu: Contenu, private pret: () => void, panne: () => void, lieu: Lieu = 'entree') {
    this.lieu = lieu
    this.rendu = new THREE.WebGLRenderer({ canvas: toileHtml, antialias: true, powerPreference: 'high-performance' })
    this.rendu.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.8 : 2))
    this.rendu.toneMapping = THREE.ACESFilmicToneMapping
    this.rendu.toneMappingExposure = 1.12
    this.rendu.shadowMap.enabled = true
    this.rendu.shadowMap.type = THREE.PCFShadowMap
    this.scene.background = new THREE.Color('#0b0908')
    const pm = new THREE.PMREMGenerator(this.rendu)
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.16
    pm.dispose()
    this.regard = this.viser()
    this.observateur = new ResizeObserver(() => this.ajuster())
    this.observateur.observe(toileHtml.parentElement!)
    this.ajuster()
    // la carte graphique peut lâcher (veille, mémoire pleine) : on le dit au lieu de figer
    toileHtml.addEventListener('webglcontextlost', () => { if (this.vivant) panne() })
    this.construire().catch(() => { if (this.vivant) panne() })
    if (import.meta.env.DEV) (window as unknown as { piece: Piece }).piece = this
  }

  // ——— la construction ———

  private async construire() {
    const charger = async (url: string) => createImageBitmap(await (await fetch(url)).blob())
    const matieres = [...new Set(['noyer', 'ebene', ...this.contenu.biblios.map((b) => b.matiere)])]
    const [images] = await Promise.all([Promise.all(matieres.map((m) => charger(boisDe(m)))), Promise.all([...Object.values(POLICES).map((p) => document.fonts.load(`${p.graisse} 40px "${p.famille}"`)), document.fonts.load('650 60px "Fraunces Variable"')]).catch(() => {})])
    if (!this.vivant) return
    const bois = new Map(matieres.map((m, i) => {
      const [t, d] = toile(1024, 512)
      d.drawImage(images[i], 0, 0, 1024, 512)
      const x = enTexture(t)
      x.wrapS = x.wrapT = THREE.MirroredRepeatWrapping
      return [m, x] as const
    }))
    this.murs(bois.get('noyer')!, parquet(images[0]))
    this.lumieres()
    this.cheminee(bois.get('noyer')!)
    this.fenetre()
    this.mobilier()
    await this.poserVitrine(bois.get('ebene')!)
    for (const b of this.contenu.biblios) { if (!this.vivant) return; this.bibliotheque(b, bois.get(b.matiere) ?? bois.get('noyer')!); await new Promise((r) => setTimeout(r)) }
    if (!this.vivant) return
    this.rendu.shadowMap.autoUpdate = false
    this.rendu.shadowMap.needsUpdate = true
    this.rendu.compile(this.scene, this.camera)
    this.dessiner(true)
    this.pret()
    this.boucle()
    void this.habiller()
  }

  private murs(bois: THREE.Texture, sol: THREE.Texture) {
    sol.wrapS = sol.wrapT = THREE.RepeatWrapping
    sol.repeat.set(4.4, 3.5)
    const parterre = pose(new THREE.PlaneGeometry(L, P), new THREE.MeshStandardMaterial({ map: sol, roughness: 0.42, color: '#c9b39b', envMapIntensity: 1.6 }))
    parterre.rotation.x = -Math.PI / 2
    parterre.castShadow = false
    const peinture = mur('#24443d')
    peinture.wrapS = peinture.wrapT = THREE.RepeatWrapping
    peinture.repeat.set(4, 1.4)
    const mat = new THREE.MeshStandardMaterial({ map: peinture, roughness: 0.94 }), boiserie = new THREE.MeshStandardMaterial({ map: bois, roughness: 0.5, color: '#a98f78' })
    this.scene.add(parterre)
    const lambris: THREE.BufferGeometry[] = []
    for (const [l, x, z, r] of [[L, 0, -P / 2, 0], [P, -L / 2, 0, Math.PI / 2], [P, L / 2, 0, -Math.PI / 2], [L, 0, P / 2, Math.PI]]) {
      const m = pose(new THREE.PlaneGeometry(l, H), mat, x, H / 2, z)
      m.rotation.y = r
      m.castShadow = false
      this.scene.add(m)
      const g = [planche(l, 0.13, 0.03, 0, 0.065, 0.015), planche(l, 0.05, 0.05, 0, 0.98, 0.025), planche(l, 0.09, 0.022, 0, 0.9, 0.011), planche(l, 0.13, 0.09, 0, H - 0.065, 0.045)], n = Math.round(l / 0.62)
      for (let i = 0; i <= n; i++) g.push(planche(0.085, 0.74, 0.022, -l / 2 + (i * l) / n, 0.49, 0.011))
      g.push(planche(l, 0.76, 0.01, 0, 0.5, 0.004))
      const s = souder(g)
      s.rotateY(r)
      s.translate(x, 0, z)
      lambris.push(s)
    }
    this.scene.add(pose(souder(lambris), boiserie))
    const plafond = pose(new THREE.PlaneGeometry(L, P), new THREE.MeshStandardMaterial({ color: '#3a322a', roughness: 1 }), 0, H, 0)
    plafond.rotation.x = Math.PI / 2
    const poutres = [-3.6, -1.2, 1.2, 3.6].map((x) => planche(0.17, 0.15, P, x, H - 0.075, 0))
    this.scene.add(plafond, pose(souder(poutres), new THREE.MeshStandardMaterial({ map: bois, roughness: 0.65, color: '#8d7460' }), 0, 0, 0, false))
    // le tapis
    const t = pose(new THREE.CircleGeometry(1.95, 72), new THREE.MeshStandardMaterial({ map: tapis(), roughness: 1, envMapIntensity: 0 }), 0, 0.012, 0.35)
    t.rotation.x = -Math.PI / 2
    t.castShadow = false
    this.scene.add(t)
  }

  private lumieres() {
    this.scene.add(new THREE.HemisphereLight('#ffe6c8', '#4a3322', 0.62))
    const lustre = new THREE.PointLight('#ffcf94', 17, 11, 1.7)
    lustre.position.set(0, 2.55, 0.35)
    this.scene.add(lustre)
    // le projecteur de la vitrine : le seul qui fait des ombres
    const s = new THREE.SpotLight('#ffe3ba', 46, 8, 0.62, 0.65, 1.7)
    s.position.set(0.5, 3.3, 2.1)
    s.target.position.set(0, 0.7, 0.3)
    s.castShadow = true
    s.shadow.mapSize.set(1536, 1536)
    s.shadow.radius = 6
    s.shadow.bias = -0.0006
    this.scene.add(s, s.target)
    // le lustre : un anneau de laiton et ses ampoules
    const g = new THREE.Group(), lueur = halo('255,206,140', 0.28)
    const anneau = pose(new THREE.TorusGeometry(0.42, 0.014, 12, 64), LAITON, 0, 0, 0, false)
    anneau.rotation.x = Math.PI / 2
    g.add(anneau, pose(new THREE.CylinderGeometry(0.009, 0.009, 0.86, 8), LAITON, 0, 0.43, 0, false))
    for (let i = 0; i < 3; i++) { const b = pose(new THREE.CylinderGeometry(0.006, 0.006, 0.84, 6), LAITON, 0, 0, 0, false); b.rotation.set(0, (i * Math.PI) / 3, Math.PI / 2, 'YXZ'); g.add(b) }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42
      g.add(pose(new THREE.CylinderGeometry(0.017, 0.022, 0.05, 12), LAITON, x, 0.03, z, false), pose(new THREE.SphereGeometry(0.034, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff0cf' }), x, 0.083, z, false))
      const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: lueur, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 }))
      e.position.set(x, 0.083, z)
      e.scale.setScalar(0.42)
      g.add(e)
    }
    g.position.set(0, 2.62, 0.35)
    this.scene.add(g)
  }

  private cheminee(bois: THREE.Texture) {
    const g = new THREE.Group(), pierre = mur('#8d8478'); pierre.wrapS = pierre.wrapT = THREE.RepeatWrapping
    const m = new THREE.MeshStandardMaterial({ map: pierre, roughness: 0.85 }), noir = new THREE.MeshStandardMaterial({ color: '#0d0907', roughness: 1, envMapIntensity: 0 })
    g.add(pose(boite(0.4, 1.12, 0.42, 0.02), m, -0.86, 0.56, 0.21), pose(boite(0.4, 1.12, 0.42, 0.02), m, 0.86, 0.56, 0.21), pose(boite(2.12, 0.27, 0.44, 0.02), m, 0, 1.2, 0.22), pose(boite(2.3, 0.055, 0.85, 0.015), m, 0, 0.028, 0.44))
    g.add(pose(souder([planche(2.42, 0.085, 0.54, 0, 1.38, 0.27)]), new THREE.MeshStandardMaterial({ map: bois, roughness: 0.45 })))
    g.add(pose(new THREE.PlaneGeometry(1.32, 1.08), noir, 0, 0.55, 0.06, false))
    for (const s of [-1, 1]) { const c = pose(new THREE.PlaneGeometry(0.4, 1.08), noir, s * 0.66, 0.55, 0.22, false); c.rotation.y = -s * Math.PI / 2; g.add(c) }
    const buche = new THREE.MeshStandardMaterial({ color: '#23140c', roughness: 1, emissive: '#c02c06', emissiveIntensity: 0.12 })
    for (const [x, y, z, r] of [[0, 0.11, 0.26, 0.1], [0.03, 0.11, 0.14, -0.14], [-0.02, 0.21, 0.2, 0.3]]) { const b = pose(new THREE.CylinderGeometry(0.055, 0.062, 0.72, 12), buche, x, y, z); b.rotation.set(0, r, Math.PI / 2, 'YXZ'); g.add(b) }
    const f = feu()
    f.groupe.position.set(0, 0.1, 0.3)
    this.flammes = f.temps
    const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo('255,130,46', 0.4), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.42 }))
    e.position.set(0, 0.45, 0.3)
    e.scale.set(2.3, 1.7, 1)
    this.lueurFeu = new THREE.PointLight('#ff8a3a', 9, 6.5, 1.8)
    this.lueurFeu.position.set(0, 0.6, 0.85)
    g.add(f.groupe, e, this.lueurFeu)
    // sur la tablette : deux bougies et une coupe
    for (const [n, x] of [[3, -0.98], [3, -0.84], [4, 0.94]]) { const b = bibelot(n); b.position.set(x, 1.423, 0.27); b.scale.setScalar(n === 4 ? 1.35 : 1.1 + (x + 0.98) * 1.6); g.add(b) }
    g.position.set(0, 0, -P / 2)
    this.scene.add(g)
    if (this.contenu.premier) this.cadre(this.contenu.premier)
  }

  /** Au-dessus de la cheminée : l'affiche de ton numéro un. */
  private cadre(t: Titre) {
    const g = new THREE.Group(), l = 0.86, h = 1.29, image = new THREE.MeshStandardMaterial({ color: '#4a4038', roughness: 0.6 })
    g.add(pose(new THREE.PlaneGeometry(l, h), image, 0, 0, 0.032, false))
    for (const [w, k, x, y] of [[l + 0.12, 0.06, 0, h / 2 + 0.03], [l + 0.12, 0.06, 0, -h / 2 - 0.03], [0.06, h, -l / 2 - 0.03, 0], [0.06, h, l / 2 + 0.03, 0]]) g.add(pose(boite(w, k, 0.055, 0.012), LAITON, x, y, 0.027))
    const p = pose(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshStandardMaterial({ map: plaque('Ton n° 1', ''), metalness: 0.55, roughness: 0.4 }), 0, -h / 2 - 0.125, 0.01, false)
    g.add(p)
    const s = new THREE.SpotLight('#ffe2b8', 9, 3.4, 0.5, 0.8, 1.5)
    s.position.set(0, 1.1, 1.25)
    s.target = g.children[0]
    g.add(s)
    g.position.set(0, 2.33, -P / 2 + 0.005)
    this.scene.add(g)
    if (t.affiche) void afficheEnBitmap(t.affiche).then((b) => {
      const [c, d] = toile(420, 630), e = Math.max(420 / b.width, 630 / b.height)
      d.drawImage(b, (420 - b.width * e) / 2, (630 - b.height * e) / 2, b.width * e, b.height * e)
      image.map = enTexture(c); image.color.set('#ffffff'); image.needsUpdate = true
    }).catch(() => {})
  }

  private fenetre() {
    const g = new THREE.Group(), l = 1.75, h = 2.0, blanc = new THREE.MeshStandardMaterial({ color: '#e4dccb', roughness: 0.6 })
    g.add(pose(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ map: nuit(), toneMapped: false, color: '#b9bfd6' }), 0, 0, 0.012, false))
    for (const [w, k, x, y] of [[l + 0.2, 0.1, 0, h / 2 + 0.05], [l + 0.32, 0.09, 0, -h / 2 - 0.045], [0.1, h, -l / 2 - 0.05, 0], [0.1, h, l / 2 + 0.05, 0], [0.045, h, 0, 0], [l, 0.035, 0, 0.32], [l, 0.035, 0, -0.35]]) g.add(pose(boite(w, k, y < -h / 2 ? 0.2 : 0.09, 0.012), blanc, x, y, y < -h / 2 ? 0.1 : 0.05))
    // les rideaux
    const velours = new THREE.MeshStandardMaterial({ color: '#7c2430', roughness: 0.95, side: THREE.DoubleSide })
    for (const s of [-1, 1]) {
      const r = new THREE.PlaneGeometry(0.52, 2.72, 40, 1), p = r.attributes.position
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 0.52) * Math.PI * 9) * 0.036)
      r.computeVertexNormals()
      g.add(pose(r, velours, s * (l / 2 + 0.2), -0.24, 0.15))
    }
    const tringle = pose(new THREE.CylinderGeometry(0.017, 0.017, l + 1.15, 12), LAITON, 0, h / 2 + 0.13, 0.15)
    tringle.rotation.z = Math.PI / 2
    g.add(tringle)
    // il neige en hiver
    if ([11, 0, 1].includes(new Date().getMonth())) {
      const n = 150, pos = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * l * 0.96; pos[i * 3 + 1] = (Math.random() - 0.5) * h * 0.97; pos[i * 3 + 2] = 0.018 }
      this.neige = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ map: halo('255,255,255', 0.6), size: 0.03, transparent: true, depthWrite: false, opacity: 0.85 }))
      g.add(this.neige)
    }
    const lune = new THREE.PointLight('#8aa6ff', 5, 5, 1.6)
    lune.position.set(0, 0.2, 0.9)
    g.add(lune)
    g.position.set(-L / 2, 1.78, 1.95)
    g.rotation.y = Math.PI / 2
    this.scene.add(g)
  }

  private mobilier() {
    const meubles: THREE.Object3D[] = []
    for (const [x, z, r, c] of [[-1.72, -2.55, 0.62, '#2f5a50'], [1.72, -2.55, -0.62, '#2f5a50']] as const) { const f = fauteuil(c); f.position.set(x, 0, z); f.rotation.y = r; meubles.push(f); this.scene.add(this.ombre(x, z, 1.5, 0.55)) }
    for (const [x, z, t] of [[-4.95, 3.55, 1.7], [4.95, 3.85, 1.35], [-1.72, -4.05, 1.25], [1.72, -4.05, 1.25]]) { const p = plante(t); p.position.set(x, 0, z); meubles.push(p); this.scene.add(this.ombre(x, z, 0.85 * t, 0.6)) }
    this.scene.add(fondre(...meubles))
  }
  /** une ombre douce au sol, peinte */
  private ombre(x: number, z: number, taille: number, force: number): THREE.Mesh {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(taille, taille), new THREE.MeshBasicMaterial({ map: halo('0,0,0', 0.55), transparent: true, opacity: force, depthWrite: false }))
    o.rotation.x = -Math.PI / 2
    o.position.set(x, 0.016, z)
    return o
  }

  private async poserVitrine(bois: THREE.Texture) {
    const g = new THREE.Group(), l = 2.0, p = 0.72, haut = 0.9, verre = 0.6, m = new THREE.MeshStandardMaterial({ map: bois, roughness: 0.35, color: '#e6dcd2' })
    const s = [planche(l, 0.05, p, 0, haut - 0.025, 0), planche(l - 0.1, haut - 0.17, p - 0.1, 0, haut / 2 - 0.01, 0), planche(l, 0.1, p, 0, 0.05, 0)]
    for (const x of [-l / 2 + 0.06, -l / 6, l / 6, l / 2 - 0.06]) s.push(planche(0.09, haut - 0.15, p - 0.03, x, haut / 2, 0))
    g.add(pose(souder(s), m))
    // le velours, le verre et ses arêtes
    const velours = pose(new THREE.PlaneGeometry(l - 0.08, p - 0.08), new THREE.MeshStandardMaterial({ color: '#0a1030', roughness: 1, envMapIntensity: 0 }), 0, haut + 0.004, 0)
    velours.rotation.x = -Math.PI / 2
    velours.castShadow = false
    const vitre = new THREE.Mesh(new THREE.BoxGeometry(l - 0.04, verre, p - 0.04), new THREE.MeshPhysicalMaterial({ color: '#dff1ff', transparent: true, opacity: 0.07, roughness: 0.04, envMapIntensity: 5, depthWrite: false, side: THREE.FrontSide }))
    vitre.position.y = haut + verre / 2
    vitre.renderOrder = 4
    g.add(velours, vitre)
    const a = l / 2 - 0.02, b = p / 2 - 0.02, c = 0.014
    for (const [x, z] of [[-a, -b], [a, -b], [-a, b], [a, b]]) g.add(pose(new THREE.BoxGeometry(c, verre, c), LAITON, x, haut + verre / 2, z))
    for (const y of [haut + verre, haut + 0.007]) { for (const z of [-b, b]) g.add(pose(new THREE.BoxGeometry(l - 0.026, c, c), LAITON, 0, y, z)); for (const x of [-a, a]) g.add(pose(new THREE.BoxGeometry(c, c, p - 0.026), LAITON, x, y, 0)) }
    const n = this.contenu.vitrine.length
    g.add(pose(new THREE.PlaneGeometry(0.46, 0.115), new THREE.MeshStandardMaterial({ map: plaque('Ta vitrine', n ? '' : 'elle attend tes plus belles cartes'), metalness: 0.55, roughness: 0.4 }), 0, 0.6, p / 2 - 0.013, false))
    g.position.set(0, 0, 0.35)
    this.scene.add(g, this.ombre(0, 0.35, 3, 0.6))
    // tes cartes, debout, en léger arc de cercle
    const lc = Math.min(0.32, 1.72 / Math.max(n, 1) - 0.03), hc = (lc * 88) / 63, dos = new THREE.MeshStandardMaterial({ color: '#1a2250', roughness: 0.6 })
    this.contenu.vitrine.forEach((carte, i) => {
      const k = i - (n - 1) / 2, o = new THREE.Group(), face = new THREE.MeshStandardMaterial({ color: '#2a3260', roughness: 0.38, transparent: true, alphaTest: 0.4, envMapIntensity: 1.4 })
      const f = pose(new THREE.PlaneGeometry(lc * 1.04, hc * 1.04), face, 0, hc / 2, 0.003), d = pose(new THREE.PlaneGeometry(lc * 0.97, hc * 0.97), dos, 0, hc / 2, -0.002)
      d.rotation.y = Math.PI
      const socle = pose(boite(lc * 0.62, 0.02, 0.085, 0.006), LAITON, 0, 0.01, 0)
      f.userData = { carte, groupe: o }
      o.add(f, d, socle)
      o.position.set(k * (lc + 0.03), haut + 0.02, 0.06 - k * k * 0.022)
      o.rotation.set(-0.09, -k * 0.09, 0, 'YXZ')
      g.add(o)
      this.cartes.push(f)
      void carteEnToile(carte, 380).then((t) => { if (!this.vivant) return; face.map = enTexture(t); face.color.set('#ffffff'); face.emissiveMap = face.map; face.emissive.set('#ffffff'); face.emissiveIntensity = 0.22; face.needsUpdate = true; this.rendu.shadowMap.needsUpdate = true }).catch(() => {})
    })
  }

  private bibliotheque({ type, lumiere, titres }: Contenu['biblios'][number], bois: THREE.Texture) {
    const g = new THREE.Group(), { l, h, p } = MEUBLE, dedans = l - 0.12, place = PLACES[type]
    // ce que prendraient les livres de dos ; s'ils sont peu nombreux, les mieux notés se montrent de face
    const livres = titres.map((t, index): Livre3D => { const m = gabarit(t); return { t, l: m.epaisseur * METRE, h: m.hauteur * METRE, p: m.largeur * METRE, x: 0, y: 0, z: 0, face: false, case_: 0, u: [0, 0, 0, 0], page: 0, index, fond: teinteDuDos(t, null).fond } })
    const largeur = () => livres.reduce((s, b) => s + (b.face ? b.p + 0.03 : b.l + 0.002), 0)
    const etages = borner(Math.ceil(largeur() / (dedans * 0.74)), 3, 6)
    let faces = 0
    for (const b of [...livres].sort((a, c) => (c.t.note ?? 0) - (a.t.note ?? 0))) { if (faces >= 9 || largeur() > dedans * etages * 0.74) break; if (b.t.affiche) { b.face = true; faces++ } }
    // chaque planche reçoit sa part ; au-delà de six planches pleines, la suite reste dans l'appli
    let part = Math.min(dedans - 0.05, Math.max(largeur() / etages + 0.12, dedans * 0.28)), haut = h - 0.2, bas = haut - etages * ETAGE
    const repartir = () => { const r: Livre3D[][] = [[]]; let x = 0; for (const b of livres) { const w = b.face ? b.p + 0.03 : b.l + 0.002; if (x + w > part && r.at(-1)!.length) { if (r.length === etages) break; r.push([]); x = 0 } r.at(-1)!.push(b); x += w } return r }
    let rangs = repartir()
    // tant qu'il reste de la place, personne ne reste dehors
    while (rangs.flat().length < livres.length && part < dedans - 0.05) { part = Math.min(dedans - 0.05, part * 1.06); rangs = repartir() }
    const poses = rangs.flat(), objets: THREE.Object3D[] = []
    let graine = TYPES.indexOf(type) * 3 + 1
    for (const [i, r] of rangs.entries()) {
      const total = r.reduce((s, b) => s + (b.face ? b.p + 0.03 : b.l + 0.002), 0), vide = dedans - total - 0.06, centre = vide > 0.9
      // peu de livres : au milieu, avec un objet de chaque côté ; sinon ils partent d'un bord, une fois sur deux à droite
      const aDroite = i % 2 === 1
      let q = centre ? -total / 2 + (i % 2 ? 0.09 : -0.09) : aDroite ? dedans / 2 - total - 0.03 : -dedans / 2 + 0.03
      for (const b of r) { const w = b.face ? b.p + 0.03 : b.l + 0.002; b.x = q + w / 2; b.y = haut - (i + 1) * ETAGE + 0.013; b.z = b.face ? p - 0.1 : p - 0.045; b.case_ = i; q += w }
      // un objet dans la place qui reste
      const n = centre ? 2 : vide > 0.34 ? 1 : 0
      for (let k = 0; k < n; k++) { const o = bibelot(graine++ * 3); o.position.set(centre ? (k ? 1 : -1) * (total / 2 + vide * (0.2 + ((i + k) % 2) * 0.07)) : (aDroite ? -1 : 1) * (dedans / 2 - vide * 0.45), haut - (i + 1) * ETAGE + 0.013, p * 0.52); o.scale.setScalar(1.12); objets.push(o) }
    }
    for (let i = rangs.length; i < etages; i++) for (let k = 0; k < 2; k++) { const o = bibelot(graine++ * 3); o.position.set((k - 0.5) * 1.2 + (i % 2) * 0.3, haut - (i + 1) * ETAGE + 0.013, p * 0.5); o.scale.setScalar(1.12); objets.push(o) }
    if (objets.length) g.add(fondre(...objets))

    // le meuble
    const s = [planche(0.06, h, p, -l / 2 + 0.03, h / 2, p / 2), planche(0.06, h, p, l / 2 - 0.03, h / 2, p / 2), planche(l, SOCLE, p - 0.03, 0, SOCLE / 2, p / 2 - 0.015), planche(l + 0.1, 0.06, p + 0.06, 0, h - 0.03, p / 2 + 0.01), planche(l + 0.04, 0.05, p + 0.03, 0, h - 0.085, p / 2 + 0.005), planche(l, 0.12, 0.05, 0, haut + 0.05, p - 0.03)]
    for (let i = 0; i <= etages; i++) s.push(planche(dedans, 0.026, p - 0.012, 0, haut - i * ETAGE, p / 2))
    // sous les planches, des portes
    if (bas > SOCLE + 0.1) {
      const k = bas - SOCLE - 0.013, w = dedans / 4, y = SOCLE + k / 2
      s.push(planche(dedans, k, 0.02, 0, y, p - 0.05))
      for (let i = 0; i < 4; i++) { const cx = -dedans / 2 + w * (i + 0.5); s.push(planche(w - 0.016, 0.075, 0.024, cx, SOCLE + 0.05, p - 0.03), planche(w - 0.016, 0.075, 0.024, cx, SOCLE + k - 0.045, p - 0.03), planche(0.075, k - 0.03, 0.024, cx - w / 2 + 0.045, y, p - 0.03), planche(0.075, k - 0.03, 0.024, cx + w / 2 - 0.045, y, p - 0.03)); g.add(pose(new THREE.SphereGeometry(0.015, 14, 10), LAITON, cx + (i % 2 ? -1 : 1) * (w / 2 - 0.05), y, p + 0.002)) }
    }
    const m = new THREE.MeshStandardMaterial({ map: bois, roughness: 0.48 })
    g.add(pose(souder(s), m), pose(souder([planche(dedans, haut - bas, 0.012, 0, (haut + bas) / 2, 0.012)]), new THREE.MeshStandardMaterial({ map: bois, roughness: 0.7, color: '#7a6a5c' })))
    // le ruban de lumière sous chaque planche, dans la couleur que tu as choisie
    const teinte = new THREE.Color(`rgb(${(LUMIERES[lumiere] ?? LUMIERES.chaude).couleur.replace(/ /g, ',')})`), allumee = lumiere !== 'eteinte'
    if (allumee) {
      const lueur = lueurDeNiche(), fond = new THREE.MeshBasicMaterial({ map: lueur, color: teinte, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), ruban = new THREE.MeshBasicMaterial({ color: teinte.clone().lerp(new THREE.Color('#fff'), 0.45) })
      for (let i = 0; i < etages; i++) g.add(pose(new THREE.PlaneGeometry(dedans, ETAGE - 0.03), fond, 0, haut - (i + 0.5) * ETAGE, 0.021, false), pose(new THREE.BoxGeometry(dedans - 0.04, 0.007, 0.012), ruban, 0, haut - i * ETAGE - 0.0175, p - 0.05, false))
      const lampe = new THREE.PointLight(teinte, 5.2, 3.6, 1.5)
      lampe.position.set(0, haut - 0.35, p + 0.85)
      g.add(lampe)
    }
    g.add(pose(new THREE.PlaneGeometry(0.352, 0.088), new THREE.MeshStandardMaterial({ map: plaque(NOM_TYPE[type].plusieurs, ''), metalness: 0.5, roughness: 0.4, emissive: '#5a3a10', emissiveIntensity: 0.4 }), 0, haut + 0.045, p - 0.002, false))

    const bloc: Bloc = { groupe: g, type, livres: poses, dos: [], corps: null, faces: [], bas, haut, pages: [] }
    this.poserLivres(bloc)
    g.position.set(place.x, 0, place.z)
    g.rotation.y = place.r
    g.traverse((o) => { o.userData.bloc ??= bloc })
    this.scene.add(g)
    this.blocs.push(bloc)
  }

  /** Tous les livres d'un meuble en deux ou trois objets seulement : c'est ce qui rend la pièce fluide. */
  private poserLivres(b: Bloc) {
    const debout = b.livres.filter((x) => !x.face)
    if (debout.length) {
      const hauteurs = placerTranches(debout)
      b.pages = hauteurs.map((h) => { const [t, d] = toile(COTE, h); return { d, x: enTexture(t) } })
      for (const x of debout) peindreTranche(b.pages[x.page].d, x, null)
      b.pages.forEach((page, n) => {
        const l = debout.filter((x) => x.page === n), pos: number[] = [], uv: number[] = [], nor: number[] = [], h = hauteurs[n]
        for (const x of l) {
          const [a, c, w, k] = x.u, g = x.x - x.l / 2, d = x.x + x.l / 2, u0 = (a + 0.5) / COTE, u1 = (a + w - 0.5) / COTE, v0 = 1 - (c + k - 0.5) / h, v1 = 1 - (c + 0.5) / h
          pos.push(g, x.y, x.z, d, x.y, x.z, d, x.y + x.h, x.z, g, x.y, x.z, d, x.y + x.h, x.z, g, x.y + x.h, x.z)
          uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1)
          for (let i = 0; i < 6; i++) nor.push(0, 0, 1)
        }
        const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
        const o = pose(geo, new THREE.MeshStandardMaterial({ map: page.x, roughness: 0.55, emissive: '#ffffff', emissiveMap: page.x, emissiveIntensity: 0.13 }), 0, 0, 0, false)
        o.userData = { livres: l, bloc: b }
        b.dos.push(o)
        b.groupe.add(o)
      })
    }
    // le reste du livre : les plats de la couleur du dos, les pages crème
    const geos = b.livres.map((x) => {
      const g = new THREE.BoxGeometry(x.face ? x.p : x.l, x.h, x.face ? Math.min(x.l, 0.05) : x.p), c = new THREE.Color(x.fond), creme = new THREE.Color('#e9dfc8'), n = g.attributes.normal, col = new Float32Array(n.count * 3)
      g.translate(x.x, x.y + x.h / 2, x.face ? x.z - Math.min(x.l, 0.05) / 2 - 0.001 : x.z - x.p / 2 - 0.0008)
      for (let i = 0; i < n.count; i++) (Math.abs(n.getY(i)) > 0.5 ? creme : c).toArray(col, i * 3)
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      return g.toNonIndexed()
    })
    if (geos.length) { b.corps = pose(souder(geos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })); b.groupe.add(b.corps) }
    for (const x of b.livres.filter((y) => y.face)) {
      const mat = new THREE.MeshStandardMaterial({ color: x.fond, roughness: 0.42 }), o = pose(new THREE.PlaneGeometry(x.p, x.h), mat, x.x, x.y + x.h / 2, x.z, false)
      o.userData = { livre: x, bloc: b }
      b.faces.push(o)
      b.groupe.add(o)
    }
  }

  /** Les affiches arrivent après, sans bloquer : d'abord les couvertures, puis le bord des tranches. */
  private async habiller() {
    for (const b of this.blocs) for (const o of b.faces) {
      const x = o.userData.livre as Livre3D
      void afficheEnBitmap(x.t.affiche!).then((i) => {
        if (!this.vivant) return
        const [t, d] = toile(300, Math.round((300 * x.h) / x.p)), e = Math.max(t.width / i.width, t.height / i.height)
        d.drawImage(i, (t.width - i.width * e) / 2, (t.height - i.height * e) / 2, i.width * e, i.height * e)
        const m = o.material as THREE.MeshStandardMaterial
        m.map = enTexture(t); m.color.set('#ffffff'); m.emissiveMap = m.map; m.emissive.set('#ffffff'); m.emissiveIntensity = 0.16; m.needsUpdate = true
      }).catch(() => {})
    }
    for (const b of this.blocs) {
      let sales = new Set<number>()
      const envoyer = () => { for (const n of sales) b.pages[n].x.needsUpdate = true; sales = new Set() }
      let dernier = performance.now()
      for (const x of b.livres) {
        if (!this.vivant) return
        if (x.face || !x.t.affiche || x.t.dos?.fond === 'uni') continue
        const i = await afficheEnBitmap(x.t.affiche).catch(() => null)
        if (!i || !this.vivant) continue
        const { d } = b.pages[x.page]
        d.clearRect(...x.u)
        peindreTranche(d, x, i)
        i.close()
        sales.add(x.page)
        // renvoyer une grande image à la carte graphique coûte cher : pas plus d'une fois par seconde
        if (performance.now() - dernier > 1000) { envoyer(); dernier = performance.now(); await new Promise((r) => setTimeout(r)) }
      }
      envoyer()
    }
  }

  // ——— se déplacer ———

  /** Où est l'œil, et ce qu'il regarde, pour le lieu et les réglages du moment. */
  private viser(): Regard {
    const etroit = this.camera.aspect < 0.8
    if (this.lieu === 'entree') {
      const p = new THREE.Vector3(0, 1.95, etroit ? 4.15 : 4.05), a = this.u, b = -0.12 + this.v
      return { p: p.addScaledVector(new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)), (1 - this.d) * 2.4), c: p.clone().add(new THREE.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b))) }
    }
    if (this.lieu === 'vitrine') {
      const r = (etroit ? 1.75 : 1.42) * this.d, c = new THREE.Vector3(etroit ? Math.sin(this.u) * 0.75 : 0, 1.1, 0.35)
      return { p: new THREE.Vector3(c.x + Math.sin(this.u) * r, 1.36 + this.v, c.z + Math.cos(this.u) * r), c }
    }
    const { x, z, r } = PLACES[this.lieu], b = this.blocs.find((k) => k.type === this.lieu), bas = b?.bas ?? 1, haut = b?.haut ?? 2.8, normale = new THREE.Vector3(Math.sin(r), 0, Math.cos(r)), cote = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r))
    const c = new THREE.Vector3(x, (bas + haut) / 2 - 0.13 * this.d + this.v, z).addScaledVector(cote, this.u).addScaledVector(normale, MEUBLE.p)
    return { p: c.clone().addScaledVector(normale, this.recul() * this.d).add(new THREE.Vector3(0, 0.04, 0)), c }
  }
  /** Assez loin pour voir toute la largeur du meuble, ou toute sa hauteur sur un téléphone. */
  private recul(): number {
    const b = this.blocs.find((k) => k.type === this.lieu), h = b ? b.haut - b.bas + 0.62 : 2, t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    return this.camera.aspect < 0.8 ? borner(h / 2 / t, 1.5, 2.3) : borner(Math.max(h / 2 / t, MEUBLE.l / 2 / t / this.camera.aspect), 1.2, 2.9)
  }
  private bornes() {
    const l = this.lieu, pres = l === 'entree' ? [0.55, 1.05] : l === 'vitrine' ? [0.62, 1.45] : [0.34, 1.15]
    this.d = borner(this.d, pres[0], pres[1])
    if (l === 'entree') { this.u = borner(this.u, -1.45, 1.45); this.v = borner(this.v, -0.42, 0.4) }
    else if (l === 'vitrine') { const w = this.camera.aspect < 0.8 ? 0.6 : 1.05; this.u = borner(this.u, -w, w); this.v = borner(this.v, -0.22, 0.75) }
    else {
      const b = this.blocs.find((k) => k.type === l), t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.recul() * this.d, w = Math.max(0.05, MEUBLE.l / 2 - t * this.camera.aspect * 0.8), h = Math.max(0.05, ((b?.haut ?? 2.8) - (b?.bas ?? 1)) / 2 - t * 0.75)
      this.u = borner(this.u, -w, w); this.v = borner(this.v, -h, h)
    }
  }

  /** combien de titres tiennent dans ce meuble */
  ranges(type: TypeOeuvre): number { return this.blocs.find((b) => b.type === type)?.livres.length ?? 0 }

  allerA(lieu: Lieu) {
    this.reveiller()
    if (lieu === this.lieu && !this.u && !this.v && this.d === 1) return
    this.trajet = this.calme ? null : { de: { p: this.camera.position.clone(), c: this.camera.position.clone().add(this.camera.getWorldDirection(new THREE.Vector3())) }, t: 0, duree: 1.25 }
    this.lieu = lieu
    this.u = this.v = 0
    this.d = 1
    this.montrer(null)
  }
  glisser(dx: number, dy: number) {
    this.reveiller()
    const e = this.toileHtml.clientHeight, t = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    if (this.lieu === 'entree') { this.u -= (dx / e) * t * 0.95; this.v += (dy / e) * t * 0.6 }
    else if (this.lieu === 'vitrine') { this.u -= (dx / e) * 2.2; this.v += (dy / e) * 1.4 }
    else { const k = t * this.recul() * this.d; this.u -= (dx / e) * k; this.v += (dy / e) * k }
    this.bornes()
  }
  zoomer(k: number) { this.reveiller(); this.d *= k; this.bornes() }

  // ——— viser et choisir ———

  /** Ce qu'il y a sous ce point de l'écran (en pixels dans la page). */
  sous(x: number, y: number): Vise {
    const r = this.toileHtml.getBoundingClientRect()
    this.viseur.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.camera)
    const cartes = this.viseur.intersectObjects(this.cartes, false)[0]
    if (cartes) return this.lieu === 'vitrine' ? { sorte: 'carte', c: cartes.object.userData.carte as Carte } : { sorte: 'lieu', lieu: 'vitrine' }
    const ici = this.blocs.find((b) => b.type === this.lieu)
    if (ici) {
      const h = this.viseur.intersectObjects([...ici.dos, ...ici.faces], false)[0]
      if (!h) return null
      const l = h.object.userData.livre as Livre3D | undefined
      return { sorte: 'livre', t: (l ?? (h.object.userData.livres as Livre3D[])[Math.floor(h.faceIndex! / 2)]).t }
    }
    const h = this.viseur.intersectObjects(this.scene.children, true).find((k) => (k.object as THREE.Mesh).isMesh)
    if (!h) return null
    const b = h.object.userData.bloc as Bloc | undefined
    if (b) return { sorte: 'lieu', lieu: b.type }
    return Math.abs(h.point.x) < 1.15 && Math.abs(h.point.z - 0.35) < 0.6 && h.point.y > 0.03 && this.lieu !== 'vitrine' ? { sorte: 'lieu', lieu: 'vitrine' } : null
  }
  /** Fait sortir un livre de l'étagère, ou se lever une carte. */
  montrer(v: Vise) {
    this.reveiller()
    let vise: { b: Bloc; i: number } | null = null
    if (v?.sorte === 'livre') for (const b of this.blocs) { const i = b.livres.findIndex((x) => x.t.id === v.t.id); if (i >= 0) vise = { b, i } }
    if (vise?.b !== this.tireLivre?.b || vise?.i !== this.tireLivre?.i) {
      for (const p of this.pousses.values()) p.but = 0
      if (vise) { const cle = `${vise.b.type}${vise.i}`; this.pousses.set(cle, { ...vise, v: this.pousses.get(cle)?.v ?? 0, but: 1 }) }
      this.tireLivre = vise
    }
    this.carteVisee = v?.sorte === 'carte' ? (this.cartes.find((c) => c.userData.carte === v.c) ?? null) : null
  }
  private pousser(b: Bloc, i: number, avant: number, apres: number) {
    const x = b.livres[i], dz = (apres - avant) * (x.face ? 0.07 : 0.085)
    const o = b.corps!.geometry.attributes.position as THREE.BufferAttribute
    for (let k = i * 36; k < i * 36 + 36; k++) o.setZ(k, o.getZ(k) + dz)
    o.needsUpdate = true
    if (x.face) { b.faces.find((f) => f.userData.livre === x)!.position.z += dz; return }
    const m = b.dos[x.page], n = (m.userData.livres as Livre3D[]).indexOf(x), q = m.geometry.attributes.position as THREE.BufferAttribute
    for (let k = n * 6; k < n * 6 + 6; k++) q.setZ(k, q.getZ(k) + dz)
    q.needsUpdate = true
  }

  // ——— dessiner ———

  private ajuster() {
    const { clientWidth: l, clientHeight: h } = this.toileHtml.parentElement!
    if (!l || !h) return
    this.rendu.setSize(l, h, false)
    this.camera.aspect = l / h
    this.camera.fov = this.camera.aspect < 0.8 ? 66 : this.camera.aspect < 1.3 ? 58 : 50
    this.camera.updateProjectionMatrix()
    this.bornes()
  }
  private reveil = 0; private avant = 0; private lenteur = 16; private pair = false
  private reveiller() { this.reveil = performance.now() + 700 }
  /** pour les essais : on arrête la boucle et on demande les images une par une */
  arretee = false
  private boucle = () => {
    if (!this.vivant || this.arretee) return
    this.image = requestAnimationFrame(this.boucle)
    if (document.visibilityState !== 'visible') return
    // quand rien ne bouge à part le feu, une image sur deux suffit : la batterie dit merci
    const maintenant = performance.now(), calme = maintenant - this.reveil > 900
    if (calme && (this.pair = !this.pair)) return
    this.dessiner()
    // un appareil qui peine : on dessine moins de points plutôt que de saccader
    if (!calme && this.avant) { this.lenteur = this.lenteur * 0.94 + Math.min(100, maintenant - this.avant) * 0.06; if (this.lenteur > 27 && this.rendu.getPixelRatio() > 1) { this.lenteur = 16; this.rendu.setPixelRatio(Math.max(1, this.rendu.getPixelRatio() * 0.78)); this.ajuster() } }
    this.avant = calme ? 0 : maintenant
  }
  private dessiner(premiere = false) {
    this.horloge.update()
    const dt = Math.min(0.05, this.horloge.getDelta()), t = this.horloge.getElapsed(), but = this.viser()
    if (this.trajet) {
      this.trajet.t += dt / this.trajet.duree
      const k = doux(Math.min(1, this.trajet.t))
      // on mélange la direction plutôt que le point visé : le mouvement reste souple
      const da = this.trajet.de.c.clone().sub(this.trajet.de.p).normalize(), db = but.c.clone().sub(but.p).normalize()
      this.regard.p.lerpVectors(this.trajet.de.p, but.p, k)
      this.regard.c.copy(this.regard.p).add(da.lerp(db, k).normalize())
      if (this.trajet.t >= 1) this.trajet = null
    } else {
      const k = premiere || this.calme ? 1 : 1 - Math.exp(-dt * 11), da = this.regard.c.clone().sub(this.regard.p).normalize(), db = but.c.clone().sub(but.p).normalize()
      this.regard.p.lerp(but.p, k)
      this.regard.c.copy(this.regard.p).add(da.lerp(db, k).normalize())
    }
    this.camera.position.copy(this.regard.p)
    this.camera.lookAt(this.regard.c)
    for (const [cle, p] of this.pousses) {
      const v = this.calme ? p.but : p.v + (p.but - p.v) * (1 - Math.exp(-dt * 13)), fin = Math.abs(p.but - v) < 0.002 ? p.but : v
      if (fin !== p.v) { this.pousser(p.b, p.i, p.v, fin); p.v = fin }
      if (!p.but && !p.v) this.pousses.delete(cle)
    }
    for (const c of this.cartes) { const g = c.userData.groupe as THREE.Group, h = 0.92 + (c === this.carteVisee ? 0.055 : 0); g.position.y += (h - g.position.y) * (1 - Math.exp(-dt * 12)) }
    if (!this.calme) {
      if (this.flammes) this.flammes.value = t
      if (this.lueurFeu) this.lueurFeu.intensity = 8.5 + Math.sin(t * 9) * 0.7 + Math.sin(t * 23.7) * 0.55 + Math.sin(t * 4.1) * 0.6
      if (this.neige) { const p = this.neige.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * (0.07 + (i % 7) * 0.014); if (y < -0.97) y = 0.97; p.setY(i, y); p.setX(i, borner(p.getX(i) + Math.sin(t * 0.7 + i) * dt * 0.02, -0.84, 0.84)) } p.needsUpdate = true }
    }
    this.rendu.render(this.scene, this.camera)
  }

  /** Tout rendre à la carte graphique en partant : revenir dix fois ne doit rien laisser traîner. */
  quitter() {
    this.vivant = false
    cancelAnimationFrame(this.image)
    this.observateur.disconnect()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      for (const x of m.material ? [m.material].flat() : []) { for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose(); x.dispose() }
    })
    this.scene.environment?.dispose()
    this.rendu.dispose()
    this.rendu.forceContextLoss()
  }
}
