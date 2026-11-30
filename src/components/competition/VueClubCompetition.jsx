import { useState, useEffect } from 'react'
import { useColors } from '../../lib/theme'
import { styleCarteLiseree } from '../../lib/identite'
import { police } from '../../tokens'
import { getCompetitionsEquipe, getClassement, getCalendrier } from '../../lib/competition'
import { categorieDepuisNomEquipe } from '../../lib/competition/categorie'
import { labelCategorie, CATEGORIES } from '../../lib/categories'
import EtiquetteStatut from '../identite/EtiquetteStatut'
import PastilleResultat from '../identite/PastilleResultat'
import EcussonGenere from './EcussonGenere'
import EspaceCompetition from './EspaceCompetition'
import BilanClub from './BilanClub'
import WeekendClub from './WeekendClub'
import { chargerEntreesClub } from '../../lib/competition/chargerClub'
import { agregerClub } from '../../lib/competition/bilanClub'
import { prochainMatch, resultatPourClub, concerneClubConnecte, heureCourte } from './formatMatch'

// Vue d'ensemble du dashboard club : une carte par équipe, filtres par catégorie,
// détail en lecture seule (même écran que l'éducateur, sans « Préparer ce match »).
// Maquette locale (données d'exemple) : le parent ne l'affiche qu'en développement.
// equipes : [{ id, nom }] (les équipes du club) ; club : { id, nom, ville, couleurs, logoUrl }.
export default function VueClubCompetition({ equipes, club }) {
  const colors = useColors()
  const [resumes, setResumes] = useState({}) // id équipe -> résumé ou { erreur: true }
  const [bilan, setBilan] = useState(null)
  const [filtre, setFiltre] = useState('toutes')
  const [equipeOuverte, setEquipeOuverte] = useState(null)
  const clubCle = JSON.stringify(club || {})
  const equipesCle = JSON.stringify((equipes || []).map(e => [e.id, e.nom]))

  useEffect(() => {
    let annule = false
    async function charger() {
      const infos = JSON.parse(clubCle)
      const liste = JSON.parse(equipesCle)
      const sortie = {}
      await Promise.all(liste.map(async ([id, nom]) => {
        const categorie = categorieDepuisNomEquipe(nom)
        if (!categorie) { sortie[id] = { sansCategorie: true }; return }
        try {
          const competitions = await getCompetitionsEquipe({ id, nom, categorie, clubId: infos.id || 'mon-club', club: infos })
          const poule = competitions[0]?.phases?.[0]?.poules?.[0]
          if (!poule) { sortie[id] = { vide: true, categorie }; return }
          const [classement, calendrier] = await Promise.all([getClassement(poule.id), getCalendrier(poule.id)])
          const clubs = new Map(classement.poule.clubs.map(c => [c.id, c]))
          const matchs = calendrier.journees.flatMap(j => j.matchs).filter(m => concerneClubConnecte(m, clubs))
          const dernier = [...matchs].reverse().find(m => m.statut === 'joue') || null
          sortie[id] = {
            categorie, poule: classement.poule, clubs,
            moi: classement.lignes.find(l => l.estClubConnecte) || null,
            dernier, prochain: prochainMatch(calendrier.journees, clubs),
          }
        } catch (e) {
          console.error('Vue club compétition (exemple) :', e)
          sortie[id] = { erreur: true, categorie }
        }
      }))
      if (!annule) setResumes(sortie)
    }
    charger()
    return () => { annule = true }
  }, [equipesCle, clubCle])

  useEffect(() => {
    let annule = false
    chargerEntreesClub(JSON.parse(equipesCle).map(([id, nom]) => ({ id, nom })), JSON.parse(clubCle))
      .then(entrees => { if (!annule) setBilan(agregerClub(entrees)) })
      .catch(() => { if (!annule) setBilan(null) })
    return () => { annule = true }
  }, [equipesCle, clubCle])

  const texte = { margin: 0, fontFamily: police.texte, fontSize: '13px', color: colors.text.secondary, lineHeight: 1.4 }
  const liste = equipes || []
  const ouverte = liste.find(e => e.id === equipeOuverte) || null

  if (ouverte) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div>
          <button type="button" className="df-bouton" onClick={() => setEquipeOuverte(null)}>Retour à toutes les équipes</button>
        </div>
        <EspaceCompetition equipes={[{ id: ouverte.id, nom: ouverte.nom }]} equipeActiveId={ouverte.id} club={club} />
      </div>
    )
  }

  // Catégories présentes dans le club, dans l'ordre de categories.js.
  const categoriesPresentes = CATEGORIES.filter(c => liste.some(e => categorieDepuisNomEquipe(e.nom) === c))
  const visibles = liste.filter(e => filtre === 'toutes' || categorieDepuisNomEquipe(e.nom) === filtre)

  if (liste.length === 0) {
    return (
      <div style={{ ...styleCarteLiseree(colors), padding: '18px' }}>
        <p style={{ ...texte, fontSize: '14px', color: colors.text.primary, fontWeight: 600 }}>Aucune équipe dans le club</p>
        <p style={{ ...texte, fontSize: '14px', marginTop: '6px' }}>Crée tes équipes dans Catégories, elles apparaîtront ici avec leur compétition.</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '1100px' }}>
      <div>
        <EtiquetteStatut couleur={colors.accent.amber}>Données d'exemple</EtiquetteStatut>
        <p style={{ ...texte, marginTop: '8px' }}>
          Maquette de travail : les adversaires, les dates et les scores sont inventés. Aucun classement officiel n'est affiché ici.
        </p>
      </div>

      {categoriesPresentes.length > 1 && (
        <div role="tablist" aria-label="Filtrer par catégorie" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button type="button" role="tab" aria-selected={filtre === 'toutes'} className="df-onglet" onClick={() => setFiltre('toutes')}>Toutes</button>
          {categoriesPresentes.map(c => (
            <button key={c} type="button" role="tab" aria-selected={filtre === c} className="df-onglet" onClick={() => setFiltre(c)}>{labelCategorie(c)}</button>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '14px' }}>
        {visibles.map(e => (
          <CarteEquipe key={e.id} equipe={e} resume={resumes[e.id]} colors={colors} texte={texte} onOuvrir={() => setEquipeOuverte(e.id)} />
        ))}
      </div>

      <BilanClub bilan={bilan} />
      <WeekendClub bilan={bilan} club={club} />
    </div>
  )
}

function CarteEquipe({ equipe, resume, colors, texte, onOuvrir }) {
  const ouvrable = !!resume?.poule
  let contenu
  if (!resume) {
    contenu = <p style={texte}>Chargement...</p>
  } else if (resume.sansCategorie) {
    contenu = <p style={texte}>Catégorie non reconnue dans le nom. Renomme l'équipe, par exemple « U13 A ».</p>
  } else if (resume.vide || resume.erreur) {
    contenu = <p style={texte}>{resume.erreur ? "La poule d'exemple n'a pas pu être générée." : 'Pas de compétition pour cette équipe.'}</p>
  } else {
    const { poule, clubs, moi, dernier, prochain } = resume
    contenu = (
      <>
        {poule.avecClassement && moi ? (
          <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '28px', lineHeight: 1, color: colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>
            {moi.rang}<span style={{ fontSize: '14px' }}>{moi.rang === 1 ? 'er' : 'e'}</span>
            <span style={{ ...texte, marginLeft: '8px' }}>{moi.points} points · {moi.J} matchs</span>
          </p>
        ) : (
          <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }}>Plateaux, pas de classement</p>
        )}
        <LigneMatch titre="Dernier résultat" match={dernier} clubs={clubs} colors={colors} texte={texte} />
        <LigneMatch titre="Prochain match" match={prochain} clubs={clubs} colors={colors} texte={texte} />
      </>
    )
  }
  const corps = (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
        <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }}>{equipe.nom}</p>
        {resume?.categorie && <span style={{ ...texte, fontSize: '12px', whiteSpace: 'nowrap' }}>{labelCategorie(resume.categorie)}</span>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>{contenu}</div>
    </>
  )
  const styleCarte = { ...styleCarteLiseree(colors), padding: '14px 18px', paddingLeft: '21px', textAlign: 'left', width: '100%', font: 'inherit', color: 'inherit', display: 'block' }
  if (!ouvrable) return <div style={styleCarte}>{corps}</div>
  return <button type="button" onClick={onOuvrir} aria-label={`Ouvrir la compétition de ${equipe.nom}`} style={{ ...styleCarte, cursor: 'pointer' }}>{corps}</button>
}

