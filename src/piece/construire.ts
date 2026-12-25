/** Les meubles et les objets de la pièce, en formes simples. Tout est fabriqué ici : aucun modèle à télécharger. */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const FLAMME = new THREE.MeshBasicMaterial({ color: '#ffd9a0' })
export const LAITON = new THREE.MeshStandardMaterial({ color: '#c79a4b', metalness: 0.9, roughness: 0.32 })

/** Une planche : le fil du bois suit sa longueur, et chaque planche a le sien. */
export function planche(l: number, h: number, p: number, x: number, y: number, z: number, grain = 1.5): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(l, h, p), uv = g.attributes.uv as THREE.BufferAttribute, pos = g.attributes.position, n = g.attributes.normal
  const long = l >= h && l >= p ? 0 : h >= p ? 1 : 2, d = [Math.abs((x * 7.3 + y * 3.7 + z * 5.1) % 1), Math.abs((x * 2.9 + y * 6.1 + z * 1.7) % 1)]
  for (let i = 0; i < uv.count; i++) {
    const q = [pos.getX(i), pos.getY(i), pos.getZ(i)], face = Math.abs(n.getX(i)) > 0.5 ? 0 : Math.abs(n.getY(i)) > 0.5 ? 1 : 2
    const autres = [0, 1, 2].filter((a) => a !== face), le = autres.includes(long) ? long : autres[0], tr = autres.find((a) => a !== le)!
    uv.setXY(i, q[le] / (grain * 2) + d[0], q[tr] / grain + d[1])
  }
  g.translate(x, y, z)
  return g
}
export const souder = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)))!
export const boite = (l: number, h: number, p: number, r = 0.03) => new RoundedBoxGeometry(l, h, p, 4, r)
export function pose(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, ombre = true): THREE.Mesh { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = ombre; return o }

const palette = new Map<string, THREE.MeshStandardMaterial>()
/** Une matière unie, partagée par tout ce qui a la même. */
function mat(c: string, r = 0.5, m = 0, double = false): THREE.MeshStandardMaterial {
  const cle = [c, r, m, double].join()
  if (!palette.has(cle)) palette.set(cle, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: double ? THREE.DoubleSide : THREE.FrontSide }))
  return palette.get(cle)!
}
/** Fond un ensemble d'objets immobiles en un seul par matière : beaucoup moins de travail pour la carte graphique. */
export function fondre(...objets: THREE.Object3D[]): THREE.Group {
  const par = new Map<THREE.Material, THREE.BufferGeometry[]>(), g = new THREE.Group()
  for (const o of objets) {
    o.updateMatrixWorld(true)
    o.traverse((x) => { if (x instanceof THREE.Mesh) { const m = x.material as THREE.Material; par.set(m, [...(par.get(m) ?? []), (x.geometry as THREE.BufferGeometry).clone().applyMatrix4(x.matrixWorld)]) } })
  }
  for (const [m, l] of par) g.add(pose(souder(l), m))
  return g
}

/** Un fauteuil en velours. */
export function fauteuil(couleur: string): THREE.Group {
  const g = new THREE.Group(), v = mat(couleur, 0.95), pied = mat('#2b1a10')
  g.add(pose(boite(0.86, 0.2, 0.78, 0.07), v, 0, 0.3, 0), pose(boite(0.62, 0.17, 0.66, 0.075), v, 0, 0.45, 0.05))
  const dossier = pose(boite(0.86, 0.78, 0.2, 0.09), v, 0, 0.72, -0.34); dossier.rotation.x = -0.14
  g.add(dossier, pose(boite(0.17, 0.4, 0.78, 0.08), v, -0.42, 0.5, 0), pose(boite(0.17, 0.4, 0.78, 0.08), v, 0.42, 0.5, 0))
  const coussin = pose(boite(0.4, 0.4, 0.13, 0.06), mat('#c08a3e', 0.9), 0.03, 0.7, -0.17); coussin.rotation.set(-0.3, 0.1, 0.12)
  g.add(coussin)
  for (const [x, z] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) g.add(pose(new THREE.CylinderGeometry(0.026, 0.016, 0.2, 10), pied, x, 0.1, z))
  return g
}

