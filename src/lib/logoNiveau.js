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

// Les logos sont des badges en couleurs (noir, blanc, vert) : ils s'affichent tels quels, sans
// recoloration. On les convertit une fois en image intégrée, pour que l'image exportée de la carte
// les contienne à coup sûr.
const cache = new Map()
function charger(url) {
  if (!cache.has(url)) {
    cache.set(url, new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        try {
          const c = document.createElement('canvas')
          c.width = img.naturalWidth; c.height = img.naturalHeight
          c.getContext('2d').drawImage(img, 0, 0)
          resolve(c.toDataURL('image/png'))
        } catch { resolve(url) }
      }
      img.onerror = () => resolve(null)
      img.src = url
    }))
  }
  return cache.get(url)
}

// Renvoie null tant que le logo n'est pas prêt (ou s'il n'existe pas) : la carte garde alors le petit terrain.
export function useLogoNiveau(niveau, categorie) {
  const url = urlLogoNiveau(niveau, categorie)
  const [pret, setPret] = useState({ url: '', src: null })
  useEffect(() => {
    if (!url) return
    let annule = false
    charger(url).then(src => { if (!annule) setPret({ url, src }) })
    return () => { annule = true }
  }, [url])
  return url && pret.url === url ? pret.src : null
}
