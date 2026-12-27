// Historia: misiones, conversaciones, crónica y epílogo.
// Las líneas que empiezan por «>» las dice Nuño, por «#» son narración y por «@id » habla otro personaje presente.
import { at, ROT, mkMoro, mkGuard } from './data.js';
import { PLACES } from '../world/layout.js';

const P = (id) => PLACES[id];

/* ================= prólogo ================= */
export const PROLOGO = [
  'Verano del año 997. Desde Córdoba, el hayib Muhammad ibn Abi Amir —al que los cristianos llaman <b>Almanzor</b>— ha enviado su caballería hacia el norte. Ningún ejército del califa ha llegado nunca tan lejos.',
  'A su paso se le han unido condes cristianos que prefieren cobrar a resistir. Iria Flavia, sede de los obispos, ardió anteayer.',
  'Tú eres <b>Nuño</b>, hijo de Airas, el fundidor de campanas. Tu padre no quiso abandonar el taller. Lo último que viste de él fue su espalda, entre el humo, empujando la puerta para que no la siguieras.',
  'La mayor de sus campanas cuelga en Compostela, sobre el sepulcro del Apóstol. A pie, por la vieja calzada, hay media jornada.',
];

/* ================= misiones ================= */
/** obj: objetivo breve; txt: entrada del diario; mark: punto en el mapa o función que lo calcula. */
export const QUESTS = {
  cenizas: { n: 'Cenizas de Iria', main: 1, st: {
    10: { obj: 'Sigue la calzada hacia el norte, hasta Compostela', txt: 'Iria ya no existe. Me queda la calzada, un bastón y el nombre de la ciudad donde cuelga la campana de mi padre.', mark: [0, 92] },
    20: { obj: 'Alguien grita en la granja quemada', txt: 'Hay humo reciente y gritos junto a la calzada. Podría pasar de largo. Ya pasé de largo una vez, en Iria.', mark: P('granja') },
    30: { obj: 'Habla con la mujer de la granja', txt: 'El saqueador ya no molestará a nadie. La mujer sigue acurrucada contra el muro.', mark: P('granja') },
    40: { obj: 'Preséntate ante la guardia de la Puerta de la Mámoa', txt: 'Elvira dice que quienes quemaron su granja llevaban capas de la ciudad, no turbantes. Alguien de Compostela debería oírlo. La puerta sur es la de la Mámoa.', mark: [0, 90] },
    100: { txt: 'Estoy dentro de los muros. Lope me manda al obispo: quien trae noticias de Iria tiene audiencia.' },
  } },
  pastor: { n: 'El pastor y el rebaño', main: 1, st: {
    10: { obj: 'Habla con el obispo Pedro de Mezonzo', txt: 'El obispo recibe en su palacio, al noroeste de la basílica. A mediodía predica en el templo; de noche reza en sus aposentos.', npc: 'mezonzo' },
    20: { obj: 'Preséntate al capitán Ordoño en el patio de armas', txt: 'Mezonzo no pregunta si vendrán, sino cuándo. Me envía al capitán Ordoño: necesita ojos fuera de los muros y ninguno de los suyos conoce la ribera de Iria.', npc: 'ordono' },
    30: { obj: 'Entrena con Bermudo', txt: 'Ordoño no manda a nadie a morir sin saber al menos por dónde se coge la espada. Bermudo, el maestro de armas, tiene que darme el visto bueno.', npc: 'bermudo' },
    40: { obj: 'Vuelve con el capitán Ordoño', txt: 'Bermudo dice que peleo como un campanero: tarde, pero fuerte. Con eso basta.', npc: 'ordono' },
    100: { txt: 'Tengo una espada mellada, un casco prestado y un encargo que nadie más quiso.' },
  } },
  niebla: { n: 'Ojos en la niebla', main: 1, st: {
    10: { obj: 'Entra en el campamento cordobés y registra la tienda del caíd', txt: 'La vanguardia de Almanzor acampa al suroeste, pasada la Mámoa. Ordoño quiere saber qué esperan. De noche hay menos ojos; agachado y sin antorcha, menos todavía. Xoana, la meiga del bosque del oeste, quizá sepa cómo hacer dormir a un campamento.', mark: P('moros') },
    20: { obj: 'Lleva la carta al capitán Ordoño', txt: 'En la mesa del caíd había una carta con lacre verde. Alguien de Compostela ha vendido una poterna.', npc: 'ordono' },
    100: { txt: 'Ordoño ha leído la carta dos veces. La segunda, en voz baja.' },
  } },
  judas: { n: 'El Judas de Compostela', main: 1, st: {
    10: { obj: 'Busca pistas sobre el autor de la carta', txt: 'Tengo tres hilos: el lacre verde, que alguien habrá vendido; la letra de escribano, que alguien reconocerá en el scriptorium de Pinario; y las lenguas sueltas de la taberna. Cuando tenga dos pruebas podré acusar ante el obispo.', mark: P('mercado') },
    20: { obj: 'Acusa al traidor ante el obispo, o enfréntate a él', txt: 'Las pruebas apuntan en una dirección. Puedo llevarlas al obispo o hablar antes con quien creo culpable.', npc: 'mezonzo' },
    100: { txt: 'El asunto de la carta está cerrado. Para bien o para mal, lo sabremos cuando ardan las tres hogueras.' },
  } },
  exodo: { n: 'El éxodo', main: 1, st: {
    10: { obj: 'Prepara la evacuación', txt: 'El obispo sacará a la gente hacia las montañas, y con ella las reliquias. Faltan tres cosas: bálsamos para fray Ramiro, el hierro que los bandidos le robaron a Tegra, y que Paio, el juez de Sar, acepte abandonar la aldea.', mark: () => null },
    20: { obj: 'Dile al obispo que todo está listo', txt: 'Bálsamos, hierro y carros. No queda nada por hacer salvo irse.', npc: 'mezonzo' },
    100: { txt: 'Los vi marchar por la Puerta del Camino: carros, vacas, niños dormidos y un obispo a pie. Compostela nunca había hecho tan poco ruido.' },
  } },
  campanas: { n: 'La noche de las campanas', main: 1, st: {
    10: { obj: 'Habla con Ordoño cuando estés preparado', txt: 'Quedamos veinte. El plan no es vencer: es que miren hacia aquí mientras los demás se alejan. Cuando hable con Ordoño ya no habrá vuelta atrás.', npc: 'ordono' },
    20: { obj: 'Toca la campana de tu padre en la basílica', txt: 'Tres hogueras en la Mámoa. Hay que tocar a rebato: la soga cuelga a los pies de la nave, junto a la entrada.', mark: P('basilica') },
    30: { obj: 'Defiende la Puerta de la Mámoa', txt: 'El ariete golpea la puerta sur. Aguantar. Cada golpe es una legua más para los carros.', mark: [0, 76] },
    40: { obj: 'Retírate a la basílica', txt: 'La puerta ha caído. Ordoño ha dado la orden: al templo, y que Santiago nos ampare.', mark: P('basilica') },
    50: { obj: 'Habla con Martiño junto al sepulcro', txt: 'Ocho días han estado derribando la ciudad piedra a piedra. Aquí dentro solo quedamos el viejo Martiño y yo. Hoy viene él.', npc: 'martino' },
    100: { txt: 'Se acabó.' },
  } },
  dados: { n: 'Seis huesos', st: { 10: { obj: 'Gana a Breixo a los dados', txt: 'Breixo juega en la taberna de Aldonza. Dice que nunca hace trampas; que los dados, a veces, sí.', npc: 'breixo' }, 100: { txt: 'Le he ganado tres veces a Breixo. A cambio de no contarlo, me ha contado él otras cosas.' } } },
  moura: { n: 'El oro de la moura', st: { 10: { obj: 'Deja hidromiel en A Mámoa, de noche', txt: 'Xoana dice que bajo el dolmen de A Mámoa vive una moura que peina sus cabellos con un peine de oro. A quien le lleva algo dulce después de medianoche le paga; a quien le lleva hierro le cobra.', mark: P('mamoa') }, 100: { txt: 'No sé qué vi en A Mámoa. Pesa media libra y es de oro.' } } },
  concha: { n: 'La concha del franco', st: { 10: { obj: 'Encuentra a Xan en el molino de Sar', txt: 'A Guilhem, un peregrino de Tolosa, le han robado una concha de plata con una reliquia. Un ratero llamado Xan duerme en el molino.', mark: P('molino') }, 20: { obj: 'Devuelve la concha a Guilhem', txt: 'Tengo la concha. Guilhem espera junto a la Puerta del Camino.', npc: 'guilhem' }, 100: { txt: 'Guilhem ha recuperado su concha. Dice que ahora ya puede morir en Compostela; le he pedido que no tenga prisa.' } } },
  arqueria: { n: 'Ojo y tejo', st: { 10: { obj: 'Supera la marca de Bermudo en las dianas (12 puntos)', txt: 'Bermudo apuesta a que no hago doce puntos con cinco flechas. Las dianas están en el patio de armas.', mark: P('cuartel') }, 100: { txt: 'Bermudo pagó. Contó las monedas tres veces, pero pagó.' } } },
  castro: { n: 'El bronce del Castro Lupario', st: {
    10: { obj: 'Explora el Castro de Lupario al noroeste y busca el molde castrexo', txt: 'Tegra dice que en el viejo Castro de Lupario, entre los muros redondos de la Reina Lupa, los antiguos fundían puñales de antenas con una aleación que ya nadie recuerda. Si le llevo un molde entero, me forjará una hoja digna de un jefe galaico.', mark: P('castro') },
    20: { obj: 'Lleva el molde castrexo a Tegra en la herrería', txt: 'Entre las cabañas redondas del Castro de Lupario encontré una bivalva de piedra para fundir puñales de antenas. Tegra se va a quedar sin habla.', npc: 'tegra' },
    100: { txt: 'Tegra ha fundido la empuñadura de antenas con bronce viejo y hierro de Sar. Dice que pesa como un juramento.' },
  } },
  serpe: { n: 'La piedra del rayo', st: {
    10: { obj: 'Examina la Pena da Serpe al noreste, pasado el río Sar', txt: 'Xoana cuenta que sobre el peñasco de la Pena da Serpe, donde los antiguos labraron laberintos y serpientes en el granito, duerme una «pedra de raio». Quiere que la recoja y la purifique antes de que llegue la caballería de Córdoba.', mark: P('petroglifos') },
    20: { obj: 'Lava la pedra de raio en la fuente del Ara de Berobreo, al suroeste', txt: 'Tengo la pedra de raio: fría, oscura y pulida por manos de hace mil años. Xoana dijo que debo sumergirla en la fuente del Ara de Berobreo, cruzando el río Sarela hacia el suroeste.', mark: P('santuario') },
    100: { txt: 'El agua del crómlech de Berobreo parecía de hielo y aceite. Al sacar la piedra, hallé un trisquel de bronce en el lecho del manantial.' },
  } },
  berobreo: { n: 'Las tres piedras de Gallaecia', st: {
    10: { obj: 'Toma calcos de A Mámoa, el Castro de Lupario y el Ara de Berobreo', txt: 'El maestro canteiro Breogán quiere preservar en pergamino las marcas más antiguas del valle antes de que Almanzor arrase Compostela: la losa de A Mámoa, la estela del Castro de Lupario y el Ara de Berobreo.', mark: P('castro') },
    20: { obj: 'Entrega los tres calcos a Breogán en la plaza de la basílica', txt: 'Llevo en el zurrón los tres calcos de la Gallaecia vieja: túmulo, castro y ara. Breogán me espera cincel en mano junto a la basílica.', npc: 'breogan' },
    100: { txt: 'Breogán ha cosido los tres calcos al final de su cuaderno de marcas de cantero. Dice que si cae Compostela, las piedras volverán a contar quiénes fuimos.' },
  } },
};

