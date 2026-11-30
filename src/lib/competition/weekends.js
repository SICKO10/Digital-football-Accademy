// Week-ends du club : regroupe les matchs joués de toutes les équipes par week-end,
// du plus récent au plus ancien. Fonction pure, elle lit le résultat de agregerClub.
// Même règle que le bilan : un week-end = les matchs joués dans les 3 jours
// qui précèdent le dernier match du groupe.

const FENETRE = 3 * 24 * 3600 * 1000

// equipes : bilan.equipes (chaque équipe porte ses matchs joués avec adversaireNom).
// Retourne [{ au: 'AAAA-MM-JJ', matchs: [{ equipeId, equipeNom, categorie, ... }], G, N, P, BP, BC }]
export function listerWeekends(equipes) {
  const tous = (equipes || []).flatMap(e =>
    (e.matchs || []).map(m => ({ ...m, equipeId: e.id, equipeNom: e.nom, categorie: e.categorie })))
  tous.sort((a, b) => new Date(b.date) - new Date(a.date))
  const groupes = []
  for (const m of tous) {
    const t = new Date(m.date).getTime()
    const g = groupes[groupes.length - 1]
    if (g && g.fin - t <= FENETRE) g.matchs.push(m)
    else groupes.push({ fin: t, matchs: [m] })
  }
  return groupes.map(g => {
    const matchs = [...g.matchs].sort((a, b) => a.equipeNom.localeCompare(b.equipeNom, 'fr', { numeric: true }))
    const t = { G: 0, N: 0, P: 0, BP: 0, BC: 0 }
    for (const m of matchs) {
      t.BP += m.pour; t.BC += m.contre
      if (m.resultat === 'V') t.G++; else if (m.resultat === 'N') t.N++; else t.P++
    }
    return { au: new Date(g.fin).toISOString().slice(0, 10), fin: g.fin, matchs, ...t }
  })
}
