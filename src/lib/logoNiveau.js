import { useEffect, useState } from 'react'

// Logos des niveaux pratiqués (carte joueur) : un fichier par catégorie + niveau dans
// src/assets/niveaux/, nommé par exemple u18-regional-2.png (voir LISEZ-MOI.md).
const LOGOS = import.meta.glob('../assets/niveaux/*.png', { eager: true, query: '?url', import: 'default' })
const PAR_NOM = Object.fromEntries(Object.entries(LOGOS).map(([chemin, url]) => [chemin.split('/').pop().replace(/\.png$/, ''), url]))

const slug = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// Adresse du logo pour ce joueur, ou null s'il n'existe pas (niveau ou catégorie non renseignés compris).
export function urlLogoNiveau(niveau, categorie) {
  const n = slug(niveau), c = slug(categorie)
  if (!n || !c) return null
  return PAR_NOM[`${c}-${n}`] || null
}

// Le logo d'origine est en couleurs sur fond blanc (ou transparent) : tout ce qui n'est pas blanc
// devient la couleur de la carte, le blanc devient transparent. Calculé une fois par logo et couleur,
// sur l'appareil, puis réutilisé par l'image exportée.
const cache = new Map()
function teinter(url, couleur) {
  const cle = `${url}|${couleur}`
  if (!cache.has(cle)) {
    cache.set(cle, new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        try {
          const taille = Math.min(600, Math.max(img.naturalWidth, img.naturalHeight))
          const echelle = taille / Math.max(img.naturalWidth, img.naturalHeight)
          const c = document.createElement('canvas')
          c.width = Math.round(img.naturalWidth * echelle); c.height = Math.round(img.naturalHeight * echelle)
          const ctx = c.getContext('2d')
          ctx.drawImage(img, 0, 0, c.width, c.height)
          const d = ctx.getImageData(0, 0, c.width, c.height)
          const p = d.data
          const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(couleur)
          const [r, g, b] = m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [90, 240, 176]
          for (let i = 0; i < p.length; i += 4) {
            const blancheur = Math.min(p[i], p[i + 1], p[i + 2])
            p[i + 3] = Math.round((p[i + 3] * (255 - blancheur)) / 255)
            p[i] = r; p[i + 1] = g; p[i + 2] = b
          }
          ctx.putImageData(d, 0, 0)
          resolve(c.toDataURL('image/png'))
        } catch { resolve(null) }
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