/* ================= crónica ================= */
export const CODEX = [
  ['La campaña de 997', 'La caballería cordobesa salió el 3 de julio de 997; la infantería viajó por mar hasta Oporto y se le unió en el Duero. En el camino se sumaron condes cristianos vasallos o aliados de Almanzor. Tras destruir Iria Flavia, el ejército llegó a Compostela el <b>10 de agosto</b>, la encontró abandonada y permaneció allí alrededor de una semana.'],
  ['Almanzor', 'Muhammad ibn Abi Amir era hayib —primer ministro— del califa Hisham II y gobernaba en su nombre. Adoptó el título de <i>al-Mansur</i>, «el Victorioso», y dirigió decenas de campañas contra los reinos del norte. La de Santiago fue la más célebre.'],
  ['Pedro de Mezonzo', 'Monje de Sobrado, abad de Antealtares y obispo de Iria-Compostela durante la campaña. Organizó la evacuación de la ciudad y de las reliquias, y después dirigió la reconstrucción. La tradición le atribuye la <i>Salve Regina</i>, aunque los historiadores lo discuten.'],
  ['El sepulcro respetado', 'Almanzor hizo derribar la basílica, los monasterios y las murallas, pero mandó poner guardia al sepulcro para que nadie lo tocase. La historia del viejo monje que rezaba solo junto a la tumba y a quien ordenó dejar en paz es una <b>tradición</b> posterior muy repetida; aquí se llama Martiño.'],
  ['Las campanas', 'Las campanas y las puertas del templo fueron llevadas a Córdoba a hombros de cautivos cristianos —las crónicas hablan de cuatro mil—, y con las campanas se hicieron lámparas para la mezquita mayor. Cuenta la tradición que en 1236, al tomar Córdoba, Fernando III las hizo volver a Compostela a hombros de cautivos musulmanes.'],
  ['La muralla de Sisnando', 'El obispo Sisnando II rodeó el lugar de muros, torres y fosos a mediados del siglo X por miedo a los normandos. Fue la primera muralla de Compostela. Los nombres de las puertas del juego —de la Mámoa, del Camino— están tomados de la muralla del siglo XI, mejor documentada.'],
  ['¿Hubo asedio?', 'Las crónicas dicen que la ciudad estaba <b>vacía</b>. La defensa de la puerta que se juega aquí es ficción: una noche inventada para dar tiempo a una evacuación que sí ocurrió. Nuño, Ordoño, Gonzalo, Tegra, Xoana y casi todos los demás son personajes imaginados.'],
  ['El camino', 'A finales del siglo X ya llegaban peregrinos de más allá de los Pirineos: Gotescalco, obispo de Le Puy, viajó en 950. Guilhem de Tolosa es ficticio, pero no habría estado solo.'],
  ['Mámoas y mouras', 'Las <i>mámoas</i> son túmulos funerarios de hace más de cinco mil años. El folclore gallego los pobló de <i>mouras</i>: mujeres encantadas que guardan oro y peinan sus cabellos con peines de oro. No tienen nada que ver con los musulmanes de al-Ándalus.'],
  ['Castros galaicos y la Reina Lupa', 'Entre los ríos Sar y Sarela abundan los <b>castros</b> de la Edad del Hierro —como el cercano Castro Lupario, vinculado por la leyenda a la pagana <i>Raíña Lupa</i>—. Sus viviendas circulares de granito en seco, sus fíbulas anulares y sus puñales de antenas sobrevivieron en la memoria popular siglos después de Roma.'],
  ['Petroglifos y la Serpe', 'En los afloramientos graníticos de Galicia sobreviven grabados de la Edad del Bronce: combinaciones circulares, laberintos y serpientes como la célebre <i>Pedra da Serpe</i>. En el siglo X los campesinos aún los miraban con mezcla de temor y respeto, buscando junto a ellos las llamadas <i>pedras de raio</i>.'],
  ['Berobreo y los dioses viejos', 'Antes del cristianismo, los galaicos alzaron centenares de aras votivas a divinidades locales como <b>Berobreo</b> —señor de los umbrales y del Más Allá, venerado en santuarios de monte y agua—. Muchas ermitas y fuentes santas de Galicia nacieron sobre aquellos antiguos recintos celtas.'],
  ['Códices mozárabes y Calixtino', 'En los escritorios monásticos del siglo X —como San Martín Pinario— se copiaban manuscritos en <b>letra visigótica</b> iluminados al estilo mozárabe de los <i>Beatos</i>: arcos de herradura, tintas de bermellón, lapislázuli y pan de oro, precursoras de la gran tradición que culminaría en el <i>Codex Calixtinus</i> de Compostela.'],
];

/* ================= helpers de conversación ================= */
const bye = (t = 'Queda con Dios.') => ({ t, end: 1 });
const say = (l, o) => ({ l: [l].flat(), o });

/* ================= conversaciones ================= */
export function talk(g, id) { const f = TALK[id] ?? (g.npc(id)?.fac === 'guardia' ? TALK._guardia : g.npc(id)?.fac === 'iglesia' ? TALK._monje : g.npc(id)?.def.aldea ? TALK._aldea : TALK._vecino); const back = () => f(g, back); return f(g, back); }

