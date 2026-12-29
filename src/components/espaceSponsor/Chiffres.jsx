import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { messageErreurSponsor } from '../../lib/secteursSponsor'
import { PERIODES, libelleAdherents, formatRatio, construireCsv, nomFichierCsv, telechargerCsv, construireCsvAudience, nomFichierCsvAudience, formatTauxClic } from '../../lib/chiffresSponsor'
import { formatEuros, formatDate } from './formatSponsor'
import GraphiqueMensuel from '../graphiques/GraphiqueMensuel'
import BilanPartenariatPDF from './BilanPartenariatPDF'


const styles = colors => ({
  carte: { background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '14px', padding: '16px', marginBottom: '14px' },
  titre: { margin: '0 0 12px', fontSize: '15px', fontWeight: 700 },
  texteDoux: { margin: 0, color: colors.text.secondary, fontSize: '13px', lineHeight: 1.6 },
  bouton: { background: 'transparent', color: colors.text.primary, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', padding: '10px 16px', minHeight: '44px', cursor: 'pointer', fontSize: '14px', fontWeight: 600 },
})

function aujourdhui() {
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// Sélecteur de période (partagé avec la comparaison des clubs).
export function SelecteurPeriode({ periodes = PERIODES, periode, onChoisir, debut, fin, onDebut, onFin, onAppliquer, erreurLocale }) {
  const c = useColors()
  const max = aujourdhui()
  const etiquette = { display: 'block', fontSize: '12px', color: c.text.secondary, marginBottom: '4px' }
  const champ = { background: c.background.raised, color: c.text.primary, border: `1px solid ${c.border.strong}`, borderRadius: '8px', padding: '10px 12px', fontSize: '14px', fontFamily: 'inherit', minHeight: '44px', boxSizing: 'border-box' }
  const bouton = { background: 'transparent', color: c.text.primary, border: `1px solid ${c.border.strong}`, borderRadius: '8px', padding: '10px 16px', minHeight: '44px', cursor: 'pointer', fontSize: '14px', fontWeight: 600 }
  return (
    <div style={{ marginBottom: '14px' }}>
      <label style={etiquette} htmlFor="chiffres-periode">Période</label>
      <select id="chiffres-periode" value={periode} onChange={e => onChoisir(e.target.value)} style={{ ...champ, width: '100%' }}>
        {periodes.map(p => <option key={p.code} value={p.code}>{p.label}</option>)}
      </select>
      {periode === 'libre' && (
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '10px' }}>
          <div style={{ flex: '1 1 140px' }}>
            <label style={etiquette} htmlFor="chiffres-debut">Du</label>
            <input id="chiffres-debut" type="date" value={debut} max={max} onChange={e => onDebut(e.target.value)} style={{ ...champ, width: '100%' }} />
          </div>
          <div style={{ flex: '1 1 140px' }}>
            <label style={etiquette} htmlFor="chiffres-fin">Au</label>
            <input id="chiffres-fin" type="date" value={fin} max={max} onChange={e => onFin(e.target.value)} style={{ ...champ, width: '100%' }} />
          </div>
          <button type="button" onClick={onAppliquer} style={bouton}>Afficher</button>
        </div>
      )}
      {erreurLocale && <p style={{ margin: '8px 0 0', color: c.accent.red, fontSize: '13px' }}>{erreurLocale}</p>}
    </div>
  )
}

function Indicateur({ nom, valeur, aide }) {
  const colors = useColors()
  return (
    <div style={{ background: colors.background.raised, borderRadius: '10px', padding: '12px' }}>
      <div style={{ fontSize: '12px', color: colors.text.muted }}>{nom}</div>
      <div style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', overflowWrap: 'anywhere' }}>{valeur}</div>
      {aide && <div style={{ fontSize: '11px', color: colors.text.dim, marginTop: '4px', lineHeight: 1.4 }}>{aide}</div>}
    </div>
  )
}

