// Lecture d'une capture d'écran de classement de poule (site de la FFF, de la ligue, application).
// Construite sur le modèle de scan-calendrier : Gemini Vision, sortie JSON imposée par un schéma,
// relance si des lignes manquent, champ « incertain » pour surligner les lignes à relire.
// Reçoit { images: [{ base64, mimeType }] }, renvoie { lignes: [...] }.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { appelerGemini } from '../_shared/geminiReprise.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Mêmes modèles que scan-calendrier et scan-feuille-match (le second sert de secours si le premier est saturé).
const MODELES = ['gemini-3.6-flash', 'gemini-3.5-flash-lite']

const SCHEMA = {
  type: 'object',
  properties: {
    nb_lignes_visibles: { type: 'integer', description: "Nombre d'équipes visibles dans le tableau (comptées avant extraction)." },
    lignes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          rang: { type: ['integer', 'null'], description: 'Place au classement. null si illisible.' },
          equipe: { type: 'string', description: "Nom de l'équipe, tel qu'écrit sur la capture." },
          pts: { type: ['integer', 'null'], description: 'Points.' },
          j: { type: ['integer', 'null'], description: 'Matchs joués.' },
          g: { type: ['integer', 'null'], description: 'Matchs gagnés.' },
          n: { type: ['integer', 'null'], description: 'Matchs nuls.' },
          p: { type: ['integer', 'null'], description: 'Matchs perdus.' },
          bp: { type: ['integer', 'null'], description: 'Buts pour (marqués).' },
          bc: { type: ['integer', 'null'], description: 'Buts contre (encaissés).' },
          incertain: { type: 'boolean', description: 'true si une partie de la ligne est difficile à lire.' },
        },
        required: ['equipe', 'incertain'],
      },
    },
  },
  required: ['nb_lignes_visibles', 'lignes'],
}

const CONSIGNES = `Tu lis la capture d'écran d'un classement de poule de football (club amateur français).
Règles :
- D'abord, compte les équipes visibles (nb_lignes_visibles), puis extrais UNE entrée par équipe, dans l'ordre du tableau, de la première à la dernière. N'en saute aucune, n'en invente aucune.
- Recopie les noms d'équipes exactement comme écrits (points, numéros, « B », « 2 »), sans les corriger ni les compléter. Ignore les écussons.
- Colonnes habituelles : Pr. (progression, une flèche avec un petit chiffre : à ignorer), Equipe, Pts (points), J. (joués), G. (gagnés), N. (nuls), P. (perdus), F. (forfaits), P/Bo. (pénalités ou bonus), Bp. (buts pour), Bc. (buts contre), Diff. (différence), Série en cours (pastilles de couleur : à ignorer).
- pts = colonne Pts, j = J., g = G., n = N., p = P., bp = Bp., bc = Bc. Ne confonds pas la colonne Diff. avec Bp. ou Bc. : la différence est égale à Bp - Bc.
- Le rang est le grand chiffre de la première colonne, pas la progression.
- Contrôle chaque ligne : J = G + N + P (+ F), et Diff = Bp - Bc. Si ça ne tombe pas juste, relis ; si le doute reste, garde ce que tu lis et mets incertain = true.
- Si une valeur est illisible ou absente, mets null et incertain = true. Ne devine pas.`

type Ligne = Record<string, unknown> & { equipe: string }

function texteReponse(data: any): string {
  const parts = data.candidates?.[0]?.content?.parts || []
  return parts.filter((p: any) => !p.thought && typeof p.text === 'string').map((p: any) => p.text).join('')
}

async function lireCapture(img: { base64: string; mimeType?: string }, essai = 0): Promise<Ligne[]> {
  const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
  let derniereErreur = 'Aucun modèle disponible.'
  for (const modele of MODELES) {
    const response = await appelerGemini(
      `https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: CONSIGNES }, { inline_data: { mime_type: img.mimeType || 'image/jpeg', data: img.base64 } }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 16384, responseMimeType: 'application/json', responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: 'LOW' } },
        }),
      }
    )
    const data = await response.json()
    if (data.error) { derniereErreur = `${modele} : ${data.error.message}`; continue }
    const sortie = JSON.parse(texteReponse(data))
    const lignes: Ligne[] = (sortie.lignes || []).filter((l: Ligne) => l.equipe && String(l.equipe).trim())
    // Moins de lignes extraites que d'équipes comptées : une seule relance.
    if (essai === 0 && lignes.length < (sortie.nb_lignes_visibles ?? 0)) return lireCapture(img, 1)
    return lignes
  }
  throw new Error(derniereErreur)
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const { images } = await req.json()
    if (!images?.length) throw new Error('Aucune capture reçue.')

    const resultats = await Promise.allSettled(images.map((img: any) => lireCapture(img)))
    const reussies = resultats.filter((r): r is PromiseFulfilledResult<Ligne[]> => r.status === 'fulfilled')
    if (!reussies.length) throw new Error((resultats[0] as PromiseRejectedResult).reason?.message || "La capture n'a pas pu être lue.")

    // Plusieurs captures (tableau long coupé en deux) : fusion, une équipe n'est gardée qu'une fois.
    const vues = new Map<string, Ligne>()
    for (const r of reussies) for (const l of r.value) {
      const cle = String(l.equipe).toLowerCase().replace(/\s+/g, ' ').trim()
      if (!vues.has(cle)) vues.set(cle, l)
    }
    const lignes = [...vues.values()]

    return new Response(JSON.stringify({ lignes, captures_en_echec: resultats.length - reussies.length }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})
