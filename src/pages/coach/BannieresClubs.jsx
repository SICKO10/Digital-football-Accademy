import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabase'
import { useCoachTheme } from './useCoachTheme'
import Card from '../../components/coachAdmin/Card'
import EcussonClub from '../../components/EcussonClub'
import {
  banniereClubUrls, banniereClubReglages, envoyerBanniereClub, supprimerBanniereClub, oublierBanniereClub,
} from '../../lib/banniereClub'
import { IdentiteClub, FiltreClub } from './BannieresClubsReglages'
import LogoClub from './BannieresClubsLogo'

const BanniereClubEditeur = lazy(() => import('../../components/identite/BanniereEquipeEditeur'))

// Service Digital Football (PLAN-bannieres-club.md, bloc 2) : Kevin choisit un club payant,
// puis remplace, rubrique par rubrique, la photo d'en-tête de son dashboard. Le club n'a aucun
// bouton de son côté. Les droits sont posés côté base : seuls les comptes admin peuvent écrire.
// Une rubrique sans photo perso garde la photo Digital Football (public/images/bannieres-club).
// Bloc 6 : le même outil règle aussi les couleurs du club (Identité) et le filtre des bannières (Filtre).
const RUBRIQUES = [
  { id: 'bibliotheque', titre: 'Bibliothèque' },
  { id: 'categories', titre: 'Catégories & Équipes' },
  { id: 'configuration', titre: 'Configuration' },
  { id: 'deplacements', titre: 'Déplacements' },
  { id: 'discipline', titre: 'Discipline' },
  { id: 'educateurs', titre: 'Éducateurs' },
  { id: 'evenements', titre: 'Événements & Projets' },
  { id: 'finance', titre: 'Budget et Sponsors', note: 'Même photo pour Budget et Sponsors.' },
  { id: 'mon-club', titre: 'Mon club', photoSeule: true, note: 'Photo affichée seule, sans titre par-dessus.' },
  { id: 'newsletter', titre: 'Newsletter' },
  { id: 'planning', titre: 'Planning' },
  { id: 'profil', titre: 'Profil' },
  { id: 'projet-sportif', titre: 'Projet sportif' },
  { id: 'stats-equipe', titre: 'Stat équipe' },
  { id: 'taches', titre: 'Tâches' },
]

const photoDefaut = (id) => `/images/bannieres-club/${id}.jpg`
// Mon club s'affiche en photo seule : il n'a pas de filtre à régler.
const RUBRIQUES_FILTRE = RUBRIQUES.filter(r => !r.photoSeule)

