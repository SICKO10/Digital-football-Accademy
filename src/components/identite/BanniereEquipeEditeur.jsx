import { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react'
import { X, ImagePlus, Trash2 } from 'lucide-react'
import { colors, police } from '../../tokens'
import BanniereEcran from './BanniereEcran'
import { envoyerBanniere, supprimerBanniere } from '../../lib/banniereEquipe'

// Fenêtre de personnalisation de la bannière : choisir une photo, la recadrer en 3:1
// (glisser pour déplacer, curseur pour zoomer) avec un aperçu ordinateur et un aperçu
// téléphone, l'enregistrer, la remplacer ou revenir à la photo générique.
// Tout le recadrage se fait sur l'appareil (canvas) : la photo est réduite en 1800 x 600
// et enregistrée en webp, bien en dessous des 2 Mo autorisés. Aucune dépendance ajoutée.
//
// Props :
//  chemin         chemin du fichier dans le stockage (cf. lib/banniereEquipe.js)
//  envoyer(blob)  facultatif : enregistre la photo ailleurs que dans les bannières d'équipe
//                 (outil admin des bannières de clubs). Absent = comportement « Mon équipe ».
//  retirer()      facultatif : même principe pour le retrait de la photo
//  consigne       facultatif : phrase d'accueil avant le choix de la photo
//  messageEchec   facultatif : message si l'enregistrement échoue
//  mentionRetrait facultatif : phrase de confirmation du retrait
//  photoActuelle  adresse de la photo personnalisée actuelle, ou null
//  apercu         { titre, sousTitre, ecusson, couleur } : ce que montrent les aperçus
//  onFermer()     ferme la fenêtre sans rien changer
//  onChange()     appelée après un enregistrement ou un retrait réussi (le parent recharge la photo)

const LARGEUR_SORTIE = 1800
const HAUTEUR_SORTIE = 600
const RATIO = 3
const TAILLE_MAX_ENTREE = 25 * 1024 * 1024 // photo d'origine : on la réduit, donc large marge
const TAILLE_MAX_SORTIE = 2 * 1024 * 1024 // limite du stockage
const TYPES = ['image/jpeg', 'image/png', 'image/webp']

function chargerImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('illisible'))
    img.src = url
  })
}

// WebP quand le navigateur sait le produire ; sinon (Safari) JPEG. Les deux sont autorisés par le stockage.
function versBlob(canvas, qualite, type) {
  return new Promise(resolve => canvas.toBlob(resolve, type, qualite))
}