export function plante(taille = 1): THREE.Group {
  const g = new THREE.Group(), vert = mat('#2f6b41', 0.75, 0, true), clair = mat('#4a8a52', 0.75, 0, true)
  g.add(pose(new THREE.CylinderGeometry(0.15, 0.115, 0.25, 24), mat('#d9cfc0', 0.7), 0, 0.125, 0), pose(new THREE.CylinderGeometry(0.135, 0.135, 0.02, 24), mat('#2a1c12', 1), 0, 0.245, 0))
  // une feuille arquée, répétée tout autour
  const f = new THREE.PlaneGeometry(0.15, 0.72, 4, 10), p = f.attributes.position
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 0.72 + 0.5, l = Math.max(0, Math.sin(Math.PI * Math.min(1, t * 1.02))) ** 0.7; p.setXYZ(i, p.getX(i) * l, t * 0.72 - t * t * 0.2, t * t * 0.42 + Math.abs(p.getX(i)) * 0.25 * l) }
  f.computeVertexNormals()
  for (let i = 0; i < 17; i++) { const o = pose(f, i % 3 ? vert : clair, 0, 0.24, 0); o.rotation.y = i * 2.4; o.rotation.order = 'YXZ'; o.rotation.x = -0.12 + (i % 5) * 0.12; o.scale.setScalar(0.72 + ((i * 7) % 10) * 0.05); g.add(o) }
  g.scale.setScalar(taille)
  return g
}