function LigneMatch({ titre, match, clubs, colors, texte }) {
  if (!match) {
    return <p style={texte}>{titre} : {titre === 'Prochain match' ? 'aucun match à venir' : 'aucun match joué'}</p>
  }
  const dom = clubs.get(match.domicileId)
  const ext = clubs.get(match.exterieurId)
  const adversaire = dom?.estClubConnecte ? ext : dom
  const resultat = resultatPourClub(match, clubs)
  const nous = dom?.estClubConnecte ? match.score?.domicile : match.score?.exterieur
  const eux = dom?.estClubConnecte ? match.score?.exterieur : match.score?.domicile
  const date = new Date(match.date)
  const dateTexte = `${date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} ${heureCourte(match.date)}`
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
      {adversaire && <EcussonGenere nom={adversaire.nom} couleurs={adversaire.couleurs} taille={28} />}
      <div style={{ minWidth: 0, flex: 1 }}>
        <p style={{ ...texte, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{titre}</p>
        <p style={{ margin: 0, fontFamily: police.texte, fontSize: '14px', color: colors.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {adversaire?.nom}{resultat ? ` · ${nous} - ${eux}` : ''}
        </p>
        <p style={texte}>{resultat ? (match.lieu.domicile ? 'Domicile' : 'Extérieur') : `${dateTexte} · ${match.lieu.domicile ? 'Domicile' : 'Extérieur'}`}</p>
      </div>
      {resultat && <PastilleResultat resultat={resultat} taille={24} />}
    </div>
  )
}
