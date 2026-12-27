import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import Avatar from '../components/Avatar'
import { ModalNotation, BadgeNote } from '../components/Notation'
import { notifierJoueur } from '../lib/notifications'
import { CATEGORIES as CATEGORIES_BASE } from '../lib/categories'
import { useLang } from '../hooks/useLang'
import { t, localeOf } from '../lib/translations'
import { STRIPE_LINKS } from '../lib/stripeLinks'
import { colors, alpha } from '../tokens'
import { IconBall, IconTarget, IconClipboard, IconHeart, IconMessage, IconStar, IconTrash, IconShare, IconLink, IconLock, IconVideo, IconSearch, IconClose, IconCheck, IconPin, IconStadium, IconTrophy, IconRun } from '../components/icones'

const Ic = ({ children }) => <span style={{ display: 'inline-flex', verticalAlign: 'middle', marginRight: '4px' }}>{children}</span>

const detectVideoType = (url) => {
  if (!url) return null
  if (url.includes('cloudinary.com') || url.endsWith('.mp4') || url.endsWith('.mov') || url.endsWith('.webm')) return 'mp4'
  if (url.includes('youtube.com') || url.includes('youtu.be')) return 'youtube'
  if (url.includes('veo.co')) return 'veo'
  if (url.includes('instagram.com')) return 'instagram'
  if (url.includes('tiktok.com')) return 'tiktok'
  return 'link'
}

const getYoutubeId = (url) => {
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^&?/\s]{11})/)
  return match ? match[1] : null
}

const getTikTokId = (url) => {
  const match = url.match(/tiktok\.com\/@[^/]+\/video\/(\d+)/)
  return match ? match[1] : null
}

const TYPE_META = {
  mp4:       { color: colors.accent.green },
  youtube:   { label: 'YouTube',    color: '#ff0000' },
  veo:       { label: 'Veo',        color: colors.accent.blue },
  instagram: { label: 'Instagram',  color: '#E1306C' },
  tiktok:    { label: 'TikTok',     color: '#69C9D0' },
  link:      { color: colors.accent.green },
}

function typeLabel(type, lang) {
  if (type === 'mp4') return t('feed_video_hd', lang)
  const meta = TYPE_META[type]
  return meta?.label || t('feed_video_generique', lang)
}

function VideoPlayer({ url, lang }) {
  const type = detectVideoType(url)
  const box = { background: colors.black, aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }
  if (type === 'mp4') return (<div style={box}><video src={url} controls style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>)
  if (type === 'youtube') {
    const id = getYoutubeId(url)
    if (!id) return <VideoFallback url={url} type="youtube" box={box} lang={lang} />
    return (<div style={box}><iframe src={`https://www.youtube.com/embed/${id}`} style={{ width: '100%', height: '100%', border: 'none' }} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen title="YouTube" /></div>)
  }
  if (type === 'tiktok') {
    const id = getTikTokId(url)
    if (!id) return <VideoFallback url={url} type="tiktok" box={box} lang={lang} />
    return (<div style={{ ...box, aspectRatio: '9/16', maxHeight: '480px' }}><iframe src={`https://www.tiktok.com/embed/v2/${id}`} style={{ width: '100%', height: '100%', border: 'none' }} allow="encrypted-media" allowFullScreen title="TikTok" /></div>)
  }
  return <VideoFallback url={url} type={type} box={box} lang={lang} />
}

function VideoFallback({ url, type, box, lang }) {
  const { color, emoji } = TYPE_META[type] || TYPE_META.link
  const label = typeLabel(type, lang)
  return (
    <div style={box}>
      <a href={url} target="_blank" rel="noreferrer" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', textDecoration: 'none' }}>
        <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: `${color}20`, border: `2px solid ${color}60`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px', color }}>{emoji}</div>
        <span style={{ fontSize: '14px', color, fontWeight: 600 }}>{t('feed_ouvrir_sur', lang)} {label} →</span>
      </a>
    </div>
  )
}

function VideoBadge({ url, lang }) {
  const type = detectVideoType(url)
  const { color } = TYPE_META[type] || TYPE_META.link
  const label = typeLabel(type, lang)
  return (<span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: `${color}15`, border: `1px solid ${color}40`, color, padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}><IconVideo size={12} />{label}</span>)
}

