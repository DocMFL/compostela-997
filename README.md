<img src="assets/icon.svg" width="64" height="64" alt="">

# Compostela 997 — La campana de Airas

RPG medieval en primera persona, en el espíritu de *Kingdom Come: Deliverance*, ambientado en Santiago de Compostela en agosto de 997, los días de la campaña de Almanzor.

![Mercado](docs/mercado.jpg)
![Asedio](docs/asedio.jpg)

## Jugar

- **En el navegador, sin instalar nada:** **[docmfl.github.io/compostela-997](https://docmfl.github.io/compostela-997/)** (descarga hasta 90 MB; mejor en ordenador, con teclado y ratón).
- **Windows:** doble clic en `Jugar.bat` (necesita [Node.js](https://nodejs.org) 20 o posterior; la primera vez instala las dependencias).
- **Cualquier sistema:** `npm install` y `npm start`. Se abre en `http://localhost:4997`.

Hace falta un navegador con WebGL 2 y conviene una tarjeta gráfica dedicada o una integrada reciente. Si va lento, baja **Opciones → Calidad gráfica** o la resolución de texturas.

## Controles

| Tecla | Acción | Tecla | Acción |
|---|---|---|---|
| WASD | Moverse | R | Desenvainar / envainar |
| Mayús | Correr | B | Arco |
| C | Agacharse (sigilo) | T | Antorcha |
| Espacio | Saltar | Q | Vendarse o tomar un bálsamo |
| E / F / G | Interactuar / acción alternativa / robar por la espalda | Tab | Cambiar de rival |
| Clic izq. | Golpear, tensar el arco | Z | Esperar |
| Clic der. | Parar, destensar | I M J K L | Inventario, mapa, diario, habilidades, crónica |

En combate, el gesto del ratón elige la dirección del golpe. Parar justo cuando el rival brilla en rojo es una parada perfecta. Se guarda al dormir, al beber hidromiel de romero y al avanzar la historia.

## Contenido y mejoras visuales y sonoras

- **Gráficos cinematográficos:** posproceso con **Bokeh DoF** (profundidad de campo en diálogos y cinemáticas), **SSAO de doble radio** con sombras de contacto, **rayos volumétricos (god rays)**, gradación fílmica ACES, cielo estrellado con la Vía Láctea (*Campus Stellae*), nubes con relieve plateado, *brétema* gallega, agua con reflejos Fresnel, 46 aves animadas en GPU, 420 motas de sol / luciérnagas / pavesas de asedio, arquitectura enriquecida (ménsulas, chimeneas humeantes, *cruceiro*, pendones y 10 puestos de mercado) e iluminación de retrato de 3 puntos.
- **Cinemáticas 3D en tiempo real:** planos suaves sobre raíles y órbitas con formato panorámico 2.39:1, narración con voz y subtítulos (saltables con `Esc` / avanzar con `Espacio`) para el Prólogo, la apertura de la Puerta de la Mámoa, el Éxodo, las Tres Hogueras, la entrada de Almanzor, el Duelo y el Epílogo.
- **Voces de personajes y pregones ambientales:** activadas por defecto con perfiles vocales individuales por personaje, sincronización labial en tiempo real, atenuación automática de la música (*ducking*), respaldo vocal procedural por formantes y pregones callejeros en gallego-medieval.
- **Compostela viva (135 actores):** más de 80 habitantes adicionales (gaiteiro, zanfonista, mercaderes, peregrinos, monjes, guardias, vecinos y aldeanos del Sar) con rutinas diarias y escalado automático según la calidad gráfica.
- **Música gallega medieval sintetizada en tiempo real:** motor WebAudio con **gaita galega** (*ronco* + *ronqueta* + punteiro con *picado*), **zanfona**, **frauta**, **pandeireta galega** (6/8 muiñeira/alborada), arpa/laúd, coro mozárabe (*organum*) y tambores/cuernos de guerra, adaptándose dinámicamente entre *mercado*, *taberna*, *camino*, *iglesia*, *combate* y *cinemática*.
- **Historia y sistemas RPG:** seis misiones principales con tres finales a elegir (el duelo se puede ganar o perder), cuatro secundarias, investigación de un traidor, vecinos con horarios, delitos y calabozo, comercio, cerraduras, alquimia, dados y tiro con arco. La **crónica** del juego separa lo documentado, lo tradicional y lo inventado.

## Desarrollo

`npm run dev`, `npm run build`, `npm test`. Three.js y Vite, sin motor externo.

- `src/core` audio, motor de música gallega medieval (`music.js`), voces y pregones (`voices.js`) · `src/world` terreno, ciudad, edificios, vegetación
- `src/render` cielo, materiales, efectos, posproceso · `src/characters` cuerpos, ropa, animación y *lip-sync*
- `src/game` reglas, historia, personajes, multitud (`CROWD`), director de cinemáticas 3D (`cinematics.js`), minijuegos · `src/ui` interfaz

## Créditos

- Texturas y modelos fotogramétricos: [Poly Haven](https://polyhaven.com) (CC0).
- Cuerpos, pieles y pelo: [MakeHuman](http://www.makehumancommunity.org) (CC0).
- Tipografías Uncial Antiqua y Alegreya (SIL OFL), vía Fontsource.
- Sonido, voces y música gallega medieval: sintetizados en tiempo real por el propio juego.
