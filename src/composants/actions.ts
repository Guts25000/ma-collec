/** Petites actions qui dépendent de l'appareil : ouvrir un lien, copier, enregistrer un fichier. */
import { dansTauri } from '../catalogues/http'

export async function ouvrirLien(url: string) {
  if (!/^https:\/\//i.test(url)) return
  if (dansTauri) {
    const { openUrl } = await import('@tauri-apps/plugin-opener')
    await openUrl(url)
  } else window.open(url, '_blank', 'noopener')
}

export async function copier(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte)
    return true
  } catch {
    // ancienne méthode, pour les appareils qui refusent la première
    const zone = Object.assign(document.createElement('textarea'), { value: texte })
    zone.style.cssText = 'position:fixed;opacity:0'
    document.body.append(zone)
    zone.select()
    const ok = document.execCommand('copy')
    zone.remove()
    return ok
  }
}

/** Renvoie faux si tu as annulé. */
export async function enregistrerFichier(nom: string, contenu: string): Promise<boolean> {
  if (dansTauri) {
    const [{ save }, { writeTextFile }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs')])
    const chemin = await save({ defaultPath: nom, filters: [{ name: 'Sauvegarde', extensions: ['json'] }] })
    if (!chemin) return false
    await writeTextFile(chemin, contenu)
    return true
  }
  // sur iPhone : la feuille de partage (« Enregistrer dans Fichiers », AirDrop, mail…)
  const fichier = new File([contenu], nom, { type: 'application/json' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier] })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
    }
  }
  const lien = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(fichier),
    download: nom,
  })
  lien.click()
  URL.revokeObjectURL(lien.href)
  return true
}

// ——— les images à partager ———

/** Sur téléphone, la feuille de partage ouvre Instagram, Messages… Sur PC, enregistrer ou copier est plus direct. */
export const peutPartager = (f: File) => !dansTauri && matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [f] })
export const partagerImage = (f: File) => navigator.share({ files: [f] }).catch(() => {})

/** Renvoie faux si tu as annulé. */
export async function enregistrerImage(f: File): Promise<boolean> {
  if (dansTauri) {
    const [{ save }, { writeFile }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs')])
    const chemin = await save({ defaultPath: f.name, filters: [{ name: 'Image', extensions: ['png'] }] })
    if (!chemin) return false
    await writeFile(chemin, new Uint8Array(await f.arrayBuffer()))
    return true
  }
  const lien = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name })
  lien.click()
  setTimeout(() => URL.revokeObjectURL(lien.href), 10_000)
  return true
}
export async function copierImage(image: Blob): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })])
    return true
  } catch { return false }
}

/** Une image choisie sur l'appareil → petite affiche encodée en texte, pour être rangée dans la base. */
export async function imageVersAffiche(fichier: Blob, largeur = 600): Promise<string> {
  const bitmap = await createImageBitmap(fichier)
  const echelle = Math.min(1, largeur / bitmap.width, (largeur * 1.5) / bitmap.height)
  const toile = document.createElement('canvas')
  toile.width = Math.round(bitmap.width * echelle)
  toile.height = Math.round(bitmap.height * echelle)
  toile.getContext('2d')!.drawImage(bitmap, 0, 0, toile.width, toile.height)
  bitmap.close()
  return toile.toDataURL('image/jpeg', 0.82)
}