function VideoCard({ j, user, profil, interactions, onRefresh, onOpenProfile, st, onDeleteVideo, certif, lang }) {
  const navigate = useNavigate()
  const [showComments, setShowComments] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [sendingComment, setSendingComment] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const shareRef = useRef(null)

  const liked = interactions.likes.includes(j.id)
  const favori = interactions.favoris.includes(j.id)
  const likeCount = interactions.likeCounts[j.id] || 0
  const commentCount = interactions.commentCounts[j.id] || 0
  const comments = interactions.comments[j.id] || []

  // Est-ce que c'est la carte du joueur connecté ?
  const isOwner = user?.id === j.id

  useEffect(() => {
    const handler = (e) => { if (shareRef.current && !shareRef.current.contains(e.target)) setShareOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleLike = async () => {
    if (!user) return
    if (liked) { await supabase.from('likes').delete().eq('user_id', user.id).eq('clip_id', j.id) }
    else {
      await supabase.from('likes').insert({ user_id: user.id, clip_id: j.id })
      if (j.id !== user.id) {
        const { data: auteur } = await supabase.from('profiles').select('prenom').eq('id', user.id).maybeSingle()
        await notifierJoueur({ type: 'like', userId: j.id, titre: 'Nouveau like', contenu: { auteur: auteur?.prenom }, lien: '/dashboard' })
      }
    }
    onRefresh()
  }

  const handleFavori = async () => {
    if (!user) return
    if (favori) { await supabase.from('video_favoris').delete().eq('user_id', user.id).eq('joueur_id', j.id) }
    else { await supabase.from('video_favoris').insert({ user_id: user.id, joueur_id: j.id }) }
    onRefresh()
  }

  const handleComment = async () => {
    if (!newComment.trim() || !user) return
    setSendingComment(true)
    await supabase.from('comments').insert({ user_id: user.id, joueur_id: j.id, content: newComment.trim() })
    if (j.id !== user.id) {
      const { data: auteur } = await supabase.from('profiles').select('prenom').eq('id', user.id).maybeSingle()
      await notifierJoueur({ type: 'commentaire', userId: j.id, titre: 'Nouveau commentaire', contenu: { auteur: auteur?.prenom, texte: newComment.trim() }, lien: '/dashboard' })
    }
    setNewComment('')
    setSendingComment(false)
    onRefresh()
  }

  const handleShare = (platform) => {
    const url = encodeURIComponent(`https://digital-football-accademy.vercel.app/feed`)
    const text = encodeURIComponent(t('feed_partage_texte', lang).replace('{nom}', `${j.prenom} ${j.nom}`))
    const links = { whatsapp: `https://wa.me/?text=${text}%20${url}`, telegram: `https://t.me/share/url?url=${url}&text=${text}`, twitter: `https://twitter.com/intent/tweet?text=${text}&url=${url}`, facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}` }
    window.open(links[platform], '_blank')
    setShareOpen(false)
  }

  const handleCopyLink = () => { navigator.clipboard.writeText(`https://digital-football-accademy.vercel.app/feed`); setShareOpen(false) }

  // ── Suppression de la vidéo du feed (joueur propriétaire uniquement) ──
  const handleDeleteVideo = async () => {
    if (!window.confirm(t('feed_confirm_supprimer_video', lang))) return
    setDeleting(true)
    // Ce clip uniquement : son reel miroir (même video_url), pas tous les
    // reels de l'auteur comme avant.
    if (!user || user.id !== j.id) { setDeleting(false); return }
    const clip = j.clip_url
    const { error: errProfile } = await supabase.from('profiles').update({ clip_url: null }).eq('id', user.id)
    const { error: errReel } = clip ? await supabase.from('reels').delete().eq('joueur_id', user.id).eq('video_url', clip) : { error: null }
    setDeleting(false)
    if (errProfile) { alert(t('feed_erreur_suppression_profil', lang) + errProfile.message); return }
    if (errReel) { alert(t('feed_erreur_suppression_reel', lang) + errReel.message); return }
    if (onDeleteVideo) onDeleteVideo()
    else onRefresh()
  }

  const actionBtn = (active, color) => ({ background: 'transparent', border: 'none', cursor: user ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', color: active ? color : colors.text.dim, fontWeight: active ? 700 : 400, padding: '6px 8px', borderRadius: '8px' })

  return (
    <div style={{ background: colors.background.surface, border: isOwner ? '1px solid #4ade8040' : '1px solid #222', borderRadius: '16px', overflow: 'hidden' }}>
      <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div onClick={() => onOpenProfile(j)} style={{ cursor: 'pointer' }}><Avatar person={j} size={40} /></div>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <p onClick={() => onOpenProfile(j)} style={{ margin: 0, fontWeight: 700, fontSize: '15px', cursor: 'pointer' }}>{j.prenom} {j.nom}</p>
            {certif && <span style={{ background: colors.accent.amber + alpha.soft, border: '1px solid #fbbf2460', color: colors.accent.amber, fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '20px', whiteSpace: 'nowrap' }}>Certifié {certif.niveau}</span>}
            {j.numero_licence && <span style={{ background: '#1a2e4a', border: '1px solid #3b82f640', color: colors.accent.blue, fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '20px', whiteSpace: 'nowrap' }}>FFF</span>}
          </div>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: colors.accent.green }}>{j.poste}{j.categorie ? ` · ${j.categorie}` : ''}{j.club ? ` · ${j.club}` : ''}</p>
        </div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <VideoBadge url={j.clip_url} lang={lang} />
          {/* Badge "Ma vidéo" si propriétaire */}
          {isOwner && (
            <span style={{ background: colors.accent.green + alpha.soft, border: '1px solid #4ade8060', color: colors.accent.green, padding: '3px 8px', borderRadius: '20px', fontSize: '11px', fontWeight: 700 }}>
              {t('feed_ma_video', lang)}
            </span>
          )}
          <button onClick={() => onOpenProfile(j)} style={{ background: colors.accent.green + alpha.subtle, border: '1px solid #4ade8040', color: colors.accent.green, padding: '5px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>{t('feed_profil_fleche', lang)}</button>
          {profil?.plan === 'scout' && !isOwner && (
            <button
              onClick={() => navigate('/scout-club', { state: { contactJoueur: j } })}
              style={{ background: colors.accent.green, color: colors.black, border: 'none', padding: '5px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
            >
              {t('feed_contacter_fleche', lang)}
            </button>
          )}
        </div>
      </div>
      <VideoPlayer url={j.clip_url} lang={lang} />
      <div style={{ padding: '10px 16px', display: 'flex', gap: '8px', borderBottom: '1px solid #1a1a1a', flexWrap: 'wrap' }}>
        <span style={st.stat}><Ic><IconBall size={12} /></Ic><span style={st.statVal}>{j.buts_total ?? 0}</span> {t('feed_buts_suffix', lang)}</span>
        <span style={st.stat}><Ic><IconTarget size={12} /></Ic><span style={st.statVal}>{j.passes_decisives ?? 0}</span> {t('feed_passes_suffix', lang)}</span>
        <span style={st.stat}><Ic><IconClipboard size={12} /></Ic><span style={st.statVal}>{j.matchs_officiel ?? 0}</span> {t('feed_matchs_suffix', lang)}</span>
        {j.region && <span style={st.stat}>{j.region}</span>}
      </div>
      <div style={{ padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '4px', borderBottom: '1px solid #1a1a1a', flexWrap: 'wrap' }}>
        <button style={actionBtn(liked, colors.accent.red)} onClick={handleLike}><IconHeart size={18} filled={liked} /><span>{likeCount}</span></button>
        <button style={actionBtn(showComments, colors.accent.blue)} onClick={() => setShowComments(!showComments)}><IconMessage size={18} /><span>{commentCount}</span></button>
        <button style={actionBtn(favori, '#f59e0b')} onClick={handleFavori}><IconStar size={18} filled={favori} /></button>

        {/* ── BOUTON SUPPRIMER — visible uniquement par le propriétaire ── */}
        {isOwner && (
          <button
            onClick={handleDeleteVideo}
            disabled={deleting}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', color: deleting ? colors.text.faint : colors.accent.red, padding: '6px 8px', borderRadius: '8px', fontWeight: 600 }}
          >
            <IconTrash size={16} />
            <span>{deleting ? t('feed_suppression_cours', lang) : t('feed_supprimer_ma_video', lang)}</span>
          </button>
        )}

        <div style={{ marginLeft: 'auto', position: 'relative' }} ref={shareRef}>
          <button style={actionBtn(false, colors.text.secondary)} onClick={() => setShareOpen(!shareOpen)}><IconShare size={16} /><span style={{ fontSize: '12px' }}>{t('feed_partager', lang)}</span></button>
          {shareOpen && (
            <div style={{ position: 'absolute', bottom: '40px', right: 0, background: colors.background.raised, border: '1px solid #333', borderRadius: '12px', padding: '8px', zIndex: 100, minWidth: '180px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
              {[{ id: 'whatsapp', label: 'WhatsApp', color: '#25D366', }, { id: 'telegram', label: 'Telegram', color: '#0088cc' }, { id: 'twitter', label: 'X / Twitter', color: '#1DA1F2' }, { id: 'facebook', label: 'Facebook', color: '#1877F2' }].map(({ id, label, color }) => (
                <button key={id} onClick={() => handleShare(id)} style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', background: 'transparent', border: 'none', color: colors.text.primary, padding: '8px 12px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', textAlign: 'left' }} onMouseEnter={e => e.currentTarget.style.background = colors.border.default} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <span style={{ color }}>{label}</span>
                </button>
              ))}
              <div style={{ borderTop: '1px solid #333', margin: '4px 0' }} />
              <button onClick={handleCopyLink} style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', background: 'transparent', border: 'none', color: colors.text.secondary, padding: '8px 12px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px' }} onMouseEnter={e => e.currentTarget.style.background = colors.border.default} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <IconLink size={14} /> {t('feed_copier_le_lien', lang)}
              </button>
            </div>
          )}
        </div>
      </div>
      {showComments && (
        <div style={{ padding: '12px 16px' }}>
          {comments.length === 0 ? (<p style={{ fontSize: '13px', color: colors.text.faint, margin: '0 0 12px' }}>{t('feed_aucun_commentaire', lang)}</p>) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px', maxHeight: '200px', overflowY: 'auto' }}>
              {comments.map((c, i) => (
                <div key={i} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <Avatar person={c.author} size={28} bg="#1a2e1a" />
                  <div style={{ background: colors.background.raised, borderRadius: '10px', padding: '8px 12px', flex: 1 }}>
                    <p style={{ margin: '0 0 2px', fontSize: '12px', fontWeight: 600, color: colors.accent.green }}>{c.author?.prenom} {c.author?.nom}<span style={{ color: colors.text.faint, fontWeight: 400, marginLeft: '6px' }}>{new Date(c.created_at).toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'short' })}</span></p>
                    <p style={{ margin: 0, fontSize: '13px', color: '#ddd' }}>{c.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {user ? (
            <div style={{ display: 'flex', gap: '8px' }}>
              <input value={newComment} onChange={e => setNewComment(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleComment()} placeholder={t('feed_ecrire_commentaire', lang)} style={{ flex: 1, background: colors.background.raised, border: '1px solid #333', borderRadius: '8px', color: colors.text.primary, padding: '8px 12px', fontSize: '13px', outline: 'none' }} />
              <button onClick={handleComment} disabled={sendingComment || !newComment.trim()} style={{ background: colors.accent.green, color: colors.black, border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer', fontSize: '13px', opacity: (!newComment.trim() || sendingComment) ? 0.5 : 1 }}>{sendingComment ? '...' : t('feed_envoyer', lang)}</button>
            </div>
          ) : (<p style={{ fontSize: '12px', color: colors.text.faint, textAlign: 'center' }}>{t('feed_connectez_vous_commenter', lang)}</p>)}
        </div>
      )}
    </div>
  )
}

function Feed() {
  const navigate = useNavigate()
  const { lang } = useLang()
  const [joueursPro, setJoueursPro] = useState([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [profil, setProfil] = useState(null)
  const [acces, setAcces] = useState(null)
  const [vue, setVue] = useState('videos')
  const [joueurModal, setJoueurModal] = useState(null)
  const [notationCible, setNotationCible] = useState(null)
  const [filtrePoste, setFiltrePoste] = useState('Tous')
  const [filtreCategorie, setFiltreCategorie] = useState('Toutes')
  const [filtreRegion, setFiltreRegion] = useState('Toutes')
  const [filtreStyle, setFiltreStyle] = useState('Tous')
  const [likedIds, setLikedIds] = useState([])
  const [favoriIds, setFavoriIds] = useState([])
  const [likeCounts, setLikeCounts] = useState({})
  const [commentCounts, setCommentCounts] = useState({})
  const [allComments, setAllComments] = useState({})
  const [certifMap, setCertifMap] = useState({})

  const POSTES = ['Tous', 'Gardien', 'Defenseur', 'Milieu', 'Attaquant']
  const CATEGORIES = ['Toutes', ...CATEGORIES_BASE]

  const CARACTERISTIQUES_PAR_POSTE = {
    Gardien:   ['Jeu au pied', 'Sortie aérienne', 'Sur sa ligne', 'Penalties', 'Leadership', '1 contre 1', 'Lecture du jeu', 'Anticipation', 'Relance longue', 'Commandement défensif', 'Détente', 'Sang-froid'],
    Defenseur: ['Impact physique / Duel', 'Jeu aérien', 'Anticipation / Lecture du jeu', 'Relance longue', 'Relance courte', 'Vitesse', 'Gestion infériorité numérique', 'Leadership', 'Centre', '1 contre 1', 'Pressing', 'Marquage', 'Placement', 'Récupération de balle', 'Jeu propre', 'Combativité'],
    Milieu:    ['Vision du jeu', 'Pressing', 'Passes longues', 'Box-to-box', 'Dribble', 'Récupération', 'Créativité', 'Endurance', 'Pointe basse', "Déséquilibre l'adversaire", 'Vitesse', 'Impact physique / Duel', 'Technique', 'CPA', 'Corner', 'Frappe de loin', 'Finition', 'Centre', 'Passes courtes', 'Transition rapide', 'Jeu entre les lignes', 'Leadership'],
    Attaquant: ['Finition', 'Vitesse', 'Dribble', 'Jeu dos au but', 'Jeu aérien', 'Appels de balle', 'Technique', 'Pressing', 'CPA', 'Corner', 'Renard des surfaces', 'Profondeur', 'Duel 1 contre 1', 'Frappe de loin', 'Décalage', 'Combinaison', 'Mouvement sans ballon', 'Leadership offensif'],
  }

  const stylesDisponibles = filtrePoste !== 'Tous' && CARACTERISTIQUES_PAR_POSTE[filtrePoste]
    ? ['Tous', ...CARACTERISTIQUES_PAR_POSTE[filtrePoste]]
    : ['Tous']

  useEffect(() => { init() }, [])

  const init = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    setUser(user)

    if (!user) { navigate('/login'); return }

    const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
    setProfil(p)

    if (p?.plan === 'starter' || p?.plan === 'fan' || p?.plan === 'joueur_starter') { setAcces(false); setLoading(false); return }

    setAcces(true)

    const { data } = await supabase.from('profiles_public').select('*').eq('plan', 'joueur_pro').eq('abonnement_actif', true).order('created_at', { ascending: false })
    setJoueursPro(data || [])
    await Promise.all([chargerInteractions(user, data || []), chargerCertifs(data || [])])
    setLoading(false)
  }

  const chargerCertifs = async (joueurs) => {
    if (!joueurs.length) return
    const ids = joueurs.map(j => j.id)
    const { data } = await supabase.from('certifications').select('joueur_id, niveau, saison').eq('statut', 'validé').in('joueur_id', ids)
    const map = {}
    data?.forEach(c => { map[c.joueur_id] = c })
    setCertifMap(map)
  }

  const chargerInteractions = async (u, joueurs) => {
    const ids = joueurs.map(j => j.id)
    if (ids.length === 0) return
    // Les 4 requêtes ne dépendent que de `ids`/`u.id`, jamais du résultat
    // d'une autre — lancées en parallèle plutôt qu'en série.
    const [{ data: likesData }, { data: commentsData }, myLikesRes, myFavorisRes] = await Promise.all([
      supabase.from('likes').select('clip_id').in('clip_id', ids),
      supabase.from('comments').select('*, author:profiles_public!comments_user_id_fkey(prenom, nom, plan, avatar_url)').in('joueur_id', ids).order('created_at', { ascending: true }),
      u ? supabase.from('likes').select('clip_id').eq('user_id', u.id).in('clip_id', ids) : Promise.resolve({ data: null }),
      u ? supabase.from('video_favoris').select('joueur_id').eq('user_id', u.id).in('joueur_id', ids) : Promise.resolve({ data: null }),
    ])
    const lc = {}
    likesData?.forEach(l => { lc[l.clip_id] = (lc[l.clip_id] || 0) + 1 })
    setLikeCounts(lc)
    const cc = {}; const ac = {}
    commentsData?.forEach(c => { cc[c.joueur_id] = (cc[c.joueur_id] || 0) + 1; if (!ac[c.joueur_id]) ac[c.joueur_id] = []; ac[c.joueur_id].push(c) })
    setCommentCounts(cc); setAllComments(ac)
    if (u) {
      setLikedIds(myLikesRes.data?.map(l => l.clip_id) || [])
      setFavoriIds(myFavorisRes.data?.map(f => f.joueur_id) || [])
    }
  }

  const refresh = async () => {
    const { data } = await supabase.from('profiles_public').select('*').eq('plan', 'joueur_pro').eq('abonnement_actif', true).order('created_at', { ascending: false })
    setJoueursPro(data || [])
    await Promise.all([chargerInteractions(user, data || []), chargerCertifs(data || [])])
  }

  const interactions = { likes: likedIds, favoris: favoriIds, likeCounts, commentCounts, comments: allComments }
  const joueursAvecClip = joueursPro.filter(j => j.clip_url)
  const regionsDisponibles = ['Toutes', ...Array.from(new Set(joueursPro.map(j => j.region).filter(Boolean))).sort()]
  const appliquerFiltres = (j) => {
    if (filtrePoste !== 'Tous' && j.poste !== filtrePoste) return false
    if (filtreCategorie !== 'Toutes' && j.categorie !== filtreCategorie) return false
    if (filtreRegion !== 'Toutes' && j.region !== filtreRegion) return false
    if (filtreStyle !== 'Tous') {
      const pf = j.points_forts || ''
      if (!pf.toLowerCase().includes(filtreStyle.toLowerCase())) return false
    }
    return true
  }
  const joueursFiltres = joueursPro.filter(appliquerFiltres)
  const joueursAvecClipFiltres = joueursAvecClip.filter(appliquerFiltres)
  const feedVideos = joueursAvecClipFiltres
  const isRecruteur = profil?.plan === 'scout'
  const isClub = profil?.plan === 'club'

  const st = {
    stat: { background: colors.background.raised, borderRadius: '6px', padding: '4px 10px', fontSize: '12px', color: '#ccc', display: 'inline-block', margin: '2px' },
    statVal: { color: colors.accent.green, fontWeight: 700 },
  }

  if (loading) return (<div style={{ minHeight: '100vh', background: colors.background.base, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><p style={{ color: colors.accent.green }}>{t('feed_chargement', lang)}</p></div>)

  if (acces === false) return (
    <div style={{ minHeight: '100vh', background: colors.background.base, color: 'white', fontFamily: 'sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ maxWidth: '480px', width: '100%', background: colors.background.surface, border: '1px solid #222', borderRadius: '20px', padding: '3rem', textAlign: 'center', margin: '1rem' }}>
        <div style={{ marginBottom: '1rem', color: colors.accent.green, display: 'flex', justifyContent: 'center' }}><IconLock size={56} /></div>
        <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '8px' }}>{t('feed_reserve_plan_pro', lang)}</h1>
        <p style={{ fontSize: '15px', color: colors.text.dim, marginBottom: '2rem', lineHeight: 1.6 }}>
          {t('feed_scout_center_desc', lang)}
        </p>
        <div style={{ background: '#4ade8010', border: '1px solid #4ade8030', borderRadius: '12px', padding: '1.5rem', marginBottom: '2rem', textAlign: 'left' }}>
          <p style={{ margin: '0 0 10px', fontWeight: 700, color: colors.accent.green, fontSize: '15px' }}>{t('feed_plan_pro_prix', lang)}</p>
          {[t('feed_feature_profil_visible', lang), t('feed_feature_acces_feed', lang), t('feed_feature_acces_jogabonito', lang), t('feed_feature_analyses_video', lang), t('feed_feature_compile', lang)].map(f => (
            <div key={f} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', color: colors.text.secondary, marginBottom: '6px' }}>
              <span style={{ color: colors.accent.green, display: 'inline-flex' }}><IconCheck size={14} /></span> {f}
            </div>
          ))}
        </div>
        <button onClick={() => window.location.href = STRIPE_LINKS.pro}
          style={{ width: '100%', background: colors.accent.green, color: colors.black, border: 'none', padding: '15px', borderRadius: '10px', fontSize: '16px', fontWeight: 700, cursor: 'pointer', marginBottom: '12px' }}>
          {t('feed_passer_plan_pro', lang)}
        </button>
        <button onClick={() => navigate('/dashboard')}
          style={{ width: '100%', background: 'transparent', color: colors.text.dim, border: '1px solid #333', padding: '12px', borderRadius: '10px', fontSize: '14px', cursor: 'pointer' }}>
          {t('feed_retour_dashboard', lang)}
        </button>
      </div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: colors.background.base, color: 'white', fontFamily: 'sans-serif' }}>
      <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: 'calc(1rem + env(safe-area-inset-top, 0px)) max(1rem, env(safe-area-inset-right, 0px)) 1rem max(1rem, env(safe-area-inset-left, 0px))', borderBottom: '1px solid #222', position: 'sticky', top: 0, background: '#0a0a0aee', zIndex: 100 }}>
        <div onClick={() => navigate('/')} style={{ fontSize: '18px', fontWeight: '700', cursor: 'pointer' }}>Digital<span style={{ color: colors.accent.green }}>Football</span></div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {favoriIds.length > 0 && vue === 'videos' && (
            <button onClick={() => setVue('favoris')} style={{ background: '#f59e0b15', border: '1px solid #f59e0b40', color: '#f59e0b', padding: '6px 14px', borderRadius: '8px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}><Ic><IconStar size={14} filled /></Ic>{t('feed_favoris', lang)} ({favoriIds.length})</button>
          )}
          <button onClick={() => navigate(isClub ? '/club' : isRecruteur ? '/scout-club' : '/dashboard')} style={{ background: colors.accent.green, color: colors.background.base, border: 'none', padding: '0 18px', minHeight: '44px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            {isRecruteur ? t('feed_scout_center', lang) : t('feed_mon_espace', lang)}
          </button>
        </div>
      </nav>

      <div style={{ maxWidth: '720px', margin: '0 auto', padding: '2rem 1rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <p style={{ color: colors.accent.green, fontSize: '12px', letterSpacing: '2px', marginBottom: '4px' }}>{t('feed_eyebrow', lang)}</p>
          <h1 style={{ fontSize: '24px', fontWeight: '700', margin: '0 0 4px' }}>{t('feed_talents_du_moment', lang)}</h1>
          <p style={{ color: colors.text.dim, fontSize: '13px', margin: 0 }}>{joueursAvecClip.length} {joueursAvecClip.length > 1 ? t('feed_videos_plural', lang) : t('feed_video_singular', lang)}</p>
        </div>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '1.5rem', justifyContent: 'center' }}>
          {[{ id: 'videos', label: `${t('feed_tab_videos', lang)} (${joueursAvecClip.length})` }, { id: 'profils', label: `${t('feed_tab_profils', lang)} (${joueursPro.length})` }, ...(favoriIds.length > 0 ? [{ id: 'favoris', label: `${t('feed_favoris', lang)} (${favoriIds.length})` }] : [])].map(tb => (
            <button key={tb.id} onClick={() => setVue(tb.id)} style={{ padding: '10px 20px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: 600, background: vue === tb.id ? colors.accent.green : colors.background.raised, color: vue === tb.id ? colors.black : colors.text.secondary }}>{tb.label}</button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '10px', marginBottom: '1.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <select value={filtrePoste} onChange={e => { setFiltrePoste(e.target.value); setFiltreStyle('Tous') }} style={{ background: colors.background.raised, border: '1px solid #333', borderRadius: '8px', color: colors.text.primary, padding: '8px 12px', fontSize: '13px' }}>{POSTES.map(p => <option key={p}>{p}</option>)}</select>
          <select value={filtreCategorie} onChange={e => setFiltreCategorie(e.target.value)} style={{ background: colors.background.raised, border: '1px solid #333', borderRadius: '8px', color: colors.text.primary, padding: '8px 12px', fontSize: '13px' }}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
          <select value={filtreRegion} onChange={e => setFiltreRegion(e.target.value)} style={{ background: colors.background.raised, border: '1px solid #333', borderRadius: '8px', color: colors.text.primary, padding: '8px 12px', fontSize: '13px' }}>
            {regionsDisponibles.map(r => <option key={r}>{r}</option>)}
          </select>
          {filtrePoste !== 'Tous' && (
            <select value={filtreStyle} onChange={e => setFiltreStyle(e.target.value)} style={{ background: colors.background.raised, border: '1px solid #333', borderRadius: '8px', color: colors.text.primary, padding: '8px 12px', fontSize: '13px' }}>
              {stylesDisponibles.map(s => <option key={s}>{s}</option>)}
            </select>
          )}
          {(filtrePoste !== 'Tous' || filtreCategorie !== 'Toutes' || filtreRegion !== 'Toutes' || filtreStyle !== 'Tous') && (
            <button onClick={() => { setFiltrePoste('Tous'); setFiltreCategorie('Toutes'); setFiltreRegion('Toutes'); setFiltreStyle('Tous') }} style={{ background: 'transparent', border: '1px solid #333', color: colors.text.dim, padding: '8px 12px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer' }}>{t('feed_reinitialiser', lang)}</button>
          )}
        </div>

        {vue === 'videos' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {feedVideos.length === 0 ? (<div style={{ textAlign: 'center', padding: '4rem', color: colors.text.faint }}><p style={{ display: 'flex', justifyContent: 'center' }}><IconVideo size={48} /></p><p>{t('feed_aucune_video_moment', lang)}</p></div>)
              : feedVideos.map(j => (
                <VideoCard
                  key={j.id}
                  j={j}
                  user={user}
                  profil={profil}
                  interactions={interactions}
                  onRefresh={refresh}
                  onOpenProfile={setJoueurModal}
                  onDeleteVideo={refresh}
                  st={st}
                  certif={certifMap[j.id] || null}
                  lang={lang}
                />
              ))}
          </div>
        )}

        {vue === 'favoris' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {joueursAvecClip.filter(j => favoriIds.includes(j.id)).length === 0 ? (<div style={{ textAlign: 'center', padding: '4rem', color: colors.text.faint }}><p style={{ display: 'flex', justifyContent: 'center' }}><IconStar size={48} /></p><p>{t('feed_aucun_favori', lang)}</p></div>)
              : joueursAvecClip.filter(j => favoriIds.includes(j.id)).map(j => (
                <VideoCard
                  key={j.id}
                  j={j}
                  user={user}
                  profil={profil}
                  interactions={interactions}
                  onRefresh={refresh}
                  onOpenProfile={setJoueurModal}
                  onDeleteVideo={refresh}
                  st={st}
                  certif={certifMap[j.id] || null}
                  lang={lang}
                />
              ))}
          </div>
        )}

        {vue === 'profils' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
            {joueursFiltres.length === 0 ? (<div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '4rem', color: colors.text.faint }}><p style={{ display: 'flex', justifyContent: 'center' }}><IconSearch size={40} /></p><p>{t('feed_aucun_joueur_trouve', lang)}</p></div>)
              : joueursFiltres.map(j => (
                <div key={j.id} style={{ background: colors.background.surface, border: '1px solid #222', borderRadius: '12px', padding: '1.25rem', cursor: 'pointer' }} onClick={() => setJoueurModal(j)}>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '12px' }}>
                    <Avatar person={j} size={44} />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <p style={{ fontWeight: 700, fontSize: '15px', margin: 0 }}>{j.prenom} {j.nom}</p>
                        {certifMap[j.id] && <span style={{ background: colors.accent.amber + alpha.soft, border: '1px solid #fbbf2460', color: colors.accent.amber, fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '20px' }}>Certifié {certifMap[j.id].niveau}</span>}
                        {j.numero_licence && <span style={{ background: '#1a2e4a', border: '1px solid #3b82f640', color: colors.accent.blue, fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '20px' }}>FFF</span>}
                      </div>
                      <p style={{ color: colors.accent.green, fontSize: '12px', margin: '2px 0 0' }}>{j.poste}</p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '10px' }}>
                    {j.categorie && <span style={st.stat}>{j.categorie}</span>}
                    {j.club && <span style={st.stat}>{j.club}</span>}
                    {j.region && <span style={st.stat}>{j.region}</span>}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={st.stat}><Ic><IconBall size={12} /></Ic><span style={st.statVal}>{j.buts_total ?? 0}</span></span>
                    <span style={st.stat}><Ic><IconTarget size={12} /></Ic><span style={st.statVal}>{j.passes_decisives ?? 0}</span></span>
                    <span style={st.stat}><Ic><IconClipboard size={12} /></Ic><span style={st.statVal}>{j.matchs_officiel ?? 0}</span></span>
                  </div>
                  {j.clip_url && <div style={{ marginTop: '10px' }}><VideoBadge url={j.clip_url} lang={lang} /></div>}
                  <div style={{ marginTop: '10px', display: 'flex', gap: '6px', alignItems: 'center', fontSize: '12px', color: colors.text.faint }}>
                    {(likeCounts[j.id] || 0) > 0 && <span><Ic><IconHeart size={12} filled /></Ic>{likeCounts[j.id]}</span>}
                    {(commentCounts[j.id] || 0) > 0 && <span><Ic><IconMessage size={12} /></Ic>{commentCounts[j.id]}</span>}
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {joueurModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setJoueurModal(null)}>
          <div style={{ background: colors.background.surface, border: '1px solid #333', borderRadius: '16px', padding: '2rem', maxWidth: '560px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <Avatar person={joueurModal} size={56} border="2px solid #4ade8060" />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 700 }}>{joueurModal.prenom} {joueurModal.nom}</h2>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                      {certifMap[joueurModal.id] && <span style={{ background: colors.accent.amber + alpha.soft, border: '1px solid #fbbf2460', color: colors.accent.amber, fontSize: '11px', fontWeight: 700, padding: '3px 9px', borderRadius: '20px' }}>Certifié {certifMap[joueurModal.id].niveau} {certifMap[joueurModal.id].saison}</span>}
                      {joueurModal.numero_licence && <span style={{ background: '#1a2e4a', border: '1px solid #3b82f640', color: colors.accent.blue, fontSize: '11px', fontWeight: 700, padding: '3px 9px', borderRadius: '20px' }}>Licencié FFF · {joueurModal.numero_licence}</span>}
                    </div>
                  </div>
                  <p style={{ margin: '4px 0 0', color: colors.accent.green, fontSize: '14px' }}>{joueurModal.poste} {joueurModal.categorie ? `· ${joueurModal.categorie}` : ''}</p>
                </div>
              </div>
              <button onClick={() => setJoueurModal(null)} style={{ background: 'none', border: 'none', color: colors.text.dim, fontSize: '20px', cursor: 'pointer', display: 'inline-flex' }}><IconClose size={20} /></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '1.5rem' }}>
              {[[<IconPin size={12} />, t('feed_stat_region', lang), joueurModal.region], [<IconRun size={12} />, t('feed_stat_pied', lang), joueurModal.pied], [<IconStadium size={12} />, t('feed_stat_niveau', lang), joueurModal.niveau_equipe], [<IconTrophy size={12} />, t('feed_stat_club', lang), joueurModal.club]].filter(([,,v]) => v).map(([ico, label, val]) => (
                <div key={label} style={{ background: colors.background.raised, borderRadius: '8px', padding: '10px 14px' }}><p style={{ margin: 0, fontSize: '11px', color: colors.text.dim, display: 'flex', alignItems: 'center', gap: '4px' }}>{ico} {label}</p><p style={{ margin: '4px 0 0', fontWeight: 600, fontSize: '14px' }}>{val}</p></div>
              ))}
            </div>
            <p style={{ fontSize: '12px', color: colors.accent.green, fontWeight: 600, marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{t('feed_statistiques', lang)}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '1.5rem' }}>
              {[[t('feed_stat_matchs', lang), joueurModal.matchs_officiel ?? 0], [t('feed_stat_minutes', lang), joueurModal.minutes_jouees ?? 0], [t('feed_stat_buts', lang), joueurModal.buts_total ?? 0], [t('feed_stat_passes_dec', lang), joueurModal.passes_decisives ?? 0], [t('feed_stat_amicaux', lang), joueurModal.matchs_amical ?? 0], [t('feed_stat_cleansheets', lang), joueurModal.cleansheets ?? 0]].map(([label, val]) => (
                <div key={label} style={{ background: colors.background.raised, borderRadius: '8px', padding: '10px', textAlign: 'center' }}><p style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: colors.accent.green }}>{val}</p><p style={{ margin: '4px 0 0', fontSize: '11px', color: colors.text.dim }}>{label}</p></div>
              ))}
            </div>
            {joueurModal.clip_url && (
              <div style={{ marginBottom: '1.5rem' }}>
                <p style={{ fontSize: '12px', color: colors.accent.green, fontWeight: 600, marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{t('feed_video_label', lang)}</p>
                <div style={{ borderRadius: '8px', overflow: 'hidden' }}><VideoPlayer url={joueurModal.clip_url} lang={lang} /></div>
              </div>
            )}
            {user && (
              <div style={{ display: 'flex', gap: '8px', paddingTop: '1rem', borderTop: '1px solid #222', flexWrap: 'wrap' }}>
                <button onClick={async () => {
                  const dejaLike = likedIds.includes(joueurModal.id)
                  await (dejaLike
                    ? supabase.from('likes').delete().eq('user_id', user.id).eq('clip_id', joueurModal.id)
                    : supabase.from('likes').insert({ user_id: user.id, clip_id: joueurModal.id }))
                  if (!dejaLike && joueurModal.id !== user.id) {
                    const { data: auteur } = await supabase.from('profiles').select('prenom').eq('id', user.id).maybeSingle()
                    await notifierJoueur({ type: 'like', userId: joueurModal.id, titre: 'Nouveau like', contenu: { auteur: auteur?.prenom }, lien: '/dashboard' })
                  }
                  refresh()
                }} style={{ background: likedIds.includes(joueurModal.id) ? colors.accent.red + alpha.soft : colors.background.raised, border: `1px solid ${likedIds.includes(joueurModal.id) ? colors.accent.red : colors.border.strong}`, color: likedIds.includes(joueurModal.id) ? colors.accent.red : colors.text.secondary, padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>{likedIds.includes(joueurModal.id) ? t('feed_like_actif', lang) : t('feed_liker', lang)}</button>
                <button onClick={async () => { await (favoriIds.includes(joueurModal.id) ? supabase.from('video_favoris').delete().eq('user_id', user.id).eq('joueur_id', joueurModal.id) : supabase.from('video_favoris').insert({ user_id: user.id, joueur_id: joueurModal.id })); refresh() }} style={{ background: favoriIds.includes(joueurModal.id) ? '#f59e0b20' : colors.background.raised, border: `1px solid ${favoriIds.includes(joueurModal.id) ? '#f59e0b' : colors.border.strong}`, color: favoriIds.includes(joueurModal.id) ? '#f59e0b' : colors.text.secondary, padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>{favoriIds.includes(joueurModal.id) ? t('feed_favori_actif', lang) : t('feed_favoris_ajouter', lang)}</button>
                {(isRecruteur || isClub) && (<button onClick={() => navigate(isClub ? '/club' : '/scout-club')} style={{ background: colors.accent.green, color: colors.black, border: 'none', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>{isClub ? t('feed_mon_club_fleche', lang) : t('feed_scout_center_fleche', lang)}</button>)}
                <button onClick={() => { setNotationCible(joueurModal); setJoueurModal(null) }} style={{ background: colors.accent.amber + alpha.subtle, border: '1px solid #fbbf2440', color: colors.accent.amber, padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>{t('feed_noter_etoile', lang)}</button>
              </div>
            )}
            <div style={{ marginTop: '12px' }}><BadgeNote cibleId={joueurModal?.id} /></div>
          </div>
        </div>
      )}

      {notationCible && (
        <ModalNotation
          auteurId={user?.id}
          cible={notationCible}
          onClose={() => setNotationCible(null)}
          onDone={() => setNotationCible(null)}
        />
      )}

      <footer style={{ borderTop: '1px solid #1a1a1a', padding: '2rem', textAlign: 'center', marginTop: '3rem' }}>
        <p style={{ color: colors.text.disabled, fontSize: '13px' }}>2025 Digital Football</p>
      </footer>
    </div>
  )
}

export default Feed