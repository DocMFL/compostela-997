// Datos del juego: objetos, habilidades, personajes y rutinas.
import { PLACES } from '../world/layout.js';

const PI = Math.PI;
/** Giro de cada edificio singular (igual que en city.js) para pasar de coordenadas locales a mundo. */
export const ROT = { basilica: 0, palacio: 0, antealtares: -PI / 2, pinario: 0, taberna: PI, herreria: -PI / 2, cuartel: PI, vimara: PI / 2, gonzalo: PI, meiga: 0.6, moros: 0, granja: 0.4, mamoa: 0.5, castro: 0.25, petroglifos: -0.45, santuario: 0.35, mercado: 0, aldea: 0, bandidos: 0, molino: PI / 2, plaza: 0 };
/** Punto local de un lugar → [x, z, orientación] en el mundo. */
export function at(place, lx = 0, lz = 0, yaw = 0) { const [px, pz] = place === 'mercado' ? [1, 26] : PLACES[place], t = ROT[place] ?? 0; return [px + lx * Math.cos(t) + lz * Math.sin(t), pz - lx * Math.sin(t) + lz * Math.cos(t), yaw + t]; }

/* ---------- objetos ---------- */
export const ITEMS = {
  // armas: dmg daño, vel rapidez, alc alcance, def protección al parar
  baston: { n: 'Bastón de caminante', t: 'arma', m: 'baston', dmg: 9, vel: 1.05, alc: 1.95, def: 7, w: 2, v: 2, d: 'Roble de Iria. Ha visto más caminos que batallas.' },
  daga: { n: 'Daga', t: 'arma', m: 'daga', dmg: 13, vel: 1.35, alc: 1.55, def: 4, w: 0.7, v: 25, d: 'Corta y discreta. Permite rematar por la espalda en silencio.' },
  punal_antenas: { n: 'Puñal de antenas galaico', t: 'arma', m: 'daga', dmg: 24, vel: 1.38, alc: 1.68, def: 8, w: 0.9, v: 210, pen: 0.35, d: 'Forjado por Tegra con el molde del Castro de Lupario: empuñadura bífida de bronce al modo de los antiguos guerreros castrexos.' },
  hacha: { n: 'Hacha de leñador', t: 'arma', m: 'hacha', dmg: 19, vel: 0.86, alc: 1.8, def: 6, w: 2.4, v: 30, d: 'Hecha para el carballo, no para el hombre. Sirve para ambos.' },
  maza: { n: 'Maza de hierro', t: 'arma', m: 'maza', dmg: 22, vel: 0.84, alc: 1.75, def: 6, w: 2.8, v: 70, pen: 0.55, d: 'Abolla lo que no puede cortar. Ignora buena parte de la armadura.' },
  espada_vieja: { n: 'Espada mellada', t: 'arma', m: 'espada', dmg: 17, vel: 1, alc: 2.0, def: 10, w: 1.4, v: 55, d: 'El filo parece una sierra, pero el equilibrio es bueno.' },
  espada: { n: 'Espada de Tegra', t: 'arma', m: 'espada', dmg: 25, vel: 1.05, alc: 2.05, def: 13, w: 1.3, v: 190, d: 'Hierro del monte de Sar, forjado en una noche sin dormir.' },
  espada_airas: { n: 'Espada de Airas', t: 'arma', m: 'jineta', dmg: 30, vel: 1.1, alc: 2.05, def: 14, w: 1.2, v: 400, d: 'Tu padre la fundió con bronce de campana en la guarda. Suena al golpear.' },
  jineta: { n: 'Espada cordobesa', t: 'arma', m: 'jineta', dmg: 26, vel: 1.12, alc: 2.0, def: 12, w: 1.1, v: 260, d: 'Acero de al-Ándalus, ligera como un reproche.' },
  lanza: { n: 'Lanza', t: 'arma', m: 'lanza', dmg: 21, vel: 0.9, alc: 2.7, def: 8, w: 2.2, v: 45, d: 'Mantiene al enemigo lejos. Mientras puedas.' },
  arco: { n: 'Arco de tejo', t: 'arco', m: 'arco', dmg: 32, w: 1, v: 80, d: 'Tejo de la Fraga. Tensa con el botón de ataque y suelta.' },
  flecha: { n: 'Flecha', t: 'flecha', w: 0.05, v: 1, d: 'Punta de hierro, plumas de ganso.' },
  escudo: { n: 'Escudo redondo', t: 'escudo', m: 'escudo', def: 16, w: 3.6, v: 60, d: 'Tablas de tilo y umbo de hierro. Agranda la parada y frena flechas.' },
  // ropa y armadura
  tunica: { n: 'Túnica de Iria', t: 'torso', def: 2, car: 2, w: 1, v: 10, d: 'Lana verde, remendada por tu madre.' },
  gambeson: { n: 'Gambesón', t: 'torso', def: 9, w: 3.5, v: 75, look: { gamb: 1 }, d: 'Lino acolchado. Para bien los golpes y mal el calor de agosto.' },
  sayo_rico: { n: 'Sayo de paño fino', t: 'torso', def: 2, car: 7, w: 1.2, v: 140, d: 'Con él, hasta los canónigos te tratan de usted.' },
  cota: { n: 'Cota de malla', t: 'cota', def: 20, w: 9, v: 320, d: 'Treinta mil anillas. Alguien se quedó ciego remachándolas.' },
  loriga: { n: 'Loriga de la guardia', t: 'cota', def: 16, w: 8, v: 240, d: 'Prestada por el capitán Ordoño. «Prestada», subrayó.' },
  capucha: { n: 'Capucha parda', t: 'cabeza', def: 1, sig: 6, w: 0.4, v: 12, d: 'Ayuda a no ser visto ni recordado.' },
  casco: { n: 'Yelmo con nasal', t: 'cabeza', def: 10, w: 1.8, v: 110, d: 'Se ve menos, se vive más.' },
  almofar: { n: 'Almófar de malla', t: 'cabeza', def: 7, w: 1.6, v: 80, d: 'Caperuza de malla.' },
  botas: { n: 'Botas de cuero', t: 'pies', def: 2, w: 1, v: 20, d: 'Hechas para las corredoiras.' },
  botas_blandas: { n: 'Botas de suela blanda', t: 'pies', def: 1, sig: 6, w: 0.8, v: 45, d: 'De furtivo. Las piedras no se enteran.' },
  guantes: { n: 'Guantes de cuero', t: 'manos', def: 3, w: 0.4, v: 24, d: 'Rígidos, pero mejores que los nudillos.' },
  capa: { n: 'Capa de peregrino', t: 'capa', def: 1, car: 3, w: 1.2, v: 40, d: 'Lana encerada con una concha cosida.' },
  manto_castrexo: { n: 'Sagum castrexo de lana', t: 'capa', def: 4, car: 6, sig: 4, w: 1.1, v: 185, d: 'Manto oscuro prendido con una fíbula anular de bronce, al uso de los antiguos galaicos. Abriga en la niebla.' },
  // comida
  pan: { n: 'Pan de centeno', t: 'comida', food: 28, w: 0.4, v: 2, d: 'Negro, denso y honrado.' },
  queso: { n: 'Queso de tetilla', t: 'comida', food: 34, w: 0.4, v: 5, d: 'Su forma ha provocado más de un sermón.' },
  manzana: { n: 'Manzana', t: 'comida', food: 12, w: 0.1, v: 1, d: 'Ácida, de las que limpian los dientes.' },
  empanada: { n: 'Empanada de Sabela', t: 'comida', food: 60, hp: 10, w: 0.6, v: 8, d: 'De congrio. La receta es secreto de confesión.' },
  tocino: { n: 'Tocino salado', t: 'comida', food: 42, w: 0.3, v: 5, d: 'Aguanta un asedio.' },
  vino: { n: 'Vino del Ulla', t: 'comida', food: 8, sta: 20, borracho: 25, w: 0.8, v: 4, d: 'Turbio y valiente.' },
  hidromiel: { n: 'Hidromiel de romero', t: 'comida', food: 6, hp: 12, borracho: 12, save: true, w: 0.5, v: 22, d: 'Al beberla recuerdas con nitidez dónde estás. Guarda la partida.' },
  // hierbas
  manzanilla: { n: 'Manzanilla', t: 'hierba', w: 0.05, v: 1, d: 'Calma el vientre y la conciencia.' },
  ortiga: { n: 'Ortiga', t: 'hierba', w: 0.05, v: 1, d: 'Pica a quien la coge sin respeto.' },
  salvia: { n: 'Salvia', t: 'hierba', w: 0.05, v: 2, d: '«¿Por qué ha de morir quien tiene salvia en el huerto?»' },
  belladona: { n: 'Belladona', t: 'hierba', w: 0.05, v: 6, d: 'Hermosa y mortal. Crece donde nadie reza.' },
  hiperico: { n: 'Hierba de San Juan', t: 'hierba', w: 0.05, v: 3, d: 'Ahuyenta a las meigas, dicen. Xoana se ríe mucho con eso.' },
  // pociones
  balsamo: { n: 'Bálsamo de caléndula', t: 'pocion', hp: 45, w: 0.2, v: 18, d: 'Cierra heridas. Huele a convento.' },
  tonico: { n: 'Tónico del segador', t: 'pocion', sta: 100, buff: ['vigor', 180], w: 0.2, v: 20, d: 'La energía se recupera más deprisa durante un rato.' },
  lechuza: { n: 'Ojo de curuxa', t: 'pocion', buff: ['curuxa', 240], w: 0.2, v: 26, d: 'Ves en la oscuridad como la lechuza.' },
  veneno: { n: 'Veneno de belladona', t: 'veneno', w: 0.2, v: 40, d: 'Se unta en el arma: los tres próximos golpes envenenan.' },
  somnifero: { n: 'Adormidera de Xoana', t: 'mision', w: 0.2, v: 10, d: 'Unas gotas en el caldero y el campamento roncará.' },
  // útiles
  ganzua: { n: 'Ganzúa', t: 'util', w: 0.05, v: 6, d: 'Un hierrecillo con malas intenciones.' },
  antorcha: { n: 'Antorcha', t: 'util', m: 'antorcha', w: 0.6, v: 2, d: 'Pulsa T para encenderla. La luz delata.' },
  venda: { n: 'Vendas', t: 'util', w: 0.1, v: 3, stop: true, hp: 8, d: 'Lino limpio. Detiene la hemorragia.' },
  piedra: { n: 'Piedra de afilar', t: 'util', w: 0.3, v: 8, d: 'Devuelve parte del filo cuando no hay muela.' },
  // misión y reliquias castrexas
  carta_elvira: { n: 'Aviso de Elvira', t: 'mision', w: 0, v: 0, d: '«Vinieron de noche con capas de la ciudad, no con turbantes.»' },
  carta: { n: 'Carta con lacre verde', t: 'mision', w: 0, v: 0, d: '«La poterna de la Mámoa quedará sin tranca la noche que ardan tres hogueras. A cambio, mi hacienda y mi nombre. — Un amigo de la paz.» La letra es de escribano: la erre remata en gancho.' },
  sello: { n: 'Sello y cabo de lacre verde', t: 'mision', w: 0.1, v: 0, d: 'Lo escondía Gonzalo bajo un doble fondo. El lacre es idéntico al de la carta.' },
  hierro_sar: { n: 'Lingotes de hierro de Sar', t: 'mision', w: 6, v: 0, d: 'Robados por los bandidos del bosque. Tegra los necesita.' },
  balsamos_caja: { n: 'Caja de bálsamos', t: 'mision', w: 2, v: 0, d: 'Para los heridos del éxodo.' },
  badajo: { n: 'Badajo de la campana mayor', t: 'mision', w: 5, v: 0, d: 'Sin él, la campana de tu padre no volverá a hablar para nadie.' },
  molde_castro: { n: 'Molde castrexo de bronce', t: 'mision', w: 1.5, v: 0, d: 'Bivalva de piedra tallada en el Castro de Lupario para fundir puñales de antenas. Tegra sabrá aprovecharla.' },
  pedra_raio: { n: 'Pedra de raio', t: 'mision', w: 0.4, v: 0, d: 'Hacha votiva pulida hallada junto a la Pena da Serpe. En Galicia dicen que protege la casa del rayo y del mal de ojo.' },
  oro_moura: { n: 'Torques de la moura', t: 'joya', w: 0.5, v: 260, d: 'Oro viejo, anterior a los santos.' },
  fibula: { n: 'Fíbula anular castrexa', t: 'joya', w: 0.15, v: 85, d: 'Broche de bronce hallado entre los muros circulares del Castro de Lupario.' },
  trisquel: { n: 'Trisquel de Berobreo', t: 'joya', w: 0.25, v: 280, d: 'Amuleto de bronce purificado en la fuente sagrada de Berobreo. Sus tres espirales guardan al caminante.' },
  concha: { n: 'Relicario de Guilhem', t: 'mision', w: 0.1, v: 0, d: 'Una concha de plata con un hueso diminuto dentro.' },
  anillo: { n: 'Anillo con sello', t: 'joya', w: 0.05, v: 65, d: 'Alguien lo echará de menos.' },
  copa: { n: 'Cáliz de plata', t: 'joya', w: 0.7, v: 130, d: 'Robar esto tiene nombre propio en el infierno.' },
  codice: { n: 'Hoja de códice', t: 'joya', w: 0.1, v: 30, d: 'Pergamino iluminado con un pez que muerde su cola.' },
};