const TALK = {
  /* ---------- Elvira ---------- */
  elvira(g, back) {
    const F = g.flags; if (F.elvira === 'ciudad' || F.elvira === 'fuera') return say(F.exodo ? ['Mi abuela decía que a la tierra se la quiere más de lejos. Ya veremos.'] : ['Aquí dentro no huele a humo. No sabes lo que es eso.', 'Sabela me deja dormir en su horno. Es la cama más caliente que he tenido.'], [bye('Me alegro de verte entera.')]);
    if (g.stage('cenizas') < 30) return say('¡Vete! ¡Vete, que vuelve!', [bye('…')]);
    return say(['¿Se ha ido? Dime que se ha ido.', '>Ya no vuelve. ¿Hay más?', 'Eran seis. Vinieron de noche y se llevaron la vaca, el grano y a mi hermano. Este se quedó atrás buscando plata. ¡Plata, aquí!'], [
      { t: '¿Eran del ejército de Almanzor?', to: () => say(['Eso creí. Pero hablaban como tú y como yo.', 'Y las capas… las capas eran de la ciudad. Buen paño, de Compostela, con los bajos bordados en verde. ¿Desde cuándo un moro compra el paño en nuestro mercado?'], [
        { t: 'Los guardias deben saberlo. Ven conmigo a la ciudad.', f: () => { F.elvira = 'ciudad'; F.elviraSalvada = 1; F.pistaCapas = 1; g.rep('ciudad', 6); g.stage('cenizas', 40); g.elviraCiudad(); }, to: () => say(['¿Con qué? No me queda ni el delantal.', '>Te quedan los pies. Es por la calzada, siempre al norte.', 'Tú primero, entonces. Yo recojo lo que no arde y te sigo. Toma, esto lo tenía mi hermano escondido en el pajar.', '#Elvira te entrega <b>un bálsamo</b> y <b>seis monedas</b>.'], [{ t: 'Nos vemos dentro.', end: 1, f: () => { g.player.give('balsamo'); g.player.oro += 6; } }]) },
        { t: 'Escóndete en el bosque hasta que esto acabe.', f: () => { F.elvira = 'fuera'; F.pistaCapas = 1; g.stage('cenizas', 40); }, to: () => say(['El bosque. Sí. Los lobos, por lo menos, no queman.'], [bye('Suerte.')]) },
      ]) },
      { t: 'Perdona. Tengo prisa.', f: () => { F.elvira = 'fuera'; g.stage('cenizas', 40); }, end: 1 },
    ]);
  },

  /* ---------- Lope ---------- */
  lope(g, back) {
    const F = g.flags, s = g.stage('cenizas'); if (F.dentro) return say(F.exodo ? 'Mi mujer va en el tercer carro. Yo me quedo. Alguien tiene que cerrar.' : g.pick(['Si sales de noche, lleva luz. Si no quieres que te vean, no la lleves.', 'Desde la torre se ven sus hogueras. Las cuento para dormirme.', 'Dicen que Almanzor lleva un cofre con el polvo de todas sus batallas, para que lo entierren con él. Que venga aquí, que polvo no le va a faltar.']), [bye('Buena guardia.')]);
    const enter = () => { F.dentro = 1; g.stage('cenizas', 100); g.stage('pastor', 10); g.gate(true); }, ok = (l) => () => say(l, [{ t: 'Gracias.', end: 1, f: enter }]);
    return say(['¡Alto ahí! La puerta está cerrada para mendigos, desertores y vendedores de reliquias. ¿Tú cuál de los tres eres?'], [
      { t: 'Vengo de Iria. Lo que queda de Iria.', to: () => say(['…', '¿La has visto arder?', '>Mi padre se quedó dentro. Airas, el fundidor.', 'Airas. El de la campana grande. La subimos entre dieciséis, y él abajo, gritándonos que no la rayásemos.', 'Pasa. Busca al obispo Pedro en su palacio, detrás de la basílica, y cuéntaselo todo. Quien trae noticias de Iria no paga portazgo.'], [{ t: 'Gracias.', end: 1, f: enter }]) },
      { t: 'Unos salteadores con capas de la ciudad queman granjas. ¿Te interesa?', if: () => F.pistaCapas, to: ok(['¿Capas de la ciudad? Baja la voz.', 'Eso no me lo cuentes a mí: cuéntaselo al obispo. En su palacio, detrás de la basílica. Y si te preguntan quién te ha dejado pasar, he sido yo, que para una vez que hago algo bien…']) },
      { t: 'Soy maestre campanero. Vengo a revisar la campana mayor.', k: ['oratoria', 4], to: ok(['¿Con un bastón y esa cara? Bueno. También el Apóstol llegó sin cabeza y aquí está.', 'Pasa, maestre. Y ve a ver al obispo: hoy tiene ganas de oír cualquier cosa que no sean malas noticias. No se las des todas de golpe.']), no: () => say('Y yo soy el califa de Córdoba. Prueba con la verdad, que es más barata.', [{ t: 'Está bien…', to: back }]) },
      { t: 'Cinco monedas por no hacer preguntas.', cost: 5, to: ok(['Las preguntas me cansan. Pasa.', 'Pero el obispo sí que pregunta. Si vienes del sur, ve a verle a su palacio antes de que te busque él.']) },
    ]);
  },

  /* ---------- Mezonzo ---------- */
  mezonzo(g, back) {
    const F = g.flags, o = []; if (g.stage('pastor') === 10) return say(['Lope me ha mandado recado. Vienes de Iria.', '>De lo que fue Iria, señor obispo.', 'Fue mi sede. Allí me ungieron. Siéntate, si quieres; yo ya no sé estar sentado.'], [
      { t: 'Quemaron el puerto primero. Luego la iglesia. Ordenadamente.', to: () => mez2(g) }, { t: 'Mi padre fundió vuestra campana mayor. Se quedó allí.', to: () => { F.airasDicho = 1; return say(['Airas. Le pagué tarde y mal, y me mandó con la campana una nota: «Cuando suene, acordaos de lo que me debéis».', 'Suena todos los días.'], [{ t: '…', to: () => mez2(g) }]); } },
    ]);
    if (g.stage('judas') >= 10 && g.stage('judas') < 100) o.push({ t: 'Sé quién escribió la carta.', if: () => g.clues() >= 2, to: () => accuse(g) }, { t: 'Aún busco al traidor.', if: () => g.clues() < 2, to: () => say(['No me traigas un nombre: tráeme dos razones. Con una sola ya he condenado a gente, y todavía me despierto.'], [{ t: 'Volveré.', to: back }]) });
    if (g.stage('exodo') === 20) return say(['¿Todo?', '>Bálsamos, hierro y la gente de Sar, con sus carros.', 'Entonces esta noche. He cogido al Apóstol lo que se puede coger de un apóstol; el resto se queda bajo la losa, y que Dios lo guarde mejor que nosotros.', 'Ven con nosotros, Nuño. Nadie te lo reprocharía.'], [
      { t: 'Alguien tiene que tocar la campana.', to: () => depart(g) }, { t: 'Me quedo con Ordoño. Os daremos una noche.', to: () => depart(g) },
    ]);
    if (g.stage('exodo') === 10) return say('La gente no se mueve por miedo; se mueve por carros. Ramiro, Tegra y Paio te dirán lo que falta.', [{ t: '¿Y las reliquias?', to: () => say(['Las reliquias son para que la gente me siga. No se lo digas a nadie, y menos a ellas.'], [{ t: 'Entendido.', to: back }]) }, bye()]);
    o.push({ t: '¿Qué puede querer Almanzor de este sitio?', to: () => say(['Nada. Por eso viene.', 'Aquí no hay minas, ni puerto que valga, ni trono. Solo hay un sepulcro al que la gente llega andando desde el fin del mundo. Quiere demostrar que puede poner la mano encima.', 'O que puede no ponerla. Con los poderosos nunca se sabe qué es peor.'], [{ t: 'Entiendo.', to: back }]) }, { t: '¿Y el rey?', to: () => say(['El rey Bermudo está enfermo, lejos y ocupado en no serlo menos. He escrito tres cartas. Me ha contestado con una bendición.'], [{ t: 'Vaya.', to: back }]) }, bye('Vuestra bendición, señor.'));
    return say(g.pick(['La paz, hijo. O lo que quede.', '¿Has comido? Los campaneros nunca comen.', 'Dime.']), o);
  },

  /* ---------- Ordoño ---------- */
  ordono(g, back) {
    const F = g.flags, p = g.player; if (g.stage('pastor') === 20) return say(['Así que tú eres los ojos que me manda el obispo. ¿Sabes pelear?', '>Sé fundir bronce.', 'Bien. Cuando nos falten campanas te avisaré. Mira a ese de ahí, el calvo: Bermudo. Ha enseñado a la mitad de la guardia y ha enterrado a la otra mitad. Si aguantas con él, hablamos.'], [{ t: 'Voy.', end: 1, f: () => g.stage('pastor', 30) }]);
    if (g.stage('pastor') === 40) return say(['Bermudo dice que no te mueres a la primera. Viniendo de él es un poema.', 'Toma. La espada está mellada y el casco es de un muerto, pero era un muerto con buena cabeza.', '#Recibes una <b>espada mellada</b> y un <b>yelmo con nasal</b>.', 'Escucha. La vanguardia lleva dos días parada al suroeste, pasado el túmulo. Podrían haber llegado ya, y no llegan. Esperan algo. Quiero saber qué.', 'El caíd se llama Suhayl. Tiene la tienda grande, la del banderín verde. No te pido que lo mates; te pido que leas lo que haya encima de la mesa.'], [
      { t: '¿Algún consejo?', to: () => say(['Ve de noche. Agáchate. Apaga la antorcha. Si uno está de espaldas y solo, mejor dormido que muerto: los muertos se echan de menos.', 'Y en el bosque del oeste vive una mujer, Xoana. El obispo dice que es bruja. Yo digo que a mi hijo le quitó la fiebre. Pregúntale.'], [{ t: 'Me pongo en camino.', end: 1, f: () => ordStart(g) }]) }, { t: 'Leer, y volver.', end: 1, f: () => ordStart(g) },
    ]);
    if (g.stage('niebla') === 20 && p.has('carta')) return say(['Traes cara de haber visto algo.', '#Le entregas la carta. La lee despacio; luego otra vez.', '«La poterna de la Mámoa quedará sin tranca la noche que ardan tres hogueras.» Hijo de…', 'Mis hombres cierran esa poterna. Y solo hay cuatro personas en esta ciudad que puedan pedirles la llave sin que pregunten.', '>¿Quiénes?', 'El obispo. Vímara, que nos paga el vino. Fray Ero, el escribano. Y Gonzalo, el mayordomo. El obispo no ha sido; si ha sido él, apaga y vámonos.', 'A mí me conocen. A ti no. Pregunta como preguntan los forasteros: a todo el mundo y por tonterías.'], [
      { t: 'Empezaré por el lacre. Es verde.', end: 1, f: () => judasStart(g) }, { t: 'Unas capas de la ciudad con el bajo verde quemaron la granja de Elvira.', if: () => F.pistaCapas, to: () => say(['¿Bajo verde? Eso es librea. Aquí nadie viste a sus criados… salvo la casa del obispo. Y a los criados del obispo los viste su mayordomo.', 'Ándate con ojo. No es una prueba, pero ya huele.'], [{ t: 'Buscaré la prueba.', end: 1, f: () => { F.pistaLibrea = 1; judasStart(g); } }]) },
    ]);
    if (g.stage('campanas') === 10) return say(['Míralas. Una. Dos. La tercera la encenderán cuando se acaben de reír.', F.traidor === 'gonzalo' ? 'La poterna está atrancada y tapiada. Van a tener que entrar por donde entra la gente honrada.' : 'Sigo sin fiarme de esa poterna. Si algo sale mal, saldrá mal por ahí.', 'Somos veinte. No vamos a ganar. Vamos a tardar. ¿Entiendes la diferencia?'], [
      { t: 'La entiendo. Empecemos.', to: () => say(['Entonces ve a la basílica y toca la de tu padre. A rebato. Que la oigan en Córdoba.', F.airasEspada ? 'Y llévala bien alta.' : 'Espera. Tu padre dejó esto en prenda cuando no le pagamos la campana. Siempre dijo que vendría a buscarlo.', ...(F.airasEspada ? [] : ['#Recibes la <b>espada de Airas</b>. La guarda es de bronce de campana.'])], [{ t: 'Os veo en la puerta.', end: 1, f: () => { if (!F.airasEspada) { F.airasEspada = 1; p.give('espada_airas'); } g.stage('campanas', 20); g.siegeNight(); } }]) },
      bye('Todavía no.'),
    ]);
    const o = [{ t: '¿Cuántos hombres tienes?', to: () => say(['Veintidós. Veintiuno, si no cuentas a Lope.', 'La muralla la levantó Sisnando contra los normandos. Es buena. Las murallas siempre son buenas; lo que falla es lo que se pone encima.'], [{ t: 'Ya veo.', to: back }]) }];
    if (g.stage('judas') >= 10 && g.stage('judas') < 100) o.unshift({ t: 'Recuérdame quién puede ser el traidor.', to: () => say('Vímara, el de los paños: mercado de día, taberna de noche. Fray Ero, en Pinario. Gonzalo, el mayordomo, en el palacio. Busca lacre, letra y lengua.', [{ t: 'Lacre, letra y lengua.', to: back }]) });
    if (g.stage('niebla') === 10) o.unshift({ t: 'Repíteme dónde está el campamento.', to: () => say('Sal por la Mámoa, calzada abajo. Pasado el túmulo, al oeste. Los olerás: guisan mejor que nosotros.', [{ t: 'De acuerdo.', to: back }]) });
    o.push(bye('A tus órdenes, capitán.')); return say(g.pick(['Habla.', 'Rápido, campanero.', '¿Novedades?']), o);
  },

  /* ---------- Bermudo ---------- */
  bermudo(g, back) {
    const F = g.flags, o = [], spar = { t: g.stage('pastor') === 30 ? 'Me envía Ordoño. Enséñame.' : 'Vamos a practicar.', end: 1, f: () => g.spar() };
    if (g.stage('pastor') === 30) return say(['Coge aire. Escucha una vez, que no repito.', 'La espada va por donde va tu mirada: mueve el ratón y verás la guardia cambiar. <b>Clic izquierdo</b> golpea. <b>Clic derecho</b> para.', 'Si paras justo cuando te llega el golpe, me desequilibras. Entonces pega. Eso es todo el oficio; lo demás es barba.'], [spar, bye('Dame un momento.')]);
    o.push(spar, { t: '¿Qué tal con el arco?', if: () => !g.stage('arqueria'), to: () => say(['¿Tú? Te apuesto treinta monedas a que no haces doce puntos con cinco flechas. Ahí tienes las dianas. Te dejo un arco; si lo rompes, lo tocas a misa.', '#Recibes un <b>arco de tejo</b> y <b>veinte flechas</b>.'], [{ t: 'Trato hecho.', end: 1, f: () => { g.player.give('arco'); g.player.give('flecha', 20); g.player.equip.arco ??= 'arco'; g.stage('arqueria', 10); } }]) }, bye());
    return say(g.pick(['Los pies, campanero. Los pies.', '¿Otra vez? Me gusta. Doler, duele igual.', 'El que mira la hoja, muere por la hoja. Mira el hombro.']), o);
  },

  /* ---------- Gonzalo ---------- */
  gonzalo(g, back) {
    const F = g.flags, s = g.stage('judas'), o = []; if (F.traidor === 'chantaje') return say('Ya cobraste. No nos conocemos.', [bye('Eso creo yo también.')]);
    if (s >= 10 && s < 100) o.push({ t: 'Lacre verde. Qué color tan poco corriente.', to: () => say(['Es el de la casa del obispo. Verde, por la esperanza. ¿Coleccionas lacres, campanero?', '#Se frota el pulgar. Tiene la yema manchada.'], [{ t: 'Colecciono curiosidades.', to: back }]) }, { t: 'Tengo la carta, Gonzalo. Y tengo pruebas.', if: () => g.clues() >= 2, to: () => gonz2(g) });
    o.push({ t: '¿En qué consiste tu oficio?', to: () => say(['En que el obispo no sepa cuánto cuesta ser obispo.', 'Pan, cera, vino, techos. Llevo once años sumando. ¿Sabes qué suma una ciudad, cuando arde? Cero. Es la cuenta más fácil del mundo.'], [{ t: 'Una cuenta triste.', to: back }]) }, bye()); return say(g.pick(['Sé breve. Tengo que contar el grano que no tenemos.', 'El obispo está ocupado. Yo también, pero a mí se me nota menos.']), o);
  },

  /* ---------- Vímara ---------- */
  vimara(g, back) {
    const F = g.flags, s = g.stage('judas'), o = [{ t: 'Enséñame el género.', trade: 1 }];
    if (F.traidor === 'vimara') return say('…', [bye()]);
    if (s >= 10 && s < 100 && !F.pistaLacre) o.push({ t: '¿Vendes lacre verde?', to: () => say(['¿Lacre? Vendo paño, cintas, agujas, esperanza… El verde lo traigo de Tolosa, sí. Pero mis clientes son mis clientes.'], [
      { t: 'Un hombre discreto. Lástima que el capitán busque precisamente a uno.', k: ['oratoria', 5], to: () => vimLacre(g, back), no: () => say('¿Me amenazas en mi propio puesto? Anda, compra algo o deja sitio.', [{ t: '…', to: back }]) }, { t: 'Quince monedas por un nombre.', cost: 15, to: () => vimLacre(g, back) }, { t: 'Déjalo.', to: back },
    ]) });
    if (s >= 10 && s < 100) o.push({ t: '¿Dónde estabas la noche que quemaron las granjas?', to: () => say(['En la taberna, perdiendo contra Breixo. Pregunta a quien quieras: canté.', 'Soy mercader. Si cae Compostela, ¿a quién le vendo? A Almanzor ya le hacen la ropa.'], [{ t: 'Tiene sentido.', to: back }]) });
    o.push(bye('Buen negocio.')); return say(g.pick(['Paño de Flandes, casi. ¿Qué se te ofrece?', 'Con esa túnica nadie va a creerte nada, amigo. Yo podría ayudarte.']), o);
  },

  /* ---------- fray Ero ---------- */
  ero(g, back) {
    const F = g.flags, s = g.stage('judas'), o = []; if (s >= 10 && s < 100 && !F.pistaLetra) o.push({ t: 'Padre, ¿reconocéis esta letra?', to: () => say(['Déjame ver. Hum. Pluma de ganso, mal cortada. Visigótica redonda, con prisa…', 'Esta erre. ¿Ves cómo remata, en gancho? Eso no se enseña en Pinario. Lo he visto antes, en papeles de cuentas, pero juraría en falso si te diera un nombre sin compararlo.', 'Los pergaminos de esa mesa son recibos del palacio. Busca tú. Yo voy a mirar por la ventana un rato largo.'], [{ t: 'Gracias, padre.', end: 1, f: () => { F.eroPermiso = 1; g.ui.note('Compara la letra en los pergaminos del scriptorium.'); } }]) });
    o.push({ t: '¿Qué copiáis?', to: () => say(['Las etimologías de Isidoro. Voy por la letra ele. A este paso, Almanzor llega antes que yo a <i>mors</i>.'], [{ t: 'Ánimo con la eme.', to: back }]) }, { t: '¿Qué vendéis?', trade: 1 }, bye('Paz, hermano.')); return say(g.pick(['No toques nada con esas manos.', 'Silencio, que aquí duermen los verbos.']), o);
  },

  /* ---------- Aldonza ---------- */
  aldonza(g, back) {
    const F = g.flags, s = g.stage('judas'), o = [{ t: 'Ponme algo.', trade: 1 }, { t: 'Una cama para esta noche. (3 monedas)', cost: 3, if: () => !(F.cama >= g.day), to: () => { F.cama = g.day + 1; return say('La del fondo. Las pulgas van incluidas.', [{ t: 'Qué lujo.', to: back }]); } }];
    if (s >= 10 && s < 100 && !F.pistaRumor) o.push({ t: '¿Alguien paga últimamente con moneda rara?', to: () => say(['Esto es una taberna, no una confesión.'], [{ t: 'Pues absuélveme con una jarra, y otra para ti. (6 monedas)', cost: 6, to: () => rumor(g, back) }, { t: 'Aldonza: si esa puerta se abre, la primera casa es la tuya.', k: ['oratoria', 6], to: () => rumor(g, back), no: () => say('Llevo treinta años oyendo que se acaba el mundo. Siempre se acaba el vino antes.', [{ t: '…', to: back }]) }, { t: 'Olvídalo.', to: back }]) });
    o.push({ t: '¿Qué se cuenta?', to: () => say(g.pick(['Que Breixo gana siempre. Que hay un franco llorando junto a la Puerta del Camino. Y que la meiga del bosque cura lo que el obispo solo bendice.', 'Que unos bandidos le quitaron a Tegra el hierro de todo un año. Están al noreste, pasado el bosque. El que manda se llama Cortacuellos; no creo que sea de familia.', 'Que anoche alguien vio una luz en A Mámoa. Yo no vi nada. Y tú, si eres listo, tampoco.']), [{ t: 'Interesante.', to: back }]) }, bye()); return say(g.pick(['¿Vino o pan? Lo demás está en guerra.', 'Siéntate donde no gotee.']), o);
  },

  breixo(g, back) {
    const F = g.flags, o = [{ t: 'Juguemos a los dados.', end: 1, f: () => { if (!g.stage('dados')) g.stage('dados', 10); g.later(() => g.dice()); } }, { t: '¿Cómo se juega?', to: () => say(['Tiras seis huesos. Los unos valen cien; los cincos, cincuenta. Tres iguales, cien veces lo que marquen; tres unos, mil. Una escalera entera, mil quinientos.', 'Apartas lo que puntúe y decides: tirar el resto, o plantarte. Si tiras y no sale nada, lo pierdes todo. Como en la vida, pero sentado.'], [{ t: 'Entendido.', to: back }]) }, bye()];
    return say(g.pick(['Tienes cara de tener monedas y manos de no saber qué hacer con ellas.', 'Siéntate. Los huesos están calientes.']), o);
  },
  sabela(g, back) { return say(g.pick(['¡Empanada de congrio! ¡De congrio de verdad!', '¿Has visto a Elvira? Come como un pajarito. Un pajarito enorme.']), [{ t: 'Huele bien.', trade: 1 }, bye()]); },

  /* ---------- Tegra ---------- */
  tegra(g, back) {
    const F = g.flags, p = g.player, o = [{ t: '¿Qué tienes a la venta?', trade: 1 }];
    if (p.has('hierro_sar')) o.unshift({ t: 'Creo que esto es tuyo. Pesa como un pecado.', f: () => { p.take('hierro_sar'); F.exHierro = 1; p.give('espada'); g.rep('ciudad', 10); g.checkExodo(); }, to: () => say(['¡El hierro de Sar! ¿Y Cortacuellos?', F.sanchoMuerto ? '>Ya no corta.' : '>Durmiendo. No lo desperté.', 'Con esto hierro doce ruedas y me sobra. Y lo que me sobra ya lo tenía pensado: tómala. La forjé soñando con metérsela a él. Me vale con que la lleves tú.', '#Recibes la <b>espada de Tegra</b>.'], [{ t: 'Es la mejor que he tenido.', to: back }]) });
    else if (!F.exHierro) o.push({ t: '¿Te falta hierro?', to: () => say(['Me falta todo. Traían de Sar los lingotes del año y me los robaron en el camino. Bandidos: tienen el nido al noreste, cruzando el bosque del camino.', 'Sin hierro no hay llantas, y sin llantas los carros se quedan en el primer barro. Si me lo traes, te haré algo que corte.'], [{ t: 'Veré qué puedo hacer.', to: back, f: () => { F.hierroSabe = 1; } }]) });
    if (p.has('molde_castro') && g.stage('castro') < 100) o.unshift({ t: 'Mira lo que hallé en el Castro de Lupario.', f: () => { p.take('molde_castro'); p.give('punal_antenas'); p.oro += 45; p.xp('espada', 28); g.rep('ciudad', 6); g.stage('castro', 100); }, to: () => say(['#Tegra pasa los dedos tiznados por la piedra tallada y silba por lo bajo.', 'Una bivalva castrexa entera… ¡Empuñadura de antenas! Esto es más viejo que el obispado y más listo que la mitad de los herreros de León.', 'Espera un momento junto al fuego. Con este molde y un poco de bronce de campana te saco una hoja que corta el aire.', '#Recibes el <b>puñal de antenas galaico</b> y <b>45 monedas</b>.'], [{ t: 'Una hoja digna de los castros.', to: back }]) });
    else if (!g.stage('castro')) o.push({ t: '¿Conoces las viejas forjas de los castros?', to: () => say(['¿Los muros redondos del <b>Castro de Lupario</b>, al noroeste? Claro. Antes que los romanos, los galaicos fundían allí puñales con empuñadura de antenas.', 'Dicen que unos saqueadores merodean las ruinas buscando oro de la Reina Lupa. A mí el oro me da igual: si encuentras un <b>molde castrexo</b> entero entre las cabañas, tráemelo y te forjo un arma como ya no se ven.'], [{ t: 'Iré al Castro de Lupario.', to: back, f: () => { g.stage('castro', 10); g.known?.add?.('castro'); } }, { t: 'Otro día.', to: back }]) });
    o.push({ t: '¿Conociste a mi padre?', if: () => !F.tegraAiras, to: () => { F.tegraAiras = 1; return say(['¿Airas? Discutimos tres días por la aleación del badajo. Tenía razón él. No se lo dije.', '>Se lo digo yo, si algún día…', 'Díselo, sí.'], [{ t: '…', to: back }]); } }, bye()); return say(g.pick(['Habla fuerte. El yunque me ha dejado medio sorda.', 'Si vienes a calentarte, coge el fuelle.']), o);
  },

  /* ---------- Ramiro ---------- */
  ramiro(g, back) {
    const F = g.flags, p = g.player, o = [{ t: '¿Tenéis remedios?', trade: 1 }]; if (g.stage('exodo') === 10 && !F.exBalsamo) o.unshift({ t: 'Aquí tenéis tres bálsamos.', if: () => p.has('balsamo', 3), f: () => { p.take('balsamo', 3); F.exBalsamo = 1; p.xp('alquimia', 25); g.rep('iglesia', 8); g.checkExodo(); }, to: () => say('Bien cocidos. Bueno, este no; pero a caballo regalado… Con esto llegan vivos hasta la sierra los que tenían que llegar.', [{ t: 'Que así sea.', to: back }]) }, { t: '¿Qué necesitáis para el viaje?', to: () => say(['Tres bálsamos de caléndula. Tengo la mesa, el caldero y la receta; lo que no tengo son manos.', 'Agua. Dos puñados de manzanilla. Dos vueltas de hervor. Y al final salvia, bien majada. Las hierbas crecen por los prados de fuera, y yo te vendo las que me quedan.'], [{ t: 'Me pondré a ello.', to: back }]) });
    o.push({ t: 'Estoy herido.', if: () => p.hp < p.maxHp - 5 || p.bleed > 0, f: () => { p.bleed = 0; p.heal = 80; }, to: () => say('No te muevas. Reza algo corto.', [{ t: '¡Ay!', to: back }]) }, bye('Gracias, hermano.')); return say(g.pick(['Lávate las manos antes de tocar nada. Y después, también.', 'Veintitrés camas y treinta enfermos. Haz tú la cuenta.']), o);
  },

  /* ---------- Xoana ---------- */
  xoana(g, back) {
    const F = g.flags, p = g.player, o = [{ t: '¿Qué hierbas tienes?', trade: 1 }];
    if (g.stage('niebla') === 10 && !F.somni) o.unshift({ t: 'Necesito que un campamento entero se duerma.', to: () => say(['¡Ja! Todos queréis dormir o que duerma otro. Adormidera tengo. Lo que no tengo son ganas.', 'Tráeme dos belladonas. Crecen en lo sombrío, donde el bosque no deja pasar misa. Y no te chupes los dedos.'], [
      { t: 'Aquí están.', if: () => p.has('belladona', 2), f: () => { p.take('belladona', 2); F.somni = 1; p.give('somnifero'); }, to: () => say(['Mira tú, el campanero. Échalo en el caldero del fuego grande, el de en medio, y espera a que cenen.', '#Recibes la <b>adormidera de Xoana</b>.'], [{ t: 'No morirá nadie, ¿verdad?', to: () => say('Alguno roncará hasta san Martín. Nada más.', [{ t: 'Gracias, Xoana.', end: 1 }]) }]) },
      { t: 'También son hijos de alguien. Mejor dormidos que muertos.', k: ['oratoria', 6], f: () => { F.somni = 1; p.give('somnifero'); }, to: () => say(['…Eso lo decía yo cuando aún me escuchaban. Toma. Al caldero de en medio, y espera a que cenen.', '#Recibes la <b>adormidera de Xoana</b>.'], [{ t: 'Gracias.', end: 1 }]), no: () => say('Muy bonito. Dos belladonas.', [{ t: 'Volveré con ellas.', end: 1 }]) }, { t: 'Volveré.', end: 1 },
    ]) });
    if (!g.stage('moura')) o.push({ t: '¿Es verdad lo que cuentan de A Mámoa?', to: () => say(['¿Lo de la moura? Vivía ahí antes que tu Apóstol, y no le reza nadie.', 'Si vas pasada la medianoche y le dejas <b>hidromiel</b> en la losa, paga. Es vanidosa y golosa, como todas las que llevamos mucho tiempo solas. Pero ni se te ocurra ir con hierro en la mano.'], [{ t: 'Miel sí, hierro no.', to: back, f: () => { g.stage('moura', 10); g.known?.add?.('mamoa'); } }]) });
    if (!g.stage('serpe')) o.push({ t: '¿Hay otros lugares antiguos por estos montes?', to: () => say(['Esta tierra entera recuerda, aunque el obispo la bautice cada verano.', 'Al noreste, cruzando el río Sar, está la <b>Pena da Serpe</b>: una laja con laberintos y serpientes grabados antes de que nadie hablara latín. Allí duerme una <b>pedra de raio</b>.', 'Si la recoges y la lavas en la fuente del <b>Ara de Berobreo</b>, cruzando el Sarela al suroeste, el viejo señor de los umbrales te devolverá un resguardo para la tormenta que viene.'], [{ t: 'Buscaré la Pena da Serpe.', to: back, f: () => { g.stage('serpe', 10); g.known?.add?.('petroglifos'); g.known?.add?.('santuario'); } }, { t: 'Prefiero no despertar dioses viejos.', to: back }]) });
    else if (g.stage('serpe') >= 100 && !F.xoanaTrisquel) o.push({ t: 'Lavé la piedra en el Ara de Berobreo. Mira el trisquel.', to: () => { F.xoanaTrisquel = 1; return say(['#Xoana sonríe sin dientes y toca las tres espirales de bronce.', 'Tierra, mar y cielo. O pasado, presente y lo que viene. Guárdalo bien, campanero: pocas cosas aguantan una noche de fuego mejor que el bronce viejo.'], [{ t: 'Lo guardaré.', to: back }]); } });
    if (g.stage('exodo') >= 10 && !F.xoanaAviso) o.push({ t: 'La ciudad se va. Deberías irte también.', to: () => { F.xoanaAviso = 1; return say(['Los árboles no se evacúan, hijo.', 'Toma, para la noche mala. Y no me des las gracias: devuélveme el frasco.', '#Recibes un <b>ojo de curuxa</b> y un <b>bálsamo</b>.'], [{ t: 'Te devolveré el frasco.', to: back, f: () => { p.give('lechuza'); p.give('balsamo'); } }]); } });
    o.push({ t: '¿Eres de verdad una meiga?', to: () => say(['Soy vieja, vivo sola y sé leer. Con dos de tres ya te miran mal.'], [{ t: 'Justo.', to: back }]) }, bye()); return say(g.pick(['Te he oído venir desde el río. Pisas como una procesión.', '¿Qué te duele? A todos os duele algo.']), o);
  },

  /* ---------- Paio ---------- */
  paio(g, back) {
    const F = g.flags, p = g.player, o = []; if (F.exPaio) return say('Ya están uncidos los bueyes. No me lo recuerdes, que me arrepiento.', [bye()]);
    if (g.stage('exodo') === 10) return say(['Sé a qué vienes. La respuesta es no. Mi padre está enterrado ahí detrás, y el suyo, y el suyo.'], [
      { t: 'El mío no tiene ni tumba. Los tuyos no te piden que caves la próxima.', k: ['oratoria', 7], f: () => { F.exPaio = 'palabra'; g.rep('ciudad', 8); p.xp('oratoria', 20); g.checkExodo(); }, to: () => say(['…', 'Eres Nuño, el de Airas. Me hizo un cencerro, una vez. No quiso cobrármelo.', 'Nos iremos esta noche. Ocho carros. Pero la puerta de mi casa la cierro con llave.'], [{ t: 'Ciérrala bien.', end: 1 }]), no: () => say('Buenas palabras. Mi abuelo está debajo de otras parecidas.', [{ t: '…', to: back }]) },
      { t: 'Cuarenta monedas para pienso y ejes nuevos.', cost: 40, f: () => { F.exPaio = 'oro'; g.checkExodo(); }, to: () => say('No me compras a mí. Compras ejes. Que quede claro. …Nos iremos esta noche.', [{ t: 'Clarísimo.', end: 1 }]) },
      { t: 'Los bandidos del bosque ya no os molestarán en el camino.', if: () => F.sanchoMuerto || F.sanchoKo, f: () => { F.exPaio = 'bandidos'; g.rep('ciudad', 8); g.checkExodo(); }, to: () => say(['¿Cortacuellos? ¿Tú?', 'Era eso, ¿sabes? No los muertos: el camino. No iba a llevar a los críos por ese bosque. Nos iremos esta noche.'], [{ t: 'Buen viaje, juez.', end: 1 }]) }, bye('Lo pensaré mejor.'),
    ]);
    return say(g.pick(['Aquí se juzga por lindes, vacas y maridos. Lo demás es cosa de obispos.', 'Buen año de centeno. Lástima de agosto.']), [bye()]);
  },

  /* ---------- Guilhem y Xan ---------- */
  guilhem(g, back) {
    const F = g.flags, p = g.player, s = g.stage('concha'); if (p.has('concha')) return say(['#Le pones la concha en la palma. La cierra, y tarda en volver a abrirla.', '<i>Mercé.</i> Mil leguas la he llevado. Es un hueso del pie de san Sernin; o de una gallina. Ya da igual, ¿no?'], [{ t: 'Da igual.', end: 1, f: () => { p.take('concha'); g.stage('concha', 100); p.give('capa'); p.oro += 20; F.guilhem = 1; g.rep('ciudad', 5); p.xp('oratoria', 15); g.ui.note('Guilhem te da su <b>capa de peregrino</b> y 20 monedas.'); } }]);
    if (s >= 100) return say('Me quedo. Si hay que tirar piedras desde un muro, en Tolosa tiramos muy bien.', [bye('Hasta la noche, entonces.')]); if (s) return say('En el molino, me dijeron. Pregunta por Xan. No le hagas mucho daño: tenía hambre.', [bye()]);
    return say(['<i>Senher</i>… ¿tienes un momento para un idiota?', 'Mil leguas andando, y me roban a un tiro de piedra de la puerta. Un muchacho flaco. Me ayudó a levantarme. Muy amable.', 'El dinero, que se lo quede. Pero llevaba una concha de plata, con un hueso dentro. La prometí en el sepulcro.'], [{ t: 'La encontraré.', end: 1, f: () => g.stage('concha', 10) }, bye('No puedo ayudarte.')]);
  },
  xan(g, back) {
    const F = g.flags, p = g.player, s = g.stage('concha'); if (s !== 10 || p.has('concha')) return say(F.xan === 'reclutado' ? 'He dicho que voy, y voy. ¿Hay cena?' : 'No he sido yo. Sea lo que sea.', [bye()]); const got = () => { p.give('concha'); g.stage('concha', 20); };
    return say(['Eh, eh. Estoy de paso. Llevo aquí… un año de paso.'], [
      { t: 'La concha del franco. Ahora.', k: ['fuerza', 4], to: () => say('¡Vale! ¡Vale, toma! No pesa nada, ¿sabes? Pensé que valdría más.', [{ t: 'Vale más.', end: 1, f: got }]), no: () => say('¿Tú y cuántos más? Que se vea primero esa espada.', [{ t: '…', to: back }]) },
      { t: 'En la muralla dan de comer dos veces al día a quien sepa trepar.', k: ['oratoria', 6], to: () => say(['¿Dos veces?', '¿Y no preguntan de dónde vienes?', '>Últimamente, no.', 'Toma tu concha. ¿Hay que ir ya, o a la hora de cenar?'], [{ t: 'A la hora de cenar.', end: 1, f: () => { got(); F.xan = 'reclutado'; g.rep('guardia', 5); } }]), no: () => say('¿Yo, guardia? Me da la risa, y luego la tos.', [{ t: '…', to: back }]) },
      { t: 'Te la compro. Doce monedas.', cost: 12, to: () => say('¡Hecho! Eres malísimo regateando.', [{ t: 'Lo sé.', end: 1, f: got }]) }, bye('Ya hablaremos.'),
    ]);
  },

  /* ---------- Breogán, maestro canteiro ---------- */
  breogan(g, back) {
    const F = g.flags, p = g.player, s = g.stage('berobreo');
    const nCalcos = ['calcoMamoa', 'calcoCastro', 'calcoAra'].filter((k) => F[k]).length;
    const o = [];
    if (s === 20 || (s === 10 && nCalcos >= 3)) {
      o.push({ t: 'Aquí tienes los tres calcos de la Gallaecia antigua.', f: () => { F.breogan = 1; g.stage('berobreo', 100); p.give('manto_castrexo'); p.oro += 60; p.points++; p.xp('oratoria', 24); g.rep('ciudad', 10); g.ui.note('Recibes el <b>Sagum castrexo</b>, 60 monedas y <b>+1 talento</b> (K).', 'nivel'); }, to: () => say(['#Breogán extiende los tres pergaminos tiznados de carbón sobre un sillar. Le tiemblan las manos de emoción.', 'El túmulo de A Mámoa, el trisquel del Castro de Lupario y las letras gastadas del Ara de Berobreo… Cuando Mezonzo vuelva a levantar la basílica, labraré estas señales escondidas en las zapatas de la torre.', 'Toma este <b>sagum de lana parda</b> prendido con fíbula castrexa y sesenta monedas. Lo guardaba para un hijo que nunca tuve.'], [{ t: 'Que las piedras hablen, maestro.', end: 1 }]) });
    } else if (!s) {
      o.push({ t: '¿Qué tallas en esa piedra?', to: () => say(['Marcas de cantero. Esta ciudad entera se apoya sobre sillares romanos y piedras castrexas más viejas que la memoria.', 'Si Almanzor derriba la basílica, quiero salvar al menos el dibujo de las tres grandes piedras del valle: la losa de <b>A Mámoa</b>, la estela del <b>Castro de Lupario</b> al noroeste y el <b>Ara de Berobreo</b> en el bosque del suroeste.', 'A mí ya no me dan las rodillas para cruzar dos ríos. ¿Me traerías sus calcos? Pago bien, y te daré algo digno de un hombre de esta tierra.'], [{ t: 'Traeré los tres calcos.', to: back, f: () => { g.stage('berobreo', 10); g.known?.add?.('mamoa'); g.known?.add?.('castro'); g.known?.add?.('santuario'); if (nCalcos >= 3) g.stage('berobreo', 20); } }, { t: 'No tengo tiempo ahora.', to: back }]) });
    } else if (s === 10) {
      o.push({ t: `¿Qué piedras me faltan por calcar? (${nCalcos}/3)`, to: () => say([`Llevas ${nCalcos} de tres. Necesito: ${!F.calcoMamoa ? '<b>A Mámoa</b> (al sur), ' : ''}${!F.calcoCastro ? '<b>la estela del Castro de Lupario</b> (al noroeste), ' : ''}${!F.calcoAra ? '<b>el Ara de Berobreo</b> (al suroeste).' : 'ya las tienes todas.'}`], [{ t: 'En marcha.', to: back }]) });
    }
    o.push({ t: '¿De verdad hubo un castro bajo Compostela?', to: () => say(['Cada vez que abrimos una zanja para un aljibe salen cerámicas negras, aras a dioses sin nombre y monedas de bronce. Aquí rezaba gente mucho antes de que nadie oyera hablar de Jerusalén.'], [{ t: 'La piedra recuerda más que los libros.', to: back }]) }, bye('Buen cincel, maestro.'));
    return say(g.pick(['Granito de esta tierra: duro para el cincel, blando para el musgo.', 'El polvo de piedra te blanquea el pelo antes que los años.']), o);
  },

  /* ---------- Martiño ---------- */
  martino(g, back) {
    if (g.stage('campanas') === 50) return say(['Se han ido los guardias, los monjes y las golondrinas. Hasta los ratones, creo.', '>Todavía podemos salir por la sacristía.', '¿A dónde? Yo ya llegué. Hace cuarenta años que llegué.', '#Fuera se detienen muchos caballos a la vez.', 'Ahí está. No te pongas nervioso; es un hombre que viene de visita. Colócate a mi lado, o detrás de mí, o vete. Pero decide antes de que entre.'], [{ t: 'Me quedo.', end: 1, f: () => g.almanzor() }]);
    const F = g.flags, o = [{ t: '¿No tenéis miedo?', to: () => say(['Muchísimo. Pero me pilla de rodillas, que es donde menos se nota.'], [{ t: '…', to: back }]) }, { t: '¿Está el Apóstol ahí de verdad?', to: () => say(['Cuarenta años me lo han preguntado. Reyes, lisiados, un caballo una vez.', 'Está la gente que viene. Mira la losa: la han gastado con las manos. Eso no lo hace un hueso cualquiera.'], [{ t: 'La ha gastado la gente.', to: back }]) }, bye('No os molesto más.')]; return say(g.pick(['Pisa despacio, que se despierta.', 'Shhh. …No, habla, habla. A Él no le molesta; soy yo, que duermo mal.']), o);
  },

  sancho(g) { return say('¿Y tú de dónde sales?', [bye()]); },
  _guardia(g) { return say(g.flags.exodo ? g.pick(['Dicen que se tarda menos en morir que en afilar esto.', '¿Has oído? Tres hogueras. Yo cuento dos.']) : g.pick(['Circula.', 'Las manos donde las vea.', 'Si ves a uno con turbante, me avisas. Si ves a cien, corre.', 'En la torre hace frío hasta en agosto.']), [bye('Buena guardia.')]); },
  _monje(g) { return say(g.pick(['<i>Pax tecum.</i>', 'Reza por nosotros. Nosotros ya rezamos por todos, y no damos abasto.', 'El abad dice que son mil. Fray Ramiro dice que diez mil. Yo digo laudes.']), [bye('Amén.')]); },
  _aldea(g) { return say(g.flags.exPaio ? 'Paio dice que nos vamos. Si lo dice Paio…' : g.pick(['El río baja bajo. Mal año para el molino.', 'Nosotros no nos metemos con nadie. A ver si nadie se mete con nosotros.', '¿Has visto el humo del sur? Eso no es rastrojo.']), [bye()]); },
  _vecino(g) { const r = g.reput.ciudad; return say(r < -25 ? g.pick(['No quiero líos. Aléjate.', 'Sé quién eres. Guárdate las manos.']) : g.pick(['Mi cuñado dice que pasarán de largo. Mi cuñado también dijo que la vaca volvería sola.', 'El pan ha subido dos veces esta semana. El miedo es muy caro.', 'Iria… Tenía una prima en Iria.', '¿Es verdad que Almanzor nunca ha perdido una batalla? Bueno. Siempre hay una primera.', 'El obispo no duerme. Se le ve la vela desde mi ventana.', 'Los condes del otro lado del Miño van con él. Cristianos. Que Dios los distinga, porque yo ya no puedo.', r > 25 ? 'Tú eres el campanero, ¿no? Mi madre reza por ti. No le digas que te lo he dicho.' : 'Si buscas trabajo, la herrera siempre necesita brazos.']), [bye()]); },

  /* ---------- guardia que detiene ---------- */
  _arresto(g) {
    const p = g.player, b = g.bounty; return say(['¡Eh, tú! Sí, tú. Se te busca.', `#Tus faltas suman <b>${b} monedas</b>.`], [
      { t: `Pagar la multa (${b} monedas).`, cost: b, end: 1, f: () => { g.bounty = 0; g.ui.note('Has pagado la multa.'); } }, { t: 'Os confundís de hombre, y en mal momento para confundirse.', k: ['oratoria', 6 + Math.floor(b / 40)], to: () => say('…Puede ser. Hay mucho encapuchado estos días. Circula.', [{ t: 'Buen día.', end: 1, f: () => { g.bounty = 0; } }]), no: () => say('No me confundo. Paga o al calabozo.', [{ t: '…', to: () => TALK._arresto(g) }]) },
      { t: 'Está bien. Al calabozo.', end: 1, f: () => g.jail() }, { t: '(Resistirse)', end: 1, f: () => g.resist() },
    ]);
  },
};

