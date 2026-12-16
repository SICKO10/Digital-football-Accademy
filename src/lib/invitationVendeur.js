// Lien d'invitation vendeur gardé le temps de l'inscription et de la connexion.
// localStorage (et non sessionStorage) : le lien de confirmation de l'e-mail
// s'ouvre souvent dans un autre onglet.
export const CLE_JETON_VENDEUR = 'sponsor_invitation_vendeur_jeton'
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function garderJetonVendeur(jeton) {
  try { localStorage.setItem(CLE_JETON_VENDEUR, jeton) } catch { /* stockage indisponible */ }
}

export function oublierJetonVendeur() {
  try { localStorage.removeItem(CLE_JETON_VENDEUR) } catch { /* stockage indisponible */ }
}

// Renvoie le jeton gardé s'il est valide, sinon null.
export function jetonVendeurGarde() {
  try {
    const j = localStorage.getItem(CLE_JETON_VENDEUR)
    return j && UUID.test(j) ? j : null
  } catch { return null }
}
