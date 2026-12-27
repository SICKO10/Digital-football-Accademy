// Lien entre les critères « test » d'une fiche d'évaluation et les tests déjà
// saisis dans Préparation physique (table tests_physiques). Module pur : testé
// dans tests/testsPhysiquesFiche.test.js. La correspondance se fait sur le
// libellé du critère (bibliothèque : « Sprint 10 m », « Détente verticale
// (CMJ) », « Yo-Yo test »…), sans rien changer en base.

const sansAccent = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Colonne de tests_physiques qui correspond au libellé d'un critère, ou null.
export function colonneTestPhysique(libelle) {
  const l = sansAccent(libelle)
  if (/sprint.*\b10\s*m|\b10\s*m.*sprint/.test(l)) return 'sprint_10m_s'
  if (/sprint.*\b30\s*m|\b30\s*m.*sprint/.test(l)) return 'sprint_30m_s'
  if (/cmj|detente verticale/.test(l)) return 'cmj_cm'
  if (/30\s*-?\s*15/.test(l)) return 'test_30_15_kmh'
  if (/yo\s*-?\s*yo/.test(l)) return 'yoyo_ir1_m'
  return null
}

// Dernière mesure d'une colonne (date_test la plus récente avec une valeur).
export function dernierTest(lignes, colonne) {
  let meilleur = null
  for (const t of lignes || []) {
    const v = t?.[colonne]
    if (v == null || v === '' || !Number.isFinite(Number(v))) continue
    if (!meilleur || String(t.date_test || '') > String(meilleur.date)) meilleur = { valeur: Number(v), date: t.date_test }
  }
  return meilleur
}

// { [critere.id]: { valeur, date, colonne } } pour chaque critère « test » relié.
export function suggestionsTests(criteres, lignes) {
  const res = {}
  for (const c of criteres || []) {
    if (c.type !== 'test') continue
    const colonne = colonneTestPhysique(c.libelle)
    if (!colonne) continue
    const d = dernierTest(lignes, colonne)
    if (d) res[c.id] = { ...d, colonne }
  }
  return res
}