/** Les petites choses qu'on pose dans les trous d'une étagère. */
export function bibelot(n: number): THREE.Object3D {
  const g = new THREE.Group()
  switch (n % 8) {
    case 0: { // un globe
      g.add(pose(new THREE.CylinderGeometry(0.055, 0.065, 0.018, 24), mat('#3b2413'), 0, 0.009, 0), pose(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 8), LAITON, 0, 0.045, 0), pose(new THREE.SphereGeometry(0.083, 32, 24), mat('#2d5d7c', 0.35), 0, 0.155, 0))
      const a = pose(new THREE.TorusGeometry(0.094, 0.0045, 8, 48), LAITON, 0, 0.155, 0); a.rotation.z = 0.4; g.add(a); break
    }
    case 1: { // un vase
      const pts = [[0.035, 0], [0.055, 0.02], [0.07, 0.08], [0.058, 0.14], [0.026, 0.19], [0.032, 0.215]].map(([x, y]) => new THREE.Vector2(x, y))
      g.add(pose(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(24), 32), mat('#b8553a', 0.35)))
      break
    }
    case 2: g.add(plante(0.34)); break
    case 3: // une bougie sur sa coupelle
      g.add(pose(new THREE.CylinderGeometry(0.05, 0.042, 0.012, 24), LAITON, 0, 0.006, 0), pose(new THREE.CylinderGeometry(0.031, 0.031, 0.13, 20), mat('#f3e6cf', 0.6), 0, 0.077, 0), pose(new THREE.SphereGeometry(0.0095, 10, 10), FLAMME, 0, 0.158, 0, false))
      break
    case 5: { // trois livres couchés, et une petite boule de verre
      let y = 0
      for (const [i, [c, e, l]] of ([['#6d2430', 0.036, 0.23], ['#24506b', 0.03, 0.215], ['#c9a45c', 0.026, 0.19]] as [string, number, number][]).entries()) { const b = pose(boite(l, e, 0.16, 0.005), mat(c, 0.6), 0, y + e / 2, 0); b.rotation.y = [0.05, -0.12, 0.2][i]; g.add(b); y += e }
      g.add(pose(new THREE.SphereGeometry(0.036, 28, 20), mat('#9fc6d8', 0.06, 0.35), 0, y + 0.036, 0)); break
    }
    case 6: { // un sablier
      const verre = mat('#cfe3ea', 0.08, 0.2), sable = mat('#e0b26a', 0.9)
      for (const [y, s] of [[0.062, 1], [0.142, -1]]) { const c = pose(new THREE.ConeGeometry(0.036, 0.08, 24), y < 0.1 ? sable : verre, 0, y, 0); if (s < 0) c.rotation.x = Math.PI; g.add(c) }
      for (const y of [0.012, 0.192]) g.add(pose(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 28), mat('#4a2c17', 0.45), 0, y, 0))
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; g.add(pose(new THREE.CylinderGeometry(0.0045, 0.0045, 0.17, 8), LAITON, Math.cos(a) * 0.043, 0.102, Math.sin(a) * 0.043)) }
      break
    }
    case 7: { // une pendulette
      g.add(pose(boite(0.17, 0.02, 0.075, 0.006), mat('#4a2c17', 0.45), 0, 0.01, 0))
      const c = pose(new THREE.CylinderGeometry(0.078, 0.078, 0.05, 40), LAITON, 0, 0.096, 0), f = pose(new THREE.CylinderGeometry(0.067, 0.067, 0.052, 40), mat('#f4ecdc', 0.6), 0, 0.096, 0.0015)
      c.rotation.x = f.rotation.x = Math.PI / 2
      g.add(c, f)
      for (const [a, l] of [[0.9, 0.034], [-1.05, 0.05]]) { const q = pose(new THREE.BoxGeometry(0.005, l, 0.003), mat('#2b1a10'), Math.sin(a) * l / 2, 0.096 + Math.cos(a) * l / 2, 0.029); q.rotation.z = -a; g.add(q) }
      break
    }
    default: { // une coupe
      const pts = [[0.045, 0], [0.045, 0.014], [0.012, 0.024], [0.011, 0.07], [0.05, 0.1], [0.062, 0.18], [0.058, 0.18]].map(([x, y]) => new THREE.Vector2(x, y))
      g.add(pose(new THREE.LatheGeometry(pts, 28), LAITON))
      for (const s of [-1, 1]) { const a = pose(new THREE.TorusGeometry(0.03, 0.0055, 8, 20), LAITON, s * 0.068, 0.142, 0); g.add(a) }
    }
  }
  return g
}

/** Le feu : des flammes dessinées par la carte graphique, sur deux plans qui se croisent. */
export function feu(): { groupe: THREE.Group; temps: { value: number } } {
  const temps = { value: 0 }
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: temps },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float t;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float b(vec2 p){ return n(p)*.5 + n(p*2.1)*.3 + n(p*4.3)*.2; }
      void main(){
        vec2 p = v; float s = b(vec2(p.x*5., p.y*3.2 - t*1.9)); p.x += (s-.5)*.34*p.y;
        float forme = 1. - smoothstep(.05, .5, abs(p.x-.5) + p.y*.2);
        float f = forme * smoothstep(1.02, .12, p.y + (1.-s)*.5) * smoothstep(0., .07, p.y);
        vec3 c = mix(vec3(.9,.16,.02), vec3(1.,.58,.12), smoothstep(.12,.5,f)); c = mix(c, vec3(1.,.93,.66), smoothstep(.5,.95,f));
        gl_FragColor = vec4(c * f * 1.7, f);
      }`,
  })
  const groupe = new THREE.Group(), g = new THREE.PlaneGeometry(0.95, 0.86)
  for (const [z, r, e] of [[0, 0, 1], [0.05, 0.35, 0.82], [-0.04, -0.3, 0.9]]) { const o = new THREE.Mesh(g, m); o.position.set(0, 0.43 * e, z); o.rotation.y = r; o.scale.setScalar(e); groupe.add(o) }
  return { groupe, temps }
}
