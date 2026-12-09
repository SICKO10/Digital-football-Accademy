import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Stage, Layer, Image as KonvaImage, Circle, Ellipse, Rect, RegularPolygon, Arrow, Line, Text, Group, Transformer } from 'react-konva'
import GIF from 'gif.js'
import { supabase } from '../supabase'
import { t } from '../lib/translations'
import { useColors } from '../lib/theme'
import BoutonTutoriel from './tutoriels/BoutonTutoriel'
import { tutorielDejaVu, marquerTutorielVu, useTutorielsVus } from '../lib/tutoriels'

const sv = (d, taille = 15) => <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
const IcoAnnuler = () => sv(<><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 00-4-4H4"/></>)
const IcoRetablir = () => sv(<><polyline points="15 14 20 9 15 4"/><path d="M4 20v-7a4 4 0 014-4h12"/></>)
const IcoCorbeille = () => sv(<><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/></>)
const IcoGomme = () => sv(<><path d="M20 20H9L4 15a2 2 0 010-2.8l9.2-9.2a2 2 0 012.8 0l4.2 4.2a2 2 0 010 2.8L12 18"/><line x1="7" y1="10" x2="14" y2="17"/></>)
const IcoTelecharger = () => sv(<><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></>)
const IcoCopier = () => sv(<><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></>)
const IcoLecture = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
const IcoStopCarre = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>
const IcoPremier = () => sv(<><polyline points="18 18 12 12 18 6"/><line x1="7" y1="6" x2="7" y2="18"/></>)
const IcoPrec = () => sv(<polyline points="15 18 9 12 15 6"/>)
const IcoSuiv = () => sv(<polyline points="9 18 15 12 9 6"/>)
const IcoDernier = () => sv(<><polyline points="6 18 12 12 6 6"/><line x1="17" y1="6" x2="17" y2="18"/></>)
const IcoFleche = () => sv(<><line x1="5" y1="19" x2="19" y2="5"/><polyline points="9 5 19 5 19 15"/></>)
const IcoFilm = () => sv(<><rect x="2" y="3" width="20" height="18" rx="2"/><line x1="7" y1="3" x2="7" y2="21"/><line x1="17" y1="3" x2="17" y2="21"/><line x1="2" y1="12" x2="22" y2="12"/></>)
const IcoDisquette = () => sv(<><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></>)
const IcoLien = () => sv(<><path d="M10 13a5 5 0 007.07 0l3-3a5 5 0 00-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 00-7.07 0l-3 3a5 5 0 007.07 7.07l1.5-1.5"/></>, 13)
// 3 ronds reliés par des traits — même icône que le partage (réseau), reprise
// ici pour « Relier des joueurs » car elle représente mieux la fonction que
// le maillon de chaîne d'IcoLien (demande explicite : capture d'écran fournie).
const IcoRelierJoueurs = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <circle cx="18" cy="5" r="3" fill="currentColor"/>
    <circle cx="6" cy="12" r="3" fill="currentColor"/>
    <circle cx="18" cy="19" r="3" fill="currentColor"/>
    <line x1="8.59" y1="10.49" x2="15.42" y2="6.51"/>
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
  </svg>
)
const IcoJoueurs = () => sv(<><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/></>, 13)
const IcoSchema = () => sv(<><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="3" x2="12" y2="21"/><circle cx="12" cy="12" r="3"/></>, 18)
const IcoCrayon = () => sv(<><path d="M17 3a2.85 2.83 0 114 4L7.5 20.5 2 22l1.5-5.5z"/></>, 13)

const COULEURS = [
  { val: '#4ade80', label: 'Vert' },
  { val: '#ffffff', label: 'Blanc' },
  { val: '#fbbf24', label: 'Jaune' },
  { val: '#ef4444', label: 'Rouge' },
  { val: '#111111', label: 'Noir' },
]

// Rayon approximatif d'un joueur/objet en unités Stage — marge pour que le
// centre d'un élement glissé ne sorte jamais visuellement du terrain.
const ELEMENT_DRAG_MARGIN = 18

// Jusqu'à 4 équipes sur le plateau (utile pour les exercices à plusieurs
// groupes, pas seulement une opposition A vs B) — couleur/label lookupés
// partout au lieu d'un ternaire binaire A/B codé en dur.
export const EQUIPES_CONFIG = {
  A: { label: 'tac_equipe_a', color: '#4ade80', emoji: '🟢' },
  B: { label: 'tac_equipe_b', color: '#f97316', emoji: '🟠' },
  C: { label: 'tac_equipe_c', color: '#60a5fa', emoji: '🔵' },
  D: { label: 'tac_equipe_d', color: '#f43f5e', emoji: '🔴' },
}

// Palette proposée dans le picker de couleur d'équipe (clic droit sur un bouton équipe).
const PALETTE_COULEURS_EQUIPE = [
  '#4ade80', '#22c55e', '#f97316', '#ef4444', '#60a5fa', '#3b82f6',
  '#f43f5e', '#a78bfa', '#fbbf24', '#f59e0b', '#34d399', '#ffffff',
  '#e879f9', '#06b6d4', '#84cc16', '#fb923c',
]

const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

// Clone un élément avec un nouvel id, décalé de (dx,dy) — utilisé par
// dupliquer (Cmd/Ctrl+D) et coller (Cmd/Ctrl+V). fleche/ligne n'ont pas de
// x/y au premier niveau (juste points), contrairement à tous les autres
// types : décaler points au lieu de x/y sinon le clone se superposerait
// exactement à l'original sans aucun décalage visible.
const cloneAvecDecalage = (el, dx, dy) => {
  const id = uid()
  if (el.type === 'fleche' || el.type === 'ligne') {
    return { ...el, id, points: el.points.map((p, i) => p + (i % 2 === 0 ? dx : dy)) }
  }
  return { ...el, id, x: (el.x || 0) + dx, y: (el.y || 0) + dy }
}

const lerp = (a, b, t) => a + (b - a) * t
const easeInOut = (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t

// Numéros = postes, pour toutes les formations : 1 gardien, 2 latéral/piston
// droit, 3 latéral/piston gauche, 4 et 5 défenseurs centraux, 6 / 8 / 10
// milieux axiaux, 7 joueur de couloir droit, 11 joueur de couloir gauche,
// 9 attaquant (le 11 joue aussi devant dans les systèmes à deux attaquants).
// Équipe qui attaque vers la droite de l'écran : sa droite est en bas (y grand),
// sa gauche en haut (y petit). Chaque ligne = [numéro, x, y] en fraction du terrain.
const dispo = (...lignes) => [{ num: 1, x: 0.05, y: 0.5 }, ...lignes.map(([num, x, y]) => ({ num, x, y }))]

const D4 = [[3, 0.20, 0.15], [5, 0.20, 0.38], [4, 0.20, 0.62], [2, 0.20, 0.85]]
const D3 = [[5, 0.20, 0.25], [6, 0.20, 0.50], [4, 0.20, 0.75]]
const D5 = [[3, 0.20, 0.10], [5, 0.20, 0.30], [6, 0.20, 0.50], [4, 0.20, 0.70], [2, 0.20, 0.90]]

export const DISPOSITIFS = {
  '4-3-3': dispo(...D4, [6, 0.38, 0.50], [10, 0.46, 0.32], [8, 0.46, 0.68], [11, 0.65, 0.20], [9, 0.65, 0.50], [7, 0.65, 0.80]),
  '4-4-2': dispo(...D4, [11, 0.42, 0.15], [6, 0.42, 0.38], [8, 0.42, 0.62], [7, 0.42, 0.85], [10, 0.65, 0.35], [9, 0.65, 0.65]),
  '4-4-2-plat': dispo(...D4, [11, 0.40, 0.15], [6, 0.40, 0.38], [8, 0.40, 0.62], [7, 0.40, 0.85], [10, 0.65, 0.38], [9, 0.65, 0.62]),
  '4-2-3-1': dispo(...D4, [6, 0.38, 0.35], [8, 0.38, 0.65], [11, 0.55, 0.15], [10, 0.55, 0.50], [7, 0.55, 0.85], [9, 0.70, 0.50]),
  '4-5-1': dispo(...D4, [11, 0.40, 0.10], [10, 0.40, 0.30], [6, 0.40, 0.50], [8, 0.40, 0.70], [7, 0.40, 0.90], [9, 0.65, 0.50]),
  '4-1-4-1': dispo(...D4, [6, 0.35, 0.50], [11, 0.50, 0.15], [10, 0.50, 0.38], [8, 0.50, 0.62], [7, 0.50, 0.85], [9, 0.68, 0.50]),
  '4-3-2-1': dispo(...D4, [8, 0.38, 0.20], [6, 0.38, 0.50], [10, 0.38, 0.80], [11, 0.55, 0.35], [7, 0.55, 0.65], [9, 0.70, 0.50]),
  '3-5-2': dispo(...D3, [3, 0.40, 0.10], [8, 0.40, 0.30], [10, 0.40, 0.50], [7, 0.40, 0.70], [2, 0.40, 0.90], [11, 0.65, 0.35], [9, 0.65, 0.65]),
  '3-4-3': dispo(...D3, [3, 0.40, 0.15], [8, 0.40, 0.38], [10, 0.40, 0.62], [2, 0.40, 0.85], [11, 0.65, 0.20], [9, 0.65, 0.50], [7, 0.65, 0.80]),
  '3-4-1-2': dispo(...D3, [3, 0.42, 0.15], [8, 0.42, 0.38], [7, 0.42, 0.62], [2, 0.42, 0.85], [10, 0.55, 0.50], [11, 0.68, 0.35], [9, 0.68, 0.65]),
  '5-3-2': dispo(...D5, [8, 0.42, 0.25], [10, 0.42, 0.50], [7, 0.42, 0.75], [11, 0.65, 0.35], [9, 0.65, 0.65]),
  '5-4-1': dispo(...D5, [11, 0.45, 0.15], [8, 0.45, 0.38], [10, 0.45, 0.62], [7, 0.45, 0.85], [9, 0.68, 0.50]),
}

export const DISPOSITIFS_FOOT8 = {
  '3-3-1': dispo([3, 0.22, 0.20], [4, 0.22, 0.50], [2, 0.22, 0.80], [8, 0.45, 0.25], [6, 0.45, 0.50], [10, 0.45, 0.75], [9, 0.68, 0.50]),
  '3-2-2': dispo([3, 0.22, 0.20], [4, 0.22, 0.50], [2, 0.22, 0.80], [6, 0.45, 0.35], [8, 0.45, 0.65], [11, 0.68, 0.30], [9, 0.68, 0.70]),
  '2-3-2': dispo([5, 0.22, 0.35], [4, 0.22, 0.65], [8, 0.45, 0.25], [6, 0.45, 0.50], [10, 0.45, 0.75], [11, 0.68, 0.30], [9, 0.68, 0.70]),
  '2-4-1': dispo([5, 0.22, 0.35], [4, 0.22, 0.65], [3, 0.45, 0.15], [8, 0.45, 0.38], [10, 0.45, 0.62], [2, 0.45, 0.85], [9, 0.68, 0.50]),
  '4-2-1': dispo([3, 0.22, 0.15], [5, 0.22, 0.38], [4, 0.22, 0.62], [2, 0.22, 0.85], [6, 0.45, 0.35], [8, 0.45, 0.65], [9, 0.68, 0.50]),
}

export const DISPOSITIFS_FUTSAL = {
  '2-2': dispo([5, 0.25, 0.35], [4, 0.25, 0.65], [11, 0.55, 0.30], [9, 0.55, 0.70]),
  '1-2-1': dispo([4, 0.22, 0.50], [3, 0.42, 0.25], [2, 0.42, 0.75], [9, 0.65, 0.50]),
  '3-1': dispo([3, 0.25, 0.20], [4, 0.25, 0.50], [2, 0.25, 0.80], [9, 0.60, 0.50]),
  '1-3': dispo([4, 0.25, 0.50], [11, 0.58, 0.20], [10, 0.58, 0.50], [7, 0.58, 0.80]),
  '4-0': dispo([11, 0.40, 0.15], [10, 0.40, 0.38], [9, 0.40, 0.62], [7, 0.40, 0.85]),
}

const dispositifsDuSport = (sport) =>
  sport === 'foot8' ? DISPOSITIFS_FOOT8 : sport === 'futsal' ? DISPOSITIFS_FUTSAL : DISPOSITIFS

// Terrain de football à 11 tracé en mètres (dimensions IFAB).
// Terrain complet : une seule échelle pour la largeur et la hauteur (cercles
// ronds, proportions exactes), 105 m centrés avec 2,5 m de marge à chaque bout
// pour voir les buts ; la largeur visible s'adapte à la hauteur du canvas.
// Demi-terrain : il remplit tout le canvas, donc il est étiré en largeur (sx et
// sy différents). Les surfaces et le but gardent leurs vraies mesures sur chaque
// axe ; les arcs sont dessinés en vrais arcs de cercle (pas en ovales).
function terrainFootballSvg({ vue, fond, w, h }) {
  const bg = fond === 'vert' ? '#1a7a3c' : '#ffffff'
  const line = fond === 'vert' ? '#ffffff' : '#333333'
  const lw = 2
  const demi = vue === 'demi'
  const MARGE_BUT = 2.5
  const sx = demi ? w / (52.5 + MARGE_BUT) : w / (105 + 2 * MARGE_BUT)
  const sy = demi ? h / 68 : sx
  const x0 = MARGE_BUT * sx
  const x1 = demi ? w - 1 : w - MARGE_BUT * sx
  const cy = h / 2
  const y0 = 1
  const y1 = h - 1
  const stroke = `fill="none" stroke="${line}" stroke-width="${lw}"`

  // Arc de réparation : coupe la ligne de surface à 7,31 m de l'axe (distance
  // exacte), mais bombé d'une flèche de 3,65 m mesurée en hauteur pour rester
  // un arc de cercle régulier même quand l'échelle est étirée.
  const demiCorde = Math.sqrt(9.15 * 9.15 - 5.5 * 5.5) * sy
  const fleche = (9.15 - 5.5) * sy
  const rayonArc = (demiCorde * demiCorde + fleche * fleche) / (2 * fleche)
  const cote = (gx, dir) => {
    const bx = gx + dir * 16.5 * sx
    return `
      <rect x="${dir > 0 ? gx : gx - 16.5 * sx}" y="${cy - 20.16 * sy}" width="${16.5 * sx}" height="${40.32 * sy}" ${stroke}/>
      <rect x="${dir > 0 ? gx : gx - 5.5 * sx}" y="${cy - 9.16 * sy}" width="${5.5 * sx}" height="${18.32 * sy}" ${stroke}/>
      <circle cx="${gx + dir * 11 * sx}" cy="${cy}" r="2.5" fill="${line}"/>
      <path d="M ${bx} ${cy - demiCorde} A ${rayonArc} ${rayonArc} 0 0 ${dir > 0 ? 1 : 0} ${bx} ${cy + demiCorde}" ${stroke}/>
      <rect x="${dir > 0 ? gx - 2 * sx : gx}" y="${cy - 3.66 * sy}" width="${2 * sx}" height="${7.32 * sy}" fill="${line}" fill-opacity="0.25" stroke="${line}" stroke-width="${lw}"/>`
  }
  const coin = (cx, cyy, dx, dy, sweep) =>
    `<path d="M ${cx + dx * sx} ${cyy} A ${sx} ${sx} 0 0 ${sweep} ${cx} ${cyy + dy * sx}" ${stroke}/>`

  const centre = demi
    ? `<line x1="${x1}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="${line}" stroke-width="${lw}" stroke-dasharray="8,6"/>
       <path d="M ${x1} ${cy - 9.15 * sy} A ${9.15 * sy} ${9.15 * sy} 0 0 0 ${x1} ${cy + 9.15 * sy}" ${stroke}/>
       <circle cx="${x1}" cy="${cy}" r="2.5" fill="${line}"/>`
    : `<line x1="${w / 2}" y1="${y0}" x2="${w / 2}" y2="${y1}" stroke="${line}" stroke-width="${lw}"/>
       <circle cx="${w / 2}" cy="${cy}" r="${9.15 * sx}" ${stroke}/>
       <circle cx="${w / 2}" cy="${cy}" r="2.5" fill="${line}"/>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect width="${w}" height="${h}" fill="${bg}"/>
    <rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" ${stroke}/>
    ${centre}
    ${cote(x0, 1)}
    ${demi ? '' : cote(x1, -1)}
    ${coin(x0, y0, 1, 1, 1)}${coin(x0, y1, 1, -1, 0)}
    ${demi ? '' : coin(x1, y0, -1, 1, 0) + coin(x1, y1, -1, -1, 1)}
  </svg>`
}

export function terrainSvgString({ sport, vue, fond, w, h }) {
  if (sport !== 'futsal' && sport !== 'foot8') return terrainFootballSvg({ vue, fond, w, h })

  const bg = fond === 'vert' ? (sport === 'futsal' ? '#1f5fa8' : '#1a7a3c') : '#ffffff'
  const line = fond === 'vert' ? '#ffffff' : '#333333'
  const lw = 2
  const cx = w / 2, cy = h / 2

  if (sport === 'futsal') {
    const buteW = w * 0.05, buteH = h * 0.32
    if (vue === 'demi') {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
        <rect width="${w}" height="${h}" fill="${bg}" stroke="${line}" stroke-width="${lw}"/>
        <line x1="${w - 2}" y1="0" x2="${w - 2}" y2="${h}" stroke="${line}" stroke-width="${lw}" stroke-dasharray="8,6"/>
        <rect x="0" y="${cy - buteH / 2}" width="${buteW}" height="${buteH}" fill="none" stroke="${line}" stroke-width="${lw}"/>
        <path d="M 0 ${cy - h * 0.32} A ${w * 0.28} ${w * 0.28} 0 0 1 0 ${cy + h * 0.32}" fill="none" stroke="${line}" stroke-width="${lw}"/>
        <path d="M ${w - 2} ${cy - h * 0.18} A ${w * 0.13} ${w * 0.13} 0 0 0 ${w - 2} ${cy + h * 0.18}" fill="none" stroke="${line}" stroke-width="${lw}"/>
      </svg>`
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <rect width="${w}" height="${h}" fill="${bg}" stroke="${line}" stroke-width="${lw}"/>
      <line x1="${cx}" y1="0" x2="${cx}" y2="${h}" stroke="${line}" stroke-width="${lw}"/>
      <circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.14}" fill="none" stroke="${line}" stroke-width="${lw}"/>
      <circle cx="${cx}" cy="${cy}" r="2.5" fill="${line}"/>
      <rect x="0" y="${cy - buteH / 2}" width="${buteW}" height="${buteH}" fill="none" stroke="${line}" stroke-width="${lw}"/>
      <path d="M 0 ${cy - h * 0.3} A ${w * 0.26} ${w * 0.26} 0 0 1 0 ${cy + h * 0.3}" fill="none" stroke="${line}" stroke-width="${lw}"/>
      <rect x="${w - buteW}" y="${cy - buteH / 2}" width="${buteW}" height="${buteH}" fill="none" stroke="${line}" stroke-width="${lw}"/>
      <path d="M ${w} ${cy - h * 0.3} A ${w * 0.26} ${w * 0.26} 0 0 0 ${w} ${cy + h * 0.3}" fill="none" stroke="${line}" stroke-width="${lw}"/>
    </svg>`
  }

  const foot8 = sport === 'foot8'
  const boxW = w * (foot8 ? 0.13 : 0.16), boxH = h * (foot8 ? 0.5 : 0.55), goalW = w * (foot8 ? 0.05 : 0.06), goalH = h * (foot8 ? 0.26 : 0.28)
  if (vue === 'demi') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <rect width="${w}" height="${h}" fill="${bg}" stroke="${line}" stroke-width="${lw}"/>
      <line x1="${w - 2}" y1="0" x2="${w - 2}" y2="${h}" stroke="${line}" stroke-width="${lw}" stroke-dasharray="8,6"/>
      <rect x="0" y="${cy - boxH / 2}" width="${boxW}" height="${boxH}" fill="none" stroke="${line}" stroke-width="${lw}"/>
      <rect x="0" y="${cy - goalH / 2}" width="${goalW}" height="${goalH}" fill="none" stroke="${line}" stroke-width="${lw}"/>
      <circle cx="${boxW * 0.65}" cy="${cy}" r="2.5" fill="${line}"/>
      <path d="M ${boxW} ${cy - h * 0.18} A ${h * 0.2} ${h * 0.2} 0 0 1 ${boxW} ${cy + h * 0.18}" fill="none" stroke="${line}" stroke-width="${lw}"/>
      <path d="M ${w - 2} ${cy - h * 0.2} A ${w * 0.14} ${w * 0.14} 0 0 0 ${w - 2} ${cy + h * 0.2}" fill="none" stroke="${line}" stroke-width="${lw}"/>
    </svg>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect width="${w}" height="${h}" fill="${bg}" stroke="${line}" stroke-width="${lw}"/>
    <line x1="${cx}" y1="0" x2="${cx}" y2="${h}" stroke="${line}" stroke-width="${lw}"/>
    <circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.15}" fill="none" stroke="${line}" stroke-width="${lw}"/>
    <circle cx="${cx}" cy="${cy}" r="2.5" fill="${line}"/>
    <rect x="0" y="${cy - boxH / 2}" width="${boxW}" height="${boxH}" fill="none" stroke="${line}" stroke-width="${lw}"/>
    <rect x="0" y="${cy - goalH / 2}" width="${goalW}" height="${goalH}" fill="none" stroke="${line}" stroke-width="${lw}"/>
    <path d="M ${boxW} ${cy - h * 0.1} A ${h * 0.12} ${h * 0.12} 0 0 1 ${boxW} ${cy + h * 0.1}" fill="none" stroke="${line}" stroke-width="${lw}"/>
    <rect x="${w - boxW}" y="${cy - boxH / 2}" width="${boxW}" height="${boxH}" fill="none" stroke="${line}" stroke-width="${lw}"/>
    <rect x="${w - goalW}" y="${cy - goalH / 2}" width="${goalW}" height="${goalH}" fill="none" stroke="${line}" stroke-width="${lw}"/>
    <path d="M ${w - boxW} ${cy - h * 0.1} A ${h * 0.12} ${h * 0.12} 0 0 0 ${w - boxW} ${cy + h * 0.1}" fill="none" stroke="${line}" stroke-width="${lw}"/>
  </svg>`
}

// Les éléments d'un schéma sont enregistrés en pixels absolus du Stage de
// l'éditeur au moment de la saisie (cf. terrain.w/h dans sauvegarderSchema).
// Rejoués tels quels à une autre largeur (TactipadViewer/TactipadPublic,
// souvent plus étroits que l'éditeur), un élément placé près d'un bord se
// retrouve hors du canvas plus petit.
// - Si fromW est connu (schéma enregistré après l'ajout de terrain.w/h) :
//   remise à l'échelle proportionnelle en plus du clamp.
// - Si fromW est inconnu (schéma plus ancien) : pas de mise à l'échelle
//   possible (impossible de deviner l'échelle d'origine), mais le clamp
//   défensif ci-dessous s'applique quand même — un élément près du bord
//   est ramené dans le canvas plutôt que de rester hors champ.
// fromH/toH : hauteur réelle du Stage au moment de l'enregistrement / de
// l'affichage actuel — indispensables depuis que l'éditeur utilise un ratio
// hauteur/largeur différent sur mobile-tablette (0.56, cf. RATIO_H) qu'ailleurs
// (0.625) : un schéma sauvegardé sur mobile puis rouvert sur desktop (ou
// l'inverse) a une largeur ET une hauteur qui n'évoluent plus au même facteur,
// contrairement à ce qu'un simple ratio 16:10 supposé des deux côtés laisserait
// croire — c'était la cause du "mauvais format" des schémas déjà enregistrés.
// Repli sur ce ratio 16:10 uniquement si fromH/toH est inconnu (schéma
// enregistré avant l'ajout de terrain.h, ou appelant qui n'a pas encore sa
// propre hauteur à ce stade).
export function rescaleElements(elements, fromW, toW, fromH, toH, margin = 22) {
  const sx = (fromW && toW && fromW !== toW) ? toW / fromW : 1
  const fromH2 = fromH || (fromW ? fromW * 10 / 16 : null)
  const toH2 = toH || (toW ? Math.round(toW * 10 / 16) : null)
  const sy = (fromH2 && toH2 && fromH2 !== toH2) ? toH2 / fromH2 : sx
  return (elements || []).map(e => {
    const scaled = { ...e }
    if (typeof scaled.x === 'number') scaled.x *= sx
    if (typeof scaled.y === 'number') scaled.y *= sy
    if (typeof scaled.width === 'number') scaled.width *= sx
    if (typeof scaled.height === 'number') scaled.height *= sy
    if (typeof scaled.radius === 'number') scaled.radius *= (sx + sy) / 2
    if (Array.isArray(scaled.points)) scaled.points = scaled.points.map((p, i) => p * (i % 2 === 0 ? sx : sy))
    if (toW && typeof scaled.x === 'number') scaled.x = Math.max(margin, Math.min(toW - margin, scaled.x))
    if (toH2 && typeof scaled.y === 'number') scaled.y = Math.max(margin, Math.min(toH2 - margin, scaled.y))
    return scaled
  })
}

export function useSvgImage(svgString) {
  const [img, setImg] = useState(null)
  useEffect(() => {
    const image = new window.Image()
    image.onload = () => setImg(image)
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`
    return () => { image.onload = null }
  }, [svgString])
  return img
}

