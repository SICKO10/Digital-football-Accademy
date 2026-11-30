import { useState, useEffect } from 'react'
import { useColors } from '../../lib/theme'
import { styleCarteLiseree, styleEtiquette, styleBoutonPrincipal } from '../../lib/identite'
import { police } from '../../tokens'
import { getCompetitionsEquipe, getClassement, getCalendrier } from '../../lib/competition'
import { categorieDepuisNomEquipe } from '../../lib/competition/categorie'
import EtiquetteStatut from '../identite/EtiquetteStatut'
import EcussonGenere from './EcussonGenere'
import { prochainMatch, heureCourte } from './formatMatch'
import { preparationPourMatch } from '../../lib/competition/preparation'

// Encart de l'accueil éducateur : rang, points et prochain adversaire de l'équipe active.
// Maquette locale (données d'exemple) : le parent ne l'affiche qu'en développement.
// Même source que EspaceCompetition (même équipe, même club) pour que les chiffres concordent.
export default function EncartCompetition({ equipes, equipeActiveId, club, onOuvrir, onPreparer = null }) {
  const colors = useColors()
  const [etat, setEtat] = useState(null) // null = rien à montrer (chargement, pas de poule, erreur)
  const equipe = equipes.find(e => e.id === equipeActiveId) || equipes[0] || null
  const categorie = categorieDepuisNomEquipe(equipe?.nom)
  const clubCle = JSON.stringify(club || {})

  useEffect(() => {
    let annule = false
    async function charger() {
      if (!equipe || !categorie) { setEtat(null); return }
      try {
        const infos = JSON.parse(clubCle)
        const competitions = await getCompetitionsEquipe({ id: equipe.id, nom: equipe.nom, categorie, clubId: infos.id || 'mon-club', club: infos })
        const poule = competitions[0]?.phases?.[0]?.poules?.[0]
        if (!poule) { if (!annule) setEtat(null); return }
        const [classement, calendrier] = await Promise.all([getClassement(poule.id), getCalendrier(poule.id)])
        const clubs = new Map(classement.poule.clubs.map(c => [c.id, c]))
        const match = prochainMatch(calendrier.journees, clubs)
        const moi = classement.lignes.find(l => l.estClubConnecte) || null
        if (!annule) setEtat({ poule: classement.poule, clubs, match, moi, pouleComplete: { ...classement.poule, journees: calendrier.journees } })
      } catch (e) {
        console.error('Encart compétition (exemple) :', e)
        if (!annule) setEtat(null)
      }
    }
    charger()
    return () => { annule = true }
  }, [equipe?.id, equipe?.nom, categorie, clubCle]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!etat) return null
  const { poule, clubs, match, moi, pouleComplete } = etat
  const dom = match ? clubs.get(match.domicileId) : null
  const ext = match ? clubs.get(match.exterieurId) : null
  const adversaire = dom?.estClubConnecte ? ext : dom
  const date = match ? new Date(match.date) : null
  const dateTexte = date ? `${date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à ${heureCourte(match.date)}` : ''
  const texte = { margin: 0, fontFamily: police.texte, fontSize: '13px', color: colors.text.secondary, lineHeight: 1.4 }

  const prep = onPreparer && match ? preparationPourMatch(pouleComplete, match) : null

  return (
    <div style={{ marginBottom: '1.75rem' }}>
    <button type="button" onClick={onOuvrir} aria-label={`Ouvrir la compétition de ${equipe.nom}`}
      style={{ ...styleCarteLiseree(colors), padding: '14px 18px', paddingLeft: '21px', textAlign: 'left', cursor: 'pointer', width: '100%', font: 'inherit', color: 'inherit', display: 'block' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
        <p style={{ ...styleEtiquette(colors), margin: 0, fontSize: '11px' }}>Compétition · {equipe.nom}</p>
        <EtiquetteStatut couleur={colors.accent.amber}>Données d'exemple</EtiquetteStatut>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
        {poule.avecClassement && moi ? (
          <div style={{ flexShrink: 0 }}>
            <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '32px', lineHeight: 1, color: colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>
              {moi.rang}<span style={{ fontSize: '16px' }}>{moi.rang === 1 ? 'er' : 'e'}</span>
            </p>
            <p style={{ ...texte, marginTop: '4px' }}>{moi.points} points · {moi.J} matchs</p>
          </div>
        ) : (
          <div style={{ flexShrink: 0 }}>
            <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }}>Plateaux</p>
            <p style={{ ...texte, marginTop: '4px' }}>Pas de classement</p>
          </div>
        )}
        <div style={{ flex: 1, minWidth: '200px' }}>
          {match && adversaire ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <EcussonGenere nom={adversaire.nom} couleurs={adversaire.couleurs} taille={34} />
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '16px', textTransform: 'uppercase', letterSpacing: '0.02em', color: colors.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {match.lieu.domicile ? 'Reçoit' : 'Va chez'} {adversaire.nom}
                </p>
                <p style={texte}>{dateTexte} · {match.lieu.domicile ? 'Domicile' : 'Extérieur'}</p>
              </div>
            </div>
          ) : (
            <p style={texte}>Plus de match à venir dans la saison d'exemple.</p>
          )}
        </div>
      </div>
    </button>
    {prep && (
      <button type="button" className="df-bouton" onClick={() => onPreparer(prep)} style={{ ...styleBoutonPrincipal(colors), marginTop: '8px' }}>Préparer ce match</button>
    )}
    </div>
  )
}
