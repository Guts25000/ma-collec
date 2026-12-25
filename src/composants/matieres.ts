/** Les matières et les lumières des meubles. Les textures sont dans public/bois/. */
export const MATIERES: Record<string, { nom: string }> = {
  noyer: { nom: 'Noyer' },
  merisier: { nom: 'Merisier' },
  chene: { nom: 'Chêne' },
  frene: { nom: 'Frêne blanchi' },
  ebene: { nom: 'Ébène' },
}

/** rouge vert bleu, de 0 à 255 */
export const LUMIERES: Record<string, { nom: string; couleur: string }> = {
  chaude: { nom: 'Chaude', couleur: '255 212 156' },
  blanche: { nom: 'Blanche', couleur: '255 250 243' },
  bleue: { nom: 'Bleue', couleur: '104 164 255' },
  violette: { nom: 'Violette', couleur: '186 128 255' },
  rose: { nom: 'Rose', couleur: '255 128 184' },
  rouge: { nom: 'Rouge', couleur: '255 106 90' },
  verte: { nom: 'Verte', couleur: '108 238 170' },
  eteinte: { nom: 'Éteinte', couleur: '120 120 130' },
}
