import { createContext, useContext } from 'react'
import { useColors } from './theme'
import { texteSur } from './identite'

// Identité du sponsor (logo + couleur) partagée dans son espace et sa caisse.
export const IdentiteSponsorContext = createContext({ identite: null, recharger: () => {} })
export const useIdentiteSponsor = () => useContext(IdentiteSponsorContext)

// Fond sobre pour la navigation et l'en-tête de la caisse : la couleur de marque
// assombrie (mélangée à un gris profond), avec le texte blanc ou encre qui lui convient.
const mixer = (hex, avec, part) => {
  const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
  const [a, b] = [n(hex), n(avec)]
  return '#' + a.map((v, i) => Math.round(v * (1 - part) + b[i] * part).toString(16).padStart(2, '0')).join('')
}
export function useFondMarque() {
  const colors = useColors()
  const { identite } = useIdentiteSponsor()
  const marque = !!identite?.couleur_marque && /^#[0-9a-f]{6}$/i.test(colors.accent.brand || '')
  if (!marque) return { marque: false, fond: null, encre: null }
  const fond = mixer(colors.accent.brand, '#1A1D1B', 0.5)
  return { marque: true, fond, encre: texteSur(fond) }
}
