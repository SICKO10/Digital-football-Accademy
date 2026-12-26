// Liste unique des zones du corps (Santé joueur, Santé équipe, bientôt sondage).
// Les valeurs existantes restent exactement les mêmes : les anciennes blessures
// les stockent en texte dans blessures.zone_corps.

export const ZONES_CORPS = [
  'Tête / Commotion', 'Épaule gauche', 'Épaule droite', 'Coude',
  'Poignet et main', 'Côtes', 'Abdominaux', 'Dos',
  'Hanche gauche', 'Hanche droite', 'Aine gauche', 'Aine droite',
  'Fessier', 'Cuisse gauche', 'Cuisse droite',
  'Ischio-jambiers gauche', 'Ischio-jambiers droit',
  'Genou gauche', 'Genou droit', 'Mollet gauche', 'Mollet droit',
  'Cheville gauche', 'Cheville droite', 'Pied gauche', 'Pied droit', 'Autre',
]

export const GRAVITE_LABELS = { legere: 'Légère', moderee: 'Modérée', grave: 'Grave' }

// Schéma corps humain, vu de face. Un id par valeur de ZONES_CORPS ; 'Coude' et
// 'Poignet et main' sont dessinés des deux côtés (même valeur). Fessier et
// ischio-jambiers sont des zones de dos : choisies dans la liste seulement.
export const BODY_ZONES = [
  { id: 'Tête / Commotion', shape: 'circle', cx: 80, cy: 26, r: 18 },
  { id: 'Épaule gauche', shape: 'ellipse', cx: 50, cy: 58, rx: 14, ry: 10 },
  { id: 'Épaule droite', shape: 'ellipse', cx: 110, cy: 58, rx: 14, ry: 10 },
  { id: 'Coude', shape: 'ellipse', cx: 26, cy: 98, rx: 9, ry: 10 },
  { id: 'Coude', shape: 'ellipse', cx: 134, cy: 98, rx: 9, ry: 10 },
  { id: 'Poignet et main', shape: 'ellipse', cx: 21, cy: 140, rx: 9, ry: 13 },
  { id: 'Poignet et main', shape: 'ellipse', cx: 139, cy: 140, rx: 9, ry: 13 },
  { id: 'Côtes', shape: 'rect', x: 58, y: 50, w: 44, h: 34, rx: 6 },
  { id: 'Abdominaux', shape: 'rect', x: 60, y: 86, w: 40, h: 20, rx: 6 },
  { id: 'Dos', shape: 'rect', x: 60, y: 108, w: 40, h: 20, rx: 6 },
  { id: 'Hanche gauche', shape: 'ellipse', cx: 50, cy: 138, rx: 8, ry: 12 },
  { id: 'Hanche droite', shape: 'ellipse', cx: 110, cy: 138, rx: 8, ry: 12 },
  { id: 'Aine gauche', shape: 'rect', x: 59, y: 130, w: 20, h: 20, rx: 4 },
  { id: 'Aine droite', shape: 'rect', x: 81, y: 130, w: 20, h: 20, rx: 4 },
  { id: 'Cuisse gauche', shape: 'rect', x: 57, y: 152, w: 22, h: 58, rx: 6 },
  { id: 'Cuisse droite', shape: 'rect', x: 81, y: 152, w: 22, h: 58, rx: 6 },
  { id: 'Genou gauche', shape: 'ellipse', cx: 68, cy: 216, rx: 12, ry: 8 },
  { id: 'Genou droit', shape: 'ellipse', cx: 92, cy: 216, rx: 12, ry: 8 },
  { id: 'Mollet gauche', shape: 'rect', x: 57, y: 226, w: 22, h: 54, rx: 6 },
  { id: 'Mollet droit', shape: 'rect', x: 81, y: 226, w: 22, h: 54, rx: 6 },
  { id: 'Cheville gauche', shape: 'ellipse', cx: 68, cy: 286, rx: 11, ry: 7 },
  { id: 'Cheville droite', shape: 'ellipse', cx: 92, cy: 286, rx: 11, ry: 7 },
  { id: 'Pied gauche', shape: 'ellipse', cx: 66, cy: 305, rx: 13, ry: 9 },
  { id: 'Pied droit', shape: 'ellipse', cx: 94, cy: 305, rx: 13, ry: 9 },
]

// Corps vu de dos. Mêmes valeurs que ZONES_CORPS, côté gauche dessiné à gauche
// comme sur la vue de face. 'Dos', 'Fessier', 'Coude' et 'Poignet et main' :
// une seule valeur chacun.
export const BODY_ZONES_DOS = [
  { id: 'Tête / Commotion', shape: 'circle', cx: 80, cy: 26, r: 18 },
  { id: 'Épaule gauche', shape: 'ellipse', cx: 50, cy: 58, rx: 14, ry: 10 },
  { id: 'Épaule droite', shape: 'ellipse', cx: 110, cy: 58, rx: 14, ry: 10 },
  { id: 'Coude', shape: 'ellipse', cx: 26, cy: 98, rx: 9, ry: 10 },
  { id: 'Coude', shape: 'ellipse', cx: 134, cy: 98, rx: 9, ry: 10 },
  { id: 'Poignet et main', shape: 'ellipse', cx: 21, cy: 140, rx: 9, ry: 13 },
  { id: 'Poignet et main', shape: 'ellipse', cx: 139, cy: 140, rx: 9, ry: 13 },
  { id: 'Dos', shape: 'rect', x: 58, y: 50, w: 44, h: 76, rx: 6 },
  { id: 'Fessier', shape: 'rect', x: 57, y: 130, w: 46, h: 24, rx: 8 },
  { id: 'Ischio-jambiers gauche', shape: 'rect', x: 57, y: 158, w: 22, h: 52, rx: 6 },
  { id: 'Ischio-jambiers droit', shape: 'rect', x: 81, y: 158, w: 22, h: 52, rx: 6 },
  { id: 'Genou gauche', shape: 'ellipse', cx: 68, cy: 216, rx: 12, ry: 8 },
  { id: 'Genou droit', shape: 'ellipse', cx: 92, cy: 216, rx: 12, ry: 8 },
  { id: 'Mollet gauche', shape: 'rect', x: 57, y: 226, w: 22, h: 54, rx: 6 },
  { id: 'Mollet droit', shape: 'rect', x: 81, y: 226, w: 22, h: 54, rx: 6 },
  { id: 'Cheville gauche', shape: 'ellipse', cx: 68, cy: 286, rx: 11, ry: 7 },
  { id: 'Cheville droite', shape: 'ellipse', cx: 92, cy: 286, rx: 11, ry: 7 },
  { id: 'Pied gauche', shape: 'ellipse', cx: 66, cy: 305, rx: 13, ry: 9 },
  { id: 'Pied droit', shape: 'ellipse', cx: 94, cy: 305, rx: 13, ry: 9 },
]