export const SLOTS = { arma: 'Arma', escudo: 'Escudo', arco: 'Arco', cabeza: 'Cabeza', torso: 'Torso', cota: 'Cota', manos: 'Manos', pies: 'Pies', capa: 'Capa' };

/* ---------- habilidades ---------- */
export const SKILLS = {
  fuerza: ['Fuerza', 'Daño cuerpo a cuerpo y peso que puedes cargar.'], agilidad: ['Agilidad', 'Rapidez de ataque y coste de energía.'], vitalidad: ['Vitalidad', 'Salud y energía máximas.'], oratoria: ['Oratoria', 'Convencer, engañar y regatear.'],
  espada: ['Armas', 'Daño, contraataques y golpe maestro (nivel 5).'], defensa: ['Defensa', 'Amplía la ventana de parada perfecta.'], arco: ['Arco', 'Pulso y potencia de tiro.'], sigilo: ['Sigilo', 'Te oyen y te ven menos.'], ganzua: ['Cerrajería', 'Cerraduras más fáciles, ganzúas más duras.'], alquimia: ['Alquimia', 'Pociones mejores y más dosis.'],
};
export const PERKS = {
  campanero: ['Oído de campanero', 'La ventana de parada perfecta aumenta un 30 %.'], corredoira: ['Piernas de corredoira', 'Correr cuesta la mitad de energía.'], mula: ['Mula de carga', '+15 de peso transportable.'],
  furtivo: ['Paso de raposo', 'Agachado te mueves más deprisa y con menos ruido.'], verdugo: ['Mano pesada', '+15 % de daño en contraataques y golpes maestros.'], piel: ['Piel curtida', 'Recibes un 12 % menos de daño.'],
  pico: ['Pico de oro', '+3 a la Oratoria efectiva.'], botica: ['Botica de Antealtares', 'Las pociones curan un 40 % más.'], halcon: ['Ojo de halcón', 'Contener la respiración al apuntar no gasta energía.'], santo: ['Favor del Apóstol', 'Una vez al día, un golpe mortal te deja con vida.'],
};

