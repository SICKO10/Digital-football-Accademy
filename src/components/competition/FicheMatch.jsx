import { useState, useEffect } from 'react'
import { useColors } from '../../lib/theme'
import { styleCarte, styleEtiquette, styleBoutonPrincipal } from '../../lib/identite'
import { police } from '../../tokens'
import { getMatch, historiqueConfrontations } from '../../lib/competition'
import EtiquetteStatut from '../identite/EtiquetteStatut'
import PastilleResultat from '../identite/PastilleResultat'
import EcussonGenere from './EcussonGenere'
import { dateLongue, heureCourte, resultatPourClub } from './formatMatch'

// Fiche d'un match : score ou horaire, lieu, journée, confrontations de la saison
// entre les deux clubs. onRetour referme la fiche (le parent garde la journée affichée).
export default function FicheMatch({ poule, matchId, competition, onRetour, onOuvrirClub, onPreparer = null }) {
  const colors = useColors()
  const carte = styleCarte(colors)
  const [match, setMatch] = useState(undefined) // undefined = chargement, null = introuvable
  const clubs = new Map(poule.clubs.map(c => [c.id, c]))

  useEffect(() => {
    let annule = false
    getMatch(matchId).then(m => { if (!annule) setMatch(m) }).catch(() => { if (!annule) setMatch(null) })
    return () => { annule = true }
  }, [matchId])

  const retour = (
    <button type="button" onClick={onRetour} className="df-bouton df-bouton-secondaire" style={{ alignSelf: 'flex-start' }}>
      Retour au calendrier
    </button>
  )
  if (match === undefined) return <p style={{ margin: 0, fontFamily: police.texte, color: colors.text.secondary }}>Chargement du match...</p>
  if (match === null) return <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>{retour}<div style={carte}><p style={{ margin: 0, fontFamily: police.texte, color: colors.text.secondary }}>Ce match est introuvable.</p></div></div>

  const d = clubs.get(match.domicileId); const e = clubs.get(match.exterieurId)
  const joue = match.statut === 'joue'
  const res = resultatPourClub(match, clubs)
  const mot = poule.avecClassement ? 'Journée' : 'Plateau'
  const libelleRes = { V: 'Victoire', N: 'Match nul', D: 'Défaite' }[res]
  const histo = historiqueConfrontations(poule, match.domicileId, match.exterieurId)
  const autres = histo.joues.filter(c => c.matchId !== match.id)
  const retourAVenir = histo.aVenir && histo.aVenir.matchId !== match.id ? histo.aVenir : null
  const titre = { margin: '0 0 10px', fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }
  const texte = { margin: 0, fontFamily: police.texte, fontSize: '14px', color: colors.text.secondary, lineHeight: 1.5 }

  const equipe = (club) => (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', textAlign: 'center' }}>
      <EcussonGenere nom={club?.nom} couleurs={club?.couleurs} logoUrl={club?.logoUrl} taille={52} />
      <span style={{ fontFamily: police.titre, fontWeight: 700, fontSize: '17px', color: colors.text.primary, overflowWrap: 'anywhere' }}>{club?.nom}</span>
      {club && !club.estClubConnecte && club.ville && <span style={{ ...texte, fontSize: '12px' }}>{club.ville}</span>}
      {club?.estClubConnecte && <EtiquetteStatut couleur={colors.accent.blue}>Ton équipe</EtiquetteStatut>}
      {club && !club.estClubConnecte && onOuvrirClub && poule.avecClassement && (
        <button type="button" className="df-bouton df-bouton-secondaire" onClick={() => onOuvrirClub(club.id)}>Fiche du club</button>
      )}
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {retour}
      {onPreparer && match.statut === 'a_venir' && (d?.estClubConnecte || e?.estClubConnecte) && (
        <button type="button" className="df-bouton" style={{ ...styleBoutonPrincipal(colors), alignSelf: 'flex-start' }} onClick={() => onPreparer(match)}>Préparer ce match</button>
      )}

      <div style={carte}>
        <p style={{ ...styleEtiquette(colors), margin: '0 0 14px', fontSize: '11px', textAlign: 'center' }}>
          {mot} {match.journee} · {competition?.libelle}
        </p>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
          {equipe(d)}
          <div style={{ minWidth: '84px', textAlign: 'center', paddingTop: '8px' }}>
            {joue ? (
              <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 800, fontSize: '34px', lineHeight: 1, fontVariantNumeric: 'tabular-nums', color: colors.text.primary, whiteSpace: 'nowrap' }}>
                {match.score.domicile} - {match.score.exterieur}
              </p>
            ) : (
              <>
                <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 800, fontSize: '28px', lineHeight: 1, color: colors.text.primary }}>{heureCourte(match.date)}</p>
                <p style={{ ...texte, fontSize: '12px', marginTop: '4px' }}>à venir</p>
              </>
            )}
            {res && <div style={{ marginTop: '10px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}><PastilleResultat resultat={res} taille={22} /><span style={{ ...texte, fontSize: '13px' }}>{libelleRes}</span></div>}
          </div>
          {equipe(e)}
        </div>
      </div>

      <div style={carte}>
        <p style={titre}>Informations</p>
        <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px 16px', fontFamily: police.texte, fontSize: '14px' }}>
          <dt style={{ color: colors.text.dim }}>Date</dt><dd style={{ margin: 0, color: colors.text.primary }}>{dateLongue(match.date)}, {heureCourte(match.date)}</dd>
          <dt style={{ color: colors.text.dim }}>Lieu</dt><dd style={{ margin: 0, color: colors.text.primary }}>{match.lieu.nom}</dd>
          <dt style={{ color: colors.text.dim }}>{mot}</dt><dd style={{ margin: 0, color: colors.text.primary }}>{match.journee} sur {poule.nbJournees}</dd>
          <dt style={{ color: colors.text.dim }}>Poule</dt><dd style={{ margin: 0, color: colors.text.primary }}>{competition?.libelle}</dd>
        </dl>
      </div>

      <div style={carte}>
        <p style={titre}>Confrontations cette saison</p>
        {autres.length === 0 && !retourAVenir && <p style={texte}>Première rencontre entre ces deux équipes cette saison.</p>}
        {autres.map(c => {
          const dom = clubs.get(c.domicileId)
          const scoreDom = c.domicileId === match.domicileId ? c.butsA : c.butsB
          const scoreExt = c.domicileId === match.domicileId ? c.butsB : c.butsA
          const ext = clubs.get(c.domicileId === match.domicileId ? match.exterieurId : match.domicileId)
          return (
            <div key={c.matchId} style={{ ...texte, color: colors.text.primary, padding: '6px 0' }}>
              {poule.avecClassement ? 'Journée' : 'Plateau'} {c.journee} : {dom?.nom} {scoreDom} - {scoreExt} {ext?.nom}
              <span style={{ color: colors.text.dim }}> ({dateLongue(c.date)})</span>
            </div>
          )
        })}
        {retourAVenir && (
          <p style={{ ...texte, padding: '6px 0' }}>
            Prochaine rencontre : {poule.avecClassement ? 'journée' : 'plateau'} {retourAVenir.journee}, {dateLongue(retourAVenir.date).toLowerCase()}.
          </p>
        )}
      </div>
    </div>
  )
}