export default function BannieresClubs() {
  const { c, rgba } = useCoachTheme()
  const [clubs, setClubs] = useState(null)
  const [clubId, setClubId] = useState('')
  const [urls, setUrls] = useState(null) // null = chargement
  const [reglages, setReglages] = useState(null) // null = chargement ; { rubrique: { mode, couleur, intensite } }
  const [rubriqueOuverte, setRubriqueOuverte] = useState(null)

  useEffect(() => {
    let annule = false
    supabase.from('profiles')
      .select('id, club, avatar_url, image_hero_url, couleur_principale, couleur_secondaire')
      .eq('plan', 'club')
      .order('club', { ascending: true })
      .then(({ data, error }) => {
        if (annule) return
        if (error) { console.error('Bannières clubs : liste des clubs', error); setClubs([]); return }
        setClubs(data || [])
      })
    return () => { annule = true }
  }, [])

  const charger = useCallback(async (id) => {
    if (!id) { setUrls(null); return }
    setUrls(null)
    oublierBanniereClub(id)
    const liste = await banniereClubUrls(id, { forcer: true })
    setUrls(liste)
  }, [])

  const clubCourant = useRef('')
  const chargerReglages = useCallback(async (id) => {
    clubCourant.current = id
    if (!id) { setReglages(null); return }
    setReglages(null)
    const lus = await banniereClubReglages(id, { forcer: true })
    if (clubCourant.current === id) setReglages(lus) // un autre club choisi entre-temps : on ignore
  }, [])

  useEffect(() => { charger(clubId); chargerReglages(clubId) }, [clubId, charger, chargerReglages])

  // Après l'enregistrement des couleurs : la liste garde les valeurs écrites par la base.
  const majCouleurs = (principale, secondaire) => {
    setClubs(liste => (liste || []).map(x => x.id === clubId ? { ...x, couleur_principale: principale, couleur_secondaire: secondaire } : x))
  }

  // Après l'enregistrement du logo : la liste (écusson de l'en-tête, aperçus) reprend l'adresse écrite par la base.
  const majLogo = (adresse) => {
    setClubs(liste => (liste || []).map(x => x.id === clubId ? { ...x, avatar_url: adresse } : x))
  }

  const club = (clubs || []).find(x => x.id === clubId) || null
  const nbPerso = urls ? Object.keys(urls).length : 0
  const nomClub = club?.club || 'Club sans nom'

  const apercuDe = (r) => ({
    titre: r.titre,
    sousTitre: nomClub,
    ecusson: <EcussonClub nom={club?.club} logo={club?.avatar_url || null} taille={56} />,
    couleur: club?.couleur_principale || null,
    voileFort: !!r.voileFort,
    photoSeule: !!r.photoSeule,
  })

  const selectStyle = { width: '100%', maxWidth: '420px', background: c.surface2, border: `1px solid ${c.border}`, borderRadius: '8px', color: c.text, padding: '10px 12px', fontSize: '14px', fontFamily: 'Barlow, sans-serif', minHeight: '44px' }
  const boutonStyle = (principal) => ({ minHeight: '40px', padding: '0 14px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Barlow, sans-serif', background: principal ? c.accent : 'transparent', color: principal ? '#fff' : c.text, border: principal ? 'none' : `1px solid ${c.border}` })

  return (
    <div>
      <p style={{ margin: '0 0 16px', fontSize: '13px', color: c.textMuted, lineHeight: 1.6, maxWidth: '760px' }}>
        Service Digital Football : règle le logo, l'identité (couleurs), le filtre des bannières et les photos d'en-tête du dashboard d'un club payant. Le club n'a aucun bouton de son côté et voit les changements dès qu'il recharge sa page. Une rubrique sans photo personnalisée garde la photo Digital Football ; sans réglage de filtre, le club garde le filtre standard.
        Format conseillé : 3 pour 1 (par exemple 2172 x 724), zone de gauche calme et sombre, aucun texte dans l'image.
      </p>

      <label style={{ display: 'block', fontSize: '11px', color: c.textMuted, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }} htmlFor="bannieres-club-choix">Club</label>
      {clubs === null ? (
        <p style={{ color: c.textMuted, fontSize: '13px' }}>Chargement...</p>
      ) : clubs.length === 0 ? (
        <p style={{ color: c.textMuted, fontSize: '13px' }}>Aucun club payant pour l'instant.</p>
      ) : (
        <select id="bannieres-club-choix" value={clubId} onChange={e => setClubId(e.target.value)} style={selectStyle}>
          <option value="">Choisir un club...</option>
          {clubs.map(x => <option key={x.id} value={x.id}>{x.club || 'Club sans nom'}</option>)}
        </select>
      )}

      {club && (
        <div style={{ marginTop: '22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
            <EcussonClub nom={club.club} logo={club.avatar_url || null} taille={44} />
            <div>
              <p style={{ margin: 0, fontWeight: 800, fontSize: '16px', color: c.text }}>{nomClub}</p>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: c.textMuted }}>
                {urls === null ? 'Chargement des photos...' : nbPerso === 0 ? 'Aucune photo personnalisée' : `${nbPerso} photo${nbPerso > 1 ? 's' : ''} personnalisée${nbPerso > 1 ? 's' : ''} sur ${RUBRIQUES.length}`}
              </p>
            </div>
          </div>

          <LogoClub club={club} c={c} onEnregistre={majLogo} />
          <IdentiteClub club={club} c={c} onEnregistre={majCouleurs} />
          <FiltreClub club={club} c={c} rubriques={RUBRIQUES_FILTRE} urls={urls} reglages={reglages} onChange={() => chargerReglages(club.id)} />

          <h3 style={{ margin: '24px 0 4px', fontSize: '15px', fontWeight: 800, color: c.text }}>Photos d'en-tête</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '14px' }}>
            {RUBRIQUES.map(r => {
              const perso = urls?.[r.id] || null
              return (
                <Card key={r.id} style={{ padding: '12px' }}>
                  <div style={{ position: 'relative', aspectRatio: '3 / 1', borderRadius: '8px', overflow: 'hidden', background: '#0d0f12' }}>
                    <img src={perso || photoDefaut(r.id)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', margin: '10px 0 2px' }}>
                    <span style={{ fontWeight: 700, fontSize: '14px', color: c.text }}>{r.titre}</span>
                    <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', padding: '3px 8px', borderRadius: '999px', color: perso ? c.success : c.textMuted, background: perso ? rgba(c.success, 0.12) : c.surface2, whiteSpace: 'nowrap' }}>
                      {urls === null ? '...' : perso ? 'Personnalisée' : 'Par défaut'}
                    </span>
                  </div>
                  {r.note && <p style={{ margin: '0 0 8px', fontSize: '11px', color: c.textMuted }}>{r.note}</p>}
                  <button type="button" disabled={urls === null} onClick={() => setRubriqueOuverte(r)} style={{ ...boutonStyle(!perso), marginTop: '8px', opacity: urls === null ? 0.5 : 1 }}>
                    {perso ? 'Remplacer ou retirer' : 'Personnaliser'}
                  </button>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {rubriqueOuverte && club && (
        <Suspense fallback={null}>
          <BanniereClubEditeur
            chemin={`club/${club.id}/${rubriqueOuverte.id}.webp`}
            photoActuelle={urls?.[rubriqueOuverte.id] || null}
            apercu={apercuDe(rubriqueOuverte)}
            envoyer={blob => envoyerBanniereClub(club.id, rubriqueOuverte.id, blob)}
            retirer={() => supprimerBanniereClub(club.id, rubriqueOuverte.id)}
            consigne={`Choisis la photo de « ${rubriqueOuverte.titre} » pour ${nomClub}. Tu pourras la recadrer avant de l'enregistrer.`}
            messageEchec="Enregistrement impossible. Vérifie ta connexion et que ce compte est bien un club payant, puis réessaie."
            mentionRetrait={`Retirer la photo de « ${rubriqueOuverte.titre} » ? Le club retrouvera la photo Digital Football.`}
            onFermer={() => setRubriqueOuverte(null)}
            onChange={() => charger(club.id)}
          />
        </Suspense>
      )}
    </div>
  )
}