export const RECIPES = {
  balsamo: { n: 'Bálsamo de caléndula', base: 'agua', herbs: { manzanilla: 2, salvia: 1 }, boil: 2, grind: ['salvia'], txt: 'Cuece en agua. Echa dos puñados de manzanilla, hierve dos vueltas de reloj y remata con salvia majada.' },
  tonico: { n: 'Tónico del segador', base: 'vino', herbs: { ortiga: 2, manzanilla: 1 }, boil: 1, grind: ['ortiga'], txt: 'En vino. Dos ortigas majadas, una manzanilla entera y un solo hervor.' },
  lechuza: { n: 'Ojo de curuxa', base: 'agua', herbs: { hiperico: 2, belladona: 1 }, boil: 3, grind: ['hiperico'], txt: 'En agua. Hipérico majado, dos veces; una belladona, y ni una más; tres vueltas.' },
  veneno: { n: 'Veneno de belladona', base: 'aceite', herbs: { belladona: 3 }, boil: 2, grind: ['belladona'], txt: 'En aceite. Tres belladonas majadas, dos vueltas. Lávate las manos.' },
};

/* ---------- aspecto ---------- */
const guard = (pre, o = {}) => ({ pre, mail: 'corta', gamb: 0x7a6a50, tunic: 0x6a2a22, helmet: 'nasal', coif: 'malla', pants: 0x4a4236, wraps: 0x8a7c60, beard: 0.3, hairC: 0x3a2818, ...o });
const moro = (pre, i, o = {}) => ({ pre, mail: 'corta', gamb: 0xcfc2a0, tunic: [0x2f5a45, 0x3a4f6a, 0x7a3a28][i % 3], helmet: i % 2 ? 'yelmo' : 'turbante', turban: [0xe0d8c4, 0xcabfa4, 0xd8ccb0][i % 3], baggy: 1, pants: [0xc9bd9c, 0x8a8a78, 0xb0a07c][i % 3], sash: 1, belt: [0x7a2a1f, 0x9a7a3a, 0x2f4a5a][i % 3], beard: 0.35 + (i % 3) * 0.12, hairC: 0x100b08, boots: 0x6a3c22, bootH: 0.3, ...o });
const bandit = (pre, i, o = {}) => ({ pre, tunic: [0x5a4a34, 0x4a5038, 0x4a3a34][i % 3], sleeves: 0x8a7c60, hood: i % 2 ? 0x3f3a2c : null, pants: 0x3a342a, beard: 0.45, hairC: 0x2a1c10, knife: 1, dirt: 0.8, wraps: 0x6a5c44, ...o });
const TINT = [0x6b5a3c, 0x59664a, 0x7a4c34, 0x4f5a66, 0x8a7a54, 0x5c4438, 0x6a6a58], HAIRS = [0x2a1a10, 0x4a2e18, 0x6a4424, 0x1a120c, 0x8a8078];
const folk = (pre, i, f) => (f ? { pre, tunic: TINT[i % 7], sleeves: i % 2 ? 0xb8ac90 : undefined, vest: i % 2, apron: i % 3 ? 0xb8ad94 : undefined, hat: i % 3 === 2 ? undefined : 'velo', veil: [0xcfc5ae, 0xa89a7c, 0xb8a890][i % 3], hairC: HAIRS[i % 4], seed: i } : { pre, tunic: TINT[(i + 3) % 7], pants: [0x4a4236, 0x3a3a34, 0x5a4a38][i % 3], beard: i % 4 ? 0.25 + (i % 3) * 0.2 : 0, hat: i % 3 === 1 ? 'gorro' : undefined, hatC: TINT[(i + 1) % 7], hood: i % 3 === 2 ? 0x5a4c38 : undefined, hairC: HAIRS[i % 5], wraps: i % 2 ? 0x8a7c60 : undefined, seed: i });
const monk = (pre, o = {}) => ({ pre, tunic: 0x2f2822, robe: 1, wide: 1, tonsure: 1, belt: 0x8a7a58, sash: 1, purse: false, hairC: 0x5a4a3a, dirt: 0.2, ...o });

