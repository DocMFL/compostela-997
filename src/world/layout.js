// Plano de la Compostela de 997 y sus alrededores. Unidades en metros; x = este, z = sur.
import { smoothLine } from '../core/util.js';

export const WORLD = 320;            // semilado del mundo jugable
export const CITY_H = 14;            // altura de la meseta de la ciudad
export const WATER_Y = 2;

/** Vértices de la muralla de Sisnando II (sentido horario desde el sur). */
export const WALL = [
  [-7, 82], [-38, 77], [-64, 60], [-82, 34], [-88, 2], [-82, -32], [-62, -60], [-30, -76],
  [6, -80], [42, -74], [70, -54], [87, -19], [87, -5], [84, 28], [66, 56], [40, 74], [7, 82],
];
// Los tramos que son puertas (índice del vértice inicial)
export const GATES = {
  sur: { seg: 16, x: 0, z: 82, rot: 0, name: 'Puerta de la Mámoa' },
  este: { seg: 11, x: 87, z: -12, rot: Math.PI / 2, name: 'Puerta del Camino' },
};

export const ROADS = {
  iria: smoothLine([[0, 78], [-2, 105], [-10, 140], [-24, 185], [-36, 235], [-46, 290], [-52, 330]]),
  camino: smoothLine([[84, -12], [110, -14], [150, -20], [190, -10], [240, 2], [330, 10]]),
  aldea: smoothLine([[-2, 105], [30, 122], [70, 128], [110, 122], [138, 118]]),
  bosque: smoothLine([[110, -14], [118, -60], [112, -110], [122, -160], [122, -180]]),
  meiga: smoothLine([[-10, 140], [-60, 128], [-110, 90], [-150, 40], [-190, -20], [-212, -72], [-213, -84]]),
  castro: smoothLine([[-190, -20], [-172, -88], [-150, -148], [-126, -186]]),
  santuario: smoothLine([[-110, 90], [-156, 118], [-204, 134], [-228, 138]]),
};
export const STREETS = [
  smoothLine([[0, 82], [0, 60], [3, 40], [0, 24]]),
  smoothLine([[0, 24], [-20, 14], [-30, 0], [-28, -14]]),
  smoothLine([[88, -12], [66, -8], [52, 6], [32, 18], [0, 24]]),
  smoothLine([[-28, -14], [-22, -34], [0, -35], [30, -34], [52, -22], [66, -8]]),
];
/** Plazas pavimentadas [x, z, radio]. */
export const SQUARES = [[-29, -8, 13], [1, 25, 14]];

export const RIVERS = [
  smoothLine([[330, -170], [270, -110], [215, -60], [188, -10], [172, 55], [168, 120], [130, 195], [92, 255], [70, 335]]),
  smoothLine([[-110, -335], [-140, -230], [-158, -120], [-168, -10], [-182, 90], [-215, 190], [-235, 335]]),
];

export const PLACES = {
  basilica: [0, -10], palacio: [-32, -44], antealtares: [38, -12], pinario: [4, -54],
  taberna: [-30, 32], herreria: [24, 40], cuartel: [38, 56], vimara: [-54, 6], gonzalo: [48, 28],
  plaza: [-29, -8], mercado: [1, 25], aldea: [128, 108], molino: [158, 128],
  mamoa: [-78, 168], meiga: [-216, -96], bandidos: [122, -196], moros: [-118, 246], granja: [14, 205],
  castro: [-118, -198], petroglifos: [236, -155], santuario: [-238, 138],
  inicio: [-46, 288], puente: [188, -10],
};

/** Lugares que aparecen en el mapa del jugador. `known`: visibles desde el principio. `celta`: yacimiento castrexo/celta. */
export const MARKERS = [
  { id: 'basilica', name: 'Basílica del Apóstol', icon: '✠', known: true },
  { id: 'palacio', name: 'Palacio episcopal', icon: '♜' },
  { id: 'antealtares', name: 'Monasterio de Antealtares', icon: '✝' },
  { id: 'pinario', name: 'San Martín Pinario', icon: '✝' },
  { id: 'taberna', name: 'Taberna de Aldonza', icon: '♨' },
  { id: 'herreria', name: 'Herrería de Tegra', icon: '⚒' },
  { id: 'cuartel', name: 'Patio de armas', icon: '⚔' },
  { id: 'mercado', name: 'Mercado', icon: '⚖' },
  { id: 'aldea', name: 'Aldea de Sar', icon: '⌂' },
  { id: 'mamoa', name: 'A Mámoa', icon: '◠', celta: true },
  { id: 'castro', name: 'Castro de Lupario', icon: '◎', celta: true },
  { id: 'petroglifos', name: 'Pena da Serpe', icon: '∿', celta: true },
  { id: 'santuario', name: 'Ara de Berobreo', icon: '⌘', celta: true },
  { id: 'meiga', name: 'Choza de Xoana', icon: '❦' },
  { id: 'bandidos', name: 'Guarida de bandidos', icon: '☠' },
  { id: 'moros', name: 'Campamento cordobés', icon: '☾' },
  { id: 'granja', name: 'Granja quemada', icon: '♨' },
];

/**
 * Edificios corrientes: [x, z, rot, ancho, fondo, estilo]
 * La fachada (puerta) mira a +z local. Estilos: 'piedra' | 'entramado' | 'palloza'.
 */
export const HOUSES = [
  // calle sur
  [-10, 66, Math.PI / 2, 8, 7, 'piedra'], [-10, 54, Math.PI / 2, 9, 7, 'entramado'], [-9, 43, Math.PI / 2, 8, 6.5, 'piedra'],
  [10.5, 68, -Math.PI / 2, 7, 7, 'entramado'], [11, 57, -Math.PI / 2, 8, 7, 'piedra'],
  // oeste
  [-24, 60, 0.2, 8, 7, 'entramado'], [-40, 58, 0.5, 9, 7, 'piedra'], [-48, 40, 1.2, 8, 7, 'entramado'], [-52, 26, 1.5, 8, 6.5, 'piedra'],
  [-56, -10, Math.PI / 2, 9, 7, 'piedra'], [-60, -24, 1.4, 8, 7, 'entramado'], [-70, 12, 1.6, 8, 7, 'palloza'], [-66, 28, 1.3, 7, 7, 'palloza'],
  // norte
  [-54, -42, 0.7, 8, 7, 'entramado'], [-12, -60, 0, 7, 6, 'piedra'], [24, -56, -0.1, 8, 7, 'entramado'], [38, -52, -0.3, 8, 7, 'piedra'],
  // este
  [56, -40, -0.8, 8, 7, 'entramado'], [66, -24, -1.0, 8, 7, 'piedra'], [70, 6, 3.4, 9, 7, 'piedra'], [65, 19, 3.9, 7, 7, 'entramado'],
  [68, 34, 4.2, 7, 7, 'palloza'], [26, 26, 0.3, 8, 6.5, 'entramado'],
  // aldea de Sar
  [104, 106, 0.1, 7, 7, 'palloza'], [118, 98, 0.2, 7, 7, 'palloza'], [132, 104, -0.4, 8, 6.5, 'entramado'], [112, 136, 3.2, 7, 7, 'palloza'], [128, 134, 2.9, 7.5, 7, 'palloza'],
];
