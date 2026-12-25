/**
 * Les barres et les boutons « de verre » floutent ce qu'il y a derrière. Un PC Windows qui dessine sans sa carte
 * graphique ne sait pas le faire : on verrait les textes au travers. On rend alors les vitres presque opaques.
 */
export function verifierLesVitres() {
  if (!/Windows/.test(navigator.userAgent)) return
  const gl = document.createElement('canvas').getContext('webgl')
  const infos = gl?.getExtension('WEBGL_debug_renderer_info')
  const carte = gl && infos ? String(gl.getParameter(infos.UNMASKED_RENDERER_WEBGL)) : ''
  if (!gl || /swiftshader|basic render/i.test(carte)) document.documentElement.dataset.sansFlou = ''
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
}
