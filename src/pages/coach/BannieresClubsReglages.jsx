import { useEffect, useMemo, useState } from 'react'
import Card from '../../components/coachAdmin/Card'
import EcussonClub from '../../components/EcussonClub'
import BanniereEcran from '../../components/identite/BanniereEcran'
import { colors } from '../../tokens'
import { enregistrerIdentiteClub, enregistrerReglageBanniere } from '../../lib/banniereClub'
import {
  RUBRIQUE_DEFAUT, normaliserHex, formulaireDepuisReglage, actionDepuisFormulaire, filtreApercu, resumeReglage,
} from '../../lib/reglageBanniere'

// Outil admin « Bannières clubs » (PLAN-bannieres-club.md, bloc 6) : identité du club (2 couleurs)
// et filtre des bannières (par défaut du club, puis rubrique par rubrique), avec aperçu en direct.
// L'aperçu utilise la vraie bannière et le même calcul de filtre que le dashboard du club.
// Écritures : fonction SQL admin_identite_club et table bannieres_clubs_reglages (réservées aux admins par la base).

const photoDefaut = (id) => `/images/bannieres-club/${id}.jpg`
const PHOTO_APERCU_DEFAUT = 'planning'

function useStyles(c) {
  return {
    titreSection: { margin: '0 0 4px', fontSize: '15px', fontWeight: 800, color: c.text },
    aide: { margin: '0 0 14px', fontSize: '12px', color: c.textMuted, lineHeight: 1.6, maxWidth: '760px' },
    label: { display: 'block', fontSize: '11px', color: c.textMuted, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' },
    champ: { background: c.surface2, border: `1px solid ${c.border}`, borderRadius: '8px', color: c.text, padding: '10px 12px', fontSize: '14px', fontFamily: 'Barlow, sans-serif', minHeight: '44px', boxSizing: 'border-box' },
    bouton: (principal) => ({ minHeight: '44px', padding: '0 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Barlow, sans-serif', background: principal ? c.accent : 'transparent', color: principal ? '#fff' : c.text, border: principal ? 'none' : `1px solid ${c.border}` }),
  }
}

function Message({ c, message }) {
  if (!message) return null
  const ok = message.type === 'ok'
  return (
    <p role={ok ? 'status' : 'alert'} style={{ margin: '12px 0 0', fontSize: '13px', fontWeight: 600, color: ok ? c.success : c.danger }}>
      {message.texte}
    </p>
  )
}

function ChoixCouleur({ c, st, id, libelle, valeur, onChange, secours }) {
  const valide = normaliserHex(valeur)
  return (
    <div>
      <label style={st.label} htmlFor={id}>{libelle}</label>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <input
          type="color"
          aria-label={`${libelle} : sélecteur`}
          value={valide || secours}
          onChange={e => onChange(e.target.value)}
          style={{ width: '56px', height: '44px', padding: '2px', border: `1px solid ${c.border}`, borderRadius: '8px', background: c.surface2, cursor: 'pointer' }}
        />
        <input
          id={id}
          type="text"
          value={valeur}
          onChange={e => onChange(e.target.value)}
          placeholder="#rrggbb"
          maxLength={7}
          spellCheck={false}
          autoCapitalize="none"
          style={{ ...st.champ, width: '120px', fontFamily: 'JetBrains Mono, monospace' }}
        />
      </div>
    </div>
  )
}

// ── Identité : couleur principale et secondaire ──
export function IdentiteClub({ club, c, onEnregistre }) {
  const st = useStyles(c)
  const initP = club.couleur_principale || ''
  const initS = club.couleur_secondaire || ''
  const [p, setP] = useState(initP)
  const [s, setS] = useState(initS)
  const [envoi, setEnvoi] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => { setP(club.couleur_principale || ''); setS(club.couleur_secondaire || ''); setMessage(null) }, [club.id, club.couleur_principale, club.couleur_secondaire])

  const pOk = normaliserHex(p)
  const sOk = normaliserHex(s)
  const change = pOk !== normaliserHex(initP) || sOk !== normaliserHex(initS)
  const pret = !!pOk && !!sOk && change && !envoi

  const enregistrer = async () => {
    setEnvoi(true); setMessage(null)
    try {
      const rendu = await enregistrerIdentiteClub(club.id, pOk, sOk)
      onEnregistre(rendu?.couleur_principale || pOk, rendu?.couleur_secondaire || sOk)
      setMessage({ type: 'ok', texte: 'Couleurs enregistrées. Le club les voit dès qu\'il recharge son dashboard.' })
    } catch (e) {
      console.error('Bannières clubs : identité', e)
      setMessage({ type: 'erreur', texte: 'Enregistrement impossible. Vérifie ta connexion et que ce compte est bien un club payant, puis réessaie.' })
    } finally { setEnvoi(false) }
  }

  return (
    <Card style={{ padding: '16px', marginBottom: '16px' }}>
      <h3 style={st.titreSection}>Identité du club</h3>
      <p style={st.aide}>
        Les deux couleurs du club : la principale teinte la bannière et les accents du dashboard, la secondaire sert aux accents complémentaires.
        Les deux sont obligatoires. Le club garde son écran Mon club, Identité, et peut remplacer ces couleurs de son côté.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', alignItems: 'flex-end' }}>
        <ChoixCouleur c={c} st={st} id="identite-principale" libelle="Couleur principale" valeur={p} onChange={setP} secours={colors.accent.green} />
        <ChoixCouleur c={c} st={st} id="identite-secondaire" libelle="Couleur secondaire" valeur={s} onChange={setS} secours={colors.accent.cyan} />
        <button type="button" disabled={!pret} onClick={enregistrer} style={{ ...st.bouton(true), opacity: pret ? 1 : 0.5, cursor: pret ? 'pointer' : 'default' }}>
          {envoi ? 'Enregistrement...' : 'Enregistrer les couleurs'}
        </button>
      </div>
      {!initP && !initS && (
        <p style={{ ...st.aide, margin: '12px 0 0' }}>Ce club n'a pas encore choisi ses couleurs : le dashboard utilise les couleurs Digital Football.</p>
      )}
      {((p && !pOk) || (s && !sOk)) && (
        <p role="alert" style={{ margin: '10px 0 0', fontSize: '12px', color: c.danger }}>Format attendu : #rrggbb (par exemple #1e90ff).</p>
      )}
      <Message c={c} message={message} />
    </Card>
  )
}