/* ---------- personajes. rut: [hora, [x, z, giro], actividad] ---------- */
const T = (x, z, y) => at('taberna', x, z, y), M = (x, z, y) => at('mercado', x, z, y), C = (x, z, y) => at('cuartel', x, z, y), Pa = (x, z, y) => at('palacio', x, z, y), B = (x, z, y) => at('basilica', x, z, y);
export const NPCS = [
  { id: 'lope', name: 'Lope', title: 'guardia de la puerta', fac: 'guardia', look: guard('lope', { beard: 0.5 }), arma: 'lanza', skill: 5, hp: 100, rut: [[0, [1.75, 88.6, 0], 'guardia']] },
  { id: 'g_sur', name: 'Guardia', fac: 'guardia', look: guard('rudo'), arma: 'lanza', skill: 5, hp: 95, rut: [[0, [-1.75, 88.6, 0], 'guardia']] },
  { id: 'g_este1', name: 'Guardia', fac: 'guardia', look: guard('maduro'), arma: 'lanza', skill: 5, hp: 95, rut: [[0, [93.6, -10.3, PI / 2], 'guardia']] },
  { id: 'g_este2', name: 'Guardia', fac: 'guardia', look: guard('flaco', { beard: 0 }), arma: 'lanza', skill: 5, hp: 95, rut: [[0, [93.6, -13.7, PI / 2], 'guardia']] },
  { id: 'g_ronda1', name: 'Guardia de ronda', fac: 'guardia', look: guard('joven', { beard: 0.15 }), arma: 'espada_vieja', skill: 6, hp: 100, ronda: [[0, 60], [3, 40], [-6, 18], [-26, 6], [-28, -20], [0, -35], [40, -30], [64, -10], [40, 12]] },
  { id: 'g_ronda2', name: 'Guardia de ronda', fac: 'guardia', look: guard('rudo', { beard: 0.55, hairC: 0x5a3a1c }), arma: 'espada_vieja', skill: 6, hp: 100, ronda: [[20, 20], [52, 6], [66, -8], [30, 18], [4, 14], [-18, 14], [-14, 30], [2, 44]] },
  { id: 'ordono', name: 'Capitán Ordoño', title: 'capitán de la guardia', fac: 'guardia', key: 1, look: guard('ordono', { mail: 'larga', cloak: 0x3a3f48, tunic: 0x5a2a24, beard: 0.45 }), arma: 'espada', skill: 11, hp: 170, rut: [[7, C(1.6, 3.4, PI), 'cruzado'], [21, C(-3, 8.6, 0), 'mirar'], [23.5, C(-1.8, 7.6, 0), 'mirar']] },
  { id: 'bermudo', name: 'Bermudo', title: 'maestro de armas', fac: 'guardia', key: 1, look: { pre: 'rudo', gamb: 1, tunic: 0x8a7a5a, pants: 0x3a342a, beard: 0.5, bald: 1, hairC: 0x4a3420, wraps: 0x8a7c60 }, arma: 'espada_vieja', escudo: 1, skill: 10, hp: 150, rut: [[7, C(-6, -3.0, PI), 'cruzado'], [21, C(-5, 8.8, 0), 'mirar']] },
  { id: 'mezonzo', name: 'Pedro de Mezonzo', title: 'obispo de Iria', fac: 'iglesia', key: 1, look: { pre: 'mezonzo', tunic: 0xd8ccb2, lino: 1, robe: 1, wide: 1, cloak: 0x5d1c20, hat: 'mitra', beard: 0.75, hairC: 0xa8a096, trim: 0x9a7a3c, sash: 1, belt: 0x6d1c22, purse: false, dirt: 0.05 }, item: 'baculo', rut: [[7, Pa(0, -0.6, 0), 'mirar'], [11.5, B(9.2, 0, -PI / 2), 'predicar'], [13, Pa(0, -0.6, 0), 'mirar'], [22, Pa(6.6, -1.6, 0), 'rezar']] },
  { id: 'gonzalo', name: 'Gonzalo', title: 'mayordomo del obispo', fac: 'iglesia', key: 1, look: { pre: 'gonzalo', tunic: 0x4c5a2e, trim: 0x9a7a3c, sleeves: 0x3a3026, pants: 0x2f2a24, hairC: 0x2a1c12, beard: 0.12, belt: 0x3a2415, dirt: 0.05 }, rut: [[7.5, Pa(-5.6, -0.4, -PI / 2), 'mirar'], [15, M(3.5, -1.2, -0.7), 'mirar'], [18, at('gonzalo', 1, 0.6, 0), 'mirar'], [20.5, T(3.7, 0.9, 0), 'beber'], [23, at('gonzalo', 1, 0.6, 0), 'mirar']] },
  { id: 'martino', name: 'Martiño', title: 'el viejo del sepulcro', fac: 'iglesia', key: 1, look: monk('martino', { beard: 1, hairC: 0xcfc8be, tunic: 0x4a4034, dirt: 0.6 }), rut: [[0, B(12.1, 1.5, PI * 0.8), 'rezar'], [9, B(11.6, 1.2, -PI / 2), 'mirar'], [20, B(12.1, 1.5, PI * 0.8), 'rezar']] },
  { id: 'aldonza', name: 'Aldonza', title: 'tabernera', fac: 'ciudad', key: 1, look: { pre: 'aldonza', tunic: 0x7a4030, sleeves: 0xb8ac90, vest: 1, apron: 0xbcb096, hairC: 0x4a2c18, knife: 1 }, tienda: { vino: 8, pan: 6, queso: 4, tocino: 4, hidromiel: 3 }, oro: 120, rut: [[8, T(2.9, -3.1, 0), 'mirar'], [12, T(-3.8, -0.7, PI), 'cocinar'], [14, T(2.9, -3.1, 0), 'mirar'], [1, T(-4, -2.4, 0), 'mirar']] },
  { id: 'breixo', name: 'Breixo', title: 'tahúr', fac: 'ciudad', look: { pre: 'viejo', tunic: 0x5a3f52, trim: 0x9a7a3c, hat: 'gorro', hatC: 0x3a2a34, beard: 0.55, hairC: 0x8a8078, pants: 0x3a3028 }, rut: [[10, T(0.4, -0.15, 0), 'sentado'], [2, at('mercado', -14, -2, 0), 'mirar']] },
  { id: 'sabela', name: 'Sabela', title: 'empanadera', fac: 'ciudad', look: { pre: 'moza', hat: 'velo', veil: 0xc9bda0, tunic: 0x7a6a3a, sleeves: 0xc2b698, vest: 1, apron: 0xc8bca2, hairC: 0x2a1a10 }, tienda: { empanada: 5, pan: 8, manzana: 12, queso: 5, tocino: 4, salvia: 3, manzanilla: 4, venda: 6 }, oro: 60, rut: [[7.5, M(6.6, -6.6, -PI * 0.2), 'mirar'], [19, T(0.4, 1.35, PI), 'sentado'], [22, [26, 23.5, 0], 'mirar']] },
  { id: 'vimara', name: 'Vímara', title: 'mercader de paños', fac: 'ciudad', key: 1, look: { pre: 'vimara', tunic: 0x2f4a62, trim: 0xa88a48, cloak: 0x5a3a24, cloakLen: 0.7, hairC: 0x5a4430, beard: 0.35, hat: 'gorro', hatC: 0x24384a, dirt: 0.05 }, tienda: { sayo_rico: 1, capa: 2, botas: 2, botas_blandas: 1, capucha: 2, guantes: 1, antorcha: 5, ganzua: 4, flecha: 30, arco: 1, hidromiel: 2 }, oro: 320, rut: [[8, M(-8.2, 6.3, PI * 0.75), 'mirar'], [18.5, T(-3.6, 1.05, 0), 'beber'], [21.5, at('vimara', 1, 0.8, 0), 'mirar']] },
  { id: 'tegra', name: 'Tegra', title: 'herrera', fac: 'ciudad', key: 1, look: { pre: 'tegra', tunic: 0x5a4a3a, len: 0.4, pants: 0x3a342a, sleeves: 0x8a7c62, apron: 0x4a2e1c, apron2: 'cuero', bib: 1, hairC: 0x6a3a1c, dirt: 0.9 }, item: 'martillo', tienda: { daga: 1, hacha: 1, espada_vieja: 1, maza: 1, lanza: 1, escudo: 1, casco: 1, almofar: 1, gambeson: 1, cota: 1, guantes: 1, flecha: 40, piedra: 3 }, oro: 260, rut: [[7, at('herreria', -0.6, -0.1, PI), 'martillar'], [13, at('herreria', 1.4, 2.7, PI), 'trabajar'], [15, at('herreria', -0.6, -0.1, PI), 'martillar'], [20, at('herreria', 3, -1.6, 0), 'mirar']] },
  { id: 'ero', name: 'Fray Ero', title: 'escribano de Pinario', fac: 'iglesia', look: monk('flaco', { hairC: 0x3a2a1c }), tienda: { codice: 1, hidromiel: 2, vino: 2 }, oro: 60, rut: [[6, at('pinario', -1.3, -1.1, PI), 'trabajar'], [12, B(2, 2, PI / 2), 'rezar'], [13, at('pinario', -1.3, -1.1, PI), 'trabajar'], [21, at('pinario', 5, -1.4, 0), 'rezar']] },
  { id: 'ramiro', name: 'Fray Ramiro', title: 'enfermero de Antealtares', fac: 'iglesia', look: monk('maduro', { beard: 0.3, hairC: 0x6a5a48 }), tienda: { balsamo: 3, venda: 10, manzanilla: 5, salvia: 5, ortiga: 4, tonico: 1 }, oro: 90, rut: [[6, at('antealtares', 4.4, 1.8, PI / 2), 'trabajar'], [21, at('antealtares', 2, 1, 0), 'rezar']] },
  { id: 'monje1', name: 'Monje', fac: 'iglesia', look: monk('joven'), rut: [[6, B(-4, -2, PI / 2), 'rezar'], [9, [20, -34, 1], 'mirar'], [12, B(-4, 2, PI / 2), 'rezar'], [15, [30, -25.4, PI], 'barrer'], [20, at('pinario', -5, 1, 0), 'rezar']] },
  { id: 'monje2', name: 'Monje', fac: 'iglesia', look: monk('viejo', { beard: 0.6, hairC: 0x9a9084 }), rut: [[6, B(-2, 2.2, PI / 2), 'rezar'], [10, [-20, -16, 0.4], 'mirar'], [18, B(-2, 2.2, PI / 2), 'rezar'], [22, at('antealtares', -2, 1.4, 0), 'rezar']] },
  { id: 'xoana', name: 'Xoana', title: 'la meiga', fac: 'bosque', key: 1, look: { pre: 'xoana', tunic: 0x3f4438, sleeves: 0x5a5444, cloak: 0x2f2c26, cloakLen: 0.4, hairC: 0x9a948a, belt: 0x6a5a3a, dirt: 0.8 }, tienda: { belladona: 4, hiperico: 5, salvia: 4, ortiga: 6, manzanilla: 6, lechuza: 1, tonico: 1, veneno: 1 }, oro: 70, rut: [[8, at('meiga', 1.5, 0.4, PI / 2), 'trabajar'], [17, at('meiga', 0, 0.7, PI), 'cocinar'], [22, at('meiga', -1.2, 0.4, 0), 'mirar']] },
  { id: 'elvira', name: 'Elvira', title: 'labradora', fac: 'ciudad', key: 1, look: { pre: 'elvira', tunic: 0x5c6470, hairC: 0x6a4424, dirt: 0.9, belt: 0x4a3420 }, rut: [[0, at('granja', -2.6, 5.3, PI), 'miedo']] },
  { id: 'paio', name: 'Paio', title: 'juez de Sar', fac: 'ciudad', key: 1, look: { pre: 'viejo', tunic: 0x6a5638, cloak: 0x4a4434, cloakLen: 0.5, beard: 0.7, hairC: 0xa8a094, wraps: 0x8a7c60 }, item: 'baston', rut: [[7, at('aldea', -4, 8, 0.6), 'mirar'], [20.5, [118, 98, 0.2], 'mirar']] },
  { id: 'guilhem', name: 'Guilhem de Tolosa', title: 'peregrino franco', fac: 'ciudad', look: { pre: 'maduro', tunic: 0x6a5a44, cloak: 0x5a4c38, hat: 'gorro', hatC: 0x4a3a28, beard: 0.6, hairC: 0x7a6248 }, item: 'baston', rut: [[0, [121.5, -15.4, -2.4], 'herido']] },
  { id: 'xan', name: 'Xan', title: 'ratero', fac: 'ciudad', look: { pre: 'flaco', tunic: 0x4a4a38, hood: 0x3a382c, pants: 0x3a342a, beard: 0.1, dirt: 0.8 }, rut: [[0, at('molino', 1.2, 0.5, 0), 'mirar']] },
  { id: 'breogan', name: 'Breogán', title: 'maestro canteiro', fac: 'ciudad', key: 1, look: { pre: 'maduro', tunic: 0x4f5648, sleeves: 0x8e8672, apron: 0x564636, beard: 0.55, hairC: 0x4e443c, dirt: 0.7 }, item: 'martillo', rut: [[7, [-24, -14, 0.8], 'trabajar'], [19.5, T(-2.6, 2.1, -0.5), 'beber'], [22.5, [-24, -14, 0.8], 'mirar']] },
  ...[['joven', 0], ['maduro', 0], ['flaco', 0], ['rudo', 0], ['viejo', 0], ['moza', 1], ['aldonza', 1], ['vieja', 1], ['tegra', 1]].map(([pre, f], i) => {
    const day = [M(-9.4, 4.0, -0.8), M(5.2, -3.8, 2.4), [-6.2, 58, PI / 2], [30.6, 28, 0.6], M(-5.6, -3.4, -2.2), M(2, 2.4, PI), M(-2.4, 1.2, 1.7), [-6, 45, 1.5], [-20.4, 57.5, 0.4]][i], eve = [T(-3.6, 2.55, PI), T(3.7, 2.55, PI), [0, 20, 0], T(4.4, 0.95, 0), [-30, -3, 0], [-6, 53, 0], B(-6, -2, PI / 2), B(-6, 2, PI / 2), [6, 20, 1]][i], act = ['llevar', 'mirar', 'trabajar', 'barrer', 'cruzado', 'mirar', 'llevar', 'barrer', 'trabajar'][i];
    return { id: `v${i}`, name: f ? 'Vecina' : 'Vecino', fac: 'ciudad', look: folk(pre, i, f), rut: [[7 + i * 0.13, day, act], [18.6 + i * 0.1, eve, i < 2 || i === 3 ? 'beber' : i === 6 || i === 7 ? 'rezar' : 'mirar'], [22, [-9.5 + ((i * 7) % 5) * 3.2, 30 + i * 2.4, i], 'mirar']] };
  }),
  ...[['maduro', 0], ['moza', 1], ['joven', 0], ['vieja', 1]].map(([pre, f], i) => ({ id: `s${i}`, name: f ? 'Aldeana' : 'Aldeano', fac: 'ciudad', aldea: 1, look: folk(pre, i + 9, f), rut: [[6.5, [[137, 112, 1], [122, 113, 2], [131.5, 107, 3.1], [112, 111, 0.5]][i], ['trabajar', 'llevar', 'barrer', 'mirar'][i]], [20, [[128, 128, 0], [116, 103, 0], [124, 118, 0], [110, 130, 0]][i], 'mirar']] })),
];

