/** Un chat qui dort sur l'étagère tant qu'elle est vide. */
export const Chat = () => (
  <svg className="chat" viewBox="0 0 260 110.5" role="img" aria-label="Un chat dort sur l'étagère vide">
    {/* queue */}
    <path d="M216 108c26 2 38-10 34-24-3-10-15-11-16-2-1 7 5 9 3 13-3 6-16 5-27 3z" fill="#d9803f" />
    {/* corps roulé en boule */}
    <path d="M42 110c-10-34 20-74 84-76 62-2 100 32 98 62-1 10-8 14-20 14z" fill="#f0a05a" />
    <path d="M42 110c-4-14-2-28 6-41 22 18 70 34 176 27-1 10-8 14-20 14z" fill="#dc8745" />
    {/* rayures */}
    <g stroke="#c96f31" strokeWidth="6" strokeLinecap="round" fill="none">
      <path d="M118 36c4 8 4 16 1 24M144 36c6 8 7 17 4 26M170 42c7 8 9 16 7 25" />
    </g>
    {/* tête posée sur les pattes */}
    <path d="M30 62l4-26 20 14zM86 48l18-16 4 26z" fill="#dc8745" />
    <path d="M36 56l2-12 9 7zM92 48l8-7 2 12z" fill="#f7c9a0" />
    <ellipse cx="68" cy="78" rx="43" ry="32" fill="#f0a05a" />
    <path d="M44 88c4 14 16 20 25 20s21-6 25-20c-8-6-16-4-25 2-9-6-17-8-25-2z" fill="#fbe3cb" />
    <g stroke="#7a3f19" strokeWidth="3.2" strokeLinecap="round" fill="none">
      <path d="M42 74c4 5 10 5 14 0M80 74c4 5 10 5 14 0" />
      <path d="M69 92c0 5-6 7-9 4M69 92c0 5 6 7 9 4" strokeWidth="2.4" />
    </g>
    <path d="M65 86h8l-4 5z" fill="#d9626b" />
    <g stroke="#c96f31" strokeWidth="4.5" strokeLinecap="round"><path d="M68 48v9M58 50l2 8M78 50l-2 8" /></g>
    {/* pattes */}
    <path d="M26 110c0-9 9-14 19-14s18 5 18 14zM84 110c0-9 8-13 18-13s18 4 18 13z" fill="#fbe3cb" />
  </svg>
)