/* ---------- ramas largas ---------- */
const mez2 = (g) => say(['Ordenadamente. Entonces no es rabia: es un oficio. Llegarán, Nuño. En una semana, diez días.', 'No hay ejército que esperar. Hay cuatrocientas almas, unas murallas viejas y un sepulcro. Las murallas no caminan. La gente, sí.', '>¿Pensáis abandonar Compostela?', 'Pienso salvar lo que es Compostela. Pero necesito días, y para eso necesito saber dónde están, cuántos son y qué esperan. Los hombres de Ordoño no conocen la ribera de Iria. Tú, sí.'], [
  { t: 'Iré a ver al capitán.', end: 1, f: () => { g.stage('pastor', 20); g.player.oro += 15; g.ui.note('El obispo te da 15 monedas para el camino.'); } }, { t: 'Yo solo venía por la campana de mi padre.', to: () => say('Y yo solo venía a ser monje. Ve a ver al capitán, hijo. Está en el patio de armas, al sureste.', [{ t: 'Está bien.', end: 1, f: () => { g.stage('pastor', 20); g.player.oro += 15; g.ui.note('El obispo te da 15 monedas para el camino.'); } }]) },
]);
const ordStart = (g) => { g.stage('pastor', 100); g.player.give('espada_vieja'); g.player.give('casco'); g.player.give('antorcha'); g.stage('niebla', 10); };
const judasStart = (g) => { g.player.take('carta'); g.stage('niebla', 100); g.stage('judas', 10); g.rep('guardia', 10); };
const vimLacre = (g, back) => say(['Está bien, está bien. Este mes he vendido lacre verde a dos personas. Fray Ero, para sus capitulares. Y al mayordomo Gonzalo: tres barras. Tres, y eso que ahora no se firma nada.', 'Yo no te he dicho nada. Y si te he dicho algo, cómprame unas botas.'], [{ t: 'Nada he oído.', to: back, f: () => g.clue('pistaLacre', 'Vímara vendió lacre verde a fray Ero y, sobre todo, a Gonzalo: tres barras.') }]);
export const rumor = (g, back) => say(['Gonzalo, el mayordomo. Le debía a Breixo hasta la camisa. Hace una semana lo pagó todo de golpe, y con esto.', '#Deja sobre la mesa una moneda fina, con letras que no son latinas.', 'Un dinar. Yo solo sé que pesa bien.'], [{ t: 'Pesa demasiado bien.', to: back, f: () => g.clue('pistaRumor', 'Gonzalo saldó sus deudas de juego con dinares de Córdoba.') }]);

