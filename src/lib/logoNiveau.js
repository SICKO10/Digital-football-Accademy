import { useEffect, useState } from 'react'

// Logos des niveaux pratiqués (carte joueur) : un fichier par catégorie + niveau dans
// src/assets/niveaux/, nommé par exemple u15-regional-2.png, ou seniors-regional-2.png pour les seniors et vétérans (voir LISEZ-MOI.md).
const LOGOS = import.meta.glob('../assets/niveaux/*.png', { eager: true, query: '?url', import: 'default' })
const PAR_NOM = Object.fromEntries(Object.entries(LOGOS).map(([chemin, url]) => [chemin.split('/').pop().replace(/\.png$/, ''), url]))

const slug = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// Adresse du logo pour ce joueur, ou null s'il n'existe pas (niveau ou catégorie non renseignés compris).
export function urlLogoNiveau(niveau, categorie) {
  const n = slug(niveau), c = slug(categorie)
  if (!n || !c) return null
  // 1) logo propre à la catégorie (u18-regional-2), 2) logo commun à toutes les catégories jeunes
  // (jeunes-regional-2) ou à tous les seniors et vétérans (seniors-regional-2)
  const groupe = /^u\d+$/.test(c) ? 'jeunes' : 'seniors'
  return PAR_NOM[`${c}-${n}`] || PAR_NOM[`${groupe}-${n}`] || null
}

// Les badges sont dessinés en vert fluo, blanc et noir. On garde le blanc et le noir, et on fait
// passer le vert à la teinte de la carte (vert menthe, or...) : même couleur que le reste de la carte.
// Calculé une fois par badge et par couleur, sur l'appareil, puis réutilisé par l'image exportée.
const VERT_SOURCE = { s: 0.85, v: 1 } // saturation et luminosité du vert fluo d'origine

function rgbVersHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  let h = 0
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, max ? d / max : 0, max]
}
function hsvVersRgb(h, s, v) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255]
}

const cache = new Map()
function teinter(url, couleur) {
  const cle = `${url}|${couleur}`
  if (!cache.has(cle)) {
    cache.set(cle, new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        try {
          const c = document.createElement('canvas')
          c.width = img.naturalWidth; c.height = img.naturalHeight
          const ctx = c.getContext('2d')
          ctx.drawImage(img, 0, 0)
          const d = ctx.getImageData(0, 0, c.width, c.height)
          const p = d.data
          const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(couleur || '')
          const [ht, st, vt] = rgbVersHsv(...(m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [90, 240, 176]))
          const rs = st / VERT_SOURCE.s, rv = Math.min(1, vt / VERT_SOURCE.v)
          for (let i = 0; i < p.length; i += 4) {
            const [, s, v] = rgbVersHsv(p[i], p[i + 1], p[i + 2])
            // poids 0 pour le blanc, le noir et le gris, 1 pour le vert bien saturé
            const w = Math.min(1, Math.max(0, (s - 0.2) / 0.3)) * Math.min(1, v * 4)
            if (!w) continue
            const [r, g, b] = hsvVersRgb(ht, Math.min(1, s * rs), v * rv)
            p[i] = p[i] + (r - p[i]) * w; p[i + 1] = p[i + 1] + (g - p[i + 1]) * w; p[i + 2] = p[i + 2] + (b - p[i + 2]) * w
          }
          ctx.putImageData(d, 0, 0)
          resolve(c.toDataURL('image/png'))
        } catch { resolve(url) }
      }
      img.onerror = () => resolve(null)
      img.src = url
    }))
  }
  return cache.get(cle)
}

// Renvoie null tant que le logo n'est pas prêt (ou s'il n'existe pas) : la carte garde alors le petit terrain.
export function useLogoNiveau(niveau, categorie, couleur) {
  const url = urlLogoNiveau(niveau, categorie)
  const [pret, setPret] = useState({ cle: '', src: null })
  const cle = `${url}|${couleur}`
  useEffect(() => {
    if (!url) return
    let annule = false
    teinter(url, couleur).then(src => { if (!annule) setPret({ cle, src }) })
    return () => { annule = true }
  }, [url, couleur, cle])
  return url && pret.cle === cle ? pret.src : null
}
