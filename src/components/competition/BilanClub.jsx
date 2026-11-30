import { useColors } from '../../lib/theme'
import { styleCarteLiseree } from '../../lib/identite'
import { police } from '../../tokens'
import { labelCategorie } from '../../lib/categories'

// Statistiques du club : bilan de toutes les équipes, meilleures attaque et défense,
// équipes en course pour la montée et équipes en danger. Chiffres calculés par agregerClub.
function virgule(n) { return n.toFixed(1).replace('.', ',') }

export default function BilanClub({ bilan }) {
  const colors = useColors()
  if (!bilan || bilan.equipes.length === 0) return null
  const texte = { margin: 0, fontFamily: police.texte, fontSize: '13px', color: colors.text.secondary, lineHeight: 1.4 }
  const titre = { margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }
  const nom = (e) => `${e.nom} (${labelCategorie(e.categorie)})`
  const { total, meilleureAttaque, meilleureDefense, enCourse, enDanger } = bilan

  const tuile = (valeur, libelle) => (
    <div style={{ ...styleCarteLiseree(colors), padding: '12px 16px 12px 19px' }}>
      <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '28px', lineHeight: 1, color: colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>{valeur}</p>
      <p style={{ ...texte, marginTop: '6px' }}>{libelle}</p>
    </div>
  )
  const liste = (equipes, vide, detail) => equipes.length === 0
    ? <p style={texte}>{vide}</p>
    : <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {equipes.map(e => (
          <li key={e.id} style={{ ...texte, color: colors.text.primary, fontSize: '14px' }}>
            {nom(e)}<span style={{ ...texte, marginLeft: '6px' }}>{detail(e)}</span>
          </li>
        ))}
      </ul>

  return (
    <section aria-label="Statistiques du club" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <p style={titre}>Statistiques du club</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '12px' }}>
        {tuile(total.J, 'Matchs joués')}
        {tuile(total.G, 'Victoires')}
        {tuile(total.N, 'Nuls')}
        {tuile(total.P, 'Défaites')}
        {tuile(`${total.BP} - ${total.BC}`, 'Buts pour et contre')}
      </div>
      {(meilleureAttaque || meilleureDefense) && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
          {meilleureAttaque && (
            <div style={{ ...styleCarteLiseree(colors), padding: '12px 16px 12px 19px' }}>
              <p style={texte}>Meilleure attaque</p>
              <p style={{ ...titre, fontSize: '15px', marginTop: '4px' }}>{nom(meilleureAttaque.equipe)}</p>
              <p style={texte}>{virgule(meilleureAttaque.moyenne)} buts marqués par match</p>
            </div>
          )}
          {meilleureDefense && (
            <div style={{ ...styleCarteLiseree(colors), padding: '12px 16px 12px 19px' }}>
              <p style={texte}>Meilleure défense</p>
              <p style={{ ...titre, fontSize: '15px', marginTop: '4px' }}>{nom(meilleureDefense.equipe)}</p>
              <p style={texte}>{virgule(meilleureDefense.moyenne)} buts encaissés par match</p>
            </div>
          )}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
        <div style={{ ...styleCarteLiseree(colors), padding: '12px 16px 12px 19px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <p style={titre}>En course pour la montée</p>
          {liste(enCourse, 'Aucune équipe pour le moment.', e => `${e.rang}${e.rang === 1 ? 'er' : 'e'}${e.objectifs.montee.etat === 'assure' ? ', montée assurée' : ''}`)}
        </div>
        <div style={{ ...styleCarteLiseree(colors), padding: '12px 16px 12px 19px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <p style={titre}>En danger</p>
          {liste(enDanger, 'Aucune équipe en zone de relégation.', e => `${e.rang}${e.rang === 1 ? 'er' : 'e'}${e.objectifs.maintien.etat === 'perdu' ? ', relégation certaine' : ', zone de relégation'}`)}
        </div>
      </div>
      <p style={texte}>Montée et danger suivent les places de chaque poule, aux points d'aujourd'hui. Les plateaux (U7 à U11) n'entrent pas dans ces deux listes.</p>
    </section>
  )
}