function computeArrowPoints(style, x1, y1, x2, y2) {
  if (style === 'dribble') {
    const steps = 6
    const pts = []
    const dx = x2 - x1, dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len, ny = dx / len
    const amp = 10
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const px = x1 + dx * t
      const py = y1 + dy * t
      const off = i === 0 || i === steps ? 0 : (i % 2 === 0 ? amp : -amp)
      pts.push(px + nx * off, py + ny * off)
    }
    return pts
  }
  if (style === 'courbe') {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2
    const dx = x2 - x1, dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len, ny = dx / len
    const offset = Math.min(len * 0.35, 50)
    return [x1, y1, mx + nx * offset, my + ny * offset, x2, y2]
  }
  return [x1, y1, x2, y2]
}

const rotatePoint = (px, py, cx, cy, angleDeg) => {
  const rad = (angleDeg * Math.PI) / 180
  const cos = Math.cos(rad), sin = Math.sin(rad)
  const dx = px - cx, dy = py - cy
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos]
}

// Poignées aux 2 extrémités d'une flèche/ligne sélectionnée — glisser la
// pointe (ou le départ) pointe directement une nouvelle direction, plus
// simple que le Transformer générique (boîte englobante) utilisé pour les
// zones. Pas de mise à jour en continu pendant le drag (onDragEnd seulement,
// pas onDragMove) : éviterait de pousser une entrée d'historique undo par
// pixel déplacé — Konva déplace déjà la poignée elle-même nativement pendant
// le geste, la flèche se met à jour au relâcher.
function PoigneesExtremites({ element, onChange }) {
  const xs = element.points.filter((_, i) => i % 2 === 0)
  const ys = element.points.filter((_, i) => i % 2 === 1)
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2
  const rot = element.rotation || 0
  const n = element.points.length
  const [startX, startY] = rotatePoint(element.points[0], element.points[1], cx, cy, rot)
  const [endX, endY] = rotatePoint(element.points[n - 2], element.points[n - 1], cx, cy, rot)

  const bougerExtremite = (bout, dragX, dragY) => {
    const nouveauxPoints = bout === 'debut'
      ? computeArrowPoints(element.style, dragX, dragY, endX, endY)
      : computeArrowPoints(element.style, startX, startY, dragX, dragY)
    onChange({ ...element, points: nouveauxPoints, rotation: 0 })
  }

  const styleCommun = { radius: 7, fill: '#ffffff', stroke: '#4ade80', strokeWidth: 2, draggable: true }
  return (
    <>
      <Circle x={startX} y={startY} {...styleCommun} onDragEnd={ev => bougerExtremite('debut', ev.target.x(), ev.target.y())} />
      <Circle x={endX} y={endY} {...styleCommun} onDragEnd={ev => bougerExtremite('fin', ev.target.x(), ev.target.y())} />
    </>
  )
}

// Rayures par équipe (impression noir et blanc) : A unie, B diagonale,
// C horizontale, D verticale. Coupées à la forme du joueur (rond ou carré du gardien).
function rayuresEquipe(equipe, R) {
  const pas = [-0.85, -0.43, 0, 0.43, 0.85].map(k => k * R)
  if (equipe === 'D') return pas.map(v => [v, -R, v, R])
  if (equipe === 'C') return pas.map(v => [-R, v, R, v])
  if (equipe === 'B') return [-1.7, -1.28, -0.85, -0.43, 0, 0.43, 0.85, 1.28, 1.7].map(k => k * R).map(v => [-R, v - R, R, v + R])
  return null
}

