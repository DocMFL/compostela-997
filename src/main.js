// Arranque: opciones, carga del mundo y bucle principal.
import '@fontsource/uncial-antiqua';
import '@fontsource/alegreya/400.css';
import '@fontsource/alegreya/400-italic.css';
import '@fontsource/alegreya/500.css';
import '@fontsource/alegreya/700.css';
import './ui/style.css';
import * as THREE from 'three';
import { CFG } from './render/assets.js';
import { U } from './render/textures.js';
import { Post } from './render/post.js';
import { World } from './world/world.js';
import { Audio } from './core/audio.js';
import { UI } from './ui/ui.js';
import { Game, store } from './game/game.js';

const opt = { dif: 'normal', calidad: 'alta', tex: 1, fov: 68, bright: 1, sens: 1, master: 0.8, music: 0.55, fx: 0.9, lock: true, bob: true, invY: false, voices: true, ...store.get('opciones', {}) };
const bar = document.querySelector('#carga i'), msg = document.querySelector('#carga p');

async function boot() {
  CFG.div = opt.tex; const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.domElement.className = 'mundo'; document.body.prepend(renderer.domElement);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = true;
  const cam = new THREE.PerspectiveCamera(opt.fov, innerWidth / innerHeight, 0.06, 2400), world = new World(renderer, cam), post = new Post(renderer), audio = new Audio();
  await Promise.all([world.build((p, m) => { bar.style.transform = `scaleX(${p})`; if (m) msg.textContent = m; }), document.fonts.load('20px "Uncial Antiqua"')]);
  let game;
  const quality = () => { post.setSize(innerWidth, innerHeight, opt.calidad); world.sky.setShadow({ baja: 1024, media: 1536, alta: 2048, ultra: 3072 }[opt.calidad]); U.uRelief.value = { baja: 0, media: 0.65, alta: 1, ultra: 1 }[opt.calidad]; const t = world.terrain; if (t.grass) t.grass.geometry.instanceCount = Math.floor(t.grassMax * { baja: 0.3, media: 0.55, alta: 0.82, ultra: 1 }[opt.calidad]); game?.applyCrowd?.(); };
  const apply = (k) => { store.set('opciones', opt); if (!k || k === 'calidad') quality(); audio.setVol({ master: opt.master, music: opt.music, fx: opt.fx }); audio.voices = opt.voices; if (k === 'fov') { cam.fov = opt.fov; cam.updateProjectionMatrix(); world.sky.updateFrustums(); } };
  const ui = new UI(document.querySelector('#ui'), opt, apply); game = new Game({ world, post, renderer, cam, audio, ui, opt }); apply(); window.game = game;
  addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); post.setSize(innerWidth, innerHeight); world.sky.updateFrustums(); });
  ui.title(); let last = performance.now(); const frame = (t) => { if (!window.manual) requestAnimationFrame(frame); const dt = (t - last) / 1000; last = t; if (dt > 0) game.tick(dt); }; window.resume = () => { window.manual = false; last = performance.now(); requestAnimationFrame(frame); };
  requestAnimationFrame((t) => { last = t; frame(t + 16); document.querySelector('#carga').classList.add('fuera'); setTimeout(() => document.querySelector('#carga').remove(), 1100); window.ready = true; });
}
boot().catch((e) => { console.error(e); msg.textContent = `No se ha podido cargar el juego: ${e.message}. Ábrelo con Jugar.bat (necesita un servidor local y WebGL 2).`; });
