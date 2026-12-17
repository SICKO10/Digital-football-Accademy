import { createContext, useContext } from 'react'

// Identité du sponsor (logo + couleur) partagée dans son espace et sa caisse.
export const IdentiteSponsorContext = createContext({ identite: null, recharger: () => {} })
export const useIdentiteSponsor = () => useContext(IdentiteSponsorContext)
