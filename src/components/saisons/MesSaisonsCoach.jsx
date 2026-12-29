import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { useWindowWidth } from '../../hooks/useWindowWidth'
import { radius, police } from '../../tokens'
import { libelleSaison, MESSAGE_AUCUNE_SAISON_ARCHIVEE } from '../../lib/saison'
import { NIVEAUX_PRATIQUE } from '../../lib/statsSaison'
import {
  recordsEducateur, cumulerCompteurs, largeursVND, libelleResultat, chiffresCarte,
  bilansDuPerimetre, perimetreParDefaut, equipesDeLaSaison,
} from '../../lib/statsEducateur'
import { chargerDonneesParcours, construireSaisons, publierParcours } from '../../lib/parcoursCoach'
import { nomDeFichier } from '../../lib/exportCarte'
import { texteSur } from '../../lib/identite'
import ExportCarte from '../carte-premium/ExportCarte'
import BilanTuiles from './BilanTuiles'
import CarteEducateur from './CarteEducateur'

// Carrière du coach : une carte par saison, une ligne de bilan par équipe encadrée.
// Tout est recalculé depuis les données datées du coach (matchs, séances, RPE,
// blessures) : une équipe apparaît dans une saison si le coach y a un match ou
// une séance. La saison en cours est incluse (étiquetée « en cours »).