// couleurs : surcharge optionnelle { A, B, C, D } — permet à l'éditeur de
// personnaliser les couleurs d'équipe (cf. equipesCouleurs) sans toucher aux
// couleurs par défaut d'EQUIPES_CONFIG, réutilisées telles quelles par
// TactipadPublic.jsx quand un schéma n'a pas de couleurs personnalisées.
// Terrain blanc : un tracé blanc serait invisible, on l'affiche en noir (données intactes).
export const couleurSurFond = (c, fond) => (fond === 'blanc' && /^#f{3}(f{3})?$/i.test(c || '') ? '#111111' : c)

export function JoueurNode({ el, isSelected, onSelect = () => {}, onChange = () => {}, onEdit = () => {}, draggable = true, couleurs = null, dragBoundFunc, fond = 'vert', papier = false }) {
  // papier : rendu du schéma validé pour la fiche imprimée (ronds et prénoms plus gros,
  // le schéma y est réduit). L'affichage à l'écran ne change pas.
  const R = papier ? 18 : 14
  const isJoker = el.type === 'joker'
  const rayures = isJoker ? null : rayuresEquipe(el.equipe, R)
  const color = isJoker ? '#ffffff' : (couleurs?.[el.equipe] ?? EQUIPES_CONFIG[el.equipe]?.color ?? EQUIPES_CONFIG.A.color)
  return (
    <Group
      id={el.id} x={el.x} y={el.y} draggable={draggable} dragBoundFunc={dragBoundFunc}
      onClick={() => onSelect(el.id)}
      onTap={() => onSelect(el.id)}
      onDblClick={() => onEdit(el.id)}
      onDblTap={() => onEdit(el.id)}
      onDragEnd={e => onChange({ ...el, x: e.target.x(), y: e.target.y() })}
    >
      {isJoker ? (
        <Circle radius={R} fill="rgba(255,255,255,0.55)" stroke={isSelected ? '#4ade80' : '#000000'} strokeWidth={isSelected ? 3 : 1.5} dash={[4, 3]} />
      ) : el.gardien ? (
        <Rect x={-R} y={-R} width={R * 2} height={R * 2} cornerRadius={8} fill={color} stroke={isSelected ? '#fff' : '#00000060'} strokeWidth={isSelected ? 3 : 1.5} />
      ) : (
        <Circle radius={R} fill={color} stroke={isSelected ? '#fff' : '#00000060'} strokeWidth={isSelected ? 3 : 1.5} />
      )}
      {rayures && (
        <>
          <Group listening={false} clipFunc={ctx => { if (el.gardien) ctx.rect(-R, -R, R * 2, R * 2); else ctx.arc(0, 0, R, 0, Math.PI * 2, false) }}>
            {rayures.map((pts, i) => <Line key={i} points={pts} stroke="#000000" opacity={0.7} strokeWidth={R / 7} listening={false} />)}
          </Group>
          <Circle radius={R * 0.6} fill="#ffffff" opacity={0.92} listening={false} />
        </>
      )}
      <Text text={isJoker ? '★' : String(el.numero ?? '')} fontSize={papier ? (isJoker ? 18 : 15) : (isJoker ? 14 : 12)} fontStyle="bold" fill="#000" width={R * 2} height={R * 2} x={-R} y={-R} align="center" verticalAlign="middle" listening={false} />
      {el.nom && (
        <Text text={String(el.nom).toUpperCase()} fontSize={papier ? 15 : 10} fontStyle="bold" fill={fond === 'blanc' ? '#111111' : '#fff'} x={papier ? -48 : -30} y={R + 2} width={papier ? 96 : 60} align="center" listening={false} />
      )}
    </Group>
  )
}

// Matériel tactique (coupelles/cônes colorés, cerceau, échelles de coordination)
// — rendu en formes Konva natives (pas de <img>/SVG externe) pour rester cohérent
// avec le reste des objets du plateau (plot, cages...) : sélection/drag/suppression
// génériques déjà gérés par ObjetNode pour tout élément type:'objet', quel que soit
// son kind.
const MATERIEL_COULEURS = {
  coupelle_rouge: { fill: '#e53e3e', dark: '#c53030' },
  coupelle_jaune: { fill: '#ecc94b', dark: '#d69e2e' },
  coupelle_bleue: { fill: '#3182ce', dark: '#2b6cb0' },
  cone_orange: { fill: '#ed8936', dark: '#c05621' },
  cone_rouge: { fill: '#e53e3e', dark: '#c53030' },
  barre: { fill: '#f6ad55', dark: '#dd6b20' },
}

export function ObjetNode({ el, isSelected, onSelect = () => {}, onChange = () => {}, onDelete = () => {}, onRotate = () => {}, draggable = true, dragBoundFunc }) {
  const [hovered, setHovered] = useState(false)
  const isCage = el.kind === 'petite_cage' || el.kind === 'grande_cage'
  const isPlot = el.kind === 'plot'
  const isCoupelle = el.kind === 'coupelle_rouge' || el.kind === 'coupelle_jaune' || el.kind === 'coupelle_bleue'
  const isConeMateriel = el.kind === 'cone_orange' || el.kind === 'cone_rouge'
  const isCerceau = el.kind === 'cerceau'
  const isEchelleV = el.kind === 'echelle'
  const isEchelleH = el.kind === 'echelle_h'
  const isHaie = el.kind === 'haie'
  const isBarre = el.kind === 'barre'
  const cageW = el.kind === 'grande_cage' ? 50 : 30
  const cageH = el.kind === 'grande_cage' ? 27 : 18

  // Décalage du bouton × et rayon de l'anneau de sélection — dépendent de la
  // taille de chaque forme, faute d'une bounding box générique côté Konva ici.
  let delX = 10, delY = -12, selRadius = 16
  if (isCage) { delX = cageW / 2; delY = -cageH / 2; selRadius = cageW / 2 + 6 }
  else if (isPlot) { delX = 8; delY = -13 }
  else if (isCoupelle) { delX = 11; delY = -6; selRadius = 13 }
  else if (isConeMateriel) { delX = 9; delY = -13; selRadius = 16 }
  else if (isCerceau) { delX = 15; delY = -15; selRadius = 19 }
  else if (isEchelleV) { delX = 11; delY = -33; selRadius = 36 }
  else if (isEchelleH) { delX = 33; delY = -11; selRadius = 36 }
  else if (isHaie) { delX = 20; delY = -10; selRadius = 24 }
  else if (isBarre) { delX = 22; delY = -5; selRadius = 24 }

  const rungsV = [-27, -18, -9, 0, 9, 18, 27]

  return (
    <Group
      id={el.id} x={el.x} y={el.y} rotation={el.rotation || 0} draggable={draggable} dragBoundFunc={dragBoundFunc}
      onClick={() => onSelect(el.id)}
      onTap={() => onSelect(el.id)}
      onDblClick={() => draggable && onRotate()}
      onDblTap={() => draggable && onRotate()}
      onMouseEnter={() => draggable && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onDragEnd={e => onChange({ ...el, x: e.target.x(), y: e.target.y() })}
    >
      {isSelected && <Circle radius={selRadius} fill="#ffffff20" stroke="#fff" strokeWidth={1} />}
      {isCage ? (
        <>
          <Rect x={-cageW / 2} y={-cageH / 2} width={cageW} height={cageH} fill="transparent" stroke={el.color || '#fff'} strokeWidth={2} cornerRadius={1} />
          <Line points={[-cageW / 2, cageH / 2, -cageW / 2 + 6, cageH / 2 + 6, cageW / 2 - 6, cageH / 2 + 6, cageW / 2, cageH / 2]} stroke={el.color || '#fff'} strokeWidth={1.2} dash={[3, 2]} />
        </>
      ) : isPlot ? (
        <>
          <Rect x={-4} y={-9} width={8} height={16} cornerRadius={4} fill="#eab308" stroke="#ca8a04" strokeWidth={1.2} />
          <Circle y={-9} radius={4.5} fill="#fde047" stroke="#ca8a04" strokeWidth={1} />
        </>
      ) : isCoupelle ? (
        <Ellipse radiusX={11} radiusY={5} fill={MATERIEL_COULEURS[el.kind].fill} stroke={MATERIEL_COULEURS[el.kind].dark} strokeWidth={1} />
      ) : isConeMateriel ? (
        <>
          <Line points={[0, -13, -9, 13, 9, 13]} closed fill={MATERIEL_COULEURS[el.kind].fill} stroke={MATERIEL_COULEURS[el.kind].dark} strokeWidth={1} />
          <Ellipse y={13} radiusX={9} radiusY={2.5} fill={MATERIEL_COULEURS[el.kind].dark} />
        </>
      ) : isCerceau ? (
        <>
          <Circle radius={15} stroke="#38a169" strokeWidth={3} />
          <Circle radius={15} stroke="#68d391" strokeWidth={1.2} dash={[3, 3]} opacity={0.6} />
        </>
      ) : isEchelleV ? (
        <>
          <Rect x={-11} y={-33} width={3} height={66} cornerRadius={1.5} fill="#805ad5" />
          <Rect x={8} y={-33} width={3} height={66} cornerRadius={1.5} fill="#805ad5" />
          {rungsV.map(by => <Rect key={by} x={-11} y={by - 1.2} width={22} height={2.5} fill="#b794f4" />)}
        </>
      ) : isEchelleH ? (
        <>
          <Rect x={-33} y={-11} width={66} height={3} cornerRadius={1.5} fill="#805ad5" />
          <Rect x={-33} y={8} width={66} height={3} cornerRadius={1.5} fill="#805ad5" />
          {rungsV.map(bx => <Rect key={bx} x={bx - 1.2} y={-11} width={2.5} height={22} fill="#b794f4" />)}
        </>
      ) : isHaie ? (
        // Mini-haie d'agilité (tube plastique plié, façon "6 inch agility hurdle") :
        // un seul tube continu qui forme l'arche, plus deux embouts au sol.
        <>
          <Line points={[-16, 10, -13, -4, -8, -8, 8, -8, 13, -4, 16, 10]} stroke="#22c55e" strokeWidth={3} lineCap="round" lineJoin="round" tension={0.15} fill="none" />
          <Line points={[-18, 12, -14, 9]} stroke="#1a1a1a" strokeWidth={2.5} lineCap="round" />
          <Line points={[18, 12, 14, 9]} stroke="#1a1a1a" strokeWidth={2.5} lineCap="round" />
        </>
      ) : isBarre ? (
        <Rect x={-22} y={-3} width={44} height={6} cornerRadius={3} fill={MATERIEL_COULEURS.barre.fill} stroke={MATERIEL_COULEURS.barre.dark} strokeWidth={1} />
      ) : (
        /* Le texte porte la zone cliquable/draggable : elle ne doit jamais être
           listening=false, sinon un objet non sélectionné n'a aucune zone
           interactive (le cercle ci-dessus n'existe que déjà sélectionné). */
        <Text text={el.kind === 'cone' ? '🔸' : el.kind === 'ballon' ? '⚽' : '👤'} fontSize={22} x={-12} y={-13} />
      )}
      {draggable && hovered && (
        <Group
          x={delX}
          y={delY}
          onClick={e => { e.cancelBubble = true; onDelete() }}
          onTap={e => { e.cancelBubble = true; onDelete() }}
        >
          <Circle radius={7} fill="#ef4444" />
          <Text text="×" fontSize={11} fontStyle="bold" fill="#fff" x={-4} y={-6} />
        </Group>
      )}
    </Group>
  )
}

// lectureSeule (dirigeant délégué) : consultation des schémas sauvegardés de
// l'éducateur sans aucune écriture — enregistrer, supprimer, partager, rendre
// visible et gérer les dossiers sont masqués (la base le refuserait de toute
// façon : seul l'éducateur écrit, cf. supabase_tactipads_lecture_dirigeant.sql).
export default function Tactipad({ userId, mode = 'standalone', vueParDefaut, initialSchema, onValider, onFermer, lang = 'fr', equipeActiveId = null, categories = [], lectureSeule = false }) {
  const colors = useColors()
  const isModal = mode === 'modal'

  // ── Tutoriel interactif (première utilisation) ─────────────────────────────
  // Spotlight qui met en évidence chaque bouton réel de la toolbar (via
  // tourRefs + getBoundingClientRect, pas un simple carrousel d'icônes) — se
  // déclenche seul une seule fois par compte, et reste accessible ensuite via
  // le bouton « Tutoriel » (« ? » sur téléphone) de la barre du haut. -1 = fermé.
  const TOUR_STEPS = [
    { ref: 'select', titre: t('tac_tour_1_titre', lang), texte: t('tac_tour_1_texte', lang) },
    { ref: 'fleches', titre: t('tac_tour_3_titre', lang), texte: t('tac_tour_3_texte', lang) },
    { ref: 'lien', titre: t('tac_tour_11_titre', lang), texte: t('tac_tour_11_texte', lang) },
    { ref: 'zones', titre: t('tac_tour_4_titre', lang), texte: t('tac_tour_4_texte', lang) },
    { ref: 'objets', titre: t('tac_tour_5_titre', lang), texte: t('tac_tour_5_texte', lang) },
    { ref: 'joueur', titre: t('tac_tour_6_titre', lang), texte: t('tac_tour_6_texte', lang) },
    { ref: 'materiel', titre: t('tac_tour_7_titre', lang), texte: t('tac_tour_7_texte', lang) },
    { ref: 'couleurs', titre: t('tac_tour_8_titre', lang), texte: t('tac_tour_8_texte', lang) },
    { ref: 'actions', titre: t('tac_tour_9_titre', lang), texte: t('tac_tour_9_texte', lang) },
    { ref: 'sequences', titre: t('tac_tour_10_titre', lang), texte: t('tac_tour_10_texte', lang) },
  ]
  // Ne s'ouvre seul qu'une fois par compte (cf. lib/tutoriels), ensuite
  // seulement via le bouton Tutoriel. tactipad_tour_vu_* = ancien flag local.
  const tourKey = `tactipad_tour_vu_${userId || 'anon'}`
  const [tourEtape, setTourEtape] = useState(-1)
  const [tourRect, setTourRect] = useState(null)
  const tourRefs = useRef({})
  const fermerTour = () => { setTourEtape(-1); marquerTutorielVu('tacticboard', userId) }
  const versionTutosVus = useTutorielsVus()
  useEffect(() => {
    let ancienFlag = false
    try { ancienFlag = localStorage.getItem(tourKey) === '1' } catch { /* navigation privée */ }
    if (ancienFlag) { marquerTutorielVu('tacticboard', userId); return }
    if (tutorielDejaVu('tacticboard', userId)) return
    // Laisse le premier rendu (mesure du terrain, refs des boutons) se
    // stabiliser avant d'afficher le spotlight, sinon la 1ère position est fausse.
    const timer = setTimeout(() => setTourEtape(0), 400)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionTutosVus])
  useLayoutEffect(() => {
    if (tourEtape < 0) { setTourRect(null); return }
    const recalc = () => {
      const el = tourRefs.current[TOUR_STEPS[tourEtape]?.ref]
      setTourRect(el ? el.getBoundingClientRect() : null)
    }
    recalc()
    window.addEventListener('resize', recalc)
    window.addEventListener('scroll', recalc, true)
    return () => { window.removeEventListener('resize', recalc); window.removeEventListener('scroll', recalc, true) }
  }, [tourEtape])

  // Largeur du Stage, remontée ici (au lieu de sa place naturelle plus bas,
  // avec canvasRef/useLayoutEffect) pour être disponible dès l'état initial
  // de sequences/elements ci-dessous (rescale d'un initialSchema éventuel) —
  // la vraie mesure (ResizeObserver) arrive juste après et corrige déjà tout
  // au premier rendu si cette estimation était trop large/étroite.
  const [width, setWidth] = useState(() => Math.min(window.innerWidth - 32, 1000))

  // Sizing entièrement séparé desktop / mobile-tablette (même seuil que le
  // reste de l'app, cf. isMobile des Dashboard*.jsx) : sur ordinateur le
  // terrain peut être franchement plus grand (pas de barre d'action à
  // atteindre au doigt, pas de panel joueurs qui mord dessus de la même
  // façon) ; les contraintes de hauteur/largeur ci-dessous ne concernent
  // que le mobile/tablette.
  // Remonté ici (au-dessus de seqsDepuisSchema) : height doit être connu dès
  // l'hydratation d'un initialSchema éventuel, sinon rescaleElements retombe
  // sur le ratio 16:10 par défaut au lieu du ratio réellement actif ici.
  const [mobileOuTablette, setMobileOuTablette] = useState(() => window.innerWidth < 1024)
  const [telephone, setTelephone] = useState(() => window.innerWidth < 768)
  useEffect(() => {
    const onResize = () => { setMobileOuTablette(window.innerWidth < 1024); setTelephone(window.innerWidth < 768) }
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => { window.removeEventListener('resize', onResize); window.removeEventListener('orientationchange', onResize) }
  }, [])
  // Ratio hauteur/largeur du terrain — 0.625 (10/16, proportions pitch
  // classiques) sur ordinateur ; assoupli à 0.56 sur mobile/tablette
  // (largeur un peu plus grande, hauteur un peu plus réduite, demandé après
  // retour visuel sur petit écran).
  const RATIO_H = mobileOuTablette ? 0.56 : 0.625
  const height = Math.round(width * RATIO_H)

  // Hydrate l'éditeur depuis un schéma structuré déjà existant (édition d'un
  // schéma de procédé de séance/bibliothèque) — sans ça, rouvrir "Modifier le
  // schéma" repartait toujours d'un plateau vide : seul un PNG plat était
  // sauvegardé côté procédé, jamais les éléments éditables. Chaque state
  // recalcule la même chose indépendamment dans son propre initialiseur lazy
  // (au lieu de partager une valeur via une ref, interdit pendant le rendu) —
  // le calcul ne tourne qu'une fois par state, au tout premier rendu.
  const seqsDepuisSchema = (schema) => {
    if (!schema) return null
    const seqsRaw = schema.sequences?.length ? schema.sequences : [schema.elements || []]
    return seqsRaw.map(seq => rescaleElements(seq, schema.terrain?.w, width, schema.terrain?.h, height))
  }

  const [sport, setSport] = useState(() => initialSchema?.terrain?.sport || 'football')
  const [vue, setVue] = useState(() => initialSchema?.terrain?.vue || vueParDefaut || 'complet')
  const [fond, setFond] = useState(() => initialSchema?.terrain?.fond || 'vert')

  const [elements, setElements] = useState(() => {
    const seqs = seqsDepuisSchema(initialSchema)
    return seqs ? seqs[0] || [] : []
  })
  const [selectedId, setSelectedId] = useState(null)
  const [rendrePapier, setRendrePapier] = useState(false)
  // Sélection multiple — glisser sur le fond du terrain (outil "select") pose
  // un rectangle, puis Suppr ou le bouton dédié efface tout ce qu'il contient.
  // Restreinte aux éléments ponctuels (joueur/joker/objet/texte) dont x/y est
  // un centre — les zones (coin) et flèches (liste de points) n'ont pas une
  // géométrie compatible avec ce test "centre dans le rectangle".
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [selectionBox, setSelectionBox] = useState(null) // { x, y, w, h } en coordonnées Stage
  const [isSelecting, setIsSelecting] = useState(false)
  const selectionStart = useRef(null)
  const [equipeActive, setEquipeActive] = useState('A')
  // Couleurs d'équipe personnalisables (clic droit sur le bouton équipe) —
  // initialisées depuis EQUIPES_CONFIG, sauvegardées/rechargées avec le
  // schéma (cf. sauvegarderSchema/chargerSchema) pour survivre à la fermeture.
  const [equipesCouleurs, setEquipesCouleurs] = useState(() => {
    if (initialSchema?.equipesCouleurs) return initialSchema.equipesCouleurs
    const init = {}
    Object.keys(EQUIPES_CONFIG).forEach(eq => { init[eq] = EQUIPES_CONFIG[eq].color })
    return init
  })
  const [colorPickerOpen, setColorPickerOpen] = useState(null) // 'A' | 'B' | 'C' | 'D' | null
  // position:fixed calculée au clic droit (pas absolute/relative au bouton) —
  // son conteneur (les 4 boutons équipe) a maintenant un overflowX:auto pour
  // le mobile étroit, et un ancêtre avec overflow non-visible sur un axe
  // rend l'autre axe non-visible aussi (règle CSS overflow-x/y) : un popup
  // absolute y aurait été rogné verticalement.
  const [colorPickerPos, setColorPickerPos] = useState({ x: 0, y: 0 })
  const [tool, setTool] = useState('select')
  const [showMaterielPanel, setShowMaterielPanel] = useState(false)
  const [showFlechesPanel, setShowFlechesPanel] = useState(false)
  const [showLignesPanel, setShowLignesPanel] = useState(false)
  const [showZonesPanel, setShowZonesPanel] = useState(false)
  const [showBallonPanel, setShowBallonPanel] = useState(false)
  const [showCagesPanel, setShowCagesPanel] = useState(false)
  // Panneau joueurs à droite : rétractable — sur un écran étroit (mobile/
  // tablette) ses 170px fixes mordent lourdement sur la largeur du terrain.
  const [panelOuvert, setPanelOuvert] = useState(true)
  const [arrowColor, setArrowColor] = useState(() => (initialSchema?.terrain?.fond === 'blanc' ? '#111111' : '#ffffff'))
  const [pendingStart, setPendingStart] = useState(null)
  // ── NOUVEAU : position souris pour preview flèche ─────────────────────────
  const [mousePos, setMousePos] = useState(null)
  // Outil "Relier" : ids des joueurs cliqués dans l'ordre, pas encore
  // transformés en élément lien-joueurs (tant qu'on n'a pas cliqué "Relier").
  const [liaisonEnCours, setLiaisonEnCours] = useState([])

  // ── Ajout d'un joueur individuel (par opposition au dispositif complet de
  // 11 posé par appliquerDispositif) ────────────────────────────────────────
  const [joueursEquipe, setJoueursEquipe] = useState([])
  const [showPickerJoueur, setShowPickerJoueur] = useState(false)
  const [pickerScreenPos, setPickerScreenPos] = useState({ x: 0, y: 0 }) // position écran (fixed) du popup
  const [pickerStagePos, setPickerStagePos] = useState({ x: 0, y: 0 })   // position sur le terrain (coords Konva) du joueur à créer
  const [pickerNumero, setPickerNumero] = useState('')
  const [pickerNom, setPickerNom] = useState('')
  const [pickerNbJoueurs, setPickerNbJoueurs] = useState('1')

  const [showPickerMateriel, setShowPickerMateriel] = useState(false)
  const [pickerMaterielKind, setPickerMaterielKind] = useState(null)
  const [pickerNbMateriel, setPickerNbMateriel] = useState('1')

  const [history, setHistory] = useState([])
  const [future, setFuture] = useState([])

  const [sequences, setSequences] = useState(() => (seqsDepuisSchema(initialSchema) || [[]]))
  const [etapeActive, setEtapeActive] = useState(0)
  const [playing, setPlaying] = useState(false)
  const playIntervalRef = useRef(null)
  const animRef = useRef(null)
  const stepTimeoutRef = useRef(null)
  const stopRequestedRef = useRef(false)
  const [animSpeed, setAnimSpeed] = useState(1)
  const [stepDurations, setStepDurations] = useState({})   // { [index]: ms }
  const [showMovementArrows, setShowMovementArrows] = useState(true)

  const [nomSchema, setNomSchema] = useState('')
  const [schemas, setSchemas] = useState([])
  const [loadingSchemas, setLoadingSchemas] = useState(false)
  const [savingSchema, setSavingSchema] = useState(false)
  const [tableMissing, setTableMissing] = useState(false)
  const [currentSchemaId, setCurrentSchemaId] = useState(null)

  // Dossiers pour organiser les schémas sauvegardés (cf. supabase_schemas_dossiers.sql)
  const [dossiers, setDossiers] = useState([])
  const [dossierActif, setDossierActif] = useState(null) // filtre affiché — null = tous
  const [dossierSauvegarde, setDossierSauvegarde] = useState('') // dossier assigné au prochain enregistrement
  const [newDossierNom, setNewDossierNom] = useState('')
  const [showAddDossier, setShowAddDossier] = useState(false)

  const stageRef = useRef(null)
  const trRef = useRef(null)
  const nodeRefs = useRef({})
  // Presse-papier interne au composant (pas l'API Clipboard système) — Cmd/
  // Ctrl+C stocke les éléments sélectionnés, Cmd/Ctrl+V les repose avec un
  // décalage croissant à chaque collage successif (offsetCount), remis à 0
  // à chaque nouvelle copie.
  const clipboardRef = useRef({ elements: [], offsetCount: 0 })
  // Déplacement groupé : quand le drag démarre sur un élément qui fait partie
  // d'une sélection multiple (selectedIds), on déplace les autres à la main
  // (node.x()/y() directement, sans passer par React à chaque frame — juste
  // du Konva impératif pour rester fluide) puis on commit tout en un seul
  // applyElements au relâcher, cf. gererDragStart/Move/EndGroupe plus bas.
  const groupDragRef = useRef(null)

  // Largeur du canvas Konva — mesurée sur son propre conteneur (canvasRef) via
  // ResizeObserver plutôt que dérivée de window.innerWidth : Tactipad est
  // rendu dans des contextes très différents (onglet avec sidebar 220px
  // persistante dès 768px de large, modale avec son propre padding...) que ce
  // composant n'a aucun moyen de connaître à l'avance. Se fier à la largeur
  // réellement disponible marche partout, y compris en cas de sidebar
  // tablette qui rognait l'espace sans que le calcul précédent (window.
  // innerWidth - 32) n'en tienne compte, faisant déborder le terrain sur la
  // droite. Valeur de secours identique à l'ancien calcul tant que la
  // première mesure n'est pas encore arrivée ; useLayoutEffect (avant peinture)
  // pour que la correction soit invisible plutôt qu'un flash de mauvaise taille.
  const canvasRef = useRef(null)
  // width/mobileOuTablette/RATIO_H/height sont déclarés plus haut (avant
  // sequences/elements, pour hydrater un initialSchema éventuel dès l'état
  // initial) — inchangés ici sinon.

  useLayoutEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const mettreAJourLargeur = () => {
      const disponible = el.getBoundingClientRect().width
      if (disponible <= 0) return
      if (window.innerWidth >= 1024) {
        // Desktop : uniquement borné par l'espace réellement disponible.
        setWidth(Math.max(280, Math.min(Math.round(disponible) - 20, 1200)))
        return
      }
      // Le terrain garde un ratio fixe (RATIO_H ci-dessus) : sans
      // borne côté hauteur, un conteneur large (ex: panel joueurs masqué,
      // cf. panelOuvert) produit un terrain plus haut que l'écran en
      // portrait, où la hauteur disponible est la ressource rare. En
      // paysage c'est l'inverse (largeur abondante, hauteur confortable
      // vu le format du terrain) : la même marge y réduisait le terrain
      // bien plus qu'il n'était nécessaire — on ne plafonne donc que
      // par la hauteur en portrait, pas en paysage.
      const paysage = window.innerWidth > window.innerHeight
      const maxParHauteur = paysage ? Infinity : Math.round((window.innerHeight - 160) / 0.56)
      // -20 : petite marge pour ne pas coller pile au bord du panel/de l'écran.
      const plafonne = Math.max(280, Math.min(Math.round(disponible) - 20, 880, maxParHauteur))
      // ×0.96 : largeur légèrement augmentée par rapport à la réduction
      // précédente (×0.9) — la hauteur, elle, est réduite via RATIO_H
      // ci-dessus plutôt qu'ici, sur demande explicite de dissocier les deux.
      setWidth(Math.max(280, Math.round(plafonne * 0.96)))
    }
    mettreAJourLargeur()
    const observer = new ResizeObserver(mettreAJourLargeur)
    observer.observe(el)
    window.addEventListener('resize', mettreAJourLargeur)
    window.addEventListener('orientationchange', mettreAJourLargeur)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', mettreAJourLargeur)
      window.removeEventListener('orientationchange', mettreAJourLargeur)
    }
  }, [])

  // Konva stocke les positions en unités absolues (pixels du Stage au moment
  // du placement), pas en coordonnées relatives 0-1 comme DISPOSITIFS. Si le
  // conteneur se rétrécit après coup (le panneau joueurs apparaît dès qu'un
  // joueur est posé, cf. plus bas), le ResizeObserver ci-dessus recalcule
  // bien `width`/`height` et le Stage/l'image du terrain suivent — mais les
  // joueurs/flèches/zones déjà posés restent à leurs anciennes coordonnées
  // absolues, désormais fausses par rapport au terrain rétréci. On rescale
  // donc tous les éléments (de l'étape active ET des autres étapes) au même
  // ratio que le Stage à chaque changement de largeur, sans passer par
  // l'historique undo (correction automatique, pas une action de l'utilisateur).
  const prevDimsRef = useRef({ width, height })
  useEffect(() => {
    const { width: prevW, height: prevH } = prevDimsRef.current
    if (prevW === width && prevH === height) return
    if (prevW > 0 && prevH > 0) {
      const rx = width / prevW
      const ry = height / prevH
      const rescaleEl = (el) => {
        if (el.type === 'fleche' || el.type === 'ligne') return { ...el, points: el.points.map((p, i) => (i % 2 === 0 ? p * rx : p * ry)) }
        if (el.type === 'zone-rect') return { ...el, x: el.x * rx, y: el.y * ry, width: el.width * rx, height: el.height * ry }
        if (el.type === 'zone-cercle' || el.type === 'zone-triangle') return { ...el, x: el.x * rx, y: el.y * ry, radius: el.radius * ((rx + ry) / 2) }
        return { ...el, x: el.x * rx, y: el.y * ry }
      }
      setElements(prev => prev.map(rescaleEl))
      setSequences(prev => prev.map(seq => seq.map(rescaleEl)))
    }
    prevDimsRef.current = { width, height }
  }, [width, height])

  const svgString = useMemo(() => terrainSvgString({ sport, vue, fond, w: width, h: height }), [sport, vue, fond, width, height])
  const terrainImg = useSvgImage(svgString)

  useEffect(() => {
    if (!isModal) { chargerSchemas(); chargerDossiers() }
  }, [])

  // Effectif réel de l'éducateur, pour proposer ses vrais joueurs dans le
  // picker d'ajout individuel (userId = educateur_id ici, cf. les deux points
  // d'usage de <Tactipad> dans DashboardEducateur.jsx).
  useEffect(() => {
    if (!userId) return
    supabase.from('equipe_joueurs').select('id, prenom, nom, poste, numero_maillot').eq('educateur_id', userId).order('nom')
      .then(({ data }) => setJoueursEquipe(data || []))
  }, [userId])

  const selectedElement = selectedId ? elements.find(e => e.id === selectedId) || null : null
  const TRANSFORMABLE_TYPES = ['zone-rect', 'zone-cercle', 'zone-triangle']

  useEffect(() => {
    if (trRef.current) {
      const node = selectedElement && TRANSFORMABLE_TYPES.includes(selectedElement.type) ? nodeRefs.current[selectedId] : null
      trRef.current.nodes(node ? [node] : [])
      trRef.current.getLayer()?.batchDraw()
    }
  }, [selectedId, elements])

  const pushHistory = () => {
    setHistory(h => [...h, elements])
    setFuture([])
  }

  const applyElements = (next) => {
    pushHistory()
    setElements(next)
  }

  // Terrain blanc : le blanc (cages, flèches, zones, textes) serait invisible.
  // On le bascule en noir, et inversement au retour sur le terrain vert.
  const changerFond = (v) => {
    if (v === fond) return
    const de = v === 'blanc' ? '#ffffff' : '#111111'
    const vers = v === 'blanc' ? '#111111' : '#ffffff'
    if (elements.some(el => el.color === de)) {
      applyElements(elements.map(el => (el.color === de ? { ...el, color: vers } : el)))
    }
    // Les autres étapes de la séquence changent de couleur elles aussi.
    if (sequences.some(seq => seq !== elements && (seq || []).some(el => el.color === de))) {
      setSequences(sequences.map(seq => (seq === elements ? seq : (seq || []).map(el => (el.color === de ? { ...el, color: vers } : el)))))
    }
    if (arrowColor === de) setArrowColor(vers)
    setFond(v)
  }

  // Terrain blanc : un tracé blanc (ancien schéma, étape non convertie) reste invisible.
  // On l'affiche en noir, sans toucher aux données.
  const couleurVisible = (c) => couleurSurFond(c, fond)

  const undo = () => {
    if (history.length === 0) return
    const prev = history[history.length - 1]
    setFuture(f => [elements, ...f])
    setHistory(h => h.slice(0, -1))
    setElements(prev)
    setSelectedId(null)
  }

  const redo = () => {
    if (future.length === 0) return
    const next = future[0]
    setHistory(h => [...h, elements])
    setFuture(f => f.slice(1))
    setElements(next)
    setSelectedId(null)
  }

  // ── NOUVEAU : raccourcis clavier ──────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      const tag = e.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.size > 0) {
        e.preventDefault()
        setElements(prev => prev.filter(el => !selectedIds.has(el.id)))
        setSelectedIds(new Set())
        return
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault()
        setElements(prev => prev.filter(el => el.id !== selectedId))
        setSelectedId(null)
        return
      }
      if (e.key === 'Escape') {
        setSelectedId(null)
        setSelectedIds(new Set())
        setPendingStart(null)
        setMousePos(null)
        setLiaisonEnCours([])
        setTool('select')
        return
      }
      // ctrlKey OU metaKey : sur Mac ces raccourcis se pressent avec Cmd, pas Ctrl.
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z') {
        e.preventDefault()
        setHistory(h => {
          if (h.length === 0) return h
          const prev = h[h.length - 1]
          setFuture(f => [elements, ...f])
          setElements(prev)
          setSelectedId(null)
          return h.slice(0, -1)
        })
        return
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'Z'))) {
        e.preventDefault()
        setFuture(f => {
          if (f.length === 0) return f
          const next = f[0]
          setHistory(h => [...h, elements])
          setElements(next)
          setSelectedId(null)
          return f.slice(1)
        })
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'd' && (selectedIds.size > 0 || selectedId)) {
        e.preventDefault()
        const ids = selectedIds.size > 0 ? selectedIds : new Set([selectedId])
        const nouveaux = elements.filter(el => ids.has(el.id)).map(el => cloneAvecDecalage(el, 20, 20))
        if (nouveaux.length === 0) return
        applyElements([...elements, ...nouveaux])
        if (nouveaux.length === 1) { setSelectedId(nouveaux[0].id); setSelectedIds(new Set()) }
        else { setSelectedId(null); setSelectedIds(new Set(nouveaux.map(n => n.id))) }
        return
      }
      // Presse-papier interne (pas l'API Clipboard système) : copie les
      // éléments sélectionnés en mémoire, colle avec un décalage qui
      // s'accumule à chaque Cmd/Ctrl+V successif (reset à la copie suivante),
      // pour éviter que plusieurs collages d'affilée se superposent pile.
      if ((e.ctrlKey || e.metaKey) && e.key === 'c' && (selectedIds.size > 0 || selectedId)) {
        e.preventDefault()
        const ids = selectedIds.size > 0 ? selectedIds : new Set([selectedId])
        clipboardRef.current = { elements: elements.filter(el => ids.has(el.id)), offsetCount: 0 }
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'v' && clipboardRef.current.elements.length > 0) {
        e.preventDefault()
        const { elements: copies, offsetCount } = clipboardRef.current
        const decalage = 20 * (offsetCount + 1)
        const nouveaux = copies.map(el => cloneAvecDecalage(el, decalage, decalage))
        applyElements([...elements, ...nouveaux])
        clipboardRef.current = { elements: copies, offsetCount: offsetCount + 1 }
        if (nouveaux.length === 1) { setSelectedId(nouveaux[0].id); setSelectedIds(new Set()) }
        else { setSelectedId(null); setSelectedIds(new Set(nouveaux.map(n => n.id))) }
        return
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedId, selectedIds, elements])

  const supprimerSelection = () => {
    if (!selectedId) return
    applyElements(elements.filter(e => e.id !== selectedId))
    setSelectedId(null)
  }

  // Saisie de texte dans l'appli plutôt que prompt() : le navigateur peut
  // bloquer les boîtes natives (Safari, appli installée), prompt() renvoie alors
  // null tout seul. demanderTexte renvoie une promesse : le texte saisi, ou null
  // si l'utilisateur annule.
  const [saisie, setSaisie] = useState(null)
  const demanderTexte = (titre, valeur = '') => new Promise(resolve => setSaisie({ titre, valeur, resolve }))
  const fermerSaisie = (resultat) => {
    saisie?.resolve(resultat)
    setSaisie(null)
  }

  // Confirmation en deux clics sur le bouton lui-même plutôt que confirm() :
  // le navigateur peut bloquer les boîtes de dialogue natives (Safari, appli
  // installée), auquel cas confirm() répond non tout seul et rien ne se passe.
  // `cle` identifie le bouton armé ; il se désarme seul après 4 secondes.
  const [boutonArme, setBoutonArme] = useState(null)
  const confirmerPuis = (cle, action) => {
    if (boutonArme !== cle) {
      setBoutonArme(cle)
      setTimeout(() => setBoutonArme(courant => (courant === cle ? null : courant)), 4000)
      return
    }
    setBoutonArme(null)
    action()
  }
  const toutEffacer = () => {
    applyElements([])
    setSelectedId(null)
  }

  // Équipes A/D attaquent vers la droite (côté gauche du terrain), B/C vers
  // la gauche (côté droit) — sans ce mirroring, B était le seul côté
  // inversé et C se retrouvait superposée à A au lieu d'être en face de B.
  // Le miroir inverse aussi y : une équipe qui regarde l'autre but a sa droite
  // et sa gauche inversées, sinon les 2/7 (droite) et 3/11 (gauche) changeraient de côté.
  const appliquerDispositif = (cle) => {
    const dispositif = dispositifsDuSport(sport)[cle]
    if (!cle || !dispositif) return
    const mirror = equipeActive === 'B' || equipeActive === 'C'
    const nouveauxJoueurs = dispositif.map(p => {
      const px = mirror ? 1 - p.x : p.x
      const ancien = elements.find(e => e.type === 'joueur' && e.equipe === equipeActive && String(e.numero) === String(p.num))
      return {
        id: uid(),
        type: 'joueur',
        equipe: equipeActive,
        gardien: p.num === 1,
        numero: p.num,
        nom: ancien?.nom || '',
        x: px * width,
        y: (mirror ? 1 - p.y : p.y) * height,
      }
    })
    applyElements([
      ...elements.filter(e => !(e.type === 'joueur' && e.equipe === equipeActive)),
      ...nouveauxJoueurs,
    ])
    setSelectedId(null)
  }

  const updateElement = (updated) => {
    applyElements(elements.map(e => (e.id === updated.id ? updated : e)))
  }

  // Outil "Relier" : un clic sur un joueur l'ajoute à la chaîne en cours (ou
  // l'en retire s'il y était déjà, pour corriger sans tout recommencer).
  const toggleLiaisonJoueur = (id) => {
    setLiaisonEnCours(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  // Transforme la chaîne en cours en élément lien-joueurs (couleur = arrowColor,
  // comme les autres lignes/flèches). L'outil reste actif après validation pour
  // enchaîner une autre ligne (ex. défenseurs, puis milieux, puis attaquants)
  // en changeant juste la couleur entre deux validations.
  const validerLiaisonJoueurs = () => {
    if (liaisonEnCours.length < 2) return
    applyElements([...elements, { id: uid(), type: 'lien-joueurs', joueurIds: [...liaisonEnCours], color: arrowColor }])
    setLiaisonEnCours([])
  }

  // Clic droit sur une flèche/ligne posée : inverse son sens (la pointe d'une
  // flèche passe à l'autre bout). Reverse les paires (x,y) dans l'ordre —
  // marche pour n'importe quelle longueur de points (droite/pointillée:2,
  // courbe:3, dribble:7), pas juste [...points].reverse() qui casserait
  // l'appariement x/y.
  const inverserDirection = (e) => {
    const paires = []
    for (let i = 0; i < e.points.length; i += 2) paires.push([e.points[i], e.points[i + 1]])
    paires.reverse()
    updateElement({ ...e, points: paires.flat() })
  }

  // Déplacement groupé (voir groupDragRef) : démarre quand le drag touche un
  // élément qui fait partie d'une sélection multiple d'au moins 2 éléments.
  // Retrouve les autres nœuds Konva via leur id (cf. prop id={e.id} posée
  // sur chaque élément), pas via nodeRefs (pas peuplé pour objet/joueur).
  const gererDragStart = (ev) => {
    const id = ev.target.id()
    if (!id || selectedIds.size <= 1 || !selectedIds.has(id)) return
    const stage = ev.target.getStage()
    const autres = [...selectedIds].filter(oid => oid !== id).map(oid => {
      const node = stage.findOne('#' + oid)
      return node ? { id: oid, node, startX: node.x(), startY: node.y() } : null
    }).filter(Boolean)
    if (autres.length === 0) return
    groupDragRef.current = { originId: id, startX: ev.target.x(), startY: ev.target.y(), autres }
  }

  // Repositionne directement les nœuds Konva des autres éléments du groupe
  // (impératif, pas de setElements ici) — suit le même delta que l'élément
  // réellement en train d'être glissé par l'utilisateur.
  const gererDragMove = (ev) => {
    const g = groupDragRef.current
    if (!g || ev.target.id() !== g.originId) return
    const dx = ev.target.x() - g.startX
    const dy = ev.target.y() - g.startY
    g.autres.forEach(a => { a.node.x(a.startX + dx); a.node.y(a.startY + dy) })
  }

  // Commit unique de tout le groupe au relâcher (un seul applyElements, donc
  // une seule entrée undo) — les onDragEnd individuels de chaque élément se
  // désactivent tant que groupDragRef est posé (cf. leur garde), pour éviter
  // que plusieurs setElements successifs se marchent dessus.
  const gererDragEndGroupe = (ev) => {
    const g = groupDragRef.current
    if (!g || ev.target.id() !== g.originId) return
    const dx = ev.target.x() - g.startX
    const dy = ev.target.y() - g.startY
    groupDragRef.current = null
    const idsGroupe = new Set([g.originId, ...g.autres.map(a => a.id)])
    applyElements(elements.map(el => {
      if (!idsGroupe.has(el.id)) return el
      if (el.type === 'fleche' || el.type === 'ligne') return { ...el, points: el.points.map((p, i) => p + (i % 2 === 0 ? dx : dy)) }
      return { ...el, x: (el.x || 0) + dx, y: (el.y || 0) + dy }
    }))
  }

  // Double-clic sur une flèche courbe : bascule le sens de la courbure. Le
  // point de contrôle (2e paire de points) vaut milieu + normale*offset —
  // le réfléchir par rapport au milieu (x1,x2)/(y1,y2) revient à inverser
  // l'offset, donc à courber de l'autre côté, sans recalcul trigonométrique.
  const flipperCourbe = (e) => {
    if (e.style !== 'courbe' || e.points.length !== 6) return
    const [x1, y1, mx, my, x2, y2] = e.points
    const milieuX = (x1 + x2) / 2, milieuY = (y1 + y2) / 2
    const nmx = 2 * milieuX - mx, nmy = 2 * milieuY - my
    updateElement({ ...e, points: [x1, y1, nmx, nmy, x2, y2] })
  }

  const editerJoueur = async (id) => {
    const el = elements.find(e => e.id === id)
    if (!el) return
    if (el.type === 'joker') {
      const nom = await demanderTexte('Nom du joker (optionnel)', el.nom ?? '')
      if (nom === null) return
      updateElement({ ...el, nom: nom.trim() })
      return
    }
    const numero = await demanderTexte('Numéro du joueur', el.numero ?? '')
    if (numero === null) return
    const nom = await demanderTexte('Nom du joueur (optionnel)', el.nom ?? '')
    updateElement({ ...el, numero: numero.trim(), nom: (nom || '').trim() })
  }

  // Pose un seul joueur (par opposition à appliquerDispositif qui pose les 11
  // d'un coup) — depuis le picker ouvert par l'outil 👤. joueurRef pointe
  // vers un joueur réel de l'effectif (id/prenom/nom/numero_maillot) si choisi
  // depuis la liste, sinon numero/nom viennent des champs libres du picker.
  const ajouterJoueurIndividuel = (joueurRef = null) => {
    const numero = (joueurRef?.numero_maillot ?? pickerNumero ?? '').toString().trim()
    const nom = joueurRef ? `${joueurRef.prenom || ''} ${joueurRef.nom || ''}`.trim() : pickerNom.trim()
    applyElements([...elements, {
      id: uid(), type: 'joueur', equipe: equipeActive, gardien: false,
      numero, nom, x: pickerStagePos.x, y: pickerStagePos.y,
    }])
    setShowPickerJoueur(false)
    setTool('select')
  }

  // Pose n joueurs d'un coup (ex: "8" → 8 joueurs), numérotés à la suite en
  // partant du numéro saisi dans le picker (ou du prochain numéro dispo pour
  // cette équipe si le champ N° est vide), en ligne horizontale centrée sur
  // le point cliqué (plus de place en largeur qu'en hauteur sur le terrain).
  // Chaque position est bornée aux mêmes limites que dragBound plus bas — sans
  // ça, une série posée près d'un bord ou trop nombreuse plaçait des joueurs
  // hors du terrain, où ils restaient coincés (dragBound ne s'applique qu'au
  // déplacement, jamais à la position initiale).
  const ajouterJoueursMultiples = () => {
    const n = Math.max(1, parseInt(pickerNbJoueurs, 10) || 1)
    const depart = parseInt(pickerNumero, 10) || (elements.filter(e => e.type === 'joueur' && e.equipe === equipeActive).length + 1)
    const clampX = x => Math.max(ELEMENT_DRAG_MARGIN, Math.min(width - ELEMENT_DRAG_MARGIN, x))
    const clampY = y => Math.max(ELEMENT_DRAG_MARGIN, Math.min(height - ELEMENT_DRAG_MARGIN, y))
    const nouveaux = Array.from({ length: n }, (_, i) => ({
      id: uid(), type: 'joueur', equipe: equipeActive, gardien: false,
      numero: String(depart + i), nom: '',
      x: clampX(pickerStagePos.x + (i - (n - 1) / 2) * 36), y: clampY(pickerStagePos.y),
    }))
    applyElements([...elements, ...nouveaux])
    setShowPickerJoueur(false)
    setTool('select')
  }

  // Pose n exemplaires du même matériel d'un coup (ex: "6" coupelles rouges),
  // en grille centrée sur le point cliqué — même logique que
  // ajouterJoueursMultiples, pour éviter de reposer un plot à la fois. Même
  // borne aux limites du terrain que ci-dessus, même raison (matériel signalé
  // avec le même problème que les joueurs). Factorisé pour être appelable
  // directement (ex: raccourci "Série de 5 ballons") sans passer par le
  // picker de quantité manuel.
  const placerMateriel = (kind, n, pos) => {
    const spacing = 28
    const parLigne = 6
    const nbLignes = Math.ceil(n / parLigne)
    const clampX = x => Math.max(ELEMENT_DRAG_MARGIN, Math.min(width - ELEMENT_DRAG_MARGIN, x))
    const clampY = y => Math.max(ELEMENT_DRAG_MARGIN, Math.min(height - ELEMENT_DRAG_MARGIN, y))
    // color seulement pour les cages : les autres matériels (coupelles, cônes...)
    // ont une couleur fixée par leur kind (MATERIEL_COULEURS, ObjetNode) qui
    // ignore el.color — leur ajouter ce champ ferait apparaître à tort le
    // panneau "COULEUR" de l'élément sélectionné (conditionné à 'color' in
    // selectedElement) sans que le swatch choisi ait le moindre effet visuel.
    const isCage = kind === 'petite_cage' || kind === 'grande_cage'
    const nouveaux = Array.from({ length: n }, (_, i) => {
      const ligne = Math.floor(i / parLigne)
      const col = i % parLigne
      const nbColLigne = Math.min(parLigne, n - ligne * parLigne)
      return {
        id: uid(), type: 'objet', kind, rotation: 0,
        ...(isCage ? { color: arrowColor } : {}),
        x: clampX(pos.x + (col - (nbColLigne - 1) / 2) * spacing),
        y: clampY(pos.y + (ligne - (nbLignes - 1) / 2) * spacing),
      }
    })
    applyElements([...elements, ...nouveaux])
  }

  const ajouterMaterielMultiple = () => {
    const n = Math.max(1, parseInt(pickerNbMateriel, 10) || 1)
    placerMateriel(pickerMaterielKind, n, pickerStagePos)
    setShowPickerMateriel(false)
    setTool('select')
  }

  // Joueur "joker" — pas rattaché à une équipe (utile pour un exercice, un
  // remplaçant polyvalent...), rendu en pointillés blancs dans JoueurNode.
  const ajouterJoker = () => {
    applyElements([...elements, { id: uid(), type: 'joker', nom: '', x: pickerStagePos.x, y: pickerStagePos.y }])
    setShowPickerJoueur(false)
    setTool('select')
  }

  // Renommage rapide via le panneau latéral — pas de push dans l'historique undo à
  // chaque frappe (contrairement à editerJoueur), sinon chaque lettre tapée créerait
  // une étape d'annulation séparée.
  const renommerJoueur = (id, nom) => {
    setElements(prev => prev.map(e => (e.id === id ? { ...e, nom } : e)))
  }

  // e.evt est l'événement DOM natif (Konva le laisse passer tel quel) — un
  // TouchEvent n'a pas de clientX/clientY sur lui-même (seulement sur ses
  // Touch dans touches/changedTouches), contrairement à un MouseEvent. Sans
  // ça, le picker "Ajouter un joueur" se positionnait à des coordonnées
  // undefined au tactile (donc hors écran) : le clic semblait ne rien faire.
  const clientXY = (evt) => {
    const touch = evt.touches?.[0] || evt.changedTouches?.[0]
    return touch ? { x: touch.clientX, y: touch.clientY } : { x: evt.clientX, y: evt.clientY }
  }

  const handleStageClick = (e) => {
    const stage = e.target.getStage()
    const pos = stage.getPointerPosition()
    if (!pos) return
    // En mode sélection, un clic doit tomber sur du vide pour désélectionner
    // (cliquer sur un élément le sélectionne via son propre onClick). Avec un
    // outil de placement actif en revanche, on veut pouvoir poser un objet/
    // joueur/coupelle par-dessus une zone ou un autre élément existant (ex :
    // à l'intérieur d'un carré ou d'un rond) sans être obligé de cliquer à
    // côté puis de le glisser dedans.
    const clickedOnEmpty = e.target === stage || e.target.getClassName() === 'Image'
    if (!clickedOnEmpty && tool === 'select') return

    if (tool === 'select') { setSelectedId(null); return }

    if (tool === 'joueur') {
      const dejaPlaces = elements.filter(el => el.type === 'joueur' && el.equipe === equipeActive).length
      setPickerStagePos(pos)
      const { x, y } = clientXY(e.evt)
      setPickerScreenPos({ x: Math.max(10, Math.min(x, window.innerWidth - 230)), y: Math.max(10, Math.min(y, window.innerHeight - 330)) })
      setPickerNumero(String(dejaPlaces + 1))
      setPickerNom('')
      setShowPickerJoueur(true)
      return
    }

    if (tool === 'ballon-x5') {
      placerMateriel('ballon', 5, pos)
      setTool('select')
      return
    }

    if (['cone', 'ballon', 'mannequin', 'petite_cage', 'grande_cage', 'plot', 'coupelle_rouge', 'coupelle_jaune', 'coupelle_bleue', 'cone_orange', 'cone_rouge', 'cerceau', 'echelle', 'echelle_h', 'haie', 'barre'].includes(tool)) {
      setPickerStagePos(pos)
      const { x, y } = clientXY(e.evt)
      setPickerScreenPos({ x: Math.max(10, Math.min(x, window.innerWidth - 230)), y: Math.max(10, Math.min(y, window.innerHeight - 180)) })
      setPickerMaterielKind(tool)
      setPickerNbMateriel('1')
      setShowPickerMateriel(true)
      return
    }

    if (tool === 'texte') {
      demanderTexte('Texte à afficher', '').then(texte => {
        if (texte && texte.trim()) {
          applyElements([...elements, { id: uid(), type: 'texte', x: pos.x, y: pos.y, text: texte.trim(), color: arrowColor }])
          setTool('select')
        }
      })
      return
    }

    if (tool === 'zone-rect') {
      applyElements([...elements, { id: uid(), type: 'zone-rect', x: pos.x - 50, y: pos.y - 30, width: 100, height: 60, color: arrowColor }])
      setTool('select')
      return
    }

    if (tool === 'zone-cercle') {
      applyElements([...elements, { id: uid(), type: 'zone-cercle', x: pos.x, y: pos.y, radius: 40, color: arrowColor }])
      setTool('select')
      return
    }

    if (tool === 'zone-triangle') {
      applyElements([...elements, { id: uid(), type: 'zone-triangle', x: pos.x, y: pos.y, radius: 40, rotation: 0, color: arrowColor }])
      setTool('select')
      return
    }

    if (['fleche-droite', 'fleche-courbe', 'fleche-pointillee', 'fleche-dribble', 'ligne-pleine', 'ligne-pointillee'].includes(tool)) {
      if (!pendingStart) {
        setPendingStart({ x: pos.x, y: pos.y })
        setMousePos({ x: pos.x, y: pos.y })
      } else {
        const estLigne = tool.startsWith('ligne-')
        const style = estLigne ? tool.replace('ligne-', '') : tool.replace('fleche-', '')
        const points = computeArrowPoints(style, pendingStart.x, pendingStart.y, pos.x, pos.y)
        applyElements([...elements, { id: uid(), type: estLigne ? 'ligne' : 'fleche', style, points, color: arrowColor }])
        setPendingStart(null)
        setMousePos(null)
        setTool('select') // revient en mode sélection après avoir posé la flèche, au lieu de rester en mode "prochain clic = nouvelle flèche"
      }
    }
  }

  // ── Sélection multiple : glisser sur le fond avec l'outil "select" ────────
  // Le rectangle et les positions comparées sont en coordonnées Stage (comme
  // pos.x/pos.y posé sur les éléments), pas en pixels écran — contrairement à
  // un div positionné en position:fixed, ça reste juste si le canvas est
  // redimensionné/scrollé.
  const handleStageMouseDown = (e) => {
    const stage = e.target.getStage()
    const clickedOnEmpty = e.target === stage || e.target.getClassName() === 'Image'
    if (tool !== 'select' || !clickedOnEmpty) return
    const pos = stage.getPointerPosition()
    if (!pos) return
    selectionStart.current = pos
    setIsSelecting(true)
    setSelectedIds(new Set())
  }

  const ELEMENTS_SELECTIONNABLES = ['joueur', 'joker', 'objet', 'texte']

  const handleStageMouseUp = () => {
    if (isSelecting && selectionBox && (selectionBox.w > 3 || selectionBox.h > 3)) {
      const dansLaBoite = elements.filter(el =>
        ELEMENTS_SELECTIONNABLES.includes(el.type) &&
        el.x >= selectionBox.x && el.x <= selectionBox.x + selectionBox.w &&
        el.y >= selectionBox.y && el.y <= selectionBox.y + selectionBox.h
      )
      setSelectedIds(new Set(dansLaBoite.map(el => el.id)))
    }
    setIsSelecting(false)
    setSelectionBox(null)
    selectionStart.current = null
  }

  // ── Mise à jour de la position souris pour la preview flèche + le rectangle
  // de sélection en cours ────────────────────────────────────────────────────
  const handleMouseMove = (e) => {
    const stage = e.target.getStage()
    const pos = stage.getPointerPosition()
    if (!pos) return
    if (pendingStart) setMousePos(pos)
    if (isSelecting && selectionStart.current) {
      const sx = Math.min(pos.x, selectionStart.current.x)
      const sy = Math.min(pos.y, selectionStart.current.y)
      setSelectionBox({ x: sx, y: sy, w: Math.abs(pos.x - selectionStart.current.x), h: Math.abs(pos.y - selectionStart.current.y) })
    }
  }

  const exportPNG = () => {
    setSelectedId(null)
    setTimeout(() => {
      const uri = stageRef.current.toDataURL({ pixelRatio: 2 })
      const link = document.createElement('a')
      link.download = `tactipad-${Date.now()}.png`
      link.href = uri
      link.click()
    }, 50)
  }

  const validerSchema = () => {
    setSelectedId(null)
    setRendrePapier(true)
    setTimeout(() => {
      const uri = stageRef.current.toDataURL({ pixelRatio: 2 })
      setRendrePapier(false)
      // schema : même structure que sauvegarderSchema (galerie "Mes schémas"),
      // gardée à part du PNG (juste un aperçu raster affiché dans la liste des
      // procédés) pour que "Modifier le schéma" puisse un jour recharger les
      // éléments éditables au lieu de repartir d'un plateau vide.
      const syncedSequences = sequences.map((s, i) => (i === etapeActive ? elements : s))
      const schema = { terrain: { sport, vue, fond, w: width, h: height }, elements, sequences: syncedSequences, equipesCouleurs }
      onValider?.(uri, schema)
    }, 120)
  }

  useEffect(() => () => clearInterval(playIntervalRef.current), [])
  useEffect(() => () => { cancelAnimationFrame(animRef.current); clearTimeout(stepTimeoutRef.current) }, [])

  const allerEtape = (index) => {
    if (index === etapeActive) return
    const synced = sequences.map((s, i) => (i === etapeActive ? elements : s))
    setSequences(synced)
    setEtapeActive(index)
    setElements(synced[index] || [])
    setHistory([]); setFuture([]); setSelectedId(null)
  }

  const ajouterEtape = () => {
    const synced = sequences.map((s, i) => (i === etapeActive ? elements : s))
    const nouvelIndex = synced.length
    setSequences([...synced, elements])
    setEtapeActive(nouvelIndex)
    setHistory([]); setFuture([]); setSelectedId(null)
  }

  const dupliquerEtape = () => {
    const synced = sequences.map((s, i) => (i === etapeActive ? elements : s))
    const copy = synced[etapeActive].map(el => ({ ...el }))
    const newSeqs = [...synced]
    newSeqs.splice(etapeActive + 1, 0, copy)
    setSequences(newSeqs)
    setEtapeActive(etapeActive + 1)
    setElements(copy)
    setHistory([]); setFuture([]); setSelectedId(null)
  }

  const supprimerEtape = (idx) => {
    if (sequences.length <= 1) return
    const synced = sequences.map((s, i) => (i === etapeActive ? elements : s))
    const newSeqs = synced.filter((_, i) => i !== idx)
    const newIdx = Math.min(idx, newSeqs.length - 1)
    setSequences(newSeqs)
    setEtapeActive(newIdx)
    setElements(newSeqs[newIdx] || [])
    setHistory([]); setFuture([]); setSelectedId(null)
    // Réindexer les durées
    setStepDurations(prev => {
      const next = {}
      Object.entries(prev).forEach(([k, v]) => {
        const ki = parseInt(k)
        if (ki < idx) next[ki] = v
        else if (ki > idx) next[ki - 1] = v
      })
      return next
    })
  }

  const lire = () => {
    if (sequences.length < 2 || playing) return
    cancelAnimationFrame(animRef.current)
    clearInterval(playIntervalRef.current)
    clearTimeout(stepTimeoutRef.current)
    stopRequestedRef.current = false

    const synced = sequences.map((s, i) => (i === etapeActive ? elements : s))
    setSequences(synced)
    setPlaying(true)
    setSelectedId(null)
    // « Lire » prévisualise l'animation complète : elle repart toujours de
    // la première étape, même si l'éducateur est en train d'en consulter une
    // autre (ex. la dernière, juste construite) — sinon animateStep(etapeActive)
    // ne jouait que les étapes suivantes, donnant l'impression que les
    // précédentes avaient été sautées/oubliées (ou, en étant sur la dernière
    // étape, qu'un clic sur « Lire » ne faisait rien du tout).
    setEtapeActive(0)
    setElements(synced[0] || [])

    // Capturer au moment du play (évite les stale closures dans rAF)
    const seqs = synced
    const spd = animSpeed
    const durs = stepDurations

    const animateStep = (fromIdx) => {
      if (stopRequestedRef.current) return
      const toIdx = fromIdx + 1
      if (toIdx >= seqs.length) {
        setPlaying(false)
        setEtapeActive(fromIdx)
        setElements(seqs[fromIdx])
        return
      }

      const duration = (durs[fromIdx] || 2000) / spd
      const fromElems = seqs[fromIdx]
      const toElems = seqs[toIdx]
      const fromIds = new Set(fromElems.map(e => e.id))
      const startTime = performance.now()
      setEtapeActive(fromIdx)

      const frame = (now) => {
        const raw = Math.min((now - startTime) / duration, 1)
        const t = easeInOut(raw)

        const interpolated = fromElems.map(el => {
          // Joueurs, jokers et objets → interpolation de position
          if (el.type === 'joueur' || el.type === 'joker' || el.type === 'objet') {
            const target = toElems.find(e => e.id === el.id)
            if (!target) return el
            return { ...el, x: lerp(el.x, target.x, t), y: lerp(el.y, target.y, t) }
          }
          // Flèches/zones → bascule à mi-transition
          return raw >= 0.5 ? (toElems.find(e => e.id === el.id) || el) : el
        })

        // Éléments présents dans toElems mais absents de fromElems
        const newElems = toElems.filter(e => !fromIds.has(e.id))
        setElements([...interpolated, ...newElems])

        if (raw < 1) {
          animRef.current = requestAnimationFrame(frame)
        } else {
          setElements(toElems)
          setEtapeActive(toIdx)
          if (stopRequestedRef.current) return
          // Petite pause entre étapes
          stepTimeoutRef.current = setTimeout(() => animateStep(toIdx), 150)
        }
      }

      animRef.current = requestAnimationFrame(frame)
    }

    animateStep(0)
  }

  const stopLecture = () => {
    stopRequestedRef.current = true
    cancelAnimationFrame(animRef.current)
    clearInterval(playIntervalRef.current)
    clearTimeout(stepTimeoutRef.current)
    setPlaying(false)
  }

  const exportGIF = async () => {
    if (sequences.length < 2) { alert('Ajoute au moins 2 étapes pour exporter une animation.'); return }
    stopLecture()
    setSelectedId(null)
    const synced = sequences.map((s, i) => (i === etapeActive ? elements : s))
    setSequences(synced)
    const gif = new GIF({ workers: 2, quality: 10, width, height, workerScript: '/gif.worker.js' })
    for (const etape of synced) {
      setElements(etape)
      await new Promise(r => setTimeout(r, 80))
      const canvas = stageRef.current.toCanvas({ pixelRatio: 1 })
      gif.addFrame(canvas, { delay: 1500 })
    }
    gif.on('finished', blob => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `tactipad-animation-${Date.now()}.gif`
      link.click()
      URL.revokeObjectURL(url)
    })
    gif.render()
    setElements(synced[etapeActive] || [])
  }

  const chargerSchemas = async () => {
    setLoadingSchemas(true)
    const { data, error } = await supabase.from('tactipads').select('*').eq('educateur_id', userId).order('created_at', { ascending: false })
    if (error) {
      if (error.code === '42P01') setTableMissing(true)
      setLoadingSchemas(false)
      return
    }
    setTableMissing(false)
    setSchemas(data || [])
    setLoadingSchemas(false)
  }

  const chargerDossiers = async () => {
    const { data, error } = await supabase.from('schemas_dossiers').select('*').eq('educateur_id', userId).order('ordre').order('created_at')
    if (error) return // table pas encore créée (supabase_schemas_dossiers.sql) — les dossiers restent simplement indisponibles
    setDossiers(data || [])
  }

  const ajouterDossier = async () => {
    if (!newDossierNom.trim()) return
    const { error } = await supabase.from('schemas_dossiers').insert({ educateur_id: userId, nom: newDossierNom.trim(), ordre: dossiers.length })
    if (error) { alert('Erreur lors de la création du dossier : ' + error.message); return }
    setNewDossierNom('')
    setShowAddDossier(false)
    await chargerDossiers()
  }

  const supprimerDossier = async (id) => {
    const { error } = await supabase.from('schemas_dossiers').delete().eq('id', id).eq('educateur_id', userId)
    if (error) { alert('Erreur lors de la suppression : ' + error.message); return }
    if (dossierActif === id) setDossierActif(null)
    await Promise.all([chargerDossiers(), chargerSchemas()])
  }

  const sauvegarderSchema = async () => {
    const syncedSequences = sequences.map((s, i) => (i === etapeActive ? elements : s))
    // w/h : largeur/hauteur du Stage au moment de la saisie (coordonnées des
    // éléments en pixels absolus, cf. width dans useState plus haut) — sans
    // ça, TactipadViewer (Causerie) n'a aucun moyen de savoir à quelle échelle
    // ces positions ont été placées, et les rejoue telles quelles à une autre
    // largeur : un joueur placé près du bord droit sur un grand écran (Stage
    // jusqu'à 1000px) se retrouve hors du canvas plus étroit de la Causerie
    // (680-900px).
    const schema = { terrain: { sport, vue, fond, w: width, h: height }, elements, sequences: syncedSequences, equipesCouleurs }
    const payload = { educateur_id: userId, nom: nomSchema.trim() || 'Sans titre', schema, dossier_id: dossierSauvegarde || null }
    const idEnEdition = currentSchemaId
    const nomSnapshot = nomSchema
    // Optimistic : le champ nom se réinitialise tout de suite (schéma
    // "sauvegardé") sans attendre la réponse Supabase, qui continue en
    // arrière-plan. Erreur → on restaure nom/id pour ne rien perdre.
    setSavingSchema(true)
    setNomSchema('')
    setCurrentSchemaId(null)
    const { error } = idEnEdition
      ? await supabase.from('tactipads').update(payload).eq('id', idEnEdition)
      : await supabase.from('tactipads').insert(payload)
    setSavingSchema(false)
    if (error) {
      setNomSchema(nomSnapshot)
      setCurrentSchemaId(idEnEdition)
      if (error.code === '42P01') { setTableMissing(true); return }
      alert('Erreur lors de la sauvegarde : ' + error.message)
      return
    }
    await chargerSchemas()
  }

  const chargerSchema = (s) => {
    const schema = s.schema || {}
    if (schema.terrain) {
      setSport(schema.terrain.sport || 'football')
      setVue(schema.terrain.vue || 'complet')
      setFond(schema.terrain.fond || 'vert')
      setArrowColor(schema.terrain.fond === 'blanc' ? '#111111' : '#ffffff')
    }
    // Remet à l'échelle du canvas actuel (tablette/téléphone souvent plus étroit
    // que le desktop où le schéma a été enregistré) — même correctif que
    // TactipadViewer/TactipadPublic, qui l'appliquaient déjà en lecture seule
    // mais pas ici en édition : réouvrir un schéma desktop sur tablette plaçait
    // les joueurs à leurs anciennes coordonnées pixel, désormais hors échelle.
    const seqsRaw = schema.sequences && schema.sequences.length ? schema.sequences : [schema.elements || []]
    const seqs = seqsRaw.map(seq => rescaleElements(seq, schema.terrain?.w, width, schema.terrain?.h, height))
    setSequences(seqs)
    setEtapeActive(0)
    setElements(seqs[0] || [])
    setHistory([]); setFuture([]); setSelectedId(null)
    if (schema.equipesCouleurs) setEquipesCouleurs(schema.equipesCouleurs)
    setNomSchema(s.nom || '')
    setCurrentSchemaId(s.id)
    setDossierSauvegarde(s.dossier_id || '')
  }

  const supprimerSchema = async (id) => {
    const { error } = await supabase.from('tactipads').delete().eq('id', id).eq('educateur_id', userId)
    if (error) { alert('Erreur lors de la suppression : ' + error.message); return }
    if (currentSchemaId === id) setCurrentSchemaId(null)
    await chargerSchemas()
  }

  const renommerSchema = async (s) => {
    const nouveauNom = await demanderTexte('Renommer le schéma', s.nom || '')
    if (nouveauNom === null || !nouveauNom.trim() || nouveauNom.trim() === s.nom) return
    const { error } = await supabase.from('tactipads').update({ nom: nouveauNom.trim() }).eq('id', s.id)
    if (error) { alert('Erreur lors du renommage : ' + error.message); return }
    if (currentSchemaId === s.id) setNomSchema(nouveauNom.trim())
    await chargerSchemas()
  }

  const partagerSchema = async (id) => {
    const slug = Math.random().toString(36).substring(2, 10)
    const { error } = await supabase.from('tactipads').update({ partage: true, partage_slug: slug }).eq('id', id)
    if (error) { alert('Erreur lors du partage : ' + error.message); return }
    const lien = `${window.location.origin}/tactipad/${slug}`
    await navigator.clipboard.writeText(lien).catch(() => {})
    alert('Lien copié : ' + lien)
    await chargerSchemas()
  }

  // Partage interne (distinct de partagerSchema/partage_slug, qui est un lien
  // public anonyme) : rend le schéma visible dans le dashboard des joueurs
  // affiliés à cet éducateur (cf. supabase_tactipads_visible_joueurs.sql).
  // categorie_id fige l'équipe active au moment de l'activation — un compte
  // éducateur gérant plusieurs catégories (ex: U18 et U11) ne partage qu'à
  // celle en cours, pas à tous ses joueurs toutes catégories confondues (cf.
  // supabase_tactipads_categorie_joueurs.sql). On ne touche categorie_id qu'à
  // l'activation : le désactiver ne doit pas faire perdre l'association.
  const toggleVisibleJoueurs = async (s) => {
    const activation = !s.visible_joueurs
    const payload = { visible_joueurs: activation }
    if (activation) payload.categorie_id = equipeActiveId || null
    const { error } = await supabase.from('tactipads').update(payload).eq('id', s.id)
    if (error) {
      // 42703 = colonne inexistante : la migration SQL correspondante n'a pas
      // encore été exécutée sur cette base (fichier présent dans le repo, mais
      // les migrations SQL de ce projet ne s'appliquent pas automatiquement).
      if (error.code === '42703') {
        alert('Fonctionnalité pas encore activée sur cette base — exécute la migration supabase_tactipads_visible_joueurs.sql (et supabase_tactipads_categorie_joueurs.sql) dans Supabase.')
      } else {
        alert('Erreur : ' + error.message)
      }
      return
    }
    await chargerSchemas()
  }

  const iconeZigzag = (
    <svg width="16" height="16" viewBox="0 0 22 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <polyline points="1,12 5,4 9,12 13,4 17,8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      <polyline points="15,6 17,8 15,10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
  const iconeCarre = (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1.5" y="1.5" width="13" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.8"/>
    </svg>
  )
  const iconeTriangle = (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 1.5 L14.8 14.5 L1.2 14.5 Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
    </svg>
  )
  const iconeLignePleine = (
    <svg width="18" height="10" viewBox="0 0 20 10" xmlns="http://www.w3.org/2000/svg">
      <line x1="1" y1="5" x2="19" y2="5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>
    </svg>
  )
  const iconeLignePointillee = (
    <svg width="18" height="10" viewBox="0 0 20 10" xmlns="http://www.w3.org/2000/svg">
      <line x1="1" y1="5" x2="19" y2="5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="4,3"/>
    </svg>
  )
  const outilsFlêches = [
    { key: 'fleche-droite', label: '→', title: 'Flèche droite (clic droit dessus pour inverser le sens)' },
    { key: 'fleche-courbe', label: '↝', title: 'Flèche courbe (double-clic pour inverser la courbure, clic droit pour inverser le sens)' },
    { key: 'fleche-pointillee', label: '⇢', title: 'Flèche pointillée (clic droit dessus pour inverser le sens)' },
    { key: 'fleche-dribble', label: iconeZigzag, title: 'Flèche dribble (zigzag) (clic droit dessus pour inverser le sens)' },
  ]
  const outilsLignes = [
    { key: 'ligne-pleine', label: iconeLignePleine, title: 'Ligne continue (clic droit dessus pour inverser le sens)' },
    { key: 'ligne-pointillee', label: iconeLignePointillee, title: 'Ligne pointillée (clic droit dessus pour inverser le sens)' },
  ]
  const outilsZones = [
    { key: 'zone-rect', label: iconeCarre, title: 'Zone rectangle' },
    { key: 'zone-cercle', label: '○', title: 'Zone cercle' },
    { key: 'zone-triangle', label: iconeTriangle, title: 'Zone triangle' },
  ]
  // Coupelle générique (cone), mannequin et plot retirés de la palette — le
  // nouveau panneau Matériel (coupelles colorées, cônes, cerceau, échelles)
  // les remplace. Rendu conservé côté ObjetNode pour ne pas casser l'affichage
  // des schémas déjà enregistrés qui contiennent encore ces kind.
  const outilsBallon = [
    { key: 'ballon', label: '⚽', title: 'Ballon' },
    { key: 'ballon-x5', label: '⚽×5', title: 'Série de 5 ballons (posés directement, sans passer par le picker de quantité)' },
  ]
  // Deux aperçus de taille différente (plutôt que le même 🥅 pour les deux,
  // impossible à distinguer autrement qu'au survol du titre) — proportions
  // alignées sur cageW/cageH réels d'ObjetNode (30×18 / 50×27).
  const outilsCages = [
    { key: 'petite_cage', title: 'Petite cage (double-clic pour pivoter)', apercu: <svg width="22" height="14" viewBox="0 0 30 18"><rect x="2" y="2" width="26" height="14" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M2 16 L6 18 L24 18 L28 16" stroke="currentColor" strokeWidth="1" strokeDasharray="2,1.5" fill="none"/></svg> },
    { key: 'grande_cage', title: 'Grande cage (double-clic pour pivoter)', apercu: <svg width="30" height="17" viewBox="0 0 50 27"><rect x="2" y="2" width="46" height="23" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M2 25 L8 27 L42 27 L48 25" stroke="currentColor" strokeWidth="1" strokeDasharray="2,1.5" fill="none"/></svg> },
  ]

  // Matériel tactique : cliquer une vignette active l'outil (comme les autres
  // objets ci-dessus), puis un clic sur le terrain le pose — même logique de
  // placement que le reste du plateau, pas de drag & drop natif depuis ce panneau.
  const outilsMateriel = [
    { key: 'coupelle_rouge', title: 'Coupelle rouge', apercu: <svg width="26" height="14" viewBox="0 0 24 12"><ellipse cx="12" cy="6" rx="11" ry="5" fill="#e53e3e" stroke="#c53030" strokeWidth="1"/></svg> },
    { key: 'coupelle_jaune', title: 'Coupelle jaune', apercu: <svg width="26" height="14" viewBox="0 0 24 12"><ellipse cx="12" cy="6" rx="11" ry="5" fill="#ecc94b" stroke="#d69e2e" strokeWidth="1"/></svg> },
    { key: 'coupelle_bleue', title: 'Coupelle bleue', apercu: <svg width="26" height="14" viewBox="0 0 24 12"><ellipse cx="12" cy="6" rx="11" ry="5" fill="#3182ce" stroke="#2b6cb0" strokeWidth="1"/></svg> },
    { key: 'cone_orange', title: 'Cône orange', apercu: <svg width="18" height="26" viewBox="0 0 20 28"><polygon points="10,2 0,26 20,26" fill="#ed8936" stroke="#c05621" strokeWidth="1"/><ellipse cx="10" cy="26" rx="10" ry="3" fill="#c05621"/></svg> },
    { key: 'cone_rouge', title: 'Cône rouge', apercu: <svg width="18" height="26" viewBox="0 0 20 28"><polygon points="10,2 0,26 20,26" fill="#e53e3e" stroke="#c53030" strokeWidth="1"/><ellipse cx="10" cy="26" rx="10" ry="3" fill="#c53030"/></svg> },
    { key: 'cerceau', title: 'Cerceau', apercu: <svg width="26" height="26" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="none" stroke="#38a169" strokeWidth="3.5"/></svg> },
    { key: 'echelle', title: 'Échelle', apercu: <svg width="14" height="30" viewBox="0 0 30 80"><rect x="3" y="2" width="4" height="76" rx="2" fill="#805ad5"/><rect x="23" y="2" width="4" height="76" rx="2" fill="#805ad5"/><rect x="3" y="8" width="24" height="3" rx="1" fill="#b794f4"/><rect x="3" y="30" width="24" height="3" rx="1" fill="#b794f4"/><rect x="3" y="52" width="24" height="3" rx="1" fill="#b794f4"/><rect x="3" y="74" width="24" height="3" rx="1" fill="#b794f4"/></svg> },
    { key: 'echelle_h', title: 'Échelle (horizontal)', apercu: <svg width="30" height="14" viewBox="0 0 80 30"><rect x="2" y="3" width="76" height="4" rx="2" fill="#805ad5"/><rect x="2" y="23" width="76" height="4" rx="2" fill="#805ad5"/><rect x="8" y="3" width="3" height="24" rx="1" fill="#b794f4"/><rect x="30" y="3" width="3" height="24" rx="1" fill="#b794f4"/><rect x="52" y="3" width="3" height="24" rx="1" fill="#b794f4"/><rect x="74" y="3" width="3" height="24" rx="1" fill="#b794f4"/></svg> },
    { key: 'haie', title: 'Haie', apercu: <svg width="26" height="20" viewBox="0 0 40 30"><path d="M4 26 L7 12 L13 8 L27 8 L33 12 L36 26" stroke="#22c55e" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/><line x1="2" y1="28" x2="6" y2="25" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round"/><line x1="38" y1="28" x2="34" y2="25" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round"/></svg> },
    { key: 'barre', title: 'Barre', apercu: <svg width="30" height="10" viewBox="0 0 50 12"><rect x="2" y="3" width="46" height="6" rx="3" fill="#f6ad55" stroke="#dd6b20" strokeWidth="1"/></svg> },
  ]

  const btnStyle = (active) => ({
    width: '38px', height: '38px', borderRadius: '8px', border: active ? '1px solid #4ade80' : `1px solid ${colors.border.default}`,
    background: active ? '#4ade8020' : colors.background.surface, color: active ? '#4ade80' : colors.text.secondary, fontSize: '16px',
    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontFamily: 'Barlow, sans-serif',
  })

  // Empêche de glisser un joueur/joker/objet hors du terrain — Konva n'a
  // aucune contrainte native, dragBoundFunc est le mécanisme prévu pour ça
  // (appliqué en direct pendant le drag, pas seulement au drop).
  const dragBound = (pos) => ({
    x: Math.max(ELEMENT_DRAG_MARGIN, Math.min(width - ELEMENT_DRAG_MARGIN, pos.x)),
    y: Math.max(ELEMENT_DRAG_MARGIN, Math.min(height - ELEMENT_DRAG_MARGIN, pos.y)),
  })

  // ── Panneau joueurs droit ─────────────────────────────────────────────────
  const joueursParEquipe = Object.keys(EQUIPES_CONFIG)
    .map(eq => ({ eq, joueurs: elements.filter(e => e.type === 'joueur' && e.equipe === eq).sort((a, b) => Number(a.numero) - Number(b.numero)) }))
    .filter(g => g.joueurs.length > 0)
  const jokers = elements.filter(e => e.type === 'joker')
  const hasJoueurs = joueursParEquipe.length > 0 || jokers.length > 0

  // Style du tool actif pour preview flèche
  const estOutilLigne = tool.startsWith('ligne-')
  const arrowPreviewStyle = estOutilLigne ? tool.replace('ligne-', '') : tool.replace('fleche-', '')

  return (
    <div onClick={() => colorPickerOpen && setColorPickerOpen(null)}>
      {/* Barre du haut */}
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
        <div style={{ display: 'flex', background: colors.background.surface, borderRadius: '8px', padding: '3px' }}>
          {[['football', t('tac_football', lang)], ['foot8', t('tac_foot8', lang)], ['futsal', t('tac_futsal', lang)]].map(([v, label]) => (
            <button key={v} onClick={() => setSport(v)} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', fontSize: '12px', fontWeight: 600, cursor: 'pointer', background: sport === v ? '#4ade80' : 'transparent', color: sport === v ? '#000' : colors.text.faint }}>{label}</button>
          ))}
        </div>
        <div style={{ display: 'flex', background: colors.background.surface, borderRadius: '8px', padding: '3px' }}>
          {[['demi', t('tac_demi_terrain', lang)], ['complet', t('tac_terrain_complet', lang)]].map(([v, label]) => (
            <button key={v} onClick={() => setVue(v)} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', fontSize: '12px', fontWeight: 600, cursor: 'pointer', background: vue === v ? '#4ade80' : 'transparent', color: vue === v ? '#000' : colors.text.faint }}>{label}</button>
          ))}
        </div>
        <div style={{ display: 'flex', background: colors.background.surface, borderRadius: '8px', padding: '3px' }}>
          {[['vert', t(sport === 'futsal' ? 'tac_salle' : 'tac_vert', lang)], ['blanc', t('tac_blanc', lang)]].map(([v, label]) => (
            <button key={v} onClick={() => changerFond(v)} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', fontSize: '12px', fontWeight: 600, cursor: 'pointer', background: fond === v ? '#4ade80' : 'transparent', color: fond === v ? '#000' : colors.text.faint }}>{label}</button>
          ))}
        </div>
        <select
          onChange={e => { appliquerDispositif(e.target.value); e.target.value = '' }}
          defaultValue=""
          style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '8px', color: colors.text.secondary, fontSize: '12px', padding: '7px 10px', cursor: 'pointer' }}
        >
          <option value="">{t('tac_dispositif', lang)} ({t(EQUIPES_CONFIG[equipeActive].label, lang)})...</option>
          {sport === 'football' ? (
            <>
              <optgroup label="4 défenseurs">
                <option value="4-3-3">4-3-3</option>
                <option value="4-4-2">4-4-2</option>
                <option value="4-4-2-plat">4-4-2 plat</option>
                <option value="4-2-3-1">4-2-3-1</option>
                <option value="4-5-1">4-5-1</option>
                <option value="4-1-4-1">4-1-4-1</option>
                <option value="4-3-2-1">4-3-2-1 (arbre de Noël)</option>
              </optgroup>
              <optgroup label="3 défenseurs">
                <option value="3-4-3">3-4-3</option>
                <option value="3-5-2">3-5-2</option>
                <option value="3-4-1-2">3-4-1-2</option>
              </optgroup>
              <optgroup label="5 défenseurs">
                <option value="5-3-2">5-3-2</option>
                <option value="5-4-1">5-4-1</option>
              </optgroup>
            </>
          ) : (
            Object.keys(dispositifsDuSport(sport)).map(cle => <option key={cle} value={cle}>{cle}</option>)
          )}
        </select>
        {/* Les 4 équipes se comportent pareil : le clic ne fait que sélectionner
            l'équipe active, aucun joueur n'apparaît tout seul — il faut soit les
            poser un par un/en série (outil 👤), soit choisir un dispositif dans
            le menu ci-dessus pour poser les 11 d'un coup.
            Clic droit : ouvre la palette de couleur de l'équipe (clic gauche = sélection).
            Regroupées dans leur propre conteneur flex non-wrappable : sans ça,
            le flexWrap du conteneur parent pouvait isoler l'équipe D toute
            seule sur sa propre ligne dès que la largeur venait à manquer.
            overflowX: les 4 boutons réunis (~410px) peuvent dépasser la largeur
            d'un mobile étroit (~360-375px) — pas de flexWrap interne possible
            (casserait "toujours sur la même ligne"), donc défilement horizontal
            scopé à ce seul groupe plutôt qu'un débordement de toute la page. */}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'nowrap', overflowX: 'auto', WebkitOverflowScrolling: 'touch', maxWidth: '100%' }}>
          {Object.keys(EQUIPES_CONFIG).map(eq => {
            const couleur = equipesCouleurs[eq]
            const actif = equipeActive === eq
            return (
              <div key={eq} style={{ position: 'relative' }}>
                <button
                  onClick={() => setEquipeActive(eq)}
                  onContextMenu={e => {
                    e.preventDefault()
                    const r = e.currentTarget.getBoundingClientRect()
                    setColorPickerPos({ x: r.left, y: r.bottom + 6 })
                    setColorPickerOpen(colorPickerOpen === eq ? null : eq)
                  }}
                  style={{
                    padding: '7px 14px', borderRadius: '8px', cursor: 'pointer',
                    border: actif ? `1px solid ${couleur}` : `1px solid ${couleur}40`,
                    background: actif ? `${couleur}30` : `${couleur}15`,
                    color: couleur, fontSize: '12px', fontWeight: 700,
                    display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap',
                  }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: couleur, display: 'inline-block' }} />
                  {t(EQUIPES_CONFIG[eq].label, lang)}
                  <span style={{ fontSize: '10px', opacity: 0.5 }}>▾</span>
                </button>
                {colorPickerOpen === eq && (
                  <div onClick={e => e.stopPropagation()} style={{ position: 'fixed', top: colorPickerPos.y, left: colorPickerPos.x, zIndex: 100, background: colors.background.raised, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '10px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', boxShadow: '0 8px 32px #00000080' }}>
                    {PALETTE_COULEURS_EQUIPE.map(c => (
                      <button key={c} onClick={() => { setEquipesCouleurs(prev => ({ ...prev, [eq]: c })); setColorPickerOpen(null) }}
                        style={{ width: '28px', height: '28px', borderRadius: '6px', background: c, border: couleur === c ? '2px solid #fff' : '2px solid transparent', cursor: 'pointer' }} />
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        {/* Même bouton « Tutoriel » que les autres pages sur ordinateur et
            tablette ; simple « ? » sur téléphone, où la barre est déjà chargée. */}
        {telephone ? (
          <button onClick={() => setTourEtape(0)} title={t('tac_tour_revoir', lang)}
            style={{
              marginLeft: 'auto', width: '30px', height: '30px', borderRadius: '50%', flexShrink: 0,
              background: 'transparent', border: `1px solid ${colors.border.default}`, color: colors.text.faint,
              fontSize: '13px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
            ?
          </button>
        ) : (
          <BoutonTutoriel onClick={() => setTourEtape(0)} style={{ marginLeft: 'auto' }} />
        )}
      </div>

      {tableMissing && !isModal && (
        <div style={{ background: '#f59e0b10', border: '1px solid #f59e0b40', borderRadius: '12px', padding: '12px 16px', marginBottom: '16px', color: '#f59e0b', fontSize: '13px' }}>
          ⚠️ La table <code>tactipads</code> n'existe pas encore en base.
        </div>
      )}

      <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
        {/* Toolbar gauche */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flexShrink: 0 }}>
          <button ref={el => (tourRefs.current.select = el)} onClick={() => { setTool('select'); setPendingStart(null); setMousePos(null) }} style={btnStyle(tool === 'select')} title="Sélection [Échap]">↖</button>
          <button ref={el => (tourRefs.current.joueur = el)} onClick={() => { setTool('joueur'); setPendingStart(null); setMousePos(null) }} style={btnStyle(tool === 'joueur')} title={`Ajouter un joueur individuel (${t(EQUIPES_CONFIG[equipeActive].label, lang)})`}>👤</button>
          <div style={{ height: '1px', background: colors.border.default }} />
          <div ref={el => (tourRefs.current.fleches = el)} style={{ position: 'relative' }}>
            <button
              onClick={() => setShowFlechesPanel(v => !v)}
              title="Flèches"
              style={btnStyle(showFlechesPanel || outilsFlêches.some(o => o.key === tool))}
            >
              {outilsFlêches.find(o => o.key === tool)?.label || '→'}
            </button>
            {showFlechesPanel && (
              <div style={{
                position: 'absolute', top: 0, left: '100%', marginLeft: '8px', zIndex: 1000,
                background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '10px',
                display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', width: '108px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
              }}>
                {outilsFlêches.map(o => (
                  <button key={o.key} onClick={() => { setTool(o.key); setPendingStart(null); setMousePos(null); setShowFlechesPanel(false) }}
                    style={btnStyle(tool === o.key)} title={o.title}>{o.label}</button>
                ))}
              </div>
            )}
          </div>
          <div ref={el => (tourRefs.current.lignes = el)} style={{ position: 'relative' }}>
            <button
              onClick={() => setShowLignesPanel(v => !v)}
              title="Lignes"
              style={btnStyle(showLignesPanel || outilsLignes.some(o => o.key === tool))}
            >
              {outilsLignes.find(o => o.key === tool)?.label || iconeLignePleine}
            </button>
            {showLignesPanel && (
              <div style={{
                position: 'absolute', top: 0, left: '100%', marginLeft: '8px', zIndex: 1000,
                background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '10px',
                display: 'flex', flexDirection: 'column', gap: '8px', width: '58px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
              }}>
                {outilsLignes.map(o => (
                  <button key={o.key} onClick={() => { setTool(o.key); setPendingStart(null); setMousePos(null); setShowLignesPanel(false) }}
                    style={btnStyle(tool === o.key)} title={o.title}>{o.label}</button>
                ))}
              </div>
            )}
          </div>
          <button
            ref={el => (tourRefs.current.lien = el)}
            onClick={() => { setTool(tool === 'lien-joueurs' ? 'select' : 'lien-joueurs'); setLiaisonEnCours([]); setPendingStart(null); setMousePos(null) }}
            style={btnStyle(tool === 'lien-joueurs')}
            title="Relier des joueurs par une ligne : clique-les dans l'ordre (ex. les 4 défenseurs), puis Relier. Change la couleur avant de recommencer pour une autre ligne."
          >
            <IcoRelierJoueurs />
          </button>
          <div style={{ height: '1px', background: colors.border.default }} />
          <div ref={el => (tourRefs.current.zones = el)} style={{ position: 'relative' }}>
            <button
              onClick={() => setShowZonesPanel(v => !v)}
              title="Zones"
              style={btnStyle(showZonesPanel || outilsZones.some(o => o.key === tool))}
            >
              {iconeCarre}
            </button>
            {showZonesPanel && (
              <div style={{
                position: 'absolute', top: 0, left: '100%', marginLeft: '8px', zIndex: 1000,
                background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '10px',
                display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', width: '154px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
              }}>
                {outilsZones.map(o => (
                  <button key={o.key} onClick={() => { setTool(o.key); setPendingStart(null); setMousePos(null); setShowZonesPanel(false) }}
                    style={btnStyle(tool === o.key)} title={o.title}>{o.label}</button>
                ))}
              </div>
            )}
          </div>
          <button onClick={() => { setTool('texte'); setPendingStart(null); setMousePos(null) }} style={btnStyle(tool === 'texte')} title="Texte libre">T</button>
          <div style={{ height: '1px', background: colors.border.default }} />
          <div ref={el => (tourRefs.current.objets = el)} style={{ position: 'relative' }}>
            <button
              onClick={() => setShowBallonPanel(v => !v)}
              title="Ballon"
              style={btnStyle(showBallonPanel || outilsBallon.some(o => o.key === tool))}
            >
              ⚽
            </button>
            {showBallonPanel && (
              <div style={{
                position: 'absolute', top: 0, left: '100%', marginLeft: '8px', zIndex: 1000,
                background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '10px',
                display: 'flex', flexDirection: 'column', gap: '8px', width: '108px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
              }}>
                {outilsBallon.map(o => (
                  <button key={o.key} onClick={() => { setTool(o.key); setPendingStart(null); setMousePos(null); setShowBallonPanel(false) }}
                    style={{ ...btnStyle(tool === o.key), width: '100%', fontSize: '13px' }} title={o.title}>
                    {o.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setShowCagesPanel(v => !v)}
              title="Cages"
              style={btnStyle(showCagesPanel || outilsCages.some(o => o.key === tool))}
            >
              🥅
            </button>
            {showCagesPanel && (
              <div style={{
                position: 'absolute', top: 0, left: '100%', marginLeft: '8px', zIndex: 1000,
                background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '10px',
                display: 'flex', flexDirection: 'column', gap: '8px', width: '108px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
              }}>
                {outilsCages.map(o => (
                  <button key={o.key} onClick={() => { setTool(o.key); setPendingStart(null); setMousePos(null); setShowCagesPanel(false) }}
                    style={{ ...btnStyle(tool === o.key), width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title={o.title}>
                    {o.apercu}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div style={{ height: '1px', background: colors.border.default }} />
          <div style={{ position: 'relative' }}>
            <button
              ref={el => (tourRefs.current.materiel = el)}
              onClick={() => setShowMaterielPanel(v => !v)}
              title="Matériel"
              style={btnStyle(showMaterielPanel || outilsMateriel.some(o => o.key === tool))}
            >
              🧰
            </button>
            {showMaterielPanel && (
              <div style={{
                position: 'absolute', top: 0, left: '100%', marginLeft: '8px', zIndex: 1000,
                background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '12px',
                display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', width: '260px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
              }}>
                <div style={{ gridColumn: '1 / -1', fontSize: '10px', color: colors.text.faint, fontWeight: 700, letterSpacing: '0.5px', marginBottom: '2px' }}>
                  MATÉRIEL — clique puis pose sur le terrain
                </div>
                {outilsMateriel.map(o => (
                  <button
                    key={o.key}
                    onClick={() => { setTool(o.key); setPendingStart(null); setMousePos(null); setShowMaterielPanel(false) }}
                    title={o.title}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px',
                      background: tool === o.key ? '#4ade8020' : colors.background.raised, border: tool === o.key ? '1px solid #4ade80' : `1px solid ${colors.border.default}`,
                      borderRadius: '8px', padding: '8px 4px', cursor: 'pointer', color: colors.text.secondary, height: '52px',
                    }}
                  >
                    {o.apercu}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div style={{ height: '1px', background: colors.border.default }} />
          <div ref={el => (tourRefs.current.couleurs = el)} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {COULEURS.map(c => (
              <button key={c.val} onClick={() => setArrowColor(c.val)} title={c.label}
                style={{ width: '22px', height: '22px', borderRadius: '50%', background: c.val, border: arrowColor === c.val ? '2px solid #4ade80' : '1px solid #444', cursor: 'pointer', margin: '0 8px' }} />
            ))}
          </div>
        </div>

        {/* Canvas — flex:1/minWidth:0 pour pouvoir rétrécir dans la ligne flex
            (toolbar + canvas) au lieu de forcer sa largeur naturelle ; c'est
            ce conteneur, une fois réellement rétréci par le layout (sidebar,
            padding de la modale...), que canvasRef mesure pour dimensionner
            le Stage Konva. overflow:hidden en filet de sécurité contre tout
            débordement d'1-2px (arrondi sub-pixel). */}
        {/* touchAction:'none' empêche le navigateur d'interpréter un
            glisser tactile sur le terrain comme un scroll/pinch-zoom de la
            page, ce qui entrerait en conflit avec le drag natif de Konva. */}
        <div ref={canvasRef} style={{ position: 'relative', flex: 1, minWidth: 0, maxWidth: '1000px', overflow: 'hidden', touchAction: 'none' }}>
          {hasJoueurs && (
            <button
              onClick={() => setPanelOuvert(v => !v)}
              title={panelOuvert ? 'Masquer les joueurs' : 'Afficher les joueurs'}
              style={{
                position: 'absolute', top: '50%', right: '6px', transform: 'translateY(-50%)',
                background: colors.background.surface, border: `1px solid ${colors.border.default}`,
                borderRadius: '8px', padding: '10px 6px', cursor: 'pointer', zIndex: 10,
                color: '#4ade80', fontSize: '13px', lineHeight: 1,
              }}
            >
              {panelOuvert ? '›' : '‹'}
            </button>
          )}
          {pendingStart && (
            <p style={{ fontSize: '11px', color: '#4ade80', margin: '0 0 6px' }}>
              Clique le point d'arrivée de la flèche… <span style={{ color: colors.text.faint }}>(Échap pour annuler)</span>
            </p>
          )}
          {tool === 'lien-joueurs' && (
            <p style={{ fontSize: '11px', color: '#4ade80', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span>
                {liaisonEnCours.length === 0
                  ? "Clique les joueurs à relier, dans l'ordre…"
                  : `${liaisonEnCours.length} joueur${liaisonEnCours.length > 1 ? 's' : ''} sélectionné${liaisonEnCours.length > 1 ? 's' : ''}…`}
                {' '}<span style={{ color: colors.text.faint }}>(Échap pour annuler)</span>
              </span>
              {liaisonEnCours.length >= 2 && (
                <button onClick={validerLiaisonJoueurs} style={{ background: '#4ade80', color: '#000', border: 'none', borderRadius: '6px', padding: '3px 10px', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}>
                  ✓ Relier
                </button>
              )}
            </p>
          )}
          <Stage
            ref={stageRef}
            width={width}
            height={height}
            onClick={handleStageClick}
            onTap={handleStageClick}
            onMouseDown={handleStageMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleStageMouseUp}
            style={{ borderRadius: '12px', overflow: 'hidden', cursor: pendingStart ? 'crosshair' : 'default' }}
          >
            <Layer onDragStart={gererDragStart} onDragMove={gererDragMove} onDragEnd={gererDragEndGroupe}>
              {terrainImg && <KonvaImage image={terrainImg} width={width} height={height} listening={false} />}

              {elements.filter(e => e.type === 'zone-rect').map(e => (
                <Rect key={e.id} id={e.id} ref={n => (nodeRefs.current[e.id] = n)} x={e.x} y={e.y} width={e.width} height={e.height} rotation={e.rotation || 0}
                  fill={couleurVisible(e.color) + '40'} stroke={couleurVisible(e.color)} strokeWidth={2} draggable
                  onClick={() => { if (tool === 'select') setSelectedId(e.id) }} onTap={() => { if (tool === 'select') setSelectedId(e.id) }}
                  onDragEnd={ev => { if (groupDragRef.current) return; updateElement({ ...e, x: ev.target.x(), y: ev.target.y() }) }}
                  onTransformEnd={ev => {
                    const node = ev.target
                    updateElement({ ...e, x: node.x(), y: node.y(), rotation: node.rotation(), width: Math.max(10, node.width() * node.scaleX()), height: Math.max(10, node.height() * node.scaleY()) })
                    node.scaleX(1); node.scaleY(1)
                  }} />
              ))}
              {elements.filter(e => e.type === 'zone-cercle').map(e => (
                <Circle key={e.id} id={e.id} ref={n => (nodeRefs.current[e.id] = n)} x={e.x} y={e.y} radius={e.radius}
                  fill={couleurVisible(e.color) + '40'} stroke={couleurVisible(e.color)} strokeWidth={2} draggable
                  onClick={() => { if (tool === 'select') setSelectedId(e.id) }} onTap={() => { if (tool === 'select') setSelectedId(e.id) }}
                  onDragEnd={ev => { if (groupDragRef.current) return; updateElement({ ...e, x: ev.target.x(), y: ev.target.y() }) }}
                  onTransformEnd={ev => {
                    const node = ev.target
                    updateElement({ ...e, x: node.x(), y: node.y(), radius: Math.max(6, e.radius * node.scaleX()) })
                    node.scaleX(1); node.scaleY(1)
                  }} />
              ))}
              {elements.filter(e => e.type === 'zone-triangle').map(e => (
                <RegularPolygon key={e.id} id={e.id} ref={n => (nodeRefs.current[e.id] = n)} sides={3} x={e.x} y={e.y} radius={e.radius} rotation={e.rotation || 0}
                  fill={couleurVisible(e.color) + '40'} stroke={couleurVisible(e.color)} strokeWidth={2} draggable
                  onClick={() => { if (tool === 'select') setSelectedId(e.id) }} onTap={() => { if (tool === 'select') setSelectedId(e.id) }}
                  onDragEnd={ev => { if (groupDragRef.current) return; updateElement({ ...e, x: ev.target.x(), y: ev.target.y() }) }}
                  onTransformEnd={ev => {
                    const node = ev.target
                    updateElement({ ...e, x: node.x(), y: node.y(), rotation: node.rotation(), radius: Math.max(6, e.radius * node.scaleX()) })
                    node.scaleX(1); node.scaleY(1)
                  }} />
              ))}
              {elements.filter(e => e.type === 'fleche').map(e => {
                // Pivot = centre de la boîte englobante des points (coords absolues,
                // stockage inchangé) — nécessaire pour que la rotation Konva tourne
                // autour du centre de la flèche plutôt que du coin (0,0) du canvas.
                const xs = e.points.filter((_, i) => i % 2 === 0)
                const ys = e.points.filter((_, i) => i % 2 === 1)
                const cx = (Math.min(...xs) + Math.max(...xs)) / 2
                const cy = (Math.min(...ys) + Math.max(...ys)) / 2
                const relPoints = e.points.map((p, i) => p - (i % 2 === 0 ? cx : cy))
                return (
                  <Arrow key={e.id} id={e.id} ref={n => (nodeRefs.current[e.id] = n)}
                    x={cx} y={cy} points={relPoints} rotation={e.rotation || 0}
                    stroke={couleurVisible(e.color)} fill={couleurVisible(e.color)}
                    strokeWidth={3} hitStrokeWidth={24} tension={e.style === 'courbe' ? 0.5 : 0} dash={e.style === 'pointillee' ? [10, 5] : undefined}
                    draggable onClick={() => { if (tool === 'select') setSelectedId(e.id) }} onTap={() => { if (tool === 'select') setSelectedId(e.id) }}
                    onDblClick={() => { if (tool === 'select') flipperCourbe(e) }} onDblTap={() => { if (tool === 'select') flipperCourbe(e) }}
                    onContextMenu={ev => { ev.evt.preventDefault(); if (tool === 'select') inverserDirection(e) }}
                    onDragEnd={ev => {
                      if (groupDragRef.current) return
                      const node = ev.target
                      const dx = node.x() - cx, dy = node.y() - cy
                      updateElement({ ...e, points: e.points.map((p, i) => p + (i % 2 === 0 ? dx : dy)) })
                    }} />
                )
              })}
              {elements.filter(e => e.type === 'ligne').map(e => {
                // Même logique de pivot que les flèches, sans pointe ni tension.
                const xs = e.points.filter((_, i) => i % 2 === 0)
                const ys = e.points.filter((_, i) => i % 2 === 1)
                const cx = (Math.min(...xs) + Math.max(...xs)) / 2
                const cy = (Math.min(...ys) + Math.max(...ys)) / 2
                const relPoints = e.points.map((p, i) => p - (i % 2 === 0 ? cx : cy))
                return (
                  <Line key={e.id} id={e.id} ref={n => (nodeRefs.current[e.id] = n)}
                    x={cx} y={cy} points={relPoints} rotation={e.rotation || 0}
                    stroke={couleurVisible(e.color)} strokeWidth={3} hitStrokeWidth={24} dash={e.style === 'pointillee' ? [10, 5] : undefined}
                    draggable onClick={() => { if (tool === 'select') setSelectedId(e.id) }} onTap={() => { if (tool === 'select') setSelectedId(e.id) }}
                    onContextMenu={ev => { ev.evt.preventDefault(); if (tool === 'select') inverserDirection(e) }}
                    onDragEnd={ev => {
                      if (groupDragRef.current) return
                      const node = ev.target
                      const dx = node.x() - cx, dy = node.y() - cy
                      updateElement({ ...e, points: e.points.map((p, i) => p + (i % 2 === 0 ? dx : dy)) })
                    }} />
                )
              })}
              {tool === 'select' && selectedElement && ['fleche', 'ligne'].includes(selectedElement.type) && (
                <PoigneesExtremites element={selectedElement} onChange={updateElement} />
              )}
              {elements.filter(e => e.type === 'texte').map(e => (
                <Text key={e.id} id={e.id} ref={n => (nodeRefs.current[e.id] = n)} x={e.x} y={e.y} text={e.text} fontSize={16} fontStyle="bold" fill={couleurVisible(e.color)} draggable
                  onClick={() => { if (tool === 'select') setSelectedId(e.id) }} onTap={() => { if (tool === 'select') setSelectedId(e.id) }}
                  onDblClick={async () => { if (tool !== 'select') return; const t = await demanderTexte('Modifier le texte', e.text); if (t !== null) updateElement({ ...e, text: t }) }}
                  onDragEnd={ev => { if (groupDragRef.current) return; updateElement({ ...e, x: ev.target.x(), y: ev.target.y() }) }} />
              ))}
              {elements.filter(e => e.type === 'objet').map(e => (
                <ObjetNode key={e.id} el={e} isSelected={selectedId === e.id || selectedIds.has(e.id)} onSelect={id => { if (tool === 'select') setSelectedId(id) }}
                  onChange={updated => { if (groupDragRef.current) return; updateElement(updated) }}
                  onDelete={() => applyElements(elements.filter(x => x.id !== e.id))}
                  onRotate={() => updateElement({ ...e, rotation: ((e.rotation || 0) + 45) % 360 })}
                  dragBoundFunc={dragBound}
                />
              ))}
              {/* Rendu avant les joueurs pour que leurs pastilles recouvrent la
                  ligne au niveau des centres, plutôt que l'inverse. Points
                  recalculés à chaque rendu depuis la position courante de
                  chaque joueur (pas de x/y stockés sur l'élément) : la ligne
                  suit automatiquement un joueur déplacé ensuite. */}
              {elements.filter(e => e.type === 'lien-joueurs').map(e => {
                const pts = e.joueurIds.map(id => elements.find(x => x.id === id)).filter(Boolean)
                if (pts.length < 2) return null
                return (
                  <Line key={e.id} id={e.id} points={pts.flatMap(p => [p.x, p.y])}
                    stroke={couleurVisible(e.color)} strokeWidth={3} lineCap="round" lineJoin="round" hitStrokeWidth={16}
                    onClick={() => { if (tool === 'select') setSelectedId(e.id) }} onTap={() => { if (tool === 'select') setSelectedId(e.id) }} />
                )
              })}
              {elements.filter(e => e.type === 'joueur' || e.type === 'joker').map(e => (
                <JoueurNode key={e.id} el={e} isSelected={selectedId === e.id || selectedIds.has(e.id) || liaisonEnCours.includes(e.id)}
                  onSelect={id => { if (tool === 'select') setSelectedId(id); else if (tool === 'lien-joueurs') toggleLiaisonJoueur(id) }}
                  onChange={updated => { if (groupDragRef.current) return; updateElement(updated) }}
                  onEdit={editerJoueur} couleurs={equipesCouleurs} dragBoundFunc={dragBound} fond={fond} papier={rendrePapier} />
              ))}

              {/* ── Rectangle de sélection multiple en cours de glisser ────────── */}
              {selectionBox && (
                <Rect
                  x={selectionBox.x} y={selectionBox.y} width={selectionBox.w} height={selectionBox.h}
                  fill="#60a5fa15" stroke="#60a5fa" strokeWidth={1.5} dash={[6, 4]} listening={false}
                />
              )}

              {/* ── Preview flèche/ligne en temps réel ──────────────────── */}
              {pendingStart && mousePos && ['fleche-droite', 'fleche-courbe', 'fleche-pointillee', 'fleche-dribble', 'ligne-pleine', 'ligne-pointillee'].includes(tool) && (
                <>
                  {/* Point de départ */}
                  <Circle x={pendingStart.x} y={pendingStart.y} radius={5} fill={arrowColor} opacity={0.8} listening={false} />
                  {/* Flèche/ligne preview — une ligne n'a pas de pointe (pointerLength/Width à 0) */}
                  <Arrow
                    points={computeArrowPoints(
                      arrowPreviewStyle,
                      pendingStart.x, pendingStart.y,
                      mousePos.x, mousePos.y
                    )}
                    stroke={arrowColor}
                    fill={arrowColor}
                    strokeWidth={2}
                    opacity={0.5}
                    dash={[6, 4]}
                    tension={arrowPreviewStyle === 'courbe' ? 0.5 : 0}
                    listening={false}
                    pointerLength={estOutilLigne ? 0 : 10}
                    pointerWidth={estOutilLigne ? 0 : 8}
                  />
                </>
              )}

              <Transformer
                ref={trRef}
                flipEnabled={false}
                rotateEnabled={['zone-rect', 'zone-triangle'].includes(selectedElement?.type)}
                resizeEnabled={['zone-rect', 'zone-cercle', 'zone-triangle'].includes(selectedElement?.type)}
                keepRatio={selectedElement?.type === 'zone-cercle' || selectedElement?.type === 'zone-triangle'}
                borderStroke="#4ade80"
                anchorStroke="#4ade80"
                anchorSize={8}
              />
            </Layer>

            {/* ── Layer flèches de déplacement vers l'étape suivante ── */}
            {showMovementArrows && !playing && sequences.length > 1 && etapeActive < sequences.length - 1 && (
              <Layer listening={false}>
                {elements.filter(el => el.type === 'joueur').map(el => {
                  const nextElems = sequences[etapeActive + 1] || []
                  const target = nextElems.find(e => e.id === el.id)
                  if (!target) return null
                  const dx = target.x - el.x
                  const dy = target.y - el.y
                  if (Math.sqrt(dx * dx + dy * dy) < 10) return null
                  const color = equipesCouleurs[el.equipe] ?? EQUIPES_CONFIG.A.color
                  return (
                    <Arrow key={`mv-${el.id}`}
                      points={[el.x, el.y, target.x, target.y]}
                      stroke={color} fill={color}
                      strokeWidth={2.5} opacity={0.65}
                      dash={[8, 5]}
                      pointerLength={10} pointerWidth={8}
                    />
                  )
                }).filter(Boolean)}
              </Layer>
            )}
          </Stage>

          {/* Panneau de modification de l'élément sélectionné (flèche/zone/texte —
              tout élément avec un champ color) : sur desktop le Transformer sur le
              canvas suffit pour recolorer/redimensionner, mais ses poignées sont
              difficiles à viser au doigt — ce panneau donne un accès tactile direct
              à la couleur et à la suppression, sous le terrain. */}
          {selectedElement && 'color' in selectedElement && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px', padding: '8px 12px', background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', color: colors.text.faint, fontWeight: 700 }}>COULEUR</span>
              {COULEURS.map(c => (
                <button key={c.val} onClick={() => updateElement({ ...selectedElement, color: c.val })} title={c.label}
                  style={{ width: '26px', height: '26px', borderRadius: '50%', background: c.val, border: selectedElement.color === c.val ? '2px solid #4ade80' : '1px solid #444', cursor: 'pointer' }} />
              ))}
              <button onClick={supprimerSelection} style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#ef444420', color: '#ef4444', border: '1px solid #ef444440', borderRadius: '8px', padding: '6px 12px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                <IcoCorbeille /> Supprimer
              </button>
            </div>
          )}

          {/* Actions */}
          <div ref={el => (tourRefs.current.actions = el)} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginTop: '12px', padding: '10px', background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: '12px' }}>
            <button onClick={undo} disabled={!history.length} title="Ctrl+Z" style={{ ...btnStyle(false), width: 'auto', padding: '0 12px', opacity: history.length ? 1 : 0.4 }}><IcoAnnuler /> {t('tac_undo', lang)}</button>
            <button onClick={redo} disabled={!future.length} title="Ctrl+Y" style={{ ...btnStyle(false), width: 'auto', padding: '0 12px', opacity: future.length ? 1 : 0.4 }}><IcoRetablir /> {t('tac_redo', lang)}</button>
            <button onClick={supprimerSelection} disabled={!selectedId} title="Suppr" style={{ ...btnStyle(false), width: 'auto', padding: '0 12px', opacity: selectedId ? 1 : 0.4 }}><IcoCorbeille /> {t('btn_supprimer', lang)}</button>
            {selectedIds.size > 0 && (
              <button
                onClick={() => { applyElements(elements.filter(el => !selectedIds.has(el.id))); setSelectedIds(new Set()) }}
                title="Suppr"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#ef444420', color: '#ef4444', border: '1px solid #ef444440', borderRadius: '8px', padding: '0 14px', height: '38px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                <IcoCorbeille /> Supprimer {selectedIds.size} élément{selectedIds.size > 1 ? 's' : ''}
              </button>
            )}
            {/* Raccourci lecture — le même bouton existe plus bas dans "Séquences",
                mais sur mobile cette section peut demander de scroller pour l'atteindre. */}
            {sequences.length > 1 && (
              !playing ? (
                <button onClick={lire} style={{ ...btnStyle(false), width: 'auto', padding: '0 14px', color: '#4ade80', fontWeight: 700 }}><IcoLecture /> Lire</button>
              ) : (
                <button onClick={stopLecture} style={{ ...btnStyle(false), width: 'auto', padding: '0 14px', color: '#ef4444', fontWeight: 700 }}><IcoStopCarre /> Stop</button>
              )
            )}
            <span style={{ flex: 1 }} />
            <button onClick={exportPNG} style={{ ...btnStyle(false), width: 'auto', padding: '0 12px', color: '#60a5fa' }}><IcoTelecharger /> {t('tac_export_png', lang)}</button>
            <button onClick={() => confirmerPuis('tout-effacer', toutEffacer)} style={{ ...btnStyle(false), width: 'auto', padding: '0 12px', color: boutonArme === 'tout-effacer' ? '#fff' : '#ef4444', background: boutonArme === 'tout-effacer' ? '#ef4444' : undefined, fontWeight: boutonArme === 'tout-effacer' ? 700 : undefined }}><IcoGomme /> {boutonArme === 'tout-effacer' ? 'Confirmer ?' : t('tac_tout_effacer', lang)}</button>
          </div>

          {/* Séquences */}
          <div ref={el => (tourRefs.current.sequences = el)} style={{ marginTop: '10px', padding: '12px', background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: '12px' }}>
            <p style={{ margin: '0 0 10px', fontSize: '11px', fontWeight: 800, letterSpacing: '1.2px', textTransform: 'uppercase', color: colors.text.secondary }}>Animation · {sequences.length} étape{sequences.length > 1 ? 's' : ''}</p>

            {/* Ligne 1 : étapes + boutons navigation */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
              {sequences.map((_, i) => (
                <button key={i} onClick={() => allerEtape(i)} disabled={playing}
                  style={{ padding: '6px 12px', borderRadius: '8px', border: i === etapeActive ? '1px solid #4ade80' : `1px solid ${colors.border.default}`, background: i === etapeActive ? '#4ade8020' : colors.background.surface, color: i === etapeActive ? '#4ade80' : colors.text.secondary, fontSize: '12px', fontWeight: 600, cursor: playing ? 'default' : 'pointer' }}>
                  {t('tac_etape', lang)} {i + 1}
                </button>
              ))}
              <button onClick={ajouterEtape} disabled={playing} style={{ ...btnStyle(false), width: 'auto', padding: '0 12px' }}>{t('tac_ajouter_etape', lang)}</button>
              <button onClick={dupliquerEtape} disabled={playing} style={{ ...btnStyle(false), width: 'auto', padding: '0 12px', color: '#a78bfa' }}><IcoCopier /> {t('tac_dupliquer', lang)}</button>
              {sequences.length > 1 && (
                <button onClick={() => supprimerEtape(etapeActive)} disabled={playing}
                  style={{ ...btnStyle(false), width: 'auto', padding: '0 12px', color: '#ef4444' }}>
                  <IcoCorbeille /> {t('tac_etape', lang)}
                </button>
              )}
            </div>

            {/* Ligne 2 : lecture + prev/next + vitesse + durée + flèches */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button onClick={() => { stopLecture(); allerEtape(0) }} disabled={playing || etapeActive === 0}
                style={{ ...btnStyle(false), width: 'auto', padding: '0 10px', opacity: etapeActive === 0 ? 0.3 : 1 }}><IcoPremier /></button>
              <button onClick={() => allerEtape(etapeActive - 1)} disabled={playing || etapeActive === 0}
                style={{ ...btnStyle(false), width: 'auto', padding: '0 10px', opacity: etapeActive === 0 ? 0.3 : 1 }}><IcoPrec /></button>

              {!playing ? (
                <button onClick={lire} disabled={sequences.length < 2}
                  style={{ ...btnStyle(false), width: 'auto', padding: '0 16px', color: '#4ade80', opacity: sequences.length < 2 ? 0.4 : 1, fontWeight: 700 }}>
                  <IcoLecture /> Lire
                </button>
              ) : (
                <button onClick={stopLecture}
                  style={{ ...btnStyle(false), width: 'auto', padding: '0 16px', color: '#ef4444', fontWeight: 700 }}>
                  <IcoStopCarre /> Stop
                </button>
              )}

              <button onClick={() => allerEtape(etapeActive + 1)} disabled={playing || etapeActive >= sequences.length - 1}
                style={{ ...btnStyle(false), width: 'auto', padding: '0 10px', opacity: etapeActive >= sequences.length - 1 ? 0.3 : 1 }}><IcoSuiv /></button>
              <button onClick={() => { stopLecture(); allerEtape(sequences.length - 1) }} disabled={playing || etapeActive >= sequences.length - 1}
                style={{ ...btnStyle(false), width: 'auto', padding: '0 10px', opacity: etapeActive >= sequences.length - 1 ? 0.3 : 1 }}><IcoDernier /></button>

              {/* Vitesse */}
              <div style={{ display: 'flex', gap: 3, background: colors.background.sunken, borderRadius: 8, padding: 3 }}>
                {[0.5, 1, 1.5, 2].map(s => (
                  <button key={s} onClick={() => setAnimSpeed(s)}
                    style={{ ...btnStyle(animSpeed === s), width: 'auto', padding: '0 8px', fontSize: 11, height: 30 }}>
                    {s}x
                  </button>
                ))}
              </div>

              {/* Durée de l'étape active */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ fontSize: 11, color: colors.text.faint }}>Durée :</span>
                <input type="number" min={300} max={8000} step={100}
                  value={stepDurations[etapeActive] ?? 2000}
                  onChange={e => setStepDurations(prev => ({ ...prev, [etapeActive]: Math.max(300, parseInt(e.target.value) || 2000) }))}
                  style={{ width: 68, background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: 6, padding: '4px 6px', color: colors.text.secondary, fontSize: 11, fontFamily: 'Barlow, sans-serif', outline: 'none' }} />
                <span style={{ fontSize: 11, color: colors.text.faint }}>ms</span>
              </div>

              {/* Toggle flèches de déplacement */}
              <button onClick={() => setShowMovementArrows(v => !v)}
                style={{ ...btnStyle(showMovementArrows), width: 'auto', padding: '0 12px', fontSize: 11 }}>
                <IcoFleche /> Flèches {showMovementArrows ? 'affichées' : 'masquées'}
              </button>

              <button onClick={exportGIF} disabled={sequences.length < 2 || playing}
                style={{ ...btnStyle(false), width: 'auto', padding: '0 12px', color: '#a78bfa', opacity: sequences.length < 2 ? 0.4 : 1 }}>
                <IcoFilm /> Export GIF
              </button>
            </div>
          </div>

          {isModal ? (
            <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
              <button onClick={validerSchema} style={{ background: '#4ade80', color: '#000', border: 'none', borderRadius: '8px', padding: '10px 20px', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>Valider le schéma</button>
              <button onClick={() => onFermer?.()} style={{ background: 'transparent', border: `1px solid ${colors.border.strong}`, color: colors.text.faint, borderRadius: '8px', padding: '10px 16px', fontSize: '13px', cursor: 'pointer' }}>Fermer sans enregistrer</button>
            </div>
          ) : lectureSeule ? (
            <p style={{ margin: '14px 0 0', fontSize: '12px', color: colors.text.faint }}>Consultation : les schémas de l'éducateur sont en lecture seule.</p>
          ) : (
            <div style={{ display: 'flex', gap: '8px', marginTop: '10px', alignItems: 'center', flexWrap: 'wrap', padding: '10px', background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: '12px' }}>
              <input value={nomSchema} onChange={e => setNomSchema(e.target.value)} placeholder="Nom du schéma"
                style={{ flex: 1, minWidth: '160px', background: colors.background.sunken, border: `1px solid ${colors.border.default}`, borderRadius: '8px', padding: '8px 12px', color: colors.text.primary, fontSize: '13px' }} />
              {dossiers.length > 0 && (
                <select value={dossierSauvegarde} onChange={e => setDossierSauvegarde(e.target.value)}
                  style={{ background: colors.background.sunken, border: `1px solid ${colors.border.default}`, borderRadius: '8px', color: colors.text.secondary, fontSize: '12px', padding: '8px 10px', cursor: 'pointer' }}>
                  <option value="">Sans dossier</option>
                  {dossiers.map(d => <option key={d.id} value={d.id}>{d.nom}</option>)}
                </select>
              )}
              <button onClick={sauvegarderSchema} disabled={savingSchema || tableMissing} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', background: '#4ade80', color: '#000', border: 'none', borderRadius: '8px', padding: '9px 16px', fontWeight: 700, fontSize: '13px', cursor: 'pointer', opacity: tableMissing ? 0.4 : 1 }}>
                <IcoDisquette />{savingSchema ? '...' : currentSchemaId ? 'Mettre à jour' : 'Sauvegarder'}
              </button>
              {currentSchemaId && (
                <button onClick={() => { setCurrentSchemaId(null); setNomSchema(''); setDossierSauvegarde('') }} style={{ background: 'transparent', border: `1px solid ${colors.border.strong}`, color: colors.text.faint, borderRadius: '8px', padding: '9px 14px', fontSize: '13px', cursor: 'pointer' }}>Nouveau</button>
              )}
            </div>
          )}
        </div>

        {/* ── NOUVEAU : panneau joueurs à droite ──────────────────────────── */}
        {hasJoueurs && panelOuvert && (
          <div style={{ width: 170, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {joueursParEquipe.map(({ eq, joueurs }) => (
              <div key={eq}>
                <div style={{ color: equipesCouleurs[eq], fontSize: 11, fontWeight: 700, letterSpacing: '0.05em', marginBottom: 6 }}>{EQUIPES_CONFIG[eq].emoji} {t(EQUIPES_CONFIG[eq].label, lang)}</div>
                {joueurs.map(j => (
                  <div key={j.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <div style={{ width: 22, height: 22, borderRadius: j.gardien ? 4 : '50%', background: equipesCouleurs[eq], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#000', flexShrink: 0 }}>
                      {j.numero}
                    </div>
                    <input
                      value={j.nom || ''}
                      onChange={e => renommerJoueur(j.id, e.target.value)}
                      placeholder={j.gardien ? 'Gardien' : `Joueur ${j.numero}`}
                      style={{ flex: 1, background: colors.background.surface, border: `1px solid ${selectedId === j.id ? equipesCouleurs[eq] : colors.border.default}`, borderRadius: 6, padding: '4px 8px', color: colors.text.primary, fontSize: 11, width: '100%', boxSizing: 'border-box' }}
                      onFocus={() => setSelectedId(j.id)}
                    />
                  </div>
                ))}
              </div>
            ))}
            {jokers.length > 0 && (
              <div>
                <div style={{ color: '#e5e7eb', fontSize: 11, fontWeight: 700, letterSpacing: '0.05em', marginBottom: 6 }}>JOKERS</div>
                {jokers.map(j => (
                  <div key={j.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'rgba(255,255,255,0.55)', border: '1px dashed #000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#000', flexShrink: 0 }}>
                      ★
                    </div>
                    <input
                      value={j.nom || ''}
                      onChange={e => renommerJoueur(j.id, e.target.value)}
                      placeholder="Joker"
                      style={{ flex: 1, background: colors.background.surface, border: `1px solid ${selectedId === j.id ? '#e5e7eb' : colors.border.default}`, borderRadius: 6, padding: '4px 8px', color: colors.text.primary, fontSize: 11, width: '100%', boxSizing: 'border-box' }}
                      onFocus={() => setSelectedId(j.id)}
                    />
                  </div>
                ))}
              </div>
            )}
            {/* Raccourcis clavier */}
            <div style={{ borderTop: `1px solid ${colors.border.subtle}`, paddingTop: 10 }}>
              <div style={{ color: colors.text.disabled, fontSize: 10, lineHeight: 1.7 }}>
                <div><kbd style={{ background: colors.background.raised, padding: '1px 4px', borderRadius: 3 }}>Suppr</kbd> Effacer</div>
                <div><kbd style={{ background: colors.background.raised, padding: '1px 4px', borderRadius: 3 }}>Ctrl+Z</kbd> Annuler</div>
                <div><kbd style={{ background: colors.background.raised, padding: '1px 4px', borderRadius: 3 }}>Ctrl+D</kbd> Dupliquer</div>
                <div><kbd style={{ background: colors.background.raised, padding: '1px 4px', borderRadius: 3 }}>Échap</kbd> Désélectionner</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bibliothèque */}
      {!isModal && (() => {
        const schemasAffiches = dossierActif === null ? schemas : schemas.filter(s => s.dossier_id === dossierActif)
        return (
          <div style={{ marginTop: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', marginBottom: '12px' }}>
              <p style={{ margin: 0, fontSize: '11px', fontWeight: 800, letterSpacing: '1.2px', textTransform: 'uppercase', color: colors.text.secondary }}>{lectureSeule ? 'Schémas de l\'éducateur' : 'Mes schémas'}</p>
              {schemas.length > 0 && <span style={{ fontSize: '12px', color: colors.text.faint }}>{schemas.length}</span>}
            </div>

            {(dossiers.length > 0 || showAddDossier || !lectureSeule) && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '14px' }}>
                <button onClick={() => setDossierActif(null)}
                  style={{ background: dossierActif === null ? '#4ade801f' : 'transparent', border: `1px solid ${dossierActif === null ? '#4ade8070' : colors.border.default}`, color: dossierActif === null ? '#4ade80' : colors.text.faint, borderRadius: '18px', padding: '6px 13px', fontSize: '12px', fontWeight: dossierActif === null ? 700 : 500, cursor: 'pointer' }}>
                  Tous <span style={{ fontWeight: 700, marginLeft: '3px' }}>{schemas.length}</span>
                </button>
                {dossiers.map(d => {
                  const count = schemas.filter(s => s.dossier_id === d.id).length
                  const actif = dossierActif === d.id
                  return (
                    <div key={d.id} style={{ display: 'inline-flex', alignItems: 'center', background: actif ? `${d.couleur}1f` : 'transparent', border: `1px solid ${actif ? d.couleur + '70' : colors.border.default}`, borderRadius: '18px' }}>
                      <button onClick={() => setDossierActif(d.id)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: actif ? d.couleur : colors.text.faint, padding: lectureSeule ? '6px 13px' : '6px 4px 6px 12px', fontSize: '12px', fontWeight: actif ? 700 : 500, cursor: 'pointer' }}>
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: d.couleur }} />{d.nom} <span style={{ fontWeight: 700 }}>{count}</span>
                      </button>
                      {!lectureSeule && <button onClick={() => confirmerPuis('dossier:' + d.id, () => supprimerDossier(d.id))} title={boutonArme === 'dossier:' + d.id ? 'Les schémas du dossier ne sont pas supprimés. Clique à nouveau pour confirmer.' : 'Supprimer le dossier'}
                        style={boutonArme === 'dossier:' + d.id
                          ? { background: '#ef4444', border: 'none', color: '#fff', padding: '4px 8px', margin: '0 4px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, lineHeight: 1, cursor: 'pointer' }
                          : { background: 'none', border: 'none', color: colors.text.faint, padding: '6px 10px 6px 4px', fontSize: '13px', lineHeight: 1, cursor: 'pointer' }}>{boutonArme === 'dossier:' + d.id ? 'Confirmer ?' : '×'}</button>}
                    </div>
                  )
                })}
                {lectureSeule ? null : showAddDossier ? (
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    <input autoFocus value={newDossierNom} onChange={e => setNewDossierNom(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && ajouterDossier()}
                      placeholder="Nom du dossier" style={{ background: colors.background.sunken, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', color: colors.text.primary, padding: '6px 10px', fontSize: '12px', width: '140px' }} />
                    <button onClick={ajouterDossier} style={{ background: '#4ade80', border: 'none', borderRadius: '8px', color: '#000', fontWeight: 700, fontSize: '12px', padding: '6px 10px', cursor: 'pointer' }}>OK</button>
                    <button onClick={() => { setShowAddDossier(false); setNewDossierNom('') }} style={{ background: 'none', border: 'none', color: colors.text.faint, fontSize: '12px', cursor: 'pointer' }}>Annuler</button>
                  </div>
                ) : (
                  <button onClick={() => setShowAddDossier(true)} style={{ background: 'none', border: `1px dashed ${colors.border.strong}`, borderRadius: '18px', color: colors.text.faint, fontSize: '12px', fontWeight: 600, padding: '6px 13px', cursor: 'pointer' }}>+ {dossiers.length ? 'Dossier' : 'Créer un dossier'}</button>
                )}
              </div>
            )}

            {loadingSchemas ? (
              <p style={{ color: colors.text.disabled, fontSize: '13px' }}>Chargement...</p>
            ) : schemasAffiches.length === 0 ? (
              <div style={{ background: colors.background.surface, border: `1px dashed ${colors.border.default}`, borderRadius: '12px', padding: '28px 20px', textAlign: 'center' }}>
                <p style={{ margin: 0, color: colors.text.faint, fontSize: '13px' }}>{schemas.length === 0 ? 'Aucun schéma sauvegardé pour l\'instant.' : 'Aucun schéma dans ce dossier.'}</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '10px' }}>
                {schemasAffiches.map(s => {
                  const dossier = dossiers.find(d => d.id === s.dossier_id)
                  const nbEtapes = s.schema?.sequences?.length || 1
                  const nbJoueurs = (s.schema?.elements || []).filter(el => el.type === 'joueur').length
                  const enCours = currentSchemaId === s.id
                  const btnPetit = (couleur, actif) => ({ display: 'inline-flex', alignItems: 'center', gap: '5px', background: actif ? couleur + '1f' : 'transparent', border: `1px solid ${actif ? couleur + '70' : colors.border.default}`, color: actif ? couleur : colors.text.secondary, padding: '6px 10px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', fontFamily: 'Barlow, sans-serif' })
                  return (
                    <div key={s.id} style={{ background: colors.background.surface, border: `1px solid ${enCours ? '#60a5fa70' : colors.border.subtle}`, borderLeft: `3px solid ${dossier?.couleur || colors.border.strong}`, borderRadius: '12px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                        <span style={{ width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#4ade801a', color: '#4ade80', flexShrink: 0 }}><IcoSchema /></span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ margin: 0, fontWeight: 700, fontSize: '14px', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{s.nom || 'Sans titre'}</p>
                          <p style={{ margin: '4px 0 0', fontSize: '11px', color: colors.text.faint }}>
                            {new Date(s.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                            {` · ${nbEtapes} étape${nbEtapes > 1 ? 's' : ''}`}
                            {nbJoueurs > 0 ? ` · ${nbJoueurs} joueur${nbJoueurs > 1 ? 's' : ''}` : ''}
                          </p>
                          {(dossier || s.partage || s.visible_joueurs) && (
                            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '6px' }}>
                              {dossier && <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', color: dossier.couleur, background: dossier.couleur + '1a' }}>{dossier.nom}</span>}
                              {s.visible_joueurs && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', color: '#4ade80', background: '#4ade801a' }}><IcoJoueurs />{(() => { const nomCat = categories.find(c => c.id === s.categorie_id)?.nom; return nomCat ? `Accès joueurs · ${nomCat}` : 'Accès joueurs' })()}</span>}
                              {s.partage && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', color: '#a78bfa', background: '#a78bfa1a' }}><IcoLien />Partagé</span>}
                            </div>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <button onClick={() => chargerSchema(s)} style={{ ...btnPetit('#60a5fa', true) }}>{enCours ? 'Ouvert' : 'Ouvrir'}</button>
                        {!lectureSeule && <>
                        <button onClick={() => renommerSchema(s)} title="Renommer" style={btnPetit(colors.text.secondary, false)}><IcoCrayon />Renommer</button>
                        <button onClick={() => toggleVisibleJoueurs(s)} title={s.visible_joueurs ? 'Visible par les joueurs — cliquer pour masquer' : 'Rendre visible aux joueurs'} style={btnPetit('#4ade80', s.visible_joueurs)}>
                          <IcoJoueurs />{s.visible_joueurs ? 'Visible' : 'Masqué'}
                        </button>
                        <button onClick={() => partagerSchema(s.id)} style={btnPetit('#a78bfa', false)}><IcoLien />Partager</button>
                        <button onClick={() => confirmerPuis('schema:' + s.id, () => supprimerSchema(s.id))} title="Supprimer" style={{ ...btnPetit('#ef4444', false), marginLeft: 'auto', color: boutonArme === 'schema:' + s.id ? '#fff' : '#ef4444', borderColor: '#ef444440', background: boutonArme === 'schema:' + s.id ? '#ef4444' : 'transparent' }}><IcoCorbeille />{boutonArme === 'schema:' + s.id && ' Confirmer ?'}</button>
                        </>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )
      })()}

      {/* ── Picker "Ajouter un joueur" — ouvert par l'outil 👤, positionné au clic ── */}
      {showPickerJoueur && (
        <>
          <div onClick={() => setShowPickerJoueur(false)} style={{ position: 'fixed', inset: 0, zIndex: 499 }} />
          <div style={{
            position: 'fixed', top: pickerScreenPos.y, left: pickerScreenPos.x,
            background: colors.background.surface, border: `1px solid ${colors.border.default}`,
            borderRadius: '12px', padding: '12px', zIndex: 500,
            minWidth: '220px', maxHeight: '320px', overflowY: 'auto',
            boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          }}>
            <div style={{ fontSize: '11px', color: colors.text.faint, marginBottom: '8px', fontWeight: '700' }}>
              AJOUTER UN JOUEUR — {EQUIPES_CONFIG[equipeActive].emoji} {t(EQUIPES_CONFIG[equipeActive].label, lang)}
            </div>

            <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
              <input
                value={pickerNumero} onChange={e => setPickerNumero(e.target.value)}
                placeholder="N°" style={{ width: '44px', background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: '6px', color: colors.text.primary, padding: '6px', fontSize: '12px', textAlign: 'center' }}
              />
              <input
                value={pickerNom} onChange={e => setPickerNom(e.target.value)}
                placeholder="Nom (optionnel)" style={{ flex: 1, background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: '6px', color: colors.text.primary, padding: '6px 8px', fontSize: '12px' }}
                onKeyDown={e => e.key === 'Enter' && ajouterJoueurIndividuel()}
              />
            </div>
            <button onClick={() => ajouterJoueurIndividuel()}
              style={{ display: 'block', width: '100%', padding: '6px', marginBottom: '10px', background: '#4ade8020', border: '1px solid #4ade8050', color: '#4ade80', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}>
              + Ajouter ce joueur
            </button>

            {/* Ajout rapide par nombre — pose n joueurs numérotés à la suite en une fois */}
            <div style={{ borderTop: `1px solid ${colors.border.default}`, margin: '4px 0 8px' }} />
            <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', alignItems: 'center' }}>
              <input
                type="number" min="1" value={pickerNbJoueurs} onChange={e => setPickerNbJoueurs(e.target.value)}
                style={{ width: '44px', background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: '6px', color: colors.text.primary, padding: '6px', fontSize: '12px', textAlign: 'center' }}
              />
              <button onClick={ajouterJoueursMultiples}
                style={{ flex: 1, padding: '6px', background: '#4ade8020', border: '1px solid #4ade8050', color: '#4ade80', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}>
                + Ajouter en série
              </button>
            </div>
            <button onClick={ajouterJoker}
              style={{ display: 'block', width: '100%', padding: '6px', marginBottom: '8px', background: '#ffffff12', border: '1px dashed #ffffff50', color: '#e5e7eb', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}>
              ★ + Joker
            </button>

            {joueursEquipe.length > 0 && (
              <>
                <div style={{ borderTop: `1px solid ${colors.border.default}`, margin: '4px 0 8px' }} />
                <div style={{ fontSize: '10px', color: colors.text.faint, marginBottom: '4px' }}>OU DEPUIS L'EFFECTIF</div>
                {joueursEquipe.map(j => (
                  <button key={j.id} onClick={() => ajouterJoueurIndividuel(j)}
                    style={{ display: 'block', width: '100%', padding: '6px 8px', background: 'transparent', border: 'none', color: colors.text.secondary, textAlign: 'left', cursor: 'pointer', borderRadius: '6px', fontSize: '13px' }}
                    onMouseEnter={e => { e.currentTarget.style.background = colors.background.raised }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}>
                    {j.numero_maillot ? `#${j.numero_maillot} ` : ''}{j.prenom} {j.nom}
                    {j.poste && <span style={{ color: colors.text.faint, fontSize: '11px' }}> ({j.poste})</span>}
                  </button>
                ))}
              </>
            )}

            <button onClick={() => setShowPickerJoueur(false)}
              style={{ marginTop: '8px', width: '100%', padding: '6px', background: colors.background.raised, border: `1px solid ${colors.border.default}`, color: colors.text.secondary, borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}>
              Annuler
            </button>
          </div>
        </>
      )}

      {saisie && (
        <div onClick={() => fermerSaisie(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <form
            onClick={ev => ev.stopPropagation()}
            onSubmit={ev => { ev.preventDefault(); fermerSaisie(new FormData(ev.currentTarget).get('texte')) }}
            style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '18px', width: '100%', maxWidth: '340px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: colors.text.primary }}>{saisie.titre}</p>
            <input
              name="texte" autoFocus defaultValue={saisie.valeur}
              onKeyDown={ev => { if (ev.key === 'Escape') fermerSaisie(null) }}
              style={{ background: colors.background.base, border: `1px solid ${colors.border.default}`, borderRadius: '8px', color: colors.text.primary, fontSize: '16px', padding: '10px 12px', fontFamily: 'Barlow, sans-serif' }} />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => fermerSaisie(null)} style={{ background: 'transparent', border: `1px solid ${colors.border.default}`, color: colors.text.secondary, borderRadius: '8px', padding: '8px 14px', fontSize: '13px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>Annuler</button>
              <button type="submit" style={{ background: '#4ade80', border: 'none', color: '#000', borderRadius: '8px', padding: '8px 16px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>OK</button>
            </div>
          </form>
        </div>
      )}

      {/* ── Picker "Ajouter du matériel" — ouvert par un clic sur le terrain avec
          un outil matériel actif, même logique que le picker joueur : pose 1
          exemplaire par défaut, ou n d'un coup en grille via "Ajouter en série". */}
      {showPickerMateriel && (
        <>
          <div onClick={() => setShowPickerMateriel(false)} style={{ position: 'fixed', inset: 0, zIndex: 499 }} />
          <div style={{
            position: 'fixed', top: pickerScreenPos.y, left: pickerScreenPos.x,
            background: colors.background.surface, border: `1px solid ${colors.border.default}`,
            borderRadius: '12px', padding: '12px', zIndex: 500,
            minWidth: '200px', boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          }}>
            <div style={{ fontSize: '11px', color: colors.text.faint, marginBottom: '8px', fontWeight: '700' }}>
              {[...outilsBallon, ...outilsCages, ...outilsMateriel].find(o => o.key === pickerMaterielKind)?.title?.toUpperCase() || 'MATÉRIEL'}
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <input
                type="number" min="1" value={pickerNbMateriel} onChange={e => setPickerNbMateriel(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && ajouterMaterielMultiple()}
                style={{ width: '50px', background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: '6px', color: colors.text.primary, padding: '6px', fontSize: '12px', textAlign: 'center' }}
                autoFocus
              />
              <button onClick={ajouterMaterielMultiple}
                style={{ flex: 1, padding: '6px', background: '#4ade8020', border: '1px solid #4ade8050', color: '#4ade80', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}>
                + Poser
              </button>
            </div>
            <button onClick={() => setShowPickerMateriel(false)}
              style={{ marginTop: '8px', width: '100%', padding: '6px', background: colors.background.raised, border: `1px solid ${colors.border.default}`, color: colors.text.secondary, borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}>
              Annuler
            </button>
          </div>
        </>
      )}

      {/* ── Tutoriel interactif : spotlight sur le bouton réel de l'étape en cours ── */}
      {tourEtape >= 0 && tourRect && (() => {
        const step = TOUR_STEPS[tourEtape]
        const pad = 6
        const box = { top: tourRect.top - pad, left: tourRect.left - pad, width: tourRect.width + pad * 2, height: tourRect.height + pad * 2 }
        const TOOLTIP_W = 300
        const placeRight = window.innerWidth - (box.left + box.width) > TOOLTIP_W + 24
        let ttTop = placeRight ? box.top : box.top + box.height + 14
        let ttLeft = placeRight ? box.left + box.width + 14 : box.left
        ttLeft = Math.min(Math.max(12, ttLeft), window.innerWidth - TOOLTIP_W - 12)
        ttTop = Math.min(Math.max(12, ttTop), window.innerHeight - 220)
        return (
          <>
            {/* Capte les clics en dehors de l'infobulle — ferme le tour plutôt
                que de laisser interagir avec le bouton mis en évidence, pour
                éviter un état à moitié "en tour"/à moitié "en train de dessiner". */}
            <div onClick={fermerTour} style={{ position: 'fixed', inset: 0, zIndex: 4000 }} />
            <div style={{
              position: 'fixed', top: box.top, left: box.left, width: box.width, height: box.height,
              borderRadius: '10px', border: '2px solid #4ade80', pointerEvents: 'none',
              boxShadow: '0 0 0 9999px rgba(0,0,0,0.65), 0 0 18px #4ade80a0',
              zIndex: 4001, transition: 'top 0.2s ease, left 0.2s ease, width 0.2s ease, height 0.2s ease',
            }} />
            <div onClick={e => e.stopPropagation()} style={{
              position: 'fixed', top: ttTop, left: ttLeft, width: TOOLTIP_W, zIndex: 4002,
              background: colors.background.surface, border: `1px solid ${colors.border.default}`,
              borderRadius: '12px', padding: '16px', boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
            }}>
              <div style={{ fontSize: '11px', color: '#4ade80', fontWeight: 700, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {t('tac_etape', lang)} {tourEtape + 1} / {TOUR_STEPS.length}
              </div>
              <div style={{ color: colors.text.primary, fontWeight: 800, fontSize: '15px', marginBottom: '6px' }}>{step.titre}</div>
              <p style={{ color: colors.text.secondary, fontSize: '13px', lineHeight: 1.5, margin: '0 0 14px' }}>{step.texte}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button onClick={fermerTour} style={{ background: 'none', border: 'none', color: colors.text.faint, fontSize: '12px', cursor: 'pointer', padding: 0 }}>
                  {t('tac_tour_passer', lang)}
                </button>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {tourEtape > 0 && (
                    <button onClick={() => setTourEtape(tourEtape - 1)} style={{ background: 'none', border: `1px solid ${colors.border.default}`, color: colors.text.secondary, borderRadius: '8px', padding: '7px 12px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                      {t('tac_tour_precedent', lang)}
                    </button>
                  )}
                  {tourEtape < TOUR_STEPS.length - 1 ? (
                    <button onClick={() => setTourEtape(tourEtape + 1)} style={{ background: '#4ade80', color: '#000', border: 'none', borderRadius: '8px', padding: '7px 14px', fontSize: '12px', fontWeight: 800, cursor: 'pointer' }}>
                      {t('tac_tour_suivant', lang)}
                    </button>
                  ) : (
                    <button onClick={fermerTour} style={{ background: '#4ade80', color: '#000', border: 'none', borderRadius: '8px', padding: '7px 14px', fontSize: '12px', fontWeight: 800, cursor: 'pointer' }}>
                      {t('tac_tour_terminer', lang)}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )
      })()}
    </div>
  )
}
