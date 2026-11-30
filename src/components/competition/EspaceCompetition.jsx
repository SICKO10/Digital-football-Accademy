import { preparationPourMatch } from '../../lib/competition/preparation'
import { useState, useEffect } from 'react'
import { useColors } from '../../lib/theme'
import { styleCarte } from '../../lib/identite'
import { police } from '../../tokens'
import { getCompetitionsEquipe, getClassement, getCalendrier, sourceCourante } from '../../lib/competition'
import { categorieDepuisNomEquipe } from '../../lib/competition/categorie'
import { labelCategorie } from '../../lib/categories'
import EtiquetteStatut from '../identite/EtiquetteStatut'
import PastilleResultat from '../identite/PastilleResultat'
import EcussonGenere from './EcussonGenere'
import ClassementPoule from './ClassementPoule'
import CalendrierPoule from './CalendrierPoule'
import FicheMatch from './FicheMatch'
import FicheClubAdverse from './FicheClubAdverse'
import StatsEquipeCompetition from './StatsEquipeCompetition'

// Espace Compétition du dashboard éducateur (maquette locale, données d'exemple).
// equipes : [{ id, nom }] ; club : { nom, ville, couleurs, logoUrl } du club connecté.
// Les écrans ne parlent qu'à lib/competition : une vraie source la remplacera.
const SOUS_ONGLETS = [{ cle: 'classement', libelle: 'Classement' }, { cle: 'calendrier', libelle: 'Calendrier' }, { cle: 'stats', libelle: 'Statistiques' }]

export default function EspaceCompetition({ equipes, equipeActiveId, club, onPreparer = null }) {
  const colors = useColors()
  const [equipeId, setEquipeId] = useState(equipeActiveId || equipes[0]?.id || null)
  const [sousOnglet, setSousOnglet] = useState('classement')
  const [journee, setJournee] = useState(null) // journée affichée au calendrier
  const [matchOuvert, setMatchOuvert] = useState(null)
  const [clubOuvert, setClubOuvert] = useState(null) // fiche club ouverte (par-dessus le classement ou un match)
  const [etat, setEtat] = useState({ chargement: true })
  const equipe = equipes.find(e => e.id === equipeId) || equipes[0] || null
  const categorie = categorieDepuisNomEquipe(equipe?.nom)
  const source = sourceCourante()

  const clubCle = JSON.stringify(club || {})
  useEffect(() => {
    let annule = false
    async function charger() {
      if (!equipe || !categorie) { setEtat({ chargement: false, vide: true }); return }
      setEtat({ chargement: true })
      try {
        const clubInfos = JSON.parse(clubCle)
        const competitions = await getCompetitionsEquipe({ id: equipe.id, nom: equipe.nom, categorie, clubId: clubInfos.id || 'mon-club', club: clubInfos })
        const competition = competitions[0]
        const poule = competition?.phases?.[0]?.poules?.[0]
        if (!poule) { if (!annule) setEtat({ chargement: false, vide: true }); return }
        const [classement, calendrier] = await Promise.all([getClassement(poule.id), getCalendrier(poule.id)])
        if (!annule) {
          setJournee(premiereJourneeAVenir(calendrier.journees))
          setMatchOuvert(null)
          setClubOuvert(null)
          if (!classement.poule.avecClassement) setSousOnglet('calendrier')
        }
        if (!annule) setEtat({ chargement: false, competition, poule: classement.poule, lignes: classement.lignes, journees: calendrier.journees })
      } catch (e) {
        console.error('Compétition (exemple) :', e)
        if (!annule) setEtat({ chargement: false, erreur: true })
      }
    }
    charger()
    return () => { annule = true }
  }, [equipe?.id, equipe?.nom, categorie, clubCle]) // eslint-disable-line react-hooks/exhaustive-deps

  const carte = styleCarte(colors)
  // Bouton « Préparer ce match » : seulement si le parent sait ouvrir la causerie.
  const preparer = onPreparer && etat.poule ? (match) => { const prep = preparationPourMatch({ ...etat.poule, journees: etat.journees }, match); if (prep) onPreparer(prep) } : null
  const texteSecondaire = { margin: 0, fontFamily: police.texte, fontSize: '14px', color: colors.text.secondary, lineHeight: 1.5 }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '960px' }}>
      {source.estExemple && (
        <div>
          <EtiquetteStatut couleur={colors.accent.amber}>Données d'exemple</EtiquetteStatut>
          <p style={{ ...texteSecondaire, marginTop: '8px', fontSize: '13px' }}>
            Maquette de travail : les adversaires, les dates et les scores sont inventés. Aucun classement officiel n'est affiché ici.
          </p>
        </div>
      )}

      {equipes.length > 1 && (
        <div role="tablist" aria-label="Équipe" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {equipes.map(e => (
            <button key={e.id} type="button" role="tab" aria-selected={e.id === equipe?.id} className="df-onglet"
              onClick={() => setEquipeId(e.id)}>{e.nom}</button>
          ))}
        </div>
      )}

      {etat.chargement && <p style={texteSecondaire}>Chargement de la poule d'exemple...</p>}

      {!etat.chargement && etat.erreur && (
        <div style={carte}><p style={texteSecondaire}>La poule d'exemple n'a pas pu être générée. Recharge la page ; si le problème reste, il est visible dans la console du navigateur.</p></div>
      )}

      {!etat.chargement && etat.vide && (
        <div style={carte}>
          <p style={{ ...texteSecondaire, color: colors.text.primary, fontWeight: 600 }}>Pas de compétition pour cette équipe</p>
          <p style={{ ...texteSecondaire, marginTop: '6px' }}>
            {equipe ? `Le nom « ${equipe.nom} » ne permet pas de retrouver une catégorie (U7 à U20, Seniors). Renomme l'équipe, par exemple « U13 A ».` : "Aucune équipe n'est rattachée à ton compte."}
          </p>
        </div>
      )}

      {!etat.chargement && etat.poule && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <EcussonGenere nom={club?.nom || 'Mon club'} couleurs={club?.couleurs} logoUrl={club?.logoUrl} taille={40} />
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '18px', color: colors.text.primary }}>{equipe.nom}</p>
              <p style={{ ...texteSecondaire, fontSize: '13px' }}>
                {etat.competition.libelle} · {etat.poule.avecClassement ? `Journée ${etat.poule.journeesJouees} sur ${etat.poule.nbJournees}` : `${etat.poule.journeesJouees} plateaux joués sur ${etat.poule.nbJournees}`}
              </p>
            </div>
          </div>

          {!matchOuvert && !clubOuvert && (
            <div className="df-onglets" role="tablist" aria-label="Compétition de l'équipe">
              {SOUS_ONGLETS.map(o => (
                <button key={o.cle} type="button" role="tab" aria-selected={sousOnglet === o.cle} className="df-onglet" onClick={() => setSousOnglet(o.cle)}>{o.libelle}</button>
              ))}
            </div>
          )}

          {clubOuvert && (
            <FicheClubAdverse poule={etat.poule} clubId={clubOuvert} onRetour={() => setClubOuvert(null)}
              libelleRetour={matchOuvert ? 'Retour au match' : 'Retour au classement'} />
          )}

          {matchOuvert && !clubOuvert && (
            <FicheMatch poule={etat.poule} matchId={matchOuvert} competition={etat.competition}
              onRetour={() => setMatchOuvert(null)} onOuvrirClub={setClubOuvert} onPreparer={preparer} />
          )}

          {!matchOuvert && !clubOuvert && sousOnglet === 'calendrier' && (
            <CalendrierPoule poule={etat.poule} journees={etat.journees} journee={journee}
              onChangerJournee={setJournee} onOuvrirMatch={setMatchOuvert} onPreparer={preparer} />
          )}

          {!matchOuvert && !clubOuvert && sousOnglet === 'classement' && etat.poule.avecClassement && <ClassementPoule poule={etat.poule} lignes={etat.lignes} onOuvrirClub={setClubOuvert} />}

          {!matchOuvert && !clubOuvert && sousOnglet === 'stats' && etat.poule.avecClassement && <StatsEquipeCompetition poule={etat.poule} />}

          {!matchOuvert && !clubOuvert && sousOnglet === 'stats' && !etat.poule.avecClassement && (
            <div style={carte}><p style={texteSecondaire}>Pas de statistiques de classement en plateaux ({labelCategorie(categorie)}).</p></div>
          )}

          {!matchOuvert && !clubOuvert && sousOnglet === 'classement' && !etat.poule.avecClassement && (
            <PlateauxSansClassement categorie={categorie} journees={etat.journees} poule={etat.poule} />
          )}
        </>
      )}
    </div>
  )
}