// Props de l'écran (toutes facultatives sauf educateurId) : prenom, nom, avatarUrl, club, couleurClub (hex),
// equipesActuelles [{ id, nom, club }] (équipes encadrées en ce moment), onSaisirMatch (ouvre l'écran des matchs).
export default function MesSaisonsCoach({ educateurId, prenom, nom, avatarUrl, club, couleurClub, equipesActuelles = [], onSaisirMatch }) {
  const colors = useColors()
  const largeurFenetre = useWindowWidth()
  const isMobile = largeurFenetre < 768
  const [perimetreChoisi, setPerimetreChoisi] = useState(null) // saison (ex. '2026-2027') ou 'carriere'
  const [etat, setEtat] = useState({ chargement: true })
  const [ouvertes, setOuvertes] = useState({})
  const [niveaux, setNiveaux] = useState({}) // 'saison|equipe' -> niveau
  const [erreurNiveau, setErreurNiveau] = useState(false)

  useEffect(() => {
    if (!educateurId) return
    let annule = false
    ;(async () => {
      const donnees = await chargerDonneesParcours(educateurId)
      if (annule) return
      setEtat(donnees || { erreur: true })
    })()
    return () => { annule = true }
  }, [educateurId])

  const saisons = useMemo(() => construireSaisons(etat), [etat])

  // Publie les totaux (visibles des éducateurs et clubs dans Explorer) puis relit les niveaux choisis.
  useEffect(() => {
    if (!educateurId || !saisons.length) return
    let annule = false
    ;(async () => {
      await publierParcours(educateurId, saisons)
      const { data } = await supabase.from('coach_bilans_publics').select('saison, club_categorie_id, niveau').eq('educateur_id', educateurId)
      if (!annule) setNiveaux(Object.fromEntries((data || []).filter(l => l.niveau).map(l => [`${l.saison}|${l.club_categorie_id}`, l.niveau])))
    })()
    return () => { annule = true }
  }, [educateurId, saisons])

  const choisirNiveau = async (saison, equipeId, niveau) => {
    const ancien = niveaux[`${saison}|${equipeId}`] || null
    setErreurNiveau(false)
    setNiveaux(n => ({ ...n, [`${saison}|${equipeId}`]: niveau || undefined }))
    const { error } = await supabase.from('coach_bilans_publics').update({ niveau: niveau || null })
      .eq('educateur_id', educateurId).eq('saison', saison).eq('club_categorie_id', equipeId)
    if (error) {
      setErreurNiveau(true)
      setNiveaux(n => ({ ...n, [`${saison}|${equipeId}`]: ancien || undefined }))
    }
  }

  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: radius.lg, padding: isMobile ? 14 : '16px 18px', minWidth: 0 }
  const nd = <span style={{ color: colors.text.faint }}>n.d.</span>

  if (etat.chargement) return <p style={{ color: colors.text.faint, fontSize: 13 }}>Chargement…</p>
  if (etat.erreur) return <div style={carte}><p style={{ margin: 0, fontSize: 13, color: colors.text.faint }}>Impossible de charger tes saisons. Réessaie dans un instant.</p></div>

  const ligneInfo = (label, contenu) => (
    <p style={{ margin: 0, fontSize: 12, color: colors.text.secondary, lineHeight: 1.5 }}>
      <span style={{ color: colors.text.faint }}>{label} : </span>{contenu}
    </p>
  )

  // ── Périmètre choisi (saison ou carrière) et chiffres associés ──
  const perimetre = perimetreChoisi && (perimetreChoisi === 'carriere' || saisons.some(x => x.saison === perimetreChoisi))
    ? perimetreChoisi : perimetreParDefaut(saisons)
  const compteurs = cumulerCompteurs(bilansDuPerimetre(saisons, perimetre))
  const records = recordsEducateur({ matchs: etat.matchs, nbSaisonsArchivees: saisons.filter(x => !x.enCours).length })
  // Saison montrée dans « Équipes de la saison » : celle choisie, ou la saison en cours quand on regarde la carrière.
  const saisonRef = perimetre === 'carriere' ? (saisons.find(x => x.enCours) || saisons[0]) : saisons.find(x => x.saison === perimetre)
  const equipesRef = equipesDeLaSaison(saisonRef, equipesActuelles)
  const libellePerimetre = perimetre === 'carriere' ? 'Carrière' : `Saison ${libelleSaison(perimetre)}`
  const accentCarte = couleurClub || colors.accent.brand
  const largeurCarte = isMobile ? Math.min(340, Math.max(260, largeurFenetre - 56)) : 340
  const propsCarte = {
    perimetre: libellePerimetre, prenom, nom, club, couleur: couleurClub,
    equipes: equipesRef.map(e => e.nom).join(', '), chiffres: chiffresCarte(compteurs),
  }

  const titreBloc = { margin: '0 0 12px', fontFamily: police.titre, textTransform: 'uppercase', fontWeight: 700, fontSize: 20, letterSpacing: '0.01em', color: colors.text.primary }
  const couleursVND = { v: colors.accent.green, n: colors.text.faint, d: colors.accent.red }

  // Barre horizontale unique victoires / nuls / défaites.
  const barreVND = (c, hauteur = 14) => {
    const l = largeursVND(c)
    if (!l) return null
    return (
      <div role="img" aria-label={`${c.nbV} victoires, ${c.nbN} nuls, ${c.nbD} défaites`}
        style={{ display: 'flex', height: hauteur, borderRadius: 4, overflow: 'hidden', background: colors.background.base, gap: 2 }}>
        {l.v > 0 && <div style={{ width: `${l.v}%`, background: couleursVND.v }} />}
        {l.n > 0 && <div style={{ width: `${l.n}%`, background: couleursVND.n }} />}
        {l.d > 0 && <div style={{ width: `${l.d}%`, background: couleursVND.d }} />}
      </div>
    )
  }
  const caseChiffre = (label, valeur, detail, couleur) => (
    <div style={{ minWidth: 0, background: colors.background.base, borderRadius: radius.md, padding: '12px 14px' }}>
      <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: 30, lineHeight: 1, fontVariantNumeric: 'tabular-nums', color: couleur || colors.text.primary }}>{valeur}</p>
      <p style={{ margin: '5px 0 0', fontSize: 12, color: colors.text.secondary }}>{label}</p>
      {detail && <p style={{ margin: '2px 0 0', fontSize: 11, color: colors.text.faint }}>{detail}</p>}
    </div>
  )
  const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`
  const dateCourte = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

  // ── Une équipe : ligne cliquable (détail inchangé) ──
  const pastilles = [colors.accent.blue, colors.accent.green, colors.accent.amber, colors.accent.purpleLight, colors.accent.orange]
  const ligneEquipe = (s, eq, indice) => {
    const b = eq.bilan
    const cleOuv = `${s.saison}|${eq.id}`
    const ouverte = !!ouvertes[cleOuv]
    const sansMatch = !b || b.matchs === 0
    const c = b ? cumulerCompteurs([b]) : null
    return (
      <div key={eq.id} style={{ borderTop: `1px solid ${colors.border.subtle}`, paddingTop: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
          <button onClick={() => b && setOuvertes(o => ({ ...o, [cleOuv]: !o[cleOuv] }))} aria-expanded={b ? ouverte : undefined} disabled={!b}
            style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, flexWrap: isMobile ? 'wrap' : 'nowrap', background: 'none', border: 'none', padding: 0, cursor: b ? 'pointer' : 'default', textAlign: 'left', color: colors.text.primary, fontFamily: 'Barlow, sans-serif' }}>
            <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 2, background: pastilles[indice % pastilles.length], flexShrink: 0 }} />
            <span style={{ flex: isMobile ? '1 1 100%' : '0 1 180px', minWidth: 0 }}>
              <span style={{ fontSize: 15, fontWeight: 800 }}>{eq.nom}</span>
              {eq.club && <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 500, color: colors.text.faint }}>{eq.club}</span>}
            </span>
            {sansMatch ? (
              <span style={{ flex: 1, fontSize: 12, color: colors.text.faint }}>Aucun match saisi pour l'instant</span>
            ) : (<>
              <span style={{ flex: isMobile ? '1 1 100%' : '1 1 120px', minWidth: 80 }}>{barreVND(c, 8)}</span>
              <span style={{ fontSize: 12, color: colors.text.secondary, whiteSpace: isMobile ? 'normal' : 'nowrap', flex: isMobile ? '1 1 100%' : '0 0 auto' }}>
                {pluriel(b.matchs, 'match', 'matchs')} · {b.nbV} V · {b.nbN} N · {b.nbD} D
              </span>
            </>)}
            {b && <span aria-hidden="true" style={{ fontSize: 14, color: colors.text.faint, transform: ouverte ? 'rotate(90deg)' : 'none', marginLeft: 'auto' }}>›</span>}
          </button>
          {sansMatch && onSaisirMatch && (
            <button type="button" onClick={onSaisirMatch}
              style={{ background: 'transparent', border: `1px solid ${colors.border.strong}`, color: colors.text.primary, borderRadius: radius.md, padding: '6px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Barlow, sans-serif', whiteSpace: 'nowrap' }}>
              Saisir un match
            </button>
          )}
        </div>
        {b && ouverte && <>
        <div style={{ margin: '10px 0' }}><BilanTuiles bilan={b} avecRpe /></div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: colors.text.secondary }}>
          Niveau de pratique (visible dans Explorer)
          <select value={niveaux[cleOuv] || ''} onChange={e => choisirNiveau(s.saison, eq.id, e.target.value)}
            style={{ background: colors.background.base, color: colors.text.primary, border: `1px solid ${colors.border.default}`, borderRadius: radius.md, padding: '5px 8px', fontSize: 12, fontFamily: 'Barlow, sans-serif' }}>
            <option value="">Non précisé</option>
            {NIVEAUX_PRATIQUE.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {ligneInfo('Nature des buts marqués', b.natures.length ? b.natures.map(n => `${n.label} ${n.pct} %`).join(' · ') : nd)}
          {ligneInfo('Blessures', b.sante.total === 0 ? 'aucune enregistrée' : `${b.sante.total} (${b.sante.gueries} guérie${b.sante.gueries > 1 ? 's' : ''}, ${b.sante.enCours} en cours, ${b.sante.joueursTouches} joueur${b.sante.joueursTouches > 1 ? 's' : ''} touché${b.sante.joueursTouches > 1 ? 's' : ''})`)}
          {ligneInfo('Compétitions', <>
            {b.parCompetition.length ? b.parCompetition.map(c2 => `${c2.nom} ${c2.v}V ${c2.n}N ${c2.d}D`).join(' · ') : nd}
            {b.parCompetition.length > 0 && <span style={{ color: colors.text.faint }}> (classement non enregistré)</span>}
          </>)}
        </div>
        </>}
      </div>
    )
  }
  const carteSaison = (s, titre) => (
    <div key={s.saison} style={carte}>
      <p style={titreBloc}>
        {titre}
        {s.enCours && <span style={{ marginLeft: 8, fontFamily: police.texte, textTransform: 'none', fontSize: 12, fontWeight: 600, color: colors.accent.blue }}>en cours</span>}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {equipesDeLaSaison(s, equipesActuelles).map((eq, i) => ligneEquipe(s, eq, i))}
      </div>
    </div>
  )

  const choixPerimetre = [
    ...saisons.map(x => ({ cle: x.saison, label: `Saison ${libelleSaison(x.saison)}` })),
    { cle: 'carriere', label: 'Carrière sur Digital Football' },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 14 : 18 }}>
      {saisons.length === 0 && (
        <div style={{ ...carte, textAlign: 'center', padding: 28 }}>
          <p style={{ margin: 0, fontSize: 13, color: colors.text.faint }}>Aucun match ni séance enregistré pour le moment.</p>
        </div>
      )}
      {erreurNiveau && <p style={{ margin: 0, fontSize: 12, color: colors.accent.red }}>Le niveau n'a pas pu être enregistré. Réessaie dans un instant.</p>}

      {saisons.length > 0 && <>
        <div role="group" aria-label="Période des statistiques" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {choixPerimetre.map(o => {
            const actif = perimetre === o.cle
            return (
              <button key={o.cle} type="button" aria-pressed={actif} onClick={() => setPerimetreChoisi(o.cle)}
                style={{ minHeight: 36, padding: '0 14px', borderRadius: radius.md, cursor: 'pointer', fontFamily: 'Barlow, sans-serif', fontSize: 13, fontWeight: actif ? 700 : 600,
                  border: `1px solid ${actif ? colors.accent.brand : colors.border.strong}`, background: actif ? colors.accent.brand : 'transparent', color: actif ? colors.accent.onBrand : colors.text.primary }}>
                {o.label}
              </button>
            )
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '340px minmax(0, 1fr)', gap: isMobile ? 14 : 18, alignItems: 'start' }}>
          {/* Carte éducateur partageable */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: isMobile ? 'center' : 'stretch' }}>
            <CarteEducateur {...propsCarte} photo={avatarUrl} largeur={largeurCarte} />
            <ExportCarte carte={{ photo: avatarUrl, largeur: largeurCarte }} couleur={accentCarte} texteBouton={texteSur(accentCarte)}
              nomFichier={nomDeFichier([prenom, nom].filter(Boolean).join(' ') || 'educateur')} libelleUnique="Partager ma carte"
              rendreCarte={({ photo }) => <CarteEducateur {...propsCarte} photo={photo} largeur={360} fixe />} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 14 : 18, minWidth: 0 }}>
            {/* Bilan */}
            <div style={carte}>
              <p style={titreBloc}>Bilan <span style={{ fontFamily: police.texte, textTransform: 'none', fontSize: 13, fontWeight: 500, color: colors.text.faint }}>· {libellePerimetre}</span></p>
              {compteurs.matchs === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: colors.text.faint }}>Aucun match saisi sur cette période.</p>
              ) : (<>
                {barreVND(compteurs)}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', margin: '10px 0 14px', fontSize: 13, color: colors.text.secondary }}>
                  {[['v', compteurs.nbV, 'victoire', 'victoires'], ['n', compteurs.nbN, 'nul', 'nuls'], ['d', compteurs.nbD, 'défaite', 'défaites']].map(([k, n, un, pl]) => (
                    <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 2, background: couleursVND[k] }} />
                      {libelleResultat(n, compteurs.matchs, un, pl)}
                    </span>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                  {caseChiffre('Buts marqués', compteurs.butsMarques, `${String(compteurs.butsMarquesParMatch).replace('.', ',')} par match`)}
                  {caseChiffre('Buts encaissés', compteurs.butsEncaisses, `${String(compteurs.butsEncaissesParMatch).replace('.', ',')} par match`)}
                  {caseChiffre('Différence de buts', `${compteurs.difference > 0 ? '+' : ''}${compteurs.difference}`, `sur ${pluriel(compteurs.matchs, 'match', 'matchs')}`,
                    compteurs.difference > 0 ? colors.accent.green : compteurs.difference < 0 ? colors.accent.red : undefined)}
                </div>
              </>)}
            </div>

            {/* Records : toutes équipes et toutes saisons */}
            <div style={carte}>
              <p style={titreBloc}>Records <span style={{ fontFamily: police.texte, textTransform: 'none', fontSize: 13, fontWeight: 500, color: colors.text.faint }}>· toutes équipes et toutes saisons</span></p>
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                {records.serieVictoires && caseChiffre('Plus longue série de victoires', records.serieVictoires, records.serieVictoires > 1 ? 'victoires d\'affilée' : 'victoire')}
                {records.plusLargeVictoire && caseChiffre('Plus large victoire', `${records.plusLargeVictoire.nous}-${records.plusLargeVictoire.eux}`, `le ${dateCourte(records.plusLargeVictoire.date)}`)}
                {records.serieSansEncaisser && caseChiffre('Série sans encaisser', records.serieSansEncaisser, records.serieSansEncaisser > 1 ? 'matchs d\'affilée' : 'match')}
                {records.saisonsArchivees > 0
                  ? caseChiffre('Saisons archivées', records.saisonsArchivees, null)
                  : caseChiffre('Saisons archivées', '0', MESSAGE_AUCUNE_SAISON_ARCHIVEE)}
              </div>
            </div>
          </div>
        </div>

        {/* Équipes de la saison (celle choisie, ou la saison en cours quand on regarde la carrière) */}
        {saisonRef && carteSaison(saisonRef, `Équipes de la saison ${libelleSaison(saisonRef.saison)}`)}

        {/* Saisons précédentes : mêmes lignes, une carte par saison */}
        {saisons.filter(x => x !== saisonRef).map(x => carteSaison(x, `Saison ${libelleSaison(x.saison)}`))}
      </>}
    </div>
  )
}
