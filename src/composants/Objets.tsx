/** Les objets déco posés sur les étagères quand il reste de la place. Tout est dessiné ici, en SVG. */
import type { ReactNode } from 'react'
import type { TypeOeuvre } from '../modele'

interface Objet { nom: string; l: number; h: number; /** accroché à la planche du dessus */ pendu?: boolean; dessin: ReactNode }

/** Une feuille : du pied vers la pointe, plus ou moins large. */
const feuille = (x: number, y: number, x2: number, y2: number, large: number) => {
  const dx = x2 - x, dy = y2 - y, d = Math.hypot(dx, dy), nx = (-dy / d) * large, ny = (dx / d) * large
  const mx = x + dx * 0.5, my = y + dy * 0.5
  return `M${x} ${y}Q${mx + nx} ${my + ny} ${x2} ${y2}Q${mx - nx} ${my - ny} ${x} ${y}`
}
const D = ({ id, de, a, x2 = 0, y2 = 1, milieu }: { id: string; de: string; a: string; x2?: number; y2?: number; milieu?: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}><stop offset="0" stopColor={de} />{milieu && <stop offset="0.45" stopColor={milieu} />}<stop offset="1" stopColor={a} /></linearGradient>
)
const R = ({ id, de, a, cx = 0.36, cy = 0.26, r = 0.8, milieu }: { id: string; de: string; a: string; cx?: number; cy?: number; r?: number; milieu?: string }) => (
  <radialGradient id={id} cx={cx} cy={cy} r={r}><stop offset="0" stopColor={de} />{milieu && <stop offset="0.5" stopColor={milieu} />}<stop offset="1" stopColor={a} /></radialGradient>
)

const COEUR = ['011000110', '111101111', '111111111', '111111111', '011111110', '001111100', '000111000', '000010000']
const VAISSEAU = ['0001000', '0011100', '0111110', '1101011', '1111111', '0101010']