const accuse = (g) => say(['Dilo. Y piensa que, cuando lo digas, no podré no haberlo oído.'], [
  { t: 'Gonzalo, vuestro mayordomo.', to: () => say(['…', 'Once años ha partido mi pan.', '#Le enseñas las pruebas, una por una. El obispo las ordena sobre la mesa como si fueran un rezo.', 'Que lo encierre Ordoño. Y que nadie lo toque: esta ciudad no va a empezar a devorarse antes de que lleguen los lobos.'], [{ t: 'Así se hará.', to: () => exodoStart(g, 'gonzalo') }]) },
  { t: 'Vímara, el mercader.', to: () => say(['Vímara. Regatea hasta en la confesión… ¿Estás seguro?', '>Vendió el lacre.', 'Entonces que lo encierren. Que Dios nos perdone si te equivocas, porque él no lo hará.'], [{ t: 'Estoy seguro.', to: () => exodoStart(g, 'vimara') }, { t: 'No… Dejadme pensarlo.', end: 1 }]) },
  { t: 'Fray Ero, el escribano.', to: () => say(['¿Ero? Ero no sabe ni dónde está la poterna. Una vez se perdió yendo a maitines.', 'No. Vuelve cuando hayas pensado.'], [{ t: 'Señor.', end: 1 }]) }, { t: 'Todavía no estoy seguro.', end: 1 },
]);
const exodoStart = (g, who) => say(['Se acabó el tiempo de saber. Ahora hay que hacer.', 'Sacaré a la gente hacia el este, por la Puerta del Camino, y con ella las reliquias. Pero nadie anda tres días con los enfermos a cuestas, sin ruedas herradas y dejando atrás a media aldea.', 'Fray Ramiro, en Antealtares, necesita bálsamos. Tegra, el hierro que le robaron. Y Paio, el juez de Sar, necesita que alguien le convenza de que está vivo.'], [{ t: 'Me encargo.', end: 1, f: () => { g.flags.traidor = who; g.jailNpc(who); g.stage('judas', 100); g.stage('exodo', 10); g.checkExodo(); } }]);
const gonz2 = (g) => { const F = g.flags, p = g.player; return say(['#No se levanta. Mueve un poco el tintero para que quede recto.', 'Siéntate, campanero, que te hago yo la cuenta. Si luchan, mueren todos y arde todo. Si alguien abre una puerta pequeña, entran sin ruido, cogen las campanas, cogen las puertas, y se van. Cuatrocientos vivos. ¿Tú qué sumas?'], [
  { t: 'Que en Iria también se rindieron.', k: ['oratoria', 7], to: () => say(['¿Se…?', '>El alcaide abrió la puerta del puerto. Yo estaba allí. La primera casa que quemaron fue la suya.', '#Tarda mucho en contestar.', 'No lo sabía. …Me dijeron que… No lo sabía.', 'Iré yo mismo a decírselo al obispo. Déjame eso, al menos. Y que cambien la tranca de la poterna: hay una segunda llave en mi arca.'], [{ t: 'Vamos.', end: 1, f: () => { F.confeso = 1; F.traidor = 'gonzalo'; p.xp('oratoria', 40); g.jailNpc('gonzalo'); g.stage('judas', 100); g.stage('exodo', 10); g.checkExodo(); g.ui.note('Gonzalo confiesa ante el obispo. Mezonzo te encarga la evacuación.'); } }]), no: () => say('Eres un buen muchacho. Los buenos muchachos no saben sumar.', [{ t: 'Se lo dirás al obispo.', end: 1 }]) },
  { t: 'Sumo ciento cincuenta monedas por mi silencio.', to: () => say(['Ah. Por fin alguien que sabe de números.', '#Te da una bolsa. Pesa bien. Demasiado bien.'], [{ t: '(Coger la bolsa)', end: 1, f: () => { p.oro += 150; F.traidor = 'chantaje'; g.stage('judas', 100); g.stage('exodo', 10); g.checkExodo(); g.rep('guardia', -5); g.ui.note('El obispo, sin culpable, te encarga preparar la evacuación.'); } }, { t: 'No. Era broma. Vendrán a por ti.', end: 1 }]) }, { t: 'Se lo contarás al obispo.', end: 1 },
]); };
const depart = (g) => say(['Lo sabía. Tu padre tampoco me hizo caso nunca.', '#Te pone la mano en la frente. Le tiembla un poco.', 'Cuando suene, Nuño, me acordaré de lo que os debo. A los dos.'], [{ t: 'Buen camino, señor.', end: 1, f: () => g.later(() => g.exodus()) }]);

