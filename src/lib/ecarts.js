// Écarts internes (bloc 10 du chantier Discipline). Vie d'équipe, jamais une
// sanction officielle. Listes fermées : mêmes valeurs que la base.

export const TYPES_ECART = [
  { cle: 'retard', libelle: 'Retard' },
  { cle: 'absence_non_prevenue', libelle: 'Absence non prévenue' },
  { cle: 'comportement_coequipier', libelle: 'Comportement envers un coéquipier' },
  { cle: 'comportement_educateur', libelle: 'Comportement envers un éducateur' },
  { cle: 'comportement_arbitre_adversaire', libelle: 'Comportement envers l\'arbitre ou un adversaire' },
  { cle: 'materiel_oublie', libelle: 'Matériel oublié' },
  { cle: 'regles_vie_groupe', libelle: 'Règles de vie du groupe' },
  { cle: 'autre', libelle: 'Autre' },
]

export const CONSEQUENCES_ECART = [
  { cle: 'rappel_oral', libelle: 'Rappel oral' },
  { cle: 'echange_famille', libelle: 'Échange avec la famille' },
  { cle: 'banc_prochain_match', libelle: 'Banc au prochain match' },
  { cle: 'non_convoque_prochain_match', libelle: 'Non convoqué au prochain match' },
  { cle: 'rangement_materiel', libelle: 'Rangement du matériel' },
  { cle: 'aucune', libelle: 'Aucune conséquence' },
]

export const libelleTypeEcart = (cle) => TYPES_ECART.find(t => t.cle === cle)?.libelle || 'Autre'
export const libelleConsequenceEcart = (cle) => CONSEQUENCES_ECART.find(c => c.cle === cle)?.libelle || ''

// Plus récent d'abord, puis création ; ne garde que les écarts actifs si demandé.
export function trierEcarts(liste, { seulementActifs = false } = {}) {
  return (liste || [])
    .filter(e => !seulementActifs || e.statut !== 'annule')
    .slice()
    .sort((a, b) => String(b.date_ecart).localeCompare(String(a.date_ecart))
      || String(b.created_at || '').localeCompare(String(a.created_at || '')))
}