// Journée à ouvrir par défaut : la première qui a encore un match à venir, sinon la dernière.
function premiereJourneeAVenir(journees) {
  const j = journees.find(x => x.matchs.some(m => m.statut === 'a_venir'))
  return (j || journees[journees.length - 1])?.numero ?? null
}

// U7 à U11 : pas de classement en plateaux. On montre à la place les résultats de l'équipe.
function PlateauxSansClassement({ categorie, journees, poule }) {
  const colors = useColors()
  const carte = styleCarte(colors)
  const noms = new Map(poule.clubs.map(c => [c.id, c]))
  const mesMatchs = journees.flatMap(j => j.matchs.map(m => ({ ...m, jour: j.numero })))
    .filter(m => noms.get(m.domicileId)?.estClubConnecte || noms.get(m.exterieurId)?.estClubConnecte)
  const joues = mesMatchs.filter(m => m.statut === 'joue')
  return (
    <div style={carte}>
      <p style={{ margin: 0, fontFamily: police.texte, fontSize: '15px', fontWeight: 600, color: colors.text.primary }}>
        Pas de classement en plateaux ({labelCategorie(categorie)})
      </p>
      <p style={{ margin: '6px 0 12px', fontFamily: police.texte, fontSize: '14px', color: colors.text.secondary, lineHeight: 1.5 }}>
        À cet âge, on joue des plateaux : les enfants jouent, personne n'est classé. Voici les rencontres de l'équipe jusqu'ici.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {joues.map(m => {
          const d = noms.get(m.domicileId); const e = noms.get(m.exterieurId)
          const nous = d?.estClubConnecte ? m.score.domicile : m.score.exterieur
          const eux = d?.estClubConnecte ? m.score.exterieur : m.score.domicile
          return (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 0', borderTop: `1px solid ${colors.border.subtle}`, fontFamily: police.texte, fontSize: '14px', color: colors.text.primary }}>
              <PastilleResultat resultat={nous > eux ? 'V' : nous < eux ? 'D' : 'N'} taille={22} />
              <span style={{ flex: 1, minWidth: 0, textAlign: 'right', fontWeight: d?.estClubConnecte ? 700 : 400 }}>{d?.nom}</span>
              <span style={{ fontFamily: police.titre, fontWeight: 700, whiteSpace: 'nowrap' }}>{m.score.domicile} - {m.score.exterieur}</span>
              <span style={{ flex: 1, minWidth: 0, fontWeight: e?.estClubConnecte ? 700 : 400 }}>{e?.nom}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
