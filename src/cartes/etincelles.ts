/** Les étincelles et confettis de lumière, dessinés sur un seul canevas. Il s'arrête tout seul quand il n'y a plus rien à montrer. */
interface Grain { x: number; y: number; vx: number; vy: number; vie: number; duree: number; taille: number; couleur: string; forme: 0 | 1; angle: number; tour: number; poids: number }

export class Etincelles {
  private grains: Grain[] = []
  private boucle = 0
  private avant = 0
  private c: CanvasRenderingContext2D
  private el: HTMLCanvasElement
  constructor(el: HTMLCanvasElement) {
    this.el = el
    this.c = el.getContext('2d')!
    this.ajuster()
  }
  ajuster() {
    const k = Math.min(2, devicePixelRatio)
    this.el.width = innerWidth * k
    this.el.height = innerHeight * k
    this.c.setTransform(k, 0, 0, k, 0, 0)
  }
  /** `force` : la vitesse de départ ; `ouverture` : l'angle du jet, autour de `vers` */
  jeter(x: number, y: number, nombre: number, couleurs: string[], { force = 420, vers = -Math.PI / 2, ouverture = Math.PI * 2, duree = 1.1, taille = 3.4, poids = 300 } = {}) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (let i = 0; i < nombre && this.grains.length < 900; i++) {
      const a = vers + (Math.random() - 0.5) * ouverture, v = force * (0.25 + Math.random() * 0.9)
      this.grains.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: 0, duree: duree * (0.5 + Math.random() * 0.8), taille: taille * (0.4 + Math.random()),
        couleur: couleurs[Math.floor(Math.random() * couleurs.length)], forme: Math.random() < 0.72 ? 0 : 1, angle: Math.random() * 6, tour: (Math.random() - 0.5) * 9, poids,
      })
    }
    if (!this.boucle) { this.avant = performance.now(); this.boucle = requestAnimationFrame(this.dessiner) }
  }
  private dessiner = (t: number) => {
    const dt = Math.min(0.04, (t - this.avant) / 1000)
    this.avant = t
    const { c } = this
    c.clearRect(0, 0, innerWidth, innerHeight)
    c.globalCompositeOperation = 'lighter'
    this.grains = this.grains.filter((g) => (g.vie += dt) < g.duree)
    for (const g of this.grains) {
      const frein = Math.exp(-2.6 * dt)
      g.vx *= frein
      g.vy = g.vy * frein + g.poids * dt
      g.x += g.vx * dt
      g.y += g.vy * dt
      g.angle += g.tour * dt
      const reste = 1 - g.vie / g.duree
      c.globalAlpha = Math.min(1, reste * 1.7)
      c.fillStyle = g.couleur
      c.save()
      c.translate(g.x, g.y)
      c.rotate(g.angle)
      const r = g.taille * (0.4 + reste * 0.6)
      if (g.forme) {
        // une étoile à quatre branches
        c.beginPath()
        for (let i = 0; i < 8; i++) { const d = i % 2 ? r * 0.5 : r * 2.6; c.lineTo(Math.cos((i * Math.PI) / 4) * d, Math.sin((i * Math.PI) / 4) * d) }
        c.fill()
      } else { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill() }
      c.restore()
    }
    c.globalAlpha = 1
    this.boucle = this.grains.length ? requestAnimationFrame(this.dessiner) : 0
  }
  arreter() { cancelAnimationFrame(this.boucle); this.boucle = 0; this.grains = [] }
}