// ── Filtre : par défaut du club, puis rubrique par rubrique ──
export function FiltreClub({ club, c, rubriques, urls, reglages, onChange }) {
  const st = useStyles(c)
  const [portee, setPortee] = useState(RUBRIQUE_DEFAUT)
  const [form, setForm] = useState(() => formulaireDepuisReglage(reglages?.[RUBRIQUE_DEFAUT], RUBRIQUE_DEFAUT))
  const [envoi, setEnvoi] = useState(false)
  const [message, setMessage] = useState(null)

  // Nouveau club : retour au réglage par défaut.
  useEffect(() => { setPortee(RUBRIQUE_DEFAUT); setMessage(null) }, [club.id])
  // Changement de portée ou rechargement des réglages : le formulaire reprend ce qui est en base.
  useEffect(() => { setForm(formulaireDepuisReglage(reglages?.[portee], portee)) }, [portee, reglages])

  const estDefaut = portee === RUBRIQUE_DEFAUT
  const rubrique = rubriques.find(r => r.id === portee) || null
  const existant = reglages?.[portee] || null
  const action = actionDepuisFormulaire(form, portee)
  const initial = formulaireDepuisReglage(existant, portee)
  const modifie = JSON.stringify(action) !== JSON.stringify(actionDepuisFormulaire(initial, portee))
  const pret = !action.erreur && modifie && !envoi && reglages !== null
  const filtre = useMemo(() => filtreApercu(reglages || {}, portee, form), [reglages, portee, form])

  const maj = (patch) => { setForm(f => ({ ...f, ...patch })); setMessage(null) }

  const appliquer = async (act, texteOk) => {
    setEnvoi(true); setMessage(null)
    try {
      await enregistrerReglageBanniere(club.id, portee, act)
      await onChange()
      setMessage({ type: 'ok', texte: texteOk })
    } catch (e) {
      console.error('Bannières clubs : filtre', e)
      setMessage({ type: 'erreur', texte: 'Enregistrement impossible. Vérifie ta connexion et que ce compte est bien un club payant, puis réessaie.' })
    } finally { setEnvoi(false) }
  }

  const modes = estDefaut
    ? [['standard', 'Standard', 'Le filtre actuel de Digital Football.'], ['personnalise', 'Personnalisé', 'Couleur et intensité au choix.'], ['aucun', 'Aucun filtre', 'La photo seule ; le titre garde une ombre légère pour rester lisible.']]
    : [['heritage', 'Comme le reste du club', 'Suit le réglage par défaut du club.'], ['standard', 'Standard', 'Le filtre actuel, même si le club a un réglage par défaut.'], ['personnalise', 'Personnalisé', 'Couleur et intensité au choix.'], ['aucun', 'Aucun filtre', 'La photo seule ; le titre garde une ombre légère.']]

  const lignes = rubriques.filter(r => reglages?.[r.id])
  const photo = estDefaut ? photoDefaut(PHOTO_APERCU_DEFAUT) : (urls?.[portee] || photoDefaut(portee))
  const titreApercu = estDefaut ? 'Aperçu' : rubrique?.titre || 'Aperçu'
  const couleurClub = normaliserHex(club.couleur_principale)

  return (
    <Card style={{ padding: '16px', marginBottom: '16px' }}>
      <h3 style={st.titreSection}>Filtre des bannières</h3>
      <p style={st.aide}>
        Le filtre est le voile posé à gauche de la photo, sous le titre. Réglez d'abord le défaut du club, puis, si besoin, une rubrique en particulier : son réglage prime.
        Sans réglage, le club garde le filtre standard. Mon club n'a pas de filtre (photo seule).
      </p>

      <label style={st.label} htmlFor="filtre-portee">Réglage de</label>
      <select id="filtre-portee" value={portee} onChange={e => setPortee(e.target.value)} style={{ ...st.champ, width: '100%', maxWidth: '420px' }}>
        <option value={RUBRIQUE_DEFAUT}>Tout le club (réglage par défaut){reglages?.[RUBRIQUE_DEFAUT] ? ` : ${resumeReglage(reglages[RUBRIQUE_DEFAUT]).toLowerCase()}` : ''}</option>
        {rubriques.map(r => (
          <option key={r.id} value={r.id}>{r.titre}{reglages?.[r.id] ? ` : ${resumeReglage(reglages[r.id]).toLowerCase()}` : ''}</option>
        ))}
      </select>

      {reglages === null ? (
        <p style={{ color: c.textMuted, fontSize: '13px', marginTop: '14px' }}>Chargement des réglages...</p>
      ) : (
        <>
          <fieldset style={{ border: 'none', margin: '16px 0 0', padding: 0 }}>
            <legend style={st.label}>Mode</legend>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '8px' }}>
              {modes.map(([valeur, titre, aide]) => {
                const actif = form.mode === valeur
                return (
                  <label key={valeur} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '10px 12px', minHeight: '44px', borderRadius: '8px', cursor: 'pointer', border: `1px solid ${actif ? c.accent : c.border}`, background: actif ? c.accentGlow : 'transparent' }}>
                    <input type="radio" name="filtre-mode" value={valeur} checked={actif} onChange={() => maj({ mode: valeur })} style={{ marginTop: '3px' }} />
                    <span>
                      <span style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: c.text }}>{titre}</span>
                      <span style={{ display: 'block', fontSize: '11px', color: c.textMuted, lineHeight: 1.4 }}>{aide}</span>
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>

          {form.mode === 'personnalise' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '22px', alignItems: 'flex-end', marginTop: '16px' }}>
              <div>
                <ChoixCouleur c={c} st={st} id="filtre-couleur" libelle="Couleur du filtre" valeur={form.couleur} onChange={v => maj({ couleur: v })} secours={couleurClub || '#000000'} />
                <button type="button" onClick={() => maj({ couleur: '' })} disabled={!form.couleur} style={{ ...st.bouton(false), marginTop: '8px', minHeight: '36px', opacity: form.couleur ? 1 : 0.5, cursor: form.couleur ? 'pointer' : 'default' }}>
                  Utiliser la couleur du club
                </button>
                {!form.couleur && <p style={{ ...st.aide, margin: '6px 0 0' }}>Couleur du club, assombrie (comme le filtre standard).</p>}
              </div>
              <div style={{ minWidth: '240px', flex: '1 1 240px', maxWidth: '420px' }}>
                <label style={st.label} htmlFor="filtre-intensite">Intensité : {Number.isFinite(Number(form.intensite)) ? form.intensite : '...'} % (100 % = filtre standard, 0 % = invisible)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <input
                    id="filtre-intensite"
                    type="range" min={0} max={100} step={1}
                    value={Number.isFinite(Number(form.intensite)) ? form.intensite : 100}
                    onChange={e => maj({ intensite: Number(e.target.value) })}
                    style={{ flex: 1, minHeight: '44px', accentColor: c.accent }}
                  />
                  <input
                    type="number" min={0} max={100} step={1} inputMode="numeric"
                    aria-label="Intensité en pourcentage"
                    value={form.intensite}
                    onChange={e => maj({ intensite: e.target.value === '' ? '' : Number(e.target.value) })}
                    style={{ ...st.champ, width: '76px' }}
                  />
                </div>
              </div>
            </div>
          )}

          {action.erreur && form.mode === 'personnalise' && (
            <p role="alert" style={{ margin: '10px 0 0', fontSize: '12px', color: c.danger }}>{action.erreur}</p>
          )}

          <p style={{ ...st.label, margin: '18px 0 8px' }}>Aperçu au gabarit du dashboard (ordinateur){estDefaut ? ' : photo Digital Football « Planning »' : ''}</p>
          <div style={{ maxWidth: '900px' }}>
            <BanniereEcran
              titre={titreApercu}
              sousTitre={club.club || 'Club sans nom'}
              ecusson={<EcussonClub nom={club.club} logo={club.avatar_url || null} taille={56} />}
              couleur={couleurClub}
              photoUrl={photo}
              filtre={filtre}
              style={{ marginBottom: 0 }}
            />
          </div>
          <p style={{ ...st.aide, margin: '8px 0 0' }}>Sur téléphone, la photo est affichée seule au-dessus du titre : le filtre n'y change rien.</p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '16px' }}>
            <button type="button" disabled={!pret} onClick={() => appliquer(action, 'Réglage enregistré. Le club le voit dès qu\'il recharge son dashboard.')} style={{ ...st.bouton(true), opacity: pret ? 1 : 0.5, cursor: pret ? 'pointer' : 'default' }}>
              {envoi ? 'Enregistrement...' : 'Enregistrer'}
            </button>
            <button
              type="button"
              disabled={!existant || envoi}
              onClick={() => appliquer({ action: 'supprimer' }, estDefaut ? 'Retour au filtre standard pour tout le club.' : 'Réglage de la rubrique retiré : elle suit le reste du club.')}
              style={{ ...st.bouton(false), opacity: existant && !envoi ? 1 : 0.5, cursor: existant && !envoi ? 'pointer' : 'default' }}
            >
              {estDefaut ? 'Revenir au standard' : 'Retirer le réglage de cette rubrique'}
            </button>
          </div>
          <Message c={c} message={message} />

          {lignes.length > 0 && (
            <div style={{ marginTop: '18px' }}>
              <p style={st.label}>Rubriques avec un réglage propre</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {lignes.map(r => (
                  <button key={r.id} type="button" onClick={() => setPortee(r.id)} style={{ ...st.bouton(false), minHeight: '36px', padding: '0 12px', fontSize: '12px' }}>
                    {r.titre} : {resumeReglage(reglages[r.id]).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  )
}
