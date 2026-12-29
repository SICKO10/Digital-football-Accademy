import { lireHex } from './paletteClub.js'

// Voile des bannières photo du dashboard club (PLAN-bannieres-club.md, bloc 5).
// Fichier pur (aucun React) : testé par tests/voileBanniere.test.js.

// Fond très sombre teinté de la couleur du club (18 % de la couleur, le reste noir).
export function fondSombre(hex) {
  const rgb = lireHex(hex)
  if (!rgb) return [14, 16, 20]
  return rgb.map(v => Math.round(v * 0.18))
}

// Voile posé sur la photo, de la gauche (opaque) vers la droite (transparent). Fonction pure, testable.
// Sans filtre : le voile standard. 'aucun' : pas de voile. 'personnalise' : même forme, couleur et intensité réglées.
export function voileBanniere({ couleurClub, voileFort = false, filtre = null }) {
  const [r, g, b] = fondSombre(couleurClub)
  if (filtre?.mode === 'aucun') return 'none'
  let [vr, vg, vb] = [r, g, b]
  let force = 1
  if (filtre?.mode === 'personnalise') {
    const rgb = lireHex(filtre.couleur)
    if (rgb) [vr, vg, vb] = rgb
    force = Math.min(100, Math.max(0, Number(filtre.intensite))) / 100
    if (!Number.isFinite(force)) force = 1
  }
  const a = (x) => +(x * force).toFixed(3)
  // voileFort : photo qui porte déjà un texte au centre ; le voile la couvre davantage pour que seul le titre superposé se lise.
  return voileFort
    ? `linear-gradient(90deg, rgba(${vr},${vg},${vb},${a(0.97)}) 0%, rgba(${vr},${vg},${vb},${a(0.95)}) 58%, rgba(${vr},${vg},${vb},0) 84%)`
    : `linear-gradient(90deg, rgba(${vr},${vg},${vb},${a(0.94)}) 0%, rgba(${vr},${vg},${vb},${a(0.84)}) 34%, rgba(${vr},${vg},${vb},0) 62%)`
}

// Filtre à appliquer à une rubrique : le réglage de la rubrique prime sur le défaut du club ('*').
// Rend null (= voile standard) s'il n'y a aucun réglage ou si le réglage est incomplet.
export function filtreDeRubrique(reglages, rubrique) {
  const r = (reglages && (reglages[rubrique] || reglages['*'])) || null
  if (!r) return null
  if (r.mode === 'aucun') return { mode: 'aucun' }
  if (r.mode === 'personnalise' && r.intensite != null && Number.isFinite(Number(r.intensite))) {
    return { mode: 'personnalise', couleur: r.couleur || null, intensite: Math.min(100, Math.max(0, Number(r.intensite))) }
  }
  return null
}
