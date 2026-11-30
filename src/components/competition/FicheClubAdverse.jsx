import { useState, useEffect } from 'react'
import { useColors } from '../../lib/theme'
import { styleCarte } from '../../lib/identite'
import { police } from '../../tokens'
import { getStatsPoule, matchsDuClub } from '../../lib/competition'
import EtiquetteStatut from '../identite/EtiquetteStatut'
import PastilleResultat from '../identite/PastilleResultat'
import EcussonGenere from './EcussonGenere'

// Fiche d'un club de la poule : position, forme, attaque, défense, bilan domicile / extérieur,
// derniers résultats, et comparaison avec ton équipe. Réservée aux poules avec classement.
export default function FicheClubAdverse({ poule, clubId, libelleRetour = 'Retour', onRetour }) {
  const colors = useColors()
  const carte = styleCarte(colors)
  const [stats, setStats] = useState(undefined) // undefined = chargement, null = erreur
  const clubs = new Map(poule.clubs.map(c => [c.id, c]))
  const club = clubs.get(clubId)

  useEffect(() => {
    let annule = false
    getStatsPoule(poule.id).then(r => { if (!annule) setStats(r.equipes) }).catch(() => { if (!annule) setStats(null) })
    return () => { annule = true }
  }, [poule.id])

  const texte = { margin: 0, fontFamily: police.texte, fontSize: '14px', color: colors.text.secondary, lineHeight: 1.5 }
  const titre = { margin: '0 0 10px', fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }
  const retour = (
    <button type="button" onClick={onRetour} className="df-bouton df-bouton-secondaire" style={{ alignSelf: 'flex-start' }}>{libelleRetour}</button>
  )

  if (stats === undefined) return <p style={texte}>Chargement de la fiche...</p>
  const s = stats?.find(x => x.clubId === clubId)
  const moi = stats?.find(x => x.estClubConnecte)
  if (!s || !club) return <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>{retour}<div style={carte}><p style={texte}>Cette fiche n'est pas disponible.</p></div></div>

  const derniers = matchsDuClub(poule, clubId).slice(-5).reverse()
  const t = s.total
  const bloc = (libelle, b) => (
    <div style={{ flex: 1, minWidth: '140px' }}>
      <p style={{ ...texte, fontSize: '12px', color: colors.text.dim }}>{libelle}</p>
      <p style={{ margin: '2px 0 0', fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }}>{b.G} V · {b.N} N · {b.P} D</p>
      <p style={{ ...texte, fontSize: '13px' }}>Buts {b.BP} - {b.BC}</p>
    </div>
  )
  const lignesCompar = moi && !s.estClubConnecte ? [
    ['Rang', `${s.rang}e`, `${moi.rang}e`],
    ['Points', s.points, moi.points],
    ['Buts marqués par match', s.moyenneBP, moi.moyenneBP],
    ['Buts encaissés par match', s.moyenneBC, moi.moyenneBC],
  ] : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {retour}

      <div style={{ ...carte, display: 'flex', alignItems: 'center', gap: '14px' }}>
        <EcussonGenere nom={club.nom} couleurs={club.couleurs} logoUrl={club.logoUrl} taille={56} />
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 800, fontSize: '20px', color: colors.text.primary, overflowWrap: 'anywhere' }}>{club.nom}</p>
          {!club.estClubConnecte && club.ville && <p style={{ ...texte, fontSize: '13px' }}>{club.ville}</p>}
          <div style={{ marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontFamily: police.titre, fontWeight: 700, fontSize: '15px', color: colors.text.primary }}>{s.rang}e sur {stats.length}</span>
            <span style={{ ...texte, fontSize: '13px' }}>{s.points} points en {s.J} matchs</span>
            {s.estClubConnecte && <EtiquetteStatut couleur={colors.accent.blue}>Ton équipe</EtiquetteStatut>}
          </div>
        </div>
      </div>

      <div style={carte}>
        <p style={titre}>Forme et séries</p>
        <span style={{ display: 'inline-flex', gap: '4px' }}>
          {s.forme.map((r, i) => <PastilleResultat key={i} resultat={r} taille={26} />)}
        </span>
        <p style={{ ...texte, marginTop: '10px' }}>
          Attaque : {t.moyenneBP} but{t.moyenneBP >= 2 ? 's' : ''} marqué{t.moyenneBP >= 2 ? 's' : ''} par match ({t.BP} au total).
          {' '}Défense : {t.moyenneBC} but{t.moyenneBC >= 2 ? 's' : ''} encaissé{t.moyenneBC >= 2 ? 's' : ''} par match ({t.BC} au total).
        </p>
      </div>

      <div style={carte}>
        <p style={titre}>Domicile et extérieur</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px' }}>
          {bloc('À domicile', s.domicile)}
          {bloc('À l\'extérieur', s.exterieur)}
        </div>
      </div>

      <div style={carte}>
        <p style={titre}>Derniers résultats</p>
        {derniers.length === 0 && <p style={texte}>Aucun match joué pour l'instant.</p>}
        {derniers.map(m => (
          <div key={m.matchId} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '7px 0', borderTop: `1px solid ${colors.border.subtle}`, fontFamily: police.texte, fontSize: '14px', color: colors.text.primary }}>
            <PastilleResultat resultat={m.resultat} taille={22} />
            <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
              {m.domicile ? 'Domicile' : 'Extérieur'} contre {clubs.get(m.adversaireId)?.nom}
              <span style={{ color: colors.text.dim }}> · journée {m.journee}</span>
            </span>
            <span style={{ fontFamily: police.titre, fontWeight: 700, whiteSpace: 'nowrap' }}>{m.pour} - {m.contre}</span>
          </div>
        ))}
      </div>

      {lignesCompar && (
        <div style={carte}>
          <p style={titre}>Comparaison avec ton équipe</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '8px 18px', fontFamily: police.texte, fontSize: '14px' }}>
            <span />
            <span style={{ fontWeight: 700, color: colors.text.primary, textAlign: 'right', overflowWrap: 'anywhere' }}>{club.nom}</span>
            <span style={{ fontWeight: 700, color: colors.accent.blue, textAlign: 'right' }}>Ton équipe</span>
            {lignesCompar.map(([l, a, b]) => (
              <Ligne key={l} libelle={l} a={a} b={b} colors={colors} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Ligne({ libelle, a, b, colors }) {
  return (
    <>
      <span style={{ color: colors.text.dim }}>{libelle}</span>
      <span style={{ textAlign: 'right', color: colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>{a}</span>
      <span style={{ textAlign: 'right', color: colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>{b}</span>
    </>
  )
}