/* ---------- escena final ---------- */
export function almanzorTalk(g) {
  const F = g.flags, p = g.player; return say(['#Entra a pie. Es mayor de lo que imaginabas, y cojea. Los demás se detienen en la puerta sin que nadie lo ordene.', '@almanzor ¿Qué haces aquí, viejo?', '@martino Honro a Santiago.', '#El silencio dura lo que tarda en consumirse una vela.', '@almanzor ¿Y tú?'], [
    { t: 'Lo mismo que él.', to: () => { F.final = 'silencio'; return say(['@almanzor Los hombres que se quedan suelen querer algo. Oro, un milagro, una canción.', '>Mi padre hizo la campana. Quería oírla hasta el final.', '@almanzor …Es una buena campana. La oí la primera noche, desde el túmulo. Me hizo contar mis años.', '@almanzor Me la llevaré a Córdoba. Pero a esta losa no la tocará nadie. Suhayl: pon guardia. Y si alguien molesta a estos dos, que me lo expliquen a mí.', '#Se queda un momento más. Luego se va, y con él el ruido de los caballos.'], [{ t: '…', end: 1, f: () => g.later(() => g.epilogue()) }]); } },
    { t: 'Os reto. Vuestro campeón contra mí, por los cautivos.', to: () => { F.final = 'duelo'; return say(['@suhayl Mi señor, permíteme…', '@almanzor ¿Los cautivos? Pides mucho para llevar una espada tan fea.', p.has('espada_airas') ? '>La hizo un campanero.' : '>Corta igual.', '@almanzor Cien. Si ganas, cien vuelven a casa. Si pierdes, tocarás tú las campanas en Córdoba. Suhayl: sin matarlo, si puedes. Fuera del sepulcro; aquí hay un hombre rezando.'], [{ t: '(Desenvainar)', end: 1, f: () => g.later(() => g.duel()) }]); } },
    { t: '(Mirar hacia la soga de la campana y echar a correr)', to: () => { F.final = 'badajo'; return say(['#El badajo está suelto: lo descolgaste anoche sin saber muy bien por qué. Cinco libras de hierro y toda la voz de tu padre.', '@suhayl ¡Cogedlo!', '@almanzor Dejadlo. ¿Qué lleva?', '@suhayl Un… trozo de hierro, mi señor.', '#A tu espalda, contra todo pronóstico, alguien se ríe.'], [{ t: '(No mirar atrás)', end: 1, f: () => { p.give('badajo'); g.later(() => g.epilogue()); } }]); } },
  ]);
}