export const OBJETS: Record<string, Objet> = {
  plante: {
    nom: 'Plante', l: 96, h: 158,
    dessin: (
      <>
        <defs><D id="o-f1" de="#7fae6a" a="#1f4a33" /><D id="o-f2" de="#5c9358" a="#17382a" /><D id="o-pot" de="#f4f1ec" a="#a59d92" milieu="#ddd6cc" x2={1} y2={0.35} /></defs>
        {([[48, 112, 14, 52, 11, 2], [48, 112, 83, 56, 11, 2], [44, 114, 26, 20, 12, 2], [52, 114, 73, 24, 12, 2], [48, 116, 38, 3, 12, 1], [50, 116, 60, 9, 12, 1], [47, 116, 47, 38, 13, 1]] as const).map(([a, b, c, d, e, f], i) => (
          <g key={i}><path d={feuille(a, b, c, d, e)} fill={`url(#o-f${f})`} stroke="#c9d48a" strokeOpacity="0.55" strokeWidth="1.1" /><path d={`M${a} ${b}L${c} ${d}`} stroke="#12301f" strokeOpacity="0.28" strokeWidth="0.8" /></g>
        ))}
        <ellipse cx="48" cy="111" rx="24" ry="4.5" fill="#3a2a1e" />
        <path d="M21 109h54l-5 43c-.5 4-3 6-7 6H33c-4 0-6.5-2-7-6z" fill="url(#o-pot)" />
        <path d="M20 107.5c0-1.4 1-2.5 2.5-2.5h51c1.5 0 2.5 1.1 2.5 2.5V113c0 1.4-1 2.5-2.5 2.5h-51c-1.5 0-2.5-1.1-2.5-2.5z" fill="url(#o-pot)" />
        <path d="M22 116h52l-.4 3H22.4z" fill="#000" opacity="0.13" />
      </>
    ),
  },
  cactus: {
    nom: 'Cactus', l: 78, h: 118,
    dessin: (
      <>
        <defs><D id="o-cac" de="#4f9a62" milieu="#3a7d4e" a="#1f4a30" x2={1} y2={0.1} /><D id="o-ter" de="#dd8a5c" milieu="#c26a40" a="#7f3d22" x2={1} y2={0.3} /></defs>
        <path d="M14 52c0-5 3-8 7-8s7 3 7 8v9c0 2 1 3 3 3h2v13h-6c-8 0-13-5-13-13z" fill="url(#o-cac)" />
        <path d="M65 40c0-4-3-7-6.5-7S52 36 52 40v11c0 2-1 3-3 3h-3v13h6c8 0 13-5 13-13z" fill="url(#o-cac)" />
        <rect x="26" y="8" width="27" height="86" rx="13.5" fill="url(#o-cac)" />
        <g stroke="#17402a" strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round"><path d="M33 16v70M39.5 12v74M46 16v70" /></g>
        <g stroke="#f2f0d8" strokeOpacity="0.75" strokeWidth="0.9" strokeLinecap="round"><path d="M32 24l-3-2M32 40l-3-2M32 56l-3-2M39.5 22l2-3M39.5 38l2-3M39.5 54l2-3M39.5 70l2-3M47 28l3-2M47 44l3-2M47 62l3-2M20 52l-3-1M59 41l3-1" /></g>
        <path d="M39.5 9c-5 1-9-1-10-5 4-2 7-1 8 1 0-3 1-5 2.5-5s2.5 2 2.5 5c1-2 4-3 8-1-1 4-6 6-11 5z" fill="#ef7fa6" /><circle cx="39.5" cy="6" r="2" fill="#ffe08a" />
        <path d="M17 88h45l-4 26c-.4 2.5-2 4-5 4H26c-3 0-4.6-1.5-5-4z" fill="url(#o-ter)" /><rect x="14" y="84" width="51" height="9" rx="2.5" fill="url(#o-ter)" /><path d="M17.2 93h44.6l-.4 3H17.6z" fill="#000" opacity="0.2" />
      </>
    ),
  },
  bonsai: {
    nom: 'Bonsaï', l: 138, h: 138,
    dessin: (
      <>
        <defs><D id="o-tronc" de="#a87850" a="#4a2e1c" x2={1} y2={0.4} /><R id="o-mousse" de="#8fc06a" milieu="#4d8a45" a="#1c4427" cx={0.42} cy={0.15} /><D id="o-bac" de="#4b86a3" milieu="#2c627f" a="#14313f" /></defs>
        <path d="M64 116c-3-16 4-24-2-36-5-10-17-10-24-20l5-3c8 7 17 8 23 15 2-10-1-18 4-28l6 2c-3 9 0 17 1 26 5-6 14-7 22-15l5 4c-7 9-19 11-24 20-5 11 2 22 1 35z" fill="url(#o-tronc)" />
        {([[34, 56, 28, 16], [104, 54, 29, 16], [70, 30, 36, 22], [50, 42, 22, 14], [92, 38, 22, 14]] as const).map(([x, y, a, b], i) => <g key={i}><ellipse cx={x} cy={y} rx={a} ry={b} fill="url(#o-mousse)" /><ellipse cx={x - a * 0.3} cy={y - b * 0.42} rx={a * 0.42} ry={b * 0.26} fill="#c6e39a" opacity="0.28" /></g>)}
        <ellipse cx="70" cy="117" rx="45" ry="6" fill="#5d7a3c" />
        <path d="M20 115h100l-6 17c-1 2.5-2.5 3.5-5 3.5H31c-2.5 0-4-1-5-3.5z" fill="url(#o-bac)" /><rect x="16" y="112" width="108" height="7" rx="2.5" fill="url(#o-bac)" /><path d="M32 135h12v3H32zM96 135h12v3H96z" fill="#0f2631" />
      </>
    ),
  },
  bobine: {
    nom: 'Bobine de film', l: 132, h: 118,
    dessin: (
      <>
        <defs><R id="o-metal" de="#f3f4f7" milieu="#a9adb6" a="#5d616b" cx={0.32} cy={0.2} r={0.95} /><D id="o-pel" de="#3b332f" a="#171311" /></defs>
        <path d="M64 114c22 2 34-9 66-5v8c-30-3-44 3-66 1z" fill="url(#o-pel)" /><path d="M70 115.5c20 1 34-6 58-4" stroke="#e9d9b8" strokeOpacity="0.5" strokeWidth="2" strokeDasharray="2.5 3.5" fill="none" />
        <circle cx="59" cy="59" r="55" fill="#1d1815" />
        <path fillRule="evenodd" d={`M59 2a57 57 0 1 0 .01 0z ${[0, 1, 2, 3, 4].map((i) => { const a = (i * 72 - 90) * Math.PI / 180, x = 59 + 32 * Math.cos(a), y = 59 + 32 * Math.sin(a); return `M${x + 13} ${y}a13 13 0 1 0 -26 0a13 13 0 1 0 26 0z` }).join(' ')}`} fill="url(#o-metal)" />
        <circle cx="59" cy="59" r="55" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="1.5" /><circle cx="59" cy="59" r="50.5" fill="none" stroke="#3c4049" strokeOpacity="0.5" strokeWidth="1" />
        <circle cx="59" cy="59" r="10" fill="#6d717b" /><circle cx="59" cy="59" r="6" fill="#1a1c20" /><path d="M57.5 50h3v5h-3z" fill="#1a1c20" />
      </>
    ),
  },
  clap: {
    nom: 'Clap de cinéma', l: 136, h: 112,
    dessin: (
      <>
        <defs><D id="o-ard" de="#3a3d44" a="#17181c" /><clipPath id="o-cl1"><rect x="6" y="30" width="122" height="15" rx="2" /></clipPath><clipPath id="o-cl2"><rect x="0" y="0" width="122" height="14" rx="2" /></clipPath></defs>
        <rect x="6" y="45" width="122" height="66" rx="4" fill="url(#o-ard)" />
        <g stroke="#e9e6df" strokeOpacity="0.6" strokeWidth="1"><path d="M12 64h110M12 83h110M48 64v19M86 64v19" /></g>
        <g fill="#f2efe8" fillOpacity="0.88" fontFamily="'Bebas Neue', sans-serif" fontSize="12"><text x="14" y="59">MA COLLEC'</text><text x="14" y="78">SCÈNE 1</text><text x="54" y="78">PRISE 2</text><text x="92" y="78">25 / 12</text><text x="14" y="100" fontSize="15">ACTION !</text></g>
        <g clipPath="url(#o-cl1)"><rect x="6" y="30" width="122" height="15" fill="#f4f1ea" />{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${4 + i * 27} 45l12-15h13l-12 15z`} fill="#1b1c20" />)}</g>
        <g transform="translate(6 28) rotate(-13)"><g clipPath="url(#o-cl2)"><rect width="122" height="14" fill="#fbf9f3" />{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${2 + i * 27} 0l12 14h13L${15 + i * 27} 0z`} fill="#1b1c20" />)}</g></g>
        <circle cx="12" cy="34" r="3" fill="#b9bcc4" />
      </>
    ),
  },
  photo: {
    nom: 'Appareil photo', l: 126, h: 92,
    dessin: (
      <>
        <defs><D id="o-arg" de="#f1f2f5" milieu="#c2c5cc" a="#84878f" /><D id="o-cuir" de="#5a4030" a="#2b1c14" /><R id="o-verre" de="#8fb8ff" milieu="#2d3f7c" a="#0a0d1c" cx={0.34} cy={0.28} /></defs>
        <path d="M46 12l5-9c1-2 2-2 4-2h18c2 0 3 0 4 2l5 9z" fill="url(#o-arg)" /><rect x="55" y="4" width="18" height="6" rx="1.5" fill="#23252b" />
        <rect x="14" y="8" width="17" height="6" rx="2" fill="url(#o-arg)" /><rect x="96" y="6" width="12" height="8" rx="2" fill="#c9403a" />
        <rect x="4" y="12" width="118" height="78" rx="9" fill="url(#o-arg)" /><rect x="4" y="30" width="118" height="44" fill="url(#o-cuir)" />
        <circle cx="64" cy="52" r="33" fill="url(#o-arg)" /><circle cx="64" cy="52" r="27.5" fill="#1c1d22" /><circle cx="64" cy="52" r="23" fill="none" stroke="#5a5d66" strokeWidth="1.5" /><circle cx="64" cy="52" r="17.5" fill="url(#o-verre)" /><ellipse cx="57" cy="45" rx="5" ry="3.5" fill="#fff" opacity="0.65" transform="rotate(-32 57 45)" />
        <rect x="100" y="18" width="14" height="8" rx="2" fill="#2a3355" /><circle cx="18" cy="22" r="3" fill="#ffd57a" />
      </>
    ),
  },
  tele: {
    nom: 'Vieille télé', l: 146, h: 138,
    dessin: (
      <>
        <defs><D id="o-coq" de="#ee9a5a" milieu="#d8763a" a="#8f431c" /><R id="o-ecran" de="#dff4ef" milieu="#6fa8a6" a="#1d3a44" cx={0.36} cy={0.24} r={0.95} /><D id="o-pied" de="#8a5a36" a="#43280f" /></defs>
        <g stroke="#b9bcc4" strokeWidth="2.2" strokeLinecap="round"><path d="M70 32L42 3M74 32L108 5" /></g><circle cx="42" cy="3" r="3" fill="#dfe1e6" /><circle cx="108" cy="5" r="3" fill="#dfe1e6" /><path d="M58 33c0-6 6-9 14-9s14 3 14 9z" fill="#3a2a20" />
        <path d="M28 120l-7 18h6l10-18zM118 120l7 18h-6l-10-18z" fill="url(#o-pied)" />
        <rect x="4" y="31" width="138" height="92" rx="15" fill="url(#o-coq)" /><rect x="4" y="31" width="138" height="92" rx="15" fill="none" stroke="#fff" strokeOpacity="0.28" />
        <rect x="14" y="41" width="92" height="72" rx="14" fill="#2b1a10" /><path d="M20 58c0-7 4-11 11-11.5 19-1.6 39-1.6 58 0 7 .5 11 4.5 11 11.5 1 12 1 26 0 38 0 7-4 11-11 11.5-19 1.6-39 1.6-58 0-7-.5-11-4.5-11-11.5-1-12-1-26 0-38z" fill="url(#o-ecran)" /><path d="M29 57c8-5 24-6 38-5-15 5-27 15-33 31-7-8-9-19-5-26z" fill="#fff" opacity="0.28" />
        <circle cx="124" cy="55" r="8.5" fill="#efe3cf" /><path d="M124 48v7" stroke="#6a4a30" strokeWidth="2.2" strokeLinecap="round" /><circle cx="124" cy="77" r="6" fill="#efe3cf" /><g stroke="#6b2f12" strokeWidth="2" strokeLinecap="round" opacity="0.75"><path d="M117 93h14M117 99h14M117 105h14M117 111h14" /></g>
      </>
    ),
  },
  arcade: {
    nom: 'Borne d’arcade', l: 98, h: 186,
    dessin: (
      <>
        <defs><D id="o-cais" de="#3d3f63" a="#15162a" /><D id="o-bandeau" de="#ff6ad5" a="#7a5cff" x2={1} y2={0} /><R id="o-ec" de="#203a7a" a="#070a18" cx={0.5} cy={0.4} /><D id="o-pup" de="#50537f" a="#22243f" /></defs>
        <path d="M10 6c0-3 2-5 5-5h68c3 0 5 2 5 5v176c0 2-1 3-3 3H13c-2 0-3-1-3-3z" fill="url(#o-cais)" />
        <path d="M4 10c0-5 3-9 8-9v184H7c-2 0-3-1-3-3zM94 10c0-5-3-9-8-9v184h5c2 0 3-1 3-3z" fill="#d1396f" />
        <rect x="14" y="8" width="70" height="22" rx="3" fill="url(#o-bandeau)" style={{ filter: 'drop-shadow(0 0 6px rgb(200 90 255 / 0.75))' }} /><text x="49" y="25" textAnchor="middle" fontFamily="'Bebas Neue', sans-serif" fontSize="18" letterSpacing="2.5" fill="#fff">ARCADE</text>
        <path d="M16 36h66l-3 54H19z" fill="#0b0c18" /><path d="M21 40h56l-2.5 46h-51z" fill="url(#o-ec)" />
        {VAISSEAU.flatMap((l, y) => [...l].map((c, x) => c === '1' && <rect key={`${x}-${y}`} x={38.5 + x * 3} y={64 + y * 3} width="3.05" height="3.05" fill="#7ef0c8" />))}
        <g fill="#fff"><rect x="28" y="47" width="1.6" height="1.6" /><rect x="67" y="51" width="1.6" height="1.6" /><rect x="58" y="44" width="1.6" height="1.6" /><rect x="33" y="60" width="1.6" height="1.6" /><rect x="68" y="66" width="1.6" height="1.6" /></g><rect x="48" y="52" width="2" height="7" fill="#ffd34d" />
        <path d="M14 92h70l6 20H8z" fill="url(#o-pup)" /><path d="M31 104V95" stroke="#c5c8d4" strokeWidth="3" strokeLinecap="round" /><circle cx="31" cy="93" r="5.5" fill="#ff4b57" /><circle cx="29.5" cy="91.3" r="1.7" fill="#fff" opacity="0.7" />
        <g><ellipse cx="55" cy="102" rx="4.5" ry="3.2" fill="#ffd34d" /><ellipse cx="66" cy="99" rx="4.5" ry="3.2" fill="#4dc3ff" /><ellipse cx="76" cy="102" rx="4.5" ry="3.2" fill="#6fe08a" /></g>
        <rect x="33" y="126" width="32" height="36" rx="3" fill="#0f1020" stroke="#565a86" /><rect x="39" y="134" width="8" height="12" rx="1.5" fill="#ffb347" /><rect x="51" y="134" width="8" height="12" rx="1.5" fill="#ffb347" /><path d="M43 137v5M55 137v5" stroke="#4a2a00" strokeWidth="1.4" />
      </>
    ),
  },
  coeur: {
    nom: 'Lampe cœur', l: 104, h: 112,
    dessin: (
      <>
        <defs><D id="o-coeur" de="#ff7a86" a="#e01e3c" /></defs>
        <g style={{ filter: 'drop-shadow(0 0 14px rgb(255 50 80 / 0.8))' }}>{COEUR.flatMap((l, y) => [...l].map((c, x) => c === '1' && <rect key={`${x}-${y}`} x={7 + x * 10} y={4 + y * 10.5} width="10.2" height="10.7" fill={(x === 2 && y === 1) || (x === 1 && y === 2) ? '#ffe3e6' : y > 4 || x > 6 ? '#e4274a' : '#ff4d63'} />))}</g>
        <rect x="44" y="86" width="16" height="16" fill="#23242a" /><rect x="26" y="101" width="52" height="11" rx="3" fill="#2d2f37" /><rect x="26" y="101" width="52" height="1.5" rx="0.7" fill="#fff" opacity="0.25" />
      </>
    ),
  },
  daruma: {
    nom: 'Daruma', l: 100, h: 106,
    dessin: (
      <>
        <defs><R id="o-dar" de="#ff6a55" milieu="#d42a26" a="#7c1014" cx={0.34} cy={0.18} r={0.95} /></defs>
        <path d="M50 2c30 0 47 23 47 54 0 34-17 50-47 50S3 90 3 56C3 25 20 2 50 2z" fill="url(#o-dar)" />
        <path d="M50 24c19 0 30 8 30 24 0 17-12 24-30 24s-30-7-30-24c0-16 11-24 30-24z" fill="#fdf0dc" /><path d="M50 24c19 0 30 8 30 24 0 2 0 4-.5 5.5C77 41 66 33 50 33s-27 8-29.5 20.5C20 52 20 50 20 48c0-16 11-24 30-24z" fill="#000" opacity="0.08" />
        <g fill="none" stroke="#1a1310" strokeLinecap="round"><path d="M25 41c4-7 13-8 18-3M75 41c-4-7-13-8-18-3" strokeWidth="4.6" /><path d="M30 65c6-4 12-4 17-1M70 65c-6-4-12-4-17-1" strokeWidth="3" /><path d="M47 57c2 2 4 2 6 0" strokeWidth="1.8" /></g>
        <circle cx="35" cy="50" r="6.8" fill="#fff" stroke="#1a1310" strokeWidth="1.3" /><circle cx="35" cy="50" r="3.9" fill="#1a1310" /><circle cx="33.6" cy="48.6" r="1.2" fill="#fff" /><circle cx="65" cy="50" r="6.8" fill="#fff" stroke="#1a1310" strokeWidth="1.3" />
        <path d="M46 66.5c3 1.5 5 1.5 8 0" stroke="#c23a32" strokeWidth="2" strokeLinecap="round" fill="none" />
        <g fill="none" stroke="#f2c14e" strokeWidth="3.2" strokeLinecap="round"><path d="M22 80c-5 4-5 11 1 15M29 78c-4 5-3 12 3 17M78 80c5 4 5 11-1 15M71 78c4 5 3 12-3 17M50 79v14M44 85h12" /></g>
        <path d="M22 18c8-8 20-11 32-9-14 2-25 8-32 18-3 3-5-4 0-9z" fill="#fff" opacity="0.35" />
      </>
    ),
  },
  lampion: {
    nom: 'Lampion', l: 92, h: 150, pendu: true,
    dessin: (
      <>
        <defs><R id="o-lamp" de="#fff0c2" milieu="#ff9a4a" a="#c93a1e" cx={0.5} cy={0.52} r={0.62} /></defs>
        <path d="M46 0v20" stroke="#2a1c14" strokeWidth="1.8" />
        <g style={{ filter: 'drop-shadow(0 0 20px rgb(255 140 60 / 0.75))' }}><path d="M46 24c26 0 42 17 42 41s-16 41-42 41S4 89 4 65s16-41 42-41z" fill="url(#o-lamp)" /></g>
        <g fill="none" stroke="#8f2a12" strokeOpacity="0.35" strokeWidth="1"><path d="M22 32c14 4 34 4 48 0M11 42c20 5 50 5 70 0M6 53c24 5 56 5 80 0M4 65c26 5 58 5 84 0M6 77c24 5 56 5 80 0M11 88c20 5 50 5 70 0M22 98c14 4 34 4 48 0" /></g>
        <rect x="29" y="18" width="34" height="8" rx="2" fill="#241812" /><rect x="29" y="104" width="34" height="8" rx="2" fill="#241812" />
        <path d="M46 112v8" stroke="#d9a53a" strokeWidth="2" /><path d="M41 120h10l2 26H39z" fill="#d23a26" /><path d="M43 122v23M46 122v23M49 122v23" stroke="#8d1d10" strokeWidth="0.9" />
      </>
    ),
  },
}

/** Les objets qui vont avec chaque bibliothèque, dans l'ordre des étagères. */
const PAR_TYPE: Record<TypeOeuvre, string[]> = {
  film: ['bobine', 'photo', 'plante', 'clap'],
  serie: ['tele', 'cactus', 'plante', 'coeur'],
  jeu: ['coeur', 'plante', 'arcade', 'cactus'],
  manga: ['daruma', 'bonsai', 'lampion', 'plante'],
  anime: ['lampion', 'bonsai', 'daruma', 'cactus'],
}
export const objetParDefaut = (type: TypeOeuvre, i: number) => PAR_TYPE[type][i % PAR_TYPE[type].length]

export function DessinObjet({ cle, echelle }: { cle: string; echelle: number }) {
  const o = OBJETS[cle]
  return <svg viewBox={`0 0 ${o.l} ${o.h}`} width={o.l * echelle} height={o.h * echelle} aria-hidden="true">{o.dessin}</svg>
}
