// Total dû par un sponsor : contrat + encarts payants (R7).
// Même calcul que la base (fiche_club_sponsor.total_du) : montant_contrat + encarts_montant,
// encarts_montant valant toujours 0 quand les encarts sont offerts.
export const totalDu = (sponsor) =>
  (Number(sponsor?.montant_contrat) || 0) + (Number(sponsor?.encarts_montant) || 0)