/* ================= epílogo ================= */
export function epilogo(g) {
  const F = g.flags, o = []; o.push('Agosto de 997. Durante ocho días derribaron la muralla, los monasterios y la basílica. Al irse no quedaba en pie más que el sepulcro, y un viejo rezando dentro.');
  if (F.final === 'silencio') o.push('Las campanas viajaron a Córdoba a hombros de cautivos. Colgadas del revés y llenas de aceite, alumbraron la gran mezquita. Dicen que la mayor, cuando hacía viento, todavía sonaba un poco.'); else if (F.final === 'duelo') o.push('Cien cautivos volvieron a casa por el camino del sur. Ninguno supo nunca muy bien por qué. El caíd Suhayl contaba en las fiestas la historia del campanero que lo derribó, y cada año el campanero era más alto.'); else if (F.final === 'cautivo') o.push('Perdiste el duelo. Anduviste hasta Córdoba con una soga al hombro y, al otro extremo, la campana de tu padre. Almanzor cumplió su palabra: la tocaste una vez, antes de que la llenasen de aceite.'); else o.push('En Córdoba descubrieron que la campana mayor no tenía badajo. La hicieron lámpara, y alumbró bien. Pero nadie, en doscientos años, consiguió que dijera una palabra.');
  o.push(F.traidor === 'gonzalo' ? (F.confeso ? 'Gonzalo salió de la ciudad con los carros, atado, llevando las cuentas del pan. No faltó ni una hogaza. En la sierra, el obispo le cortó las cuerdas.' : 'Gonzalo pasó el asedio en el calabozo. Lo encontraron los cordobeses y le dieron las gracias. Nunca volvió a comer con gente de Compostela.') : F.traidor === 'vimara' ? 'Vímara murió encerrado, jurando que era inocente. Lo era. La poterna se abrió aquella noche con la llave de otro.' : 'La poterna se abrió, como estaba pagado. Gonzalo llegó a ser rico en Zamora. Tú también guardaste tu bolsa; nunca encontraste nada que te apeteciera comprar.');
  o.push(F.exPaio === 'palabra' ? 'Paio de Sar cerró la puerta con llave. La casa ardió; la llave sigue en la familia.' : F.exPaio === 'oro' ? 'Los ejes nuevos aguantaron hasta la sierra. Paio devolvió, tres años después, once monedas que habían sobrado.' : 'Los de Sar cruzaron el bosque de noche, sin que nadie saliera al camino. Los niños no llegaron a enterarse de que había que tener miedo.');
  if (F.elviraSalvada) o.push('Elvira encontró a su hermano en la sierra, con la vaca. Volvieron en primavera y plantaron el centeno encima de la ceniza. Creció como nunca.'); else if (F.elvira) o.push('De Elvira no volvió a saberse nada. En la granja quemada, al año siguiente, alguien había dejado flores.');
  if (F.guilhem) o.push('Guilhem de Tolosa dejó la concha sobre la losa y se quedó a cargar piedras. Decía que ya que había llegado a Compostela, tendría que ayudar a que hubiera una.'); if (F.xan === 'reclutado') o.push('Xan aguantó la noche entera en la muralla. Cenó dos veces.');
  if (F.guardiasVivos !== undefined) o.push(F.guardiasVivos >= 4 ? `De los que esperaron en la puerta sur, ${F.guardiasVivos} vieron amanecer. Ordoño los contó dos veces, por si acaso.` : 'Casi ninguno de los que esperaron en la puerta sur vio amanecer. Ordoño aprendió a escribir solo para poner sus nombres.');
  o.push('Mezonzo volvió con las reliquias, los vivos y un hacha. Pidió limosna, granito y campaneros. Tardaron años. El primer día que hubo torre, hubo campana. Tenía una falta en el borde, un gancho pequeño, como una firma.'); o.push('Dicen que Nuño, hijo de Airas, la hizo sonar una sola vez y se quedó escuchando hasta que ya no se oía. Y que luego siguió escuchando un rato.'); return o;
}