// Chiffres d'un partenariat. Mêmes valeurs côté sponsor et côté club : tout vient
// de stats_partenariat. peutExporter = false masque le bouton d'export.
function Chiffres({ sponsorId, peutExporter = true }) {
  const colors = useColors()
  const { carte, titre, texteDoux, bouton } = styles(colors)
  const [periode, setPeriode] = useState('saison')
  const [debut, setDebut] = useState('')
  const [fin, setFin] = useState('')
  const [requete, setRequete] = useState({ periode: 'saison', debut: null, fin: null })
  const [erreurLocale, setErreurLocale] = useState('')
  const [stats, setStats] = useState(null)
  const [audience, setAudience] = useState(null)
  const [etat, setEtat] = useState('chargement')
  const [erreur, setErreur] = useState('')
  const [exportEnCours, setExportEnCours] = useState(false)
  const [messageExport, setMessageExport] = useState(null) // { type, texte }
  const [essai, setEssai] = useState(0)
  const bilanRef = useRef(null)
  const [bilanEnCours, setBilanEnCours] = useState(false)

  useEffect(() => {
    let actif = true
    ;(async () => {
      const params = { p_sponsor_id: sponsorId, p_periode: requete.periode, p_debut: requete.debut, p_fin: requete.fin }
      const [{ data, error }, rAudience] = await Promise.all([
        supabase.rpc('stats_partenariat', params),
        supabase.rpc('stats_audience_partenariat', params),
      ])
      if (!actif) return // une demande plus récente a pris le relais
      // L'audience est un plus : si elle échoue, les chiffres de vente restent affichés.
      setAudience(!rAudience.error && rAudience.data && rAudience.data.length > 0 ? rAudience.data[0] : null)
      if (error) { setErreur(messageErreurSponsor(error)); setEtat('erreur'); return }
      if (!data || data.length === 0) { setErreur('Ces chiffres ne sont pas disponibles.'); setEtat('erreur'); return }
      setStats(data[0]); setEtat('ok')
    })()
    return () => { actif = false }
  }, [sponsorId, requete, essai])

  const recharger = () => { setEtat('chargement'); setErreur(''); setEssai(n => n + 1) }

  const choisir = code => {
    setPeriode(code); setErreurLocale(''); setMessageExport(null)
    if (code !== 'libre') { setEtat('chargement'); setRequete({ periode: code, debut: null, fin: null }) }
  }

  const appliquerLibre = () => {
    if (!debut || !fin) { setErreurLocale('Choisissez une date de début et une date de fin.'); return }
    if (debut > fin) { setErreurLocale('La date de début est après la date de fin.'); return }
    setErreurLocale(''); setMessageExport(null); setEtat('chargement')
    setRequete({ periode: 'libre', debut, fin })
  }

  const exporter = async () => {
    if (exportEnCours) return
    setExportEnCours(true); setMessageExport(null)
    const { data, error } = await supabase.rpc('export_passages_partenariat', {
      p_sponsor_id: sponsorId, p_periode: requete.periode, p_debut: requete.debut, p_fin: requete.fin,
    })
    setExportEnCours(false)
    if (error) { setMessageExport({ type: 'erreur', texte: messageErreurSponsor(error) }); return }
    if (!data || data.length === 0) { setMessageExport({ type: 'info', texte: 'Aucun achat à exporter sur cette période.' }); return }
    telechargerCsv(construireCsv(data), nomFichierCsv(stats?.entreprise, stats?.club_nom, stats?.debut, stats?.fin))
    setMessageExport({ type: 'ok', texte: data.length >= 20000 ? 'Fichier téléchargé. L\'export est limité à 20 000 achats : réduisez la période pour tout obtenir.' : `Fichier téléchargé (${data.length} achat${data.length > 1 ? 's' : ''}).` })
  }

  const exporterAudience = () => {
    if (!audience) return
    telechargerCsv(construireCsvAudience(audience, stats?.entreprise, stats?.club_nom), nomFichierCsvAudience(stats?.entreprise, stats?.club_nom, stats?.debut, stats?.fin))
    setMessageExport({ type: 'ok', texte: 'Fichier d\'audience téléchargé (un mois par ligne).' })
  }

  // Bilan d'une page : mêmes chiffres que l'écran, sur la période affichée.
  const telechargerBilan = async () => {
    if (!bilanRef.current || bilanEnCours) return
    setBilanEnCours(true); setMessageExport(null)
    try {
      const html2canvas = (await import('html2canvas')).default
      const canvas = await html2canvas(bilanRef.current, { scale: 2, useCORS: true, backgroundColor: '#ffffff', width: 794, height: 1123, windowWidth: 794 })
      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight())
      const nom = `${stats?.entreprise || 'sponsor'}-${stats?.club_nom || 'club'}`.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      pdf.save(`bilan-partenariat-${nom}.pdf`)
      setMessageExport({ type: 'ok', texte: 'Bilan téléchargé (une page, période affichée ci-dessus).' })
    } catch (e) {
      console.error('Erreur bilan partenariat:', e)
      setMessageExport({ type: 'erreur', texte: 'Le bilan n\'a pas pu être généré. Réessayez.' })
    } finally {
      setBilanEnCours(false)
    }
  }

  const couleurMessage = t => (t === 'ok' ? colors.accent.green : t === 'erreur' ? colors.accent.red : colors.text.secondary)

  return (
    <div style={carte}>
      <h2 style={titre}>Chiffres et retombées</h2>
      <SelecteurPeriode periode={periode} onChoisir={choisir} debut={debut} fin={fin} onDebut={setDebut} onFin={setFin} onAppliquer={appliquerLibre} erreurLocale={erreurLocale} />

      {etat === 'chargement' && !stats && <p style={texteDoux}>Chargement...</p>}
      {etat === 'erreur' && (
        <div>
          <p style={{ margin: '0 0 10px', color: colors.accent.red, fontSize: '14px', lineHeight: 1.6 }}>{erreur || 'Les chiffres n\'ont pas pu être chargés.'}</p>
          <button type="button" onClick={recharger} style={bouton}>Réessayer</button>
        </div>
      )}

      {stats && etat !== 'erreur' && (
        <div style={{ opacity: etat === 'chargement' ? 0.5 : 1 }} aria-busy={etat === 'chargement'}>
          <p style={{ ...texteDoux, marginBottom: '12px' }}>
            Du {formatDate(stats.debut)} au {formatDate(stats.fin)}. Les montants sont ceux saisis en caisse par le commerçant.
          </p>
          {stats.passages === 0 && (
            <p style={{ ...texteDoux, marginBottom: '12px', color: colors.text.primary }}>Aucun achat enregistré sur cette période.</p>
          )}
          <div style={{ display: 'grid', gap: '10px', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            <Indicateur nom="Chiffre d'affaires" valeur={formatEuros(stats.ca)} aide="Tickets avant remise" />
            <Indicateur nom="Remises accordées" valeur={formatEuros(stats.remises)} />
            <Indicateur nom="Encaissé après remises" valeur={formatEuros(stats.encaisse)} />
            <Indicateur nom="Achats" valeur={String(stats.passages)} aide={stats.passages_annules > 0 ? `${stats.passages_annules} annulé${stats.passages_annules > 1 ? 's' : ''}, non comptés` : undefined} />
            <Indicateur nom="Panier moyen" valeur={stats.panier_moyen == null ? '-' : formatEuros(stats.panier_moyen)} />
            <Indicateur nom="Adhérents concernés" valeur={libelleAdherents(stats)} aide={stats.adherents_moins_de_5 ? 'Leur nombre n\'est pas affiché sous 5, pour garder leur anonymat.' : 'Par tranche de 5, pour garder l\'anonymat.'} />
            {stats.roi != null && <Indicateur nom="Ventes pour 1 € de contrat" valeur={formatRatio(stats.roi)} aide={`Contrat : ${formatEuros(stats.montant_contrat)}. Sur une période courte, ce rapport reste faible.`} />}
            {stats.contreparties_prevues > 0 && <Indicateur nom="Contreparties livrées" valeur={`${stats.contreparties_faites} sur ${stats.contreparties_prevues}`} />}
          </div>
          {stats.adherents_partiel && (
            <p style={{ ...texteDoux, marginTop: '10px', fontSize: '12px' }}>
              Certains achats anciens ne sont plus reliés à un adhérent (effacement de fin de saison) : le nombre d'adhérents est un minimum.
            </p>
          )}

          {audience && (
            <div style={{ marginTop: '16px' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: '14px', fontWeight: 700 }}>Audience du bandeau</h3>
              <div style={{ display: 'grid', gap: '10px', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
                <Indicateur nom="Affichages" valeur={String(audience.affichages)} aide="Au plus 3 par personne et par jour" />
                <Indicateur nom="Clics" valeur={String(audience.clics)} aide={`${audience.clics_banniere} sur la bannière, ${audience.clics_bouton} sur le bouton`} />
                <Indicateur nom="Taux de clic" valeur={formatTauxClic(audience.taux_clic)} />
              </div>
              <p style={{ ...texteDoux, fontSize: '12px', marginTop: '8px' }}>
                {audience.affichages_depuis
                  ? `Les affichages sont comptés depuis le ${formatDate(audience.affichages_depuis)} : avant cette date, seuls les clics existent.`
                  : 'Les affichages ne sont pas encore comptés pour ce partenariat : ils apparaîtront dès que le bandeau sera vu.'}
              </p>
            </div>
          )}

          <GraphiqueMensuel donnees={stats.par_mois} titre="Chiffre d'affaires par mois" />

          {peutExporter && (
            <div style={{ marginTop: '16px' }}>
              <button type="button" onClick={exporter} disabled={exportEnCours || etat === 'chargement'} style={{ ...bouton, opacity: exportEnCours ? 0.6 : 1 }}>
                {exportEnCours ? 'Préparation...' : 'Exporter les achats (CSV)'}
              </button>
              <p style={{ ...texteDoux, fontSize: '12px', marginTop: '6px' }}>Une ligne par achat, sans aucun nom d'adhérent.</p>
              {audience && (
                <button type="button" onClick={exporterAudience} disabled={etat === 'chargement'} style={{ ...bouton, marginTop: '10px' }}>
                  Exporter l'audience (CSV)
                </button>
              )}
            </div>
          )}
          {peutExporter && (
            <div style={{ marginTop: '16px' }}>
              <button type="button" onClick={telechargerBilan} disabled={bilanEnCours || etat === 'chargement'} style={{ ...bouton, opacity: bilanEnCours ? 0.6 : 1 }}>
                {bilanEnCours ? 'Préparation...' : 'Télécharger le bilan (PDF)'}
              </button>
              <p style={{ ...texteDoux, fontSize: '12px', marginTop: '6px' }}>Une page à envoyer au sponsor, avec les chiffres de la période choisie.</p>
            </div>
          )}
          {messageExport && <p role="status" style={{ margin: '10px 0 0', fontSize: '13px', lineHeight: 1.6, color: couleurMessage(messageExport.type) }}>{messageExport.texte}</p>}
        </div>
      )}

      {/* Page A4 capturée pour le PDF : montée hors écran, jamais vue. */}
      {stats && peutExporter && (
        <div aria-hidden="true" style={{ position: 'fixed', left: -9999, top: 0 }}>
          <BilanPartenariatPDF ref={bilanRef} stats={stats} audience={audience}
            dateTexte={new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} />
        </div>
      )}
    </div>
  )
}

export default Chiffres
