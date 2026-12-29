// Cadre commun des pages du dashboard joueur (PLAN-dashboard-joueur.md, lot 1) :
// une seule largeur de contenu, centrée, avec les mêmes marges partout.
// Les onglets de rubrique et chaque page s'alignent sur ce cadre.
export const LARGEUR_PAGE = '1200px'

// `bas` : marge basse, à 0 quand la page enchaîne avec un autre bloc.
export const cadrePage = (isMobile, { bas = true } = {}) => ({
  padding: isMobile ? (bas ? '16px' : '16px 16px 0') : (bas ? '24px 40px' : '24px 40px 0'),
  maxWidth: LARGEUR_PAGE,
  margin: '0 auto',
  boxSizing: 'border-box',
})