/* ================= gentes de la noche final ================= */
export const ALMANZOR = { id: 'almanzor', name: 'Almanzor', title: 'al-Mansur, hayib de Córdoba', fac: 'corte', key: 1, look: { ...mkMoro('caid', 0), mail: undefined, gamb: undefined, helmet: 'turbante', turban: 0xf0e8d8, tunic: 0x1c1a20, robe: 1, wide: 1, trim: 0xb08c48, cloak: 0x24201c, beard: 0.8, hairC: 0x8a857c, belt: 0x9a7a3a, dirt: 0.05 }, hp: 200, rut: [[0, [-14, -10, Math.PI / 2], 'idle']] };
export const siegeMoro = (i, x, z, sk = 5) => ({ id: `sg${i}`, name: 'Guerrero cordobés', fac: 'moros', look: mkMoro(['moro1', 'moro2', 'moro3'][i % 3], i), arma: ['jineta', 'lanza', 'hacha', 'jineta', 'maza'][i % 5], adarga: i % 2, skill: sk, hp: 62 + (i % 3) * 14, rut: [[0, [x, z, Math.PI], 'mirar']], oro: 8 });
export const siegeGuard = (i, x, z, o = {}) => ({ id: `gd${i}`, name: 'Defensor', fac: 'guardia', look: mkGuard(['lope', 'rudo', 'maduro', 'joven', 'flaco'][i % 5]), arma: i % 2 ? 'espada_vieja' : 'lanza', escudo: i % 2, skill: 7, hp: 120, rut: [[0, [x, z, 0], 'guardia']], ...o });
export { at, ROT };
