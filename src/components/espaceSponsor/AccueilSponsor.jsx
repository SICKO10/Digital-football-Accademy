import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ScanLine, ArrowUpRight, ArrowDownRight, Minus, X } from 'lucide-react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { styleCarte, styleCarteLiseree, styleChiffreHeros, styleBoutonPrincipal, styleBoutonSecondaire, CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE, CLASSE_CLIQUABLE } from '../../lib/identite'
import { police } from '../../tokens'
import { TitreEcran, Etiquette } from '../identite'
import GraphiqueMensuel from '../graphiques/GraphiqueMensuel'
import { messageErreurSponsor, secteurParCode } from '../../lib/secteursSponsor'
import { bornesMois, saisonEnCours, totalClubs, ecartPourcent, serie12Mois, libelleQuand, initialesClub } from '../../lib/chiffresSponsor'
import { formatEuros } from './formatSponsor'
import { estDejaInstallee } from '../../lib/pwaInstall'

// Accueil du sponsor (gérant) : bouton de caisse, chiffres du mois, graphique sur
// 12 mois, clubs et derniers achats. Aucun nom d'adhérent n'est jamais affiché.
// Maquette validée : src/pages/DevAccueilSponsor.jsx.

const eur = n => formatEuros(Math.round(Number(n) || 0)).replace(/ €$/, '\u00A0€')
const eur2 = n => formatEuros(Number(n) || 0).replace(/ €$/, '\u00A0€')
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`

function Ecart({ actuel, precedent }) {
  const pct = ecartPourcent(actuel, precedent)
  if (pct === null) return <span>Rien à comparer le mois dernier</span>
  if (pct === 0) return <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Minus size={14} aria-hidden="true" />Stable vs mois dernier</span>
  const Fleche = pct > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
      <Fleche size={14} strokeWidth={2.2} aria-hidden="true" />
      {pct > 0 ? '+' : ''}{pct}&nbsp;% vs mois dernier
    </span>
  )
}

function Chiffre({ etiquette, valeur, detail, colors, liseree, compact }) {
  return (
    <div style={{ ...(liseree ? styleCarteLiseree(colors) : styleCarte(colors)), padding: compact ? '12px 14px' : '16px', paddingLeft: liseree ? (compact ? '17px' : '19px') : undefined }}>
      <Etiquette as="span" style={{ display: 'block' }}>{etiquette}</Etiquette>
      <span style={{ ...styleChiffreHeros(colors, compact ? 30 : 38), display: 'block', marginTop: compact ? '6px' : '10px', overflowWrap: 'anywhere' }}>{valeur}</span>
      <span style={{ display: 'block', marginTop: '6px', fontFamily: police.texte, fontSize: '12.5px', lineHeight: 1.3, color: colors.text.secondary }}>{detail}</span>
    </div>
  )
}

function Pastille({ url, nom, colors, taille = 40 }) {
  const base = { width: taille, height: taille, borderRadius: '4px', flexShrink: 0 }
  if (url) return <img src={url} alt="" style={{ ...base, objectFit: 'cover', background: colors.background.raised, border: `1px solid ${colors.border.default}` }} />
  return (
    <span aria-hidden="true" style={{ ...base, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: colors.background.raised, border: `1px solid ${colors.border.default}`, fontFamily: police.titre, fontWeight: 700, fontSize: taille * 0.4, letterSpacing: '0.04em', color: colors.text.primary }}>
      {initialesClub(nom)}
    </span>
  )
}

function CarteClub({ ligne, colors, onOuvrir }) {
  const achats = Number(ligne.passages) || 0
  return (
    <button type="button" onClick={() => onOuvrir(ligne.sponsor_id)} className={CLASSE_CLIQUABLE} aria-label={`Ouvrir la fiche de ${ligne.club_nom || 'ce club'}`}
      style={{ ...styleCarte(colors), width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit', display: 'flex', gap: '12px', alignItems: 'center', boxSizing: 'border-box' }}>
      <Pastille url={ligne.club_avatar_url} nom={ligne.club_nom} colors={colors} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: police.texte, fontWeight: 600, fontSize: '15px', overflowWrap: 'anywhere' }}>{ligne.club_nom || 'Club'}</span>
        <span style={{ display: 'block', fontFamily: police.texte, fontSize: '12.5px', color: colors.text.secondary, marginTop: '2px' }}>Saison {ligne.saison}</span>
      </span>
      <span style={{ textAlign: 'right', flexShrink: 0 }}>
        <span style={{ display: 'block', fontFamily: police.titre, fontWeight: 700, fontSize: '22px', lineHeight: 1 }}>{eur(ligne.ca)}</span>
        <span style={{ display: 'block', fontFamily: police.texte, fontSize: '12px', color: colors.text.secondary, marginTop: '4px' }}>{achats === 0 ? 'aucun achat ce mois' : `${pluriel(achats, 'achat')} ce mois`}</span>
      </span>
    </button>
  )
}

function Passages({ passages, colors }) {
  if (passages.length === 0) {
    return <p style={{ fontFamily: police.texte, fontSize: '14px', lineHeight: 1.5, color: colors.text.secondary, margin: 0 }}>Aucun achat enregistré ces 7 derniers jours. Les passages en caisse apparaîtront ici, sans nom d'adhérent.</p>
  }
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {passages.map((p, i) => {
        const remise = Number(p.remise_appliquee) || 0
        return (
          <li key={p.passage_id} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '10px 0', borderTop: i ? `1px solid ${colors.border.subtle}` : 'none', fontFamily: police.texte }}>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: '14px', fontWeight: 600, overflowWrap: 'anywhere' }}>{p.club_nom || 'Club'}</span>
              <span style={{ display: 'block', fontSize: '12.5px', color: colors.text.secondary }}>{libelleQuand(p.cree_le)}</span>
            </span>
            <span style={{ textAlign: 'right', flexShrink: 0 }}>
              <span style={{ display: 'block', fontSize: '14px', fontWeight: 600 }}>{eur2(p.montant)}</span>
              <span style={{ display: 'block', fontSize: '12.5px', color: colors.text.secondary }}>{remise > 0 ? `remise ${eur2(remise)}` : 'sans remise'}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

// Rappel discret d'installation : fermable, mémorisé sur cet appareil. Le guide complet est dans Compte.
const CLE_RAPPEL = 'df_sponsor_rappel_install_ferme'
function RappelInstallation({ colors }) {
  const [ferme, setFerme] = useState(() => {
    try { return localStorage.getItem(CLE_RAPPEL) === '1' } catch { return false }
  })
  if (ferme || estDejaInstallee()) return null
  const fermer = () => {
    try { localStorage.setItem(CLE_RAPPEL, '1') } catch { /* mémorisation facultative */ }
    setFerme(true)
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', padding: '8px 8px 8px 14px', border: `1px solid ${colors.border.subtle}`, borderRadius: '8px', fontFamily: police.texte, fontSize: '13.5px', color: colors.text.secondary }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        Astuce : installez l'application sur votre écran d'accueil. <Link to="/sponsor/compte" style={{ color: colors.text.primary, fontWeight: 600 }}>Voir comment</Link>
      </span>
      <button type="button" onClick={fermer} aria-label="Fermer ce rappel" style={{ width: 44, height: 44, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', color: colors.text.secondary, cursor: 'pointer' }}>
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  )
}

function Erreur({ texte, onRecommencer, colors }) {
  return (
    <div role="alert">
      <p style={{ margin: '0 0 10px', color: colors.accent.red, fontFamily: police.texte, fontSize: '14px', lineHeight: 1.5 }}>{texte}</p>
      <button type="button" onClick={onRecommencer} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), minHeight: '44px', cursor: 'pointer' }}>Réessayer</button>
    </div>
  )
}

export default function AccueilSponsor({ compte, clubs, onOuvrirFiche }) {
  const colors = useColors()
  const navigate = useNavigate()
  const [large, setLarge] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches)
  const [essai, setEssai] = useState(0)
  const [mois, setMois] = useState(null) // { courant: [...], precedent: [...] }
  const [erreurMois, setErreurMois] = useState('')
  const [passages, setPassages] = useState(null)
  const [erreurPassages, setErreurPassages] = useState(false)
  const [serie, setSerie] = useState(null)
  const [erreurSerie, setErreurSerie] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 900px)')
    const maj = () => setLarge(mq.matches)
    mq.addEventListener('change', maj)
    return () => mq.removeEventListener('change', maj)
  }, [])

  // Chiffres du mois, mois précédent à date égale, et derniers achats.
  useEffect(() => {
    let actif = true
    ;(async () => {
      const b = bornesMois()
      const demande = p => supabase.rpc('stats_comparaison_clubs', { p_periode: 'libre', p_debut: p.debut, p_fin: p.fin })
      const [courant, precedent, recents] = await Promise.all([demande(b.courant), demande(b.precedent), supabase.rpc('mes_passages_recents')])
      if (!actif) return
      const err = courant.error || precedent.error
      if (err) { setErreurMois(messageErreurSponsor(err)); return }
      setErreurMois('')
      setMois({ courant: courant.data || [], precedent: precedent.data || [] })
      if (recents.error) { setErreurPassages(true); setPassages([]) } else {
        setErreurPassages(false)
        setPassages((recents.data || []).filter(p => !p.annule_le).slice(0, 6))
      }
    })()
    return () => { actif = false }
  }, [essai])

  // Série sur 12 mois : un appel par club, additionnés mois par mois.
  const idsClubs = mois ? mois.courant.map(l => l.sponsor_id).join(',') : null
  useEffect(() => {
    if (idsClubs === null) return
    let actif = true
    ;(async () => {
      const ids = idsClubs ? idsClubs.split(',') : []
      const reponses = await Promise.all(ids.map(id => supabase.rpc('stats_partenariat', { p_sponsor_id: id, p_periode: '12m', p_debut: null, p_fin: null })))
      if (!actif) return
      if (reponses.some(r => r.error || !r.data?.[0])) { setErreurSerie(true); setSerie(null); return }
      setErreurSerie(false)
      setSerie(serie12Mois(reponses.map(r => r.data[0].par_mois)))
    })()
    return () => { actif = false }
  }, [idsClubs, essai])

  const recommencer = () => { setMois(null); setPassages(null); setSerie(null); setErreurMois(''); setErreurSerie(false); setEssai(n => n + 1) }

  const nbClubs = clubs.length
  const secteur = secteurParCode(compte.secteur)?.label
  const maintenant = new Date()
  const nomMois = maintenant.toLocaleDateString('fr-FR', { month: 'long' })
  const b = bornesMois(maintenant)

  const entete = (
    <TitreEcran surTitre={`Saison ${saisonEnCours(maintenant)}`} titre={compte.raison_sociale}
      sousTitre={[secteur, nbClubs > 0 ? `partenaire de ${pluriel(nbClubs, 'club')}` : null].filter(Boolean).join(' · ') || undefined} />
  )

  if (nbClubs === 0) {
    return (
      <div>
        {entete}
        <div style={{ ...styleCarte(colors), textAlign: 'center', padding: '28px 20px' }}>
          <p style={{ margin: '0 0 8px', fontFamily: police.texte, fontSize: '16px', fontWeight: 700 }}>Aucun club ne vous a encore invité</p>
          <p style={{ margin: 0, fontFamily: police.texte, fontSize: '14px', lineHeight: 1.6, color: colors.text.secondary }}>Quand un club vous enverra un lien d'invitation, il apparaîtra ici avec vos chiffres.</p>
        </div>
      </div>
    )
  }

  const bouton = (
    <div style={{ marginBottom: '20px' }}>
      <button type="button" onClick={() => navigate('/caisse')} className={CLASSE_BOUTON} style={{ ...styleBoutonPrincipal(colors), minHeight: '48px', fontSize: '16px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '0 22px', cursor: 'pointer' }}>
        <ScanLine size={20} strokeWidth={2} aria-hidden="true" />
        Scanner un client
      </button>
    </div>
  )

  if (erreurMois) {
    return <div>{entete}{bouton}<div style={styleCarte(colors)}><Erreur texte={erreurMois} onRecommencer={recommencer} colors={colors} /></div></div>
  }
  if (!mois) {
    return <div>{entete}{bouton}<p role="status" style={{ fontFamily: police.texte, color: colors.text.secondary }}>Chargement...</p></div>
  }

  const cur = totalClubs(mois.courant)
  const prec = totalClubs(mois.precedent)
  const vide = cur.achats === 0
  const partRemises = cur.ca > 0 ? Math.round((cur.remises / cur.ca) * 100) : 0

  return (
    <div>
      {entete}
      {bouton}
      <RappelInstallation colors={colors} />

      <Etiquette as="h2" style={{ display: 'block', marginBottom: '4px' }}>{nomMois.charAt(0).toUpperCase() + nomMois.slice(1)}</Etiquette>
      <p style={{ margin: '0 0 10px', fontFamily: police.texte, fontSize: '12.5px', color: colors.text.secondary }}>
        Les écarts comparent le 1er au {b.courant.fin.slice(8, 10).replace(/^0/, '')} {nomMois} avec la même période du mois dernier.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: large ? 'repeat(4, 1fr)' : 'repeat(2, 1fr)', gap: '10px' }}>
        <Chiffre colors={colors} liseree compact={!large} etiquette="Chiffre d'affaires" valeur={eur(cur.ca)} detail={vide ? 'Aucun achat ce mois' : <Ecart actuel={cur.ca} precedent={prec.ca} />} />
        <Chiffre colors={colors} compact={!large} etiquette="Achats" valeur={cur.achats} detail={vide ? 'Aucun achat ce mois' : <Ecart actuel={cur.achats} precedent={prec.achats} />} />
        <Chiffre colors={colors} compact={!large} etiquette="Panier moyen" valeur={cur.panier === null ? '-' : eur2(cur.panier)} detail={cur.panier === null ? 'Pas encore de panier' : <Ecart actuel={cur.panier} precedent={prec.panier} />} />
        <Chiffre colors={colors} compact={!large} etiquette="Remises accordées" valeur={eur2(cur.remises)} detail={vide ? 'Aucune remise ce mois' : `${partRemises}\u00A0% du chiffre d'affaires`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: large ? '1.5fr 1fr' : '1fr', gap: '16px', marginTop: '20px', alignItems: 'start' }}>
        <section style={styleCarte(colors)} aria-label="Chiffre d'affaires sur 12 mois">
          <Etiquette as="h2" style={{ display: 'block', marginBottom: '10px' }}>12 derniers mois</Etiquette>
          {erreurSerie ? <Erreur texte="Le graphique n'a pas pu être chargé." onRecommencer={recommencer} colors={colors} />
            : serie ? <GraphiqueMensuel donnees={serie} variante="accueil" />
            : <p role="status" style={{ margin: 0, fontFamily: police.texte, fontSize: '14px', color: colors.text.secondary }}>Chargement...</p>}
        </section>
        <section style={styleCarte(colors)} aria-label="Derniers achats">
          <Etiquette as="h2" style={{ display: 'block', marginBottom: '4px' }}>Derniers achats</Etiquette>
          {erreurPassages ? <Erreur texte="Les derniers achats n'ont pas pu être chargés." onRecommencer={recommencer} colors={colors} />
            : passages ? <Passages passages={passages} colors={colors} /> : null}
        </section>
      </div>

      <div style={{ marginTop: '20px' }}>
        <Etiquette as="h2" style={{ display: 'block', marginBottom: '10px' }}>{nbClubs > 1 ? 'Vos clubs' : 'Votre club'}</Etiquette>
        <div style={{ display: 'grid', gridTemplateColumns: large && nbClubs > 1 ? 'repeat(auto-fill, minmax(320px, 1fr))' : '1fr', gap: '10px' }}>
          {mois.courant.map(l => <CarteClub key={l.sponsor_id} ligne={l} colors={colors} onOuvrir={onOuvrirFiche} />)}
        </div>
      </div>
    </div>
  )
}