/** Enemigos fijos. */
export const FOES = [
  { id: 'raider', name: 'Saqueador', fac: 'bandidos', look: bandit('rudo', 0), arma: 'hacha', skill: 2, hp: 62, rut: [[0, at('granja', 3.0, 5.2, -PI / 2), 'mirar']], botin: { hacha: 1, manzana: 2 }, oro: 9 },
  { id: 'caz0', name: 'Buscador de tesoros', fac: 'bandidos', look: bandit('flaco', 2), arma: 'daga', skill: 4, hp: 74, rut: [[0, at('castro', -3.5, 9.5, 0.4), 'mirar']], botin: { ganzua: 2, pan: 1 }, oro: 14 },
  { id: 'caz1', name: 'Buscador de tesoros', fac: 'bandidos', look: bandit('rudo', 1), arma: 'hacha', skill: 5, hp: 88, rut: [[0, at('castro', 4.5, 5.5, -1.1), 'guardia']], botin: { antorcha: 1, venda: 1 }, oro: 18 },
  ...[[-2.4, 1.4, 1.9, 'sentado'], [1.2, 2.6, -2.7, 'beber'], [-3, 6, 0.4, 'guardia'], [7, -1, -1.2, 'mirar']].map(([x, z, y, a], i) => ({ id: `ban${i}`, name: 'Bandido', fac: 'bandidos', look: bandit(['flaco', 'maduro', 'rudo', 'joven'][i], i), arma: ['daga', 'hacha', 'espada_vieja', 'maza'][i], skill: 3 + i, hp: 75, rut: [[0, at('bandidos', x, z, y), a]], botin: { pan: 1, ganzua: i % 2 ? 2 : 0, flecha: i * 4 }, oro: 6 + i * 5 })),
  { id: 'sancho', name: 'Sancho Cortacuellos', title: 'cabecilla', fac: 'bandidos', look: bandit('ordono', 1, { hood: null, mail: 'corta', gamb: 0x4a3a2c, beard: 0.6, cloak: 0x3a2f24 }), arma: 'espada_vieja', escudo: 1, skill: 8, hp: 130, rut: [[0, at('bandidos', 4.2, -4.2, 0.6), 'cruzado']], botin: { almofar: 1, venda: 2 }, oro: 60 },
  ...[[-5.8, 2.6, 2.6, 'sentado'], [5.8, 4.4, -2.6, 'cocinar'], [0.9, 8.4, 3.6, 'beber'], [-9.6, 10, 0.6, 'dormir'], [10, 8.4, 0.2, 'dormir']].map(([x, z, y, a], i) => ({ id: `mor${i}`, name: 'Guerrero cordobés', fac: 'moros', look: moro(['moro1', 'moro2', 'moro3'][i % 3], i), arma: i % 2 ? 'jineta' : 'lanza', adarga: i % 2, skill: 6, hp: 95, rut: [[0, at('moros', x, z, y), a]], botin: { flecha: 5, manzana: 1 }, oro: 14 })),
  ...[[[-10, 20], [-20, 6], [-19, -8]], [[10, -12], [20, 2], [16, 16]], [[-4, -4], [6, -5], [5, 9], [-7, 7]]].map((r, i) => ({ id: `mcen${i}`, name: 'Centinela cordobés', fac: 'moros', look: moro(['moro2', 'moro3', 'moro1'][i], i + 5), arma: 'lanza', skill: 7, hp: 100, ronda: r.map(([x, z]) => at('moros', x, z).slice(0, 2)), antorcha: i === 2, botin: { flecha: 6 }, oro: 16 })),
  { id: 'suhayl', name: 'Caíd Suhayl', title: 'caíd de la vanguardia', fac: 'moros', key: 1, look: { ...moro('caid', 1), mail: 'larga', cloak: 0x24523c, tunic: 0x24523c, trim: 0xb08c48, beard: 0.55 }, arma: 'jineta', adarga: 1, skill: 13, hp: 210, rut: [[7, at('moros', -2.6, -4.6, 0.4), 'cruzado'], [22.5, at('moros', 1.6, -8.4, 0), 'dormir']], botin: { jineta: 1 }, oro: 90 },
];
export const mkMoro = moro;
export const mkGuard = guard;

