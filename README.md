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

## Contenido

Seis misiones principales con tres finales a elegir (el duelo se puede ganar o perder), cuatro secundarias, un traidor al que se puede acusar mal, vecinos con horarios, delitos y calabozo, comercio, cerraduras, alquimia, dados y tiro con arco. La **crónica** del juego separa lo documentado, lo que es tradición y lo inventado (la defensa de la muralla es ficción: la ciudad fue evacuada antes).

## Desarrollo

`npm run dev`, `npm run build`, `npm test`. Three.js y Vite, sin motor.

- `src/world` terreno, ciudad, edificios, vegetación · `src/render` cielo, materiales, posproceso · `src/characters` cuerpos, ropa, animación
- `src/game` reglas, historia, personajes, minijuegos · `src/ui` interfaz · `tools/activos` scripts con los que se prepararon texturas y modelos

## Créditos

- Texturas y modelos fotogramétricos: [Poly Haven](https://polyhaven.com) (CC0).
- Cuerpos, pieles y pelo: [MakeHuman](http://www.makehumancommunity.org) (CC0).
- Tipografías Uncial Antiqua y Alegreya (SIL OFL), vía Fontsource.
- Sonido y música: sintetizados en tiempo real por el propio juego.
