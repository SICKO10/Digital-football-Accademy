import { filtreDeRubrique } from './voileBanniere.js'

// Réglage du filtre des bannières d'un club, côté outil admin (PLAN-bannieres-club.md, bloc 6).
// Fichier pur (aucun React, aucune requête) : testé par tests/reglageBanniere.test.js.
//
// Formulaire : { mode, couleur, intensite }
//  - rubrique '*' (défaut du club) : mode 'standard' | 'personnalise' | 'aucun'
//    ('standard' = aucune ligne en base)
//  - une rubrique : mode 'heritage' (suit le défaut du club, aucune ligne) | 'standard' (ligne standard,
//    ignore le défaut du club) | 'personnalise' | 'aucun'

export const RUBRIQUE_DEFAUT = '*'

// '#RRGGBB' ou 'rrggbb' (espaces tolérés) -> '#rrggbb' en minuscules ; sinon null.
export function normaliserHex(texte) {
  const t = String(texte ?? '').trim().toLowerCase()
  const m = /^#?([0-9a-f]{6})$/.exec(t)
  return m ? `#${m[1]}` : null
}

export function intensiteValide(v) {
  if (v === '' || v === null || v === undefined) return false
  const n = Number(v)
  return Number.isInteger(n) && n >= 0 && n <= 100
}

// Réglage lu en base (ou absent) -> formulaire.
export function formulaireDepuisReglage(reglage, rubrique) {
  if (!reglage) return { mode: rubrique === RUBRIQUE_DEFAUT ? 'standard' : 'heritage', couleur: '', intensite: 100 }
  if (reglage.mode === 'aucun') return { mode: 'aucun', couleur: '', intensite: 100 }
  if (reglage.mode === 'personnalise') {
    return { mode: 'personnalise', couleur: reglage.couleur || '', intensite: reglage.intensite ?? 100 }
  }
  return { mode: 'standard', couleur: '', intensite: 100 }
}

// Formulaire -> ce qu'il faut faire en base.
//  { action: 'supprimer' }                 : retirer la ligne
//  { action: 'ecrire', ligne: {...} }      : ajouter ou remplacer la ligne (mode, couleur, intensite)
//  { erreur: '...' }                       : formulaire invalide
// La couleur est écrite en minuscules (la base refuse les majuscules). Standard et Aucun n'ont ni couleur ni intensité.
export function actionDepuisFormulaire(form, rubrique) {
  const mode = form?.mode
  if (mode === 'heritage' && rubrique !== RUBRIQUE_DEFAUT) return { action: 'supprimer' }
  if (mode === 'standard') {
    return rubrique === RUBRIQUE_DEFAUT
      ? { action: 'supprimer' }
      : { action: 'ecrire', ligne: { mode: 'standard', couleur: null, intensite: null } }
  }
  if (mode === 'aucun') return { action: 'ecrire', ligne: { mode: 'aucun', couleur: null, intensite: null } }
  if (mode === 'personnalise') {
    if (!intensiteValide(form.intensite)) return { erreur: 'L\'intensité doit être un nombre entier entre 0 et 100.' }
    const brut = String(form.couleur ?? '').trim()
    const couleur = brut === '' ? null : normaliserHex(brut)
    if (brut !== '' && !couleur) return { erreur: 'Couleur invalide : format #rrggbb attendu (par exemple #1e90ff).' }
    return { action: 'ecrire', ligne: { mode: 'personnalise', couleur, intensite: Number(form.intensite) } }
  }
  return { erreur: 'Choisis un mode de filtre.' }
}

// Réglages du club tels qu'ils seraient après l'enregistrement du formulaire (pour l'aperçu en direct).
export function reglagesAvecFormulaire(reglages, rubrique, form) {
  const suite = { ...(reglages || {}) }
  const a = actionDepuisFormulaire(form, rubrique)
  if (a.action === 'supprimer') delete suite[rubrique]
  else if (a.action === 'ecrire') suite[rubrique] = a.ligne
  return suite
}

// Filtre que le club verra sur une rubrique, selon le formulaire (null = voile standard).
// Même fonction que celle du dashboard club : l'aperçu ne peut pas mentir.
export function filtreApercu(reglages, rubrique, form) {
  const suite = reglagesAvecFormulaire(reglages, rubrique, form)
  return filtreDeRubrique(suite, rubrique === RUBRIQUE_DEFAUT ? '__aucune__' : rubrique)
}

// Libellé court d'un réglage, pour la liste récapitulative.
export function resumeReglage(reglage) {
  if (!reglage) return null
  if (reglage.mode === 'aucun') return 'Sans filtre'
  if (reglage.mode === 'personnalise') return `Filtre à ${reglage.intensite} %`
  return 'Filtre standard'
}
