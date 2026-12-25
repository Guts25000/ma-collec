/** Un booster dans son emballage brillant. Dessiné en CSS : il se penche, brille, et se déchire pour de vrai. */
import type { CSSProperties } from 'react'

/** les emballages : [haut, bas, éclat] */
const ROBES = [
  ['#5b2be0', '#12083f', '#ff8ae2'], ['#0f7fd6', '#04163f', '#7df9ff'], ['#d4372f', '#36060f', '#ffc46b'], ['#0c9a72', '#03251f', '#d4ff7a'], ['#c0338f', '#2c0836', '#ffd1f1'],
]
const DORE = ['#f3c14b', '#6b3d06', '#fff6cf']
export const robeDe = (n: number, dore?: boolean) => { const [a, b, c] = dore ? DORE : ROBES[((n % ROBES.length) + ROBES.length) % ROBES.length]; return { '--p1': a, '--p2': b, '--p3': c } as CSSProperties }

/** des tranches de livres qui se dressent dans la lumière : [x, largeur, hauteur] */
const LIVRES = [[8, 13, 46], [22, 9, 60], [32, 15, 74], [48, 10, 88], [59, 14, 98], [74, 9, 84], [84, 14, 70], [99, 10, 56], [110, 12, 42]]

export function Paquet({ n = 0, dore }: { n?: number; dore?: boolean }) {
  return (
    <span className={`paquet-booster ${dore ? 'dore' : ''}`} style={robeDe(n, dore)}>
      <span className="paquet-art">
        <svg viewBox="0 0 130 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <g opacity=".5">{Array.from({ length: 13 }, (_, i) => <path key={i} d="M65 150 59-60h12z" fill="var(--p3)" opacity={i % 2 ? 0.2 : 0.42} transform={`rotate(${(i - 6) * 13} 65 150)`} />)}</g>
          {LIVRES.map(([x, l, h], i) => (
            <g key={x} transform={`translate(${x} ${162 - h})`}>
              <rect width={l} height={h} rx="1.500" fill={`color-mix(in oklab, var(--p1) ${35 + ((i * 29) % 50)}%, ${i % 3 ? '#0a0a18' : 'var(--p3)'})`} />
              <rect width="1.600" height={h} x="1" fill="#fff" opacity=".38" /><rect width={l} height="1.600" y="9" fill="var(--p3)" opacity=".85" /><rect width={l} height="1.600" y={h - 14} fill="var(--p3)" opacity=".85" />
            </g>
          ))}
          <rect x="-10" y="162" width="150" height="40" fill="#07070f" opacity=".62" /><rect x="-10" y="162" width="150" height="1.500" fill="var(--p3)" opacity=".8" />
        </svg>
      </span>
      <span className="paquet-nom"><b>Ma Collec'</b><i>{dore ? 'Booster doré' : 'Booster'}</i></span>
      <span className="paquet-pied">6 cartes</span>
      <span className="paquet-plis" />
      <span className="paquet-brille" />
    </span>
  )
}