/**
 * Multitud viva de Compostela (~82 habitantes adicionales): mercaderes, gaiteiro, compradores,
 * peregrinos del Camino, monjes, parroquianos de la taberna, guardias y aldeanos de Sar.
 * Separada de NPCS para escalar limpiamente según la calidad gráfica sin alterar las pruebas de diálogo.
 */
const pilg = (pre, i, f) => ({
  ...folk(pre, i + 17, f),
  cloak: [0x5c4a36, 0x4b463a, 0x6a553c, 0x3e483c][i % 4],
  cloakLen: 0.42,
  hat: f ? 'velo' : (i % 2 ? 'gorro' : undefined),
  hood: !f && i % 2 === 0 ? 0x4e4232 : undefined,
  dirt: 0.55,
});

export const CROWD = [
  // ---- Gaiteiro y juglar de Compostela ----
  { id: 'c_gaiteiro', name: 'Mendiño', title: 'gaiteiro', fac: 'ciudad', barkCat: 'mercado', look: { pre: 'joven', tunic: 0x7a3428, sleeves: 0xc9bc9a, trim: 0xc29a42, cloak: 0x3f5438, cloakLen: 0.55, hat: 'gorro', hatC: 0x6a2c22, hairC: 0x3a2414, seed: 301 }, rut: [[7, M(2.2, 2.2, -0.7), 'tocar'], [19.5, T(-1.8, 1.2, 0.4), 'tocar'], [23, M(2.2, 2.2, -0.7), 'mirar']] },
  { id: 'c_jogral', name: 'Xograr', title: 'zanfonista', fac: 'ciudad', barkCat: 'peregrino', look: { pre: 'flaco', tunic: 0x3c5268, trim: 0xb89644, pants: 0x3a3228, hat: 'gorro', hatC: 0x2c3c4c, hairC: 0x4a301a, seed: 302 }, rut: [[7.5, [-26, -6, -1.2], 'tocar'], [19, T(2.0, 2.0, -0.8), 'beber'], [23, [-24, -12, 0.4], 'mirar']] },

  // ---- Mercaderes y pregoneros de los nuevos puestos del Mercado (10) ----
  ...[
    [M(-1.6, -10.9, 0.08), 'pregonar', 'Tendereiro', 'maduro', 0],
    [M(3.4, -10.7, -0.12), 'trabajar', 'Oleira', 'aldonza', 1],
    [M(-11.9, 0.2, PI * 0.5), 'pregonar', 'Peixeira', 'moza', 1],
    [M(11.7, -0.2, -PI * 0.5), 'trabajar', 'Curtidor', 'rudo', 0],
    [M(-3.2, 11.7, PI * 0.96), 'pregonar', 'Meleira', 'vieja', 1],
    [M(3.8, 11.9, -PI * 0.94), 'trabajar', 'Tejedor', 'flaco', 0],
    [M(-8.8, -5.6, PI * 0.28), 'pregonar', 'Herboleira', 'moza', 1],
    [M(9.2, 5.8, -PI * 0.74), 'pregonar', 'Concheiro', 'viejo', 0],
    [M(-4.2, -1.6, 0.9), 'llevar', 'Cargador', 'rudo', 0],
    [M(4.8, 1.2, -1.2), 'llevar', 'Mozo de carros', 'joven', 0],
  ].map(([pos, act, name, pre, f], i) => ({
    id: `cm${i}`, name, fac: 'ciudad', barkCat: 'mercado',
    look: folk(pre, 20 + i, f),
    rut: [[6.5 + (i % 4) * 0.2, pos, act], [19.5 + (i % 3) * 0.2, T(-3.2 + (i % 4) * 2.1, 1.2 + (i % 2) * 1.1, i % 2 ? PI : 0), i % 2 ? 'beber' : 'sentado'], [22.5, [pos[0] + (i % 3) * 1.5, pos[1] + 8, 0], 'mirar']],
  })),

  // ---- Compradores y paseantes del Mercado y rúas principales (24) ----
  ...[
    [M(-5.2, 3.8, -0.9), M(4.8, -4.2, 0.8), 'mirar', 'moza', 1],
    [M(5.0, -3.5, 2.2), M(-5.8, -2.5, -1.5), 'mirar', 'maduro', 0],
    [M(-5.8, -2.8, 1.2), M(6.2, 3.4, -2.0), 'cruzado', 'aldonza', 1],
    [M(5.8, 3.8, -2.3), M(-2.0, 6.5, 0.2), 'mirar', 'joven', 0],
    [M(-1.8, -7.2, 2.9), M(2.4, -7.0, -2.8), 'mirar', 'vieja', 1],
    [M(3.0, -7.2, -2.9), M(-7.2, 1.0, 1.5), 'llevar', 'flaco', 0],
    [M(-8.4, 0.4, -1.4), M(8.0, -0.5, 1.5), 'mirar', 'tegra', 1],
    [M(8.2, -0.8, 1.5), M(-3.0, 8.2, 0.1), 'mirar', 'rudo', 0],
    [M(-2.8, 8.0, 0.0), M(3.4, 8.2, -0.2), 'mirar', 'moza', 1],
    [M(3.2, 8.0, -0.1), M(-4.5, 2.2, 1.1), 'cruzado', 'viejo', 0],
    [M(-1.2, 3.4, 2.8), M(1.6, -2.8, -0.4), 'mirar', 'aldonza', 1],
    [M(2.6, -1.4, -1.9), M(-2.4, -2.0, 1.1), 'mirar', 'joven', 0],
    [[0, 48, 0.2], [2, 36, 3.1], 'mirar', 'maduro', 0],
    [[-4, 60, -0.3], [3, 52, 2.9], 'llevar', 'moza', 1],
    [[6, 66, 2.8], [-2, 42, 0.1], 'mirar', 'flaco', 0],
    [[-16, 26, 1.4], [-22, 12, 0.4], 'barrer', 'vieja', 1],
    [[18, 22, -1.2], [26, 14, -0.5], 'trabajar', 'rudo', 0],
    [[28, 6, -2.4], [14, 18, 0.8], 'mirar', 'joven', 0],
    [[-24, 16, 0.8], [-34, -2, 0.3], 'llevar', 'aldonza', 1],
    [[42, -2, -1.5], [22, 10, 1.2], 'mirar', 'maduro', 0],
    [[54, -8, -1.6], [36, 4, -2.2], 'llevar', 'flaco', 0],
    [[-12, -26, 0.5], [6, -34, -0.7], 'trabajar', 'viejo', 0],
    [[12, -32, 2.4], [24, -16, -1.8], 'barrer', 'tegra', 1],
    [[-38, -22, 0.9], [-28, -10, -0.6], 'mirar', 'moza', 1],
  ].map(([p1, p2, act, pre, f], i) => ({
    id: `cv${i}`, name: f ? 'Vecina' : 'Vecino', fac: 'ciudad', barkCat: 'mercado',
    look: folk(pre, 35 + i, f),
    ronda: i % 3 === 0 ? [[p1[0], p1[1]], [p2[0], p2[1]], [1 + ((i * 5) % 9) - 4, 26 + ((i * 7) % 9) - 4]] : undefined,
    rut: i % 3 !== 0 ? [[6.5, p1, act], [13.5, p2, 'mirar'], [19.5, i < 8 ? T(-2.6 + (i % 3) * 2.4, 2.2, PI) : p1, i < 8 ? 'beber' : 'mirar'], [22.5, p2, 'mirar']] : undefined,
  })),

  // ---- Peregrinos del Camino en la Basílica, la plaza y la Puerta del Camino (16) ----
  ...[
    [B(-6, -1.6, PI / 2), 'rezar', 'maduro', 0],
    [B(-4, 1.6, PI / 2), 'rezar', 'moza', 1],
    [B(-1.5, -2.0, PI / 2), 'rezar', 'viejo', 0],
    [B(1.5, 2.0, PI / 2), 'rezar', 'aldonza', 1],
    [B(4.2, -1.8, PI / 2), 'rezar', 'joven', 0],
    [B(6.0, 1.4, PI / 2), 'rezar', 'vieja', 1],
    [[-26, -10, 1.5], 'mirar', 'flaco', 0],
    [[-29, -4, 1.2], 'rezar', 'moza', 1],
    [[-34, -12, 0.8], 'mirar', 'rudo', 0],
    [[-37, -2, 0.5], 'sentado', 'viejo', 0],
    [[-38, -14, -0.4], 'sentado', 'aldonza', 1],
    [[68, -10, -1.5], 'mirar', 'joven', 0],
    [[82, -11, -1.5], 'mirar', 'maduro', 0],
    [[106, -13, -1.6], 'mirar', 'moza', 1],
    [[24, -18, -1.2], 'mirar', 'flaco', 0],
    [[-6, 12, 0.2], 'mirar', 'vieja', 1],
  ].map(([pos, act, pre, f], i) => ({
    id: `cp${i}`, name: f ? 'Peregrina' : 'Peregrino', fac: 'ciudad', barkCat: 'peregrino',
    look: pilg(pre, i, f), item: i % 2 === 0 ? 'baston' : undefined,
    ronda: i >= 11 ? [[pos[0], pos[1]], [40, -8], [-25, -8], [1, 24]] : undefined,
    rut: i < 11 ? [[6, pos, act], [14, i < 6 ? [-28 + (i % 3) * 3, -10 + (i % 2) * 5, 1.4] : B(-5 + (i % 4) * 2.5, i % 2 ? 1.8 : -1.8, PI / 2), i < 6 ? 'mirar' : 'rezar'], [20, at('antealtares', -2 + (i % 4) * 1.4, -2 + (i % 2) * 3, 0), 'sentado']] : undefined,
  })),

  // ---- Monjes de Antealtares, Pinario y la Basílica (8) ----
  ...[
    [B(7.8, -2.2, PI / 2), 'rezar', 'maduro'],
    [B(7.8, 2.2, PI / 2), 'rezar', 'flaco'],
    [at('antealtares', 1.5, -1.5, 0), 'trabajar', 'joven'],
    [at('antealtares', -2.5, 2.0, 1.5), 'barrer', 'viejo'],
    [at('pinario', -4.0, -1.0, PI), 'trabajar', 'maduro'],
    [at('pinario', 1.4, -1.0, PI), 'trabajar', 'joven'],
    [[18, -24, 0.2], 'rezar', 'viejo'],
    [[-14, -22, 1.8], 'mirar', 'flaco'],
  ].map(([pos, act, pre], i) => ({
    id: `cmo${i}`, name: 'Monje', fac: 'iglesia', barkCat: 'iglesia',
    look: monk(pre, { beard: i % 2 ? 0.45 : 0, hairC: HAIRS[i % 5], seed: 80 + i }),
    ronda: i >= 6 ? [[pos[0], pos[1]], [-24, -8], [26, -16], [4, -34]] : undefined,
    rut: i < 6 ? [[5.5, pos, act], [11.5, B(-3 + i * 1.6, i % 2 ? 2.1 : -2.1, PI / 2), 'rezar'], [14, pos, act], [21, at('pinario', -3 + i, 1.2, 0), 'rezar']] : undefined,
  })),

  // ---- Parroquianos y comensales de la Taberna de Aldonza (8) ----
  ...[
    [T(-3.6, 1.05, 0), T(-2.6, 2.55, PI), 'beber', 'rudo', 0],
    [T(3.2, 1.05, 0), T(3.2, 2.55, PI), 'beber', 'maduro', 0],
    [T(1.1, 1.35, PI), T(-0.2, 1.35, PI), 'sentado', 'joven', 0],
    [T(-4.2, 2.55, PI), T(-3.0, 1.05, 0), 'beber', 'flaco', 0],
    [T(4.2, 2.55, PI), T(2.8, 1.05, 0), 'beber', 'viejo', 0],
    [T(-0.6, -0.15, 0), T(1.2, -0.15, 0), 'sentado', 'moza', 1],
    [T(-4.2, 5.3, 0), M(-3.5, 4.2, 0.6), 'sentado', 'aldonza', 1],
    [T(4.8, 5.4, -0.5), M(4.5, 2.8, -0.9), 'cruzado', 'rudo', 0],
  ].map(([tPos, dayPos, act, pre, f], i) => ({
    id: `ct${i}`, name: f ? 'Parroquiana' : 'Parroquiano', fac: 'ciudad', barkCat: 'taberna',
    look: folk(pre, 65 + i, f),
    rut: [[8, i < 4 ? M(-6 + i * 3.5, 4 - (i % 2) * 6, i) : dayPos, 'mirar'], [15.5, tPos, act], [23.5, tPos, 'beber']],
  })),

  // ---- Guardias adicionales de Compostela: plazas, palacio, puertas y rondas (8) ----
  ...[
    { pos: [-17, -14, -PI / 2], act: 'guardia', pre: 'rudo', arma: 'lanza' },
    { pos: [-17, -6, -PI / 2], act: 'guardia', pre: 'maduro', arma: 'lanza' },
    { pos: at('palacio', -2.4, 6.2, 0), act: 'guardia', pre: 'joven', arma: 'lanza' },
    { pos: at('palacio', 2.4, 6.2, 0), act: 'guardia', pre: 'flaco', arma: 'lanza' },
    { pos: [6, 74, 0.2], act: 'guardia', pre: 'maduro', arma: 'lanza' },
    { pos: [-6, 74, -0.2], act: 'guardia', pre: 'rudo', arma: 'lanza' },
    { ronda: [[-2, 26], [20, 26], [38, 10], [16, -24], [-22, -24], [-38, 0], [-20, 24]], pre: 'joven', arma: 'espada_vieja' },
    { ronda: [[10, 74], [32, 56], [56, 20], [82, -10], [50, -28], [0, -38], [-34, -18], [-12, 52]], pre: 'rudo', arma: 'espada_vieja' },
  ].map((g, i) => ({
    id: `cg${i}`, name: g.ronda ? 'Guardia de ronda' : 'Guardia', fac: 'guardia', barkCat: 'guardia',
    look: guard(g.pre, { beard: i % 2 ? 0.4 : 0.15, seed: 95 + i }), arma: g.arma, skill: 5 + (i % 3), hp: 95,
    ronda: g.ronda,
    rut: g.ronda ? undefined : [[0, g.pos, g.act]],
  })),

  // ---- Aldeanos de Sar y caminantes de las afueras (6) ----
  ...[
    [[126, 118, 0.5], 'trabajar', 'maduro', 0],
    [[118, 120, -0.8], 'barrer', 'moza', 1],
    [[132, 115, 2.2], 'llevar', 'joven', 0],
    [[114, 106, 1.1], 'mirar', 'vieja', 1],
    [[-16, 152, 0.1], 'mirar', 'flaco', 0],
    [[138, -16, -1.5], 'mirar', 'aldonza', 1],
  ].map(([pos, act, pre, f], i) => ({
    id: `cs${i}`, name: i < 4 ? (f ? 'Aldeana' : 'Aldeano') : 'Caminante', fac: 'ciudad', aldea: i < 4 ? 1 : 0, barkCat: i < 4 ? 'aldea' : 'peregrino',
    look: i < 4 ? folk(pre, 110 + i, f) : pilg(pre, 10 + i, f),
    item: i >= 4 ? 'baston' : undefined,
    rut: [[6, pos, act], [20, [pos[0] + 3, pos[1] - 2, 0], 'mirar']],
  })),
];

/** Botín inicial de las arcas con nombre; el resto se genera. */
export const CHESTS = {
  arca_obispo: { codice: 2, copa: 1, _oro: 90 }, cepillo: { copa: 1, _oro: 140 }, arca_cuartel: { venda: 4, flecha: 20, espada_vieja: 1, balsamo: 1, _oro: 25 }, arca_vimara: { anillo: 1, sayo_rico: 1, _oro: 110 }, arca_gonzalo: { sello: 1, _oro: 80, hidromiel: 1 },
  arca_bandidos: { hierro_sar: 1, _oro: 55, ganzua: 3, balsamo: 1, guantes: 1 }, arca_caid: { anillo: 1, _oro: 120, balsamo: 2 }, arca_molino: { pan: 2, ganzua: 2, _oro: 6 },
  arca_castro: { molde_castro: 1, fibula: 1, _oro: 35, balsamo: 1 },
};
export const HERBS = [['manzanilla', 'dandelion_01', '_a_', 2.2], ['ortiga', 'nettle_plant', 'tall_a', 3.2], ['salvia', 'shrub_04', '', 1.3], ['belladona', 'nettle_plant', 'tall_b', 3], ['hiperico', 'dandelion_01', '_b_', 2.6]];