export default function BanniereEquipeEditeur({ chemin, photoActuelle, apercu, onFermer, onChange, envoyer, retirer: retirerPerso, consigne, messageEchec, mentionRetrait }) {
  const [image, setImage] = useState(null) // { img, url } une fois la photo choisie
  const [zoom, setZoom] = useState(1)
  const [centre, setCentre] = useState({ x: 0, y: 0 }) // point de la photo (en pixels d'origine) au centre du cadre
  const [largeurCadre, setLargeurCadre] = useState(600)
  const [miniature, setMiniature] = useState(null)
  const [occupe, setOccupe] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmerRetrait, setConfirmerRetrait] = useState(false)
  const cadreRef = useRef(null)
  const champRef = useRef(null)
  const glisse = useRef(null)
  const boutonFermerRef = useRef(null)

  const hauteurCadre = largeurCadre / RATIO

  // Échelle d'affichage : la photo couvre toujours tout le cadre, puis zoom.
  const echelle = image ? Math.max(largeurCadre / image.img.naturalWidth, hauteurCadre / image.img.naturalHeight) * zoom : 1

  // Garde le cadre entièrement couvert par la photo.
  const limiter = useCallback((c, ech, img) => {
    const demiL = largeurCadre / 2 / ech
    const demiH = hauteurCadre / 2 / ech
    return {
      x: Math.min(Math.max(c.x, demiL), Math.max(demiL, img.naturalWidth - demiL)),
      y: Math.min(Math.max(c.y, demiH), Math.max(demiH, img.naturalHeight - demiH)),
    }
  }, [largeurCadre, hauteurCadre])

  useLayoutEffect(() => {
    if (!cadreRef.current) return
    const mesurer = () => cadreRef.current && setLargeurCadre(cadreRef.current.clientWidth || 600)
    mesurer()
    window.addEventListener('resize', mesurer)
    return () => window.removeEventListener('resize', mesurer)
  }, [image])

  // Échap ferme, focus sur le bouton de fermeture à l'ouverture.
  useEffect(() => {
    boutonFermerRef.current?.focus()
    const surTouche = e => { if (e.key === 'Escape' && !occupe) onFermer() }
    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [occupe, onFermer])

  useEffect(() => () => { if (image?.url) URL.revokeObjectURL(image.url) }, [image])

  // Recadrage actuel, en pixels de la photo d'origine.
  const zoneSource = useCallback(() => {
    if (!image) return null
    const sw = largeurCadre / echelle
    const sh = hauteurCadre / echelle
    return { sx: centre.x - sw / 2, sy: centre.y - sh / 2, sw, sh }
  }, [image, largeurCadre, hauteurCadre, echelle, centre])

  // Aperçu en direct (petit canvas, légèrement différé pendant le glissement).
  useEffect(() => {
    const z = zoneSource()
    if (!z) { setMiniature(null); return undefined }
    const t = setTimeout(() => {
      const c = document.createElement('canvas')
      c.width = 900; c.height = 300
      c.getContext('2d').drawImage(image.img, z.sx, z.sy, z.sw, z.sh, 0, 0, 900, 300)
      setMiniature(c.toDataURL('image/jpeg', 0.82))
    }, 80)
    return () => clearTimeout(t)
  }, [zoneSource, image])

  async function choisirFichier(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    setMessage('')
    if (!TYPES.includes(fichier.type)) { setMessage('Format non accepté. Choisis une photo JPEG, PNG ou WebP.'); return }
    if (fichier.size > TAILLE_MAX_ENTREE) { setMessage('Cette photo est trop lourde (25 Mo maximum). Choisis-en une plus légère.'); return }
    const url = URL.createObjectURL(fichier)
    try {
      const img = await chargerImage(url)
      if (img.naturalWidth < 600 || img.naturalHeight < 200) {
        URL.revokeObjectURL(url)
        setMessage('Cette photo est trop petite (600 x 200 pixels minimum). Choisis-en une plus grande.')
        return
      }
      setImage({ img, url })
      setZoom(1)
      setCentre({ x: img.naturalWidth / 2, y: img.naturalHeight / 2 })
      setConfirmerRetrait(false)
    } catch {
      URL.revokeObjectURL(url)
      setMessage('Cette photo ne peut pas être lue. Essaie une autre photo.')
    }
  }

  function changerZoom(valeur) {
    if (!image) return
    const z = Number(valeur)
    const ech = Math.max(largeurCadre / image.img.naturalWidth, hauteurCadre / image.img.naturalHeight) * z
    setZoom(z)
    setCentre(c => limiter(c, ech, image.img))
  }

  function debutGlisse(e) {
    if (!image) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    glisse.current = { x: e.clientX, y: e.clientY, centre }
  }
  function glisser(e) {
    const g = glisse.current
    if (!g || !image) return
    const dx = (e.clientX - g.x) / echelle
    const dy = (e.clientY - g.y) / echelle
    setCentre(limiter({ x: g.centre.x - dx, y: g.centre.y - dy }, echelle, image.img))
  }
  function finGlisse() { glisse.current = null }
  function toucheCadre(e) {
    if (!image) return
    const pas = 24 / echelle
    const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key]
    if (!d) return
    e.preventDefault()
    setCentre(c => limiter({ x: c.x + d[0], y: c.y + d[1] }, echelle, image.img))
  }

  async function enregistrer() {
    const z = zoneSource()
    if (!z || occupe) return
    setOccupe(true); setMessage('')
    try {
      const c = document.createElement('canvas')
      c.width = LARGEUR_SORTIE; c.height = HAUTEUR_SORTIE
      c.getContext('2d').drawImage(image.img, z.sx, z.sy, z.sw, z.sh, 0, 0, LARGEUR_SORTIE, HAUTEUR_SORTIE)
      let type = 'image/webp'
      let blob = await versBlob(c, 0.85, type)
      if (blob && blob.type !== 'image/webp') {
        type = 'image/jpeg'
        blob = await versBlob(c, 0.85, type)
      }
      if (blob && blob.type !== type) throw new Error('format')
      for (const q of [0.7, 0.55]) {
        if (blob && blob.size <= TAILLE_MAX_SORTIE) break
        blob = await versBlob(c, q, type)
      }
      if (!blob || blob.size > TAILLE_MAX_SORTIE) throw new Error('taille')
      await (envoyer ? envoyer(blob) : envoyerBanniere(chemin, blob))
      onChange()
      onFermer()
    } catch (err) {
      console.error('Bannière: enregistrement impossible', err)
      setMessage(err?.message === 'taille'
        ? 'La photo reste trop lourde après réduction. Essaie une autre photo.'
        : err?.message === 'format'
          ? 'Ton navigateur ne sait pas enregistrer ce format de photo. Essaie avec un navigateur à jour.'
          : (messageEchec || 'Enregistrement impossible. Vérifie ta connexion et tes droits sur cette équipe, puis réessaie.'))
      setOccupe(false)
    }
  }

  async function retirer() {
    if (occupe) return
    setOccupe(true); setMessage('')
    try {
      await (retirerPerso ? retirerPerso() : supprimerBanniere(chemin))
      onChange()
      onFermer()
    } catch (err) {
      console.error('Bannière: retrait impossible', err)
      setMessage('Retrait impossible pour le moment. Réessaie dans un instant.')
      setOccupe(false)
      setConfirmerRetrait(false)
    }
  }

  const bouton = (principal) => ({
    minHeight: '44px', padding: '0 18px', borderRadius: '10px', fontFamily: police.texte, fontSize: '14px', fontWeight: 700,
    cursor: occupe ? 'default' : 'pointer', opacity: occupe ? 0.6 : 1, display: 'inline-flex', alignItems: 'center', gap: '8px',
    background: principal ? colors.accent.brand : 'transparent',
    color: principal ? colors.accent.onBrand : colors.text.primary,
    border: principal ? 'none' : `1px solid ${colors.border.strong}`,
  })
  const etiquette = { margin: '14px 0 6px', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: colors.text.faint }
  const props = { ...apercu, photoUrl: miniature || photoActuelle || null, style: { marginBottom: 0 } }
  // apercu.photoSeule : rubrique dont la photo s'affiche seule, sans titre ni écusson par-dessus.
  const apercuBanniere = apercu?.photoSeule
    ? ({ apercuMobile }) => (
      <div style={{ borderRadius: '12px', overflow: 'hidden', height: apercuMobile ? '130px' : '200px', background: '#0d0f12' }}>
        {props.photoUrl && <img src={props.photoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
      </div>
    )
    : (extra) => <BanniereEcran {...props} {...extra} />

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="banniere-editeur-titre"
      onClick={e => { if (e.target === e.currentTarget && !occupe) onFermer() }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', fontFamily: police.texte }}>
      <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '16px', padding: '22px', width: '100%', maxWidth: '720px', maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <h2 id="banniere-editeur-titre" style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: colors.text.primary }}>Photo de la bannière</h2>
            <p style={{ margin: '4px 0 0', fontSize: '14px', color: colors.text.faint, lineHeight: 1.5 }}>
              {image ? 'Glisse la photo pour la placer, zoome avec le curseur.' : (consigne || 'Choisis une photo de ton équipe. Tu pourras la recadrer avant de l\'enregistrer.')}
            </p>
          </div>
          <button ref={boutonFermerRef} type="button" onClick={onFermer} disabled={occupe} aria-label="Fermer"
            style={{ width: '44px', height: '44px', flexShrink: 0, borderRadius: '10px', border: 'none', background: 'transparent', color: colors.text.secondary, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {image && (
          <>
            <div ref={cadreRef} tabIndex={0} role="img" aria-label="Zone de recadrage de la photo. Flèches du clavier pour la déplacer."
              onPointerDown={debutGlisse} onPointerMove={glisser} onPointerUp={finGlisse} onPointerCancel={finGlisse} onKeyDown={toucheCadre}
              style={{ position: 'relative', marginTop: '16px', width: '100%', aspectRatio: `${RATIO} / 1`, overflow: 'hidden', borderRadius: '10px', background: '#000', touchAction: 'none', cursor: 'grab', userSelect: 'none', outlineOffset: '2px' }}>
              <img src={image.url} alt="" draggable={false}
                style={{ position: 'absolute', maxWidth: 'none', width: image.img.naturalWidth * echelle, height: image.img.naturalHeight * echelle, left: largeurCadre / 2 - centre.x * echelle, top: hauteurCadre / 2 - centre.y * echelle, pointerEvents: 'none' }} />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '12px', fontSize: '13px', color: colors.text.secondary }}>
              Zoom
              <input type="range" min="1" max="4" step="0.01" value={zoom} onChange={e => changerZoom(e.target.value)} disabled={occupe}
                style={{ flex: 1, minHeight: '44px', accentColor: colors.accent.brand }} aria-label="Zoom de la photo" />
            </label>
          </>
        )}

        {(image || photoActuelle) && (
          <>
            <style>{`@media (max-width: 639px) { .df-apercu-ordi { display: none; } }`}</style>
            <div className="df-apercu-ordi" aria-hidden="true">
              <p style={etiquette}>Aperçu sur ordinateur</p>
              {apercuBanniere({})}
            </div>
            <p style={etiquette}>Aperçu sur téléphone</p>
            <div aria-hidden="true" style={{ maxWidth: '375px' }}>{apercuBanniere({ apercuMobile: true })}</div>
          </>
        )}

        {message && <p role="alert" style={{ margin: '14px 0 0', fontSize: '14px', color: colors.accent.red, lineHeight: 1.5 }}>{message}</p>}

        <input ref={champRef} type="file" accept={TYPES.join(',')} onChange={choisirFichier} style={{ display: 'none' }} />

        {confirmerRetrait ? (
          <div style={{ marginTop: '18px', padding: '14px', borderRadius: '10px', border: `1px solid ${colors.border.strong}`, position: 'sticky', bottom: '0', background: colors.background.surface }}>
            <p style={{ margin: '0 0 12px', fontSize: '14px', color: colors.text.primary, lineHeight: 1.5 }}>{mentionRetrait || 'Retirer ta photo ? La bannière reprendra la photo par défaut.'}</p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button type="button" onClick={retirer} disabled={occupe} style={{ ...bouton(false), color: colors.accent.red, borderColor: colors.accent.red }}>
                <Trash2 size={16} aria-hidden="true" /> {occupe ? 'Retrait...' : 'Oui, retirer'}
              </button>
              <button type="button" onClick={() => setConfirmerRetrait(false)} disabled={occupe} style={bouton(false)}>Non, la garder</button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', position: 'sticky', bottom: '-22px', background: colors.background.surface, padding: '12px 0 22px', marginTop: '6px', marginBottom: '-22px' }}>
            {image && <button type="button" onClick={enregistrer} disabled={occupe} style={bouton(true)}>{occupe ? 'Enregistrement...' : 'Enregistrer'}</button>}
            <button type="button" onClick={() => champRef.current?.click()} disabled={occupe} style={bouton(!image)}>
              <ImagePlus size={16} aria-hidden="true" /> {image ? 'Choisir une autre photo' : photoActuelle ? 'Remplacer la photo' : 'Choisir une photo'}
            </button>
            {photoActuelle && !image && (
              <button type="button" onClick={() => setConfirmerRetrait(true)} disabled={occupe} style={{ ...bouton(false), color: colors.accent.red }}>
                <Trash2 size={16} aria-hidden="true" /> Revenir à la photo par défaut
              </button>
            )}
            <button type="button" onClick={onFermer} disabled={occupe} style={{ ...bouton(false), marginLeft: 'auto', border: 'none', color: colors.text.secondary }}>Annuler</button>
          </div>
        )}
      </div>
    </div>
  )
}
