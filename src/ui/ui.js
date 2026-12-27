// Interfaz: HUD, diálogos, inventario, mapa, diario, comercio y menús.
import { clamp, wrapAngle } from '../core/util.js';
import { ITEMS, SLOTS, SKILLS, PERKS } from '../game/data.js';
import { QUESTS, CODEX } from '../game/story.js';
import { xpFor, MIRROR } from '../game/player.js';
import { WORLD, WALL, ROADS, STREETS, RIVERS, HOUSES, PLACES, MARKERS } from '../world/layout.js';

const $ = (s, r = document) => r.querySelector(s), el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const hhmm = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
const SLOT_IC = { arma: '⚔', escudo: '⛨', arco: '➶', cabeza: '♛', torso: '◈', cota: '❖', manos: '✦', pies: '✣', capa: '❦' };
const CAT_IC = { Armas: '⚔', 'Ropa y armadura': '⛨', 'Comida y bebida': '♨', Alquimia: '❦', 'Útiles': '⚒', Valores: '❖', Importante: '✠' };
const TIPO = { arma: 'Armas', arco: 'Armas', flecha: 'Armas', escudo: 'Armas', torso: 'Ropa y armadura', cota: 'Ropa y armadura', cabeza: 'Ropa y armadura', pies: 'Ropa y armadura', manos: 'Ropa y armadura', capa: 'Ropa y armadura', comida: 'Comida y bebida', hierba: 'Alquimia', pocion: 'Alquimia', veneno: 'Alquimia', util: 'Útiles', mision: 'Importante', joya: 'Valores' };
const ORDEN = ['Armas', 'Ropa y armadura', 'Comida y bebida', 'Alquimia', 'Útiles', 'Valores', 'Importante'];
const TABS = [['inventario', 'Inventario', 'I'], ['mapa', 'Mapa', 'M'], ['diario', 'Diario', 'J'], ['habilidades', 'Habilidades', 'K'], ['cronica', 'Crónica', 'L']];
const KEYN = { KeyE: 'E', KeyF: 'F', KeyG: 'G' };
const stat = (id) => { const i = ITEMS[id], o = []; if (i.dmg) o.push(`Daño ${i.dmg}`); if (i.vel) o.push(`Rapidez ${Math.round(i.vel * 100)}`); if (i.alc) o.push(`Alcance ${i.alc.toFixed(1)} m`); if (i.def) o.push(`Defensa ${i.def}`); if (i.pen) o.push(`Penetración ${Math.round(i.pen * 100)} %`); if (i.food) o.push(`Alimento +${i.food}`); if (i.hp) o.push(`Salud +${i.hp}`); if (i.sta && i.t !== 'arma') o.push(`Energía +${i.sta}`); if (i.car) o.push(`Presencia +${i.car}`); if (i.sig) o.push(`Sigilo +${i.sig}`); o.push(`Peso ${i.w}`, `Valor ${i.v}`); return o.join(' · '); };

export class UI {
  constructor(root, opt, saveOpt) {
    this.root = root; this.opt = opt; this.saveOpt = saveOpt; this.blur = false; this.open = null; root.innerHTML = `
      <div id="hud" hidden><div id="brujula"><canvas width="560" height="46"></canvas></div><div id="wanted" hidden><small></small><div><i></i><i></i><i></i><i></i></div></div><div id="ojo"><i></i></div><div id="rival"><b></b><span><i></i></span></div>
        <div id="mira"></div><div id="rosa"><i data-d="0"></i><i data-d="1"></i><i data-d="2"></i><i data-d="3"></i><em></em></div>
        <div id="estado"><div class="bar vida"><i></i></div><div class="bar energia"><i></i></div><div class="mini"><span class="ham" title="Hambre"><i></i></span><span class="sue" title="Descanso"><i></i></span><span class="san">sangrando</span><span class="ven">veneno</span></div></div>
        <div id="arma"></div><div id="accion"></div><div id="hora"></div></div>
      <div id="notas" aria-live="polite"></div><div id="pregon" hidden aria-live="polite"></div><div id="flash"></div><div id="cartel"></div>
      <div id="charla" hidden><div class="banda"></div><div class="caja"><div class="quien"></div><p class="linea"></p><ol class="ops"></ol></div></div>
      <div id="cine" hidden><div class="barra arr"></div><div class="barra abj"></div><div class="titC"><b></b><small></small></div><div class="subC"><span class="habla"></span><p></p></div><div class="ctrlC"><em></em><span><kbd>Espacio</kbd> Siguiente · <kbd>Esc</kbd> Saltar</span></div></div>
      <div id="paneles"></div><div id="negro" hidden></div><div id="titulo" hidden></div>`;
    this.cmp = $('#brujula canvas', root).getContext('2d'); $('#charla', root).addEventListener('click', (e) => { const b = e.target.closest('.ops button'); if (b) this.g.choose(+b.dataset.i); else if (this.g.talk && !this.g.talk.opts) this.g.nextLine(); });
    $('#cine', root).addEventListener('click', () => this.g?.cinematics?.nextShot());
  }

  /* ---------- avisos ---------- */
  note(h, c = '', t = 4.5) { const n = el(`<div class="nota ${c}">${h}</div>`), b = $('#notas'); for (const x of [...b.children]) if (x.innerHTML === n.innerHTML) x.remove(); b.append(n); while (b.children.length > 5) b.firstChild.remove(); setTimeout(() => n.classList.add('fuera'), t * 1000); setTimeout(() => n.remove(), t * 1000 + 600); }
  bark(who, text) { if (!text) return; const p = $('#pregon'); clearTimeout(this.barkTimer); p.hidden = false; p.classList.remove('fuera'); p.innerHTML = `<b>${who}</b><span>«${text}»</span>`; void p.offsetWidth; this.barkTimer = setTimeout(() => { p.classList.add('fuera'); setTimeout(() => { if (p.classList.contains('fuera')) p.hidden = true; }, 500); }, 4200); }
  flash(t, c = '') { const f = $('#flash'); f.className = ''; void f.offsetWidth; f.textContent = t; f.className = 'on ' + c; }
  quest(a, b) { const c = $('#cartel'); c.className = ''; void c.offsetWidth; c.innerHTML = `<small>${a}</small><b>${b}</b>`; c.className = 'on'; }
  place(n) { this.quest('Has descubierto', n); }
  cineOn(v, title = '', sub = '') { const c = $('#cine'); c.hidden = !v; if (v) { $('#hud').hidden = true; $('#pregon').hidden = true; $('.titC b', c).textContent = title; $('.titC small', c).textContent = sub; $('.titC', c).hidden = !title && !sub; } }
  cineLine(speaker, text, step, total) { const c = $('#cine'); $('.habla', c).textContent = speaker || ''; $('.habla', c).hidden = !speaker; const p = $('.subC p', c); p.innerHTML = text || ''; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; $('.ctrlC em', c).textContent = total > 1 ? `${step} / ${total}` : ''; }

  /* ---------- HUD ---------- */
  hudOn(v) { $('#hud').hidden = !v; }
  prompt(o) { const h = (o || []).map(([k, t, , r]) => `<div class="${r ? 'robo' : ''} ${k ? '' : 'mudo'}">${k ? `<kbd>${KEYN[k]}</kbd>` : ''}${t}</div>`).join(''); if (h !== this.ph) { this.ph = h; $('#accion').innerHTML = h; } }
  hud(dt) {
    const g = this.g, P = g.player, on = g.mode === 'juego'; $('#hud').classList.toggle('quieto', !on); if (!on) { this.prompt([]); return; } if ((this.ht = (this.ht || 0) - dt) > 0) return; this.ht = 0.033; const w = (s, v) => ($(s).style.transform = `scaleX(${clamp(v)})`);
    w('#estado .vida i', P.hp / P.maxHp); w('#estado .energia i', P.sta / P.maxSta); $('#estado').classList.toggle('lleno', P.hp > P.maxHp - 1 && P.sta > P.maxSta - 1 && g.combat <= 0 && P.food > 25 && P.rest > 25); w('#estado .ham i', P.food / 100); w('#estado .sue i', P.rest / 100); $('#estado .ham').classList.toggle('mal', P.food < 25); $('#estado .sue').classList.toggle('mal', P.rest < 25); $('#estado .san').hidden = P.bleed <= 0; $('#estado .ven').hidden = P.poison <= 0;
    const it = P.bowOut ? `Arco · ${P.inv.flecha || 0} flechas` : P.drawn ? (P.equip.arma ? ITEMS[P.equip.arma].n + (P.equip.arma !== 'baston' ? ` · filo ${Math.round(P.filo[P.equip.arma] ?? 100)} %` : '') : 'Puños') : ''; if (it !== this.it) $('#arma').textContent = this.it = it;
    const hz = `Jornada ${g.day} · ${hhmm(g.hour)}`; if (hz !== this.hz) $('#hora').textContent = this.hz = hz; const rosa = $('#rosa'), L = P.lock, cm = P.drawn && (g.combat > 0 || P.block); rosa.hidden = !cm; $('#mira').className = P.bowOut ? (P.draw > 0.05 ? 'arco' : 'punto') : cm ? 'no' : 'punto'; if (P.bowOut) $('#mira').style.setProperty('--k', 46 - P.draw * 34 + 'px');
    const wl = g.wantedLevel || (g.bounty > 0 ? 1 : 0), wn = $('#wanted'); wn.hidden = wl <= 0;
    if (wl > 0) {
      wn.classList.toggle('huye', !!g.wantEvading);
      $('small', wn).textContent = ['', 'Requerido', 'Perseguido', 'Reo de sangre', 'Enemigo de Compostela'][wl] || 'Buscado';
      wn.querySelectorAll('i').forEach((q, i) => q.classList.toggle('on', i < wl));
    }
    if (cm) { const th = L?.atk && L.atk.ph !== 'recover' ? MIRROR[L.atk.dir] : -1; rosa.querySelectorAll('i').forEach((q, i) => (q.className = `${i === P.dir ? 'yo' : ''} ${i === th ? (L.atk.ph === 'strike' || L.atk.t < 0.2 ? 'ya' : 'riesgo') : ''}`)); rosa.classList.toggle('rip', P.ripT > 0); rosa.classList.toggle('par', P.block); }
    const R = $('#rival'); R.hidden = !L; if (L) { $('b', R).textContent = L.name; $('i', R).style.transform = `scaleX(${clamp(L.hp / L.maxHp)})`; }
    let s = 0, al = false; for (const a of g.near) if (a.alive && a.sus > 0 && g.hostile(a, P)) { s = Math.max(s, a.sus); if (a.state === 'alerta') al = true; } const oj = $('#ojo'); oj.className = P.crouch || s > 0.05 ? 'on' : ''; if (al) oj.classList.add('alerta'); $('i', oj).style.setProperty('--s', s); this.compass();
  }
  compass() {
    const c = this.cmp, W = 560, g = this.g, P = g.player, b = -P.yaw + Math.PI, X = (a) => { const d = wrapAngle(a - b); return Math.abs(d) < 1.15 ? W / 2 + (d / 1.15) * (W / 2) : null; }; c.clearRect(0, 0, W, 46); c.textAlign = 'center'; const fade = (x) => clamp(1.25 - Math.abs(x - W / 2) / (W / 2) * 1.2); c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 4;
    for (let i = 0; i < 24; i++) { const x = X((i * Math.PI) / 12); if (x === null) continue; c.globalAlpha = fade(x); if (i % 6 === 0) { c.font = '20px "Uncial Antiqua"'; c.fillStyle = i ? '#e8dcc0' : '#e2a24a'; c.fillText(['N', 'E', 'S', 'O'][i / 6], x, 21); } else { c.fillStyle = '#cbbd9a'; c.fillRect(x - 0.75, i % 3 ? 11 : 8, 1.5, i % 3 ? 5 : 10); } }
    for (const m of MARKERS) { if (!g.known.has(m.id)) continue; const q = PLACES[m.id], d = Math.hypot(q[0] - P.pos.x, q[1] - P.pos.z); if (d > 190 || d < 12) continue; const x = X(Math.atan2(q[0] - P.pos.x, -(q[1] - P.pos.z))); if (x === null) continue; c.globalAlpha = fade(x) * clamp(1.2 - d / 190) * 0.75; c.font = '14px Alegreya, serif'; c.fillStyle = m.celta ? '#9ad0a8' : '#d8ccae'; c.fillText(m.icon, x, 40); }
    for (const m of g.marks()) { const d = Math.hypot(m.p[0] - P.pos.x, m.p[1] - P.pos.z), a = Math.atan2(m.p[0] - P.pos.x, -(m.p[1] - P.pos.z)), k = wrapAngle(a - b), x = W / 2 + clamp(k / 1.15, -0.97, 0.97) * (W / 2), t = g.track === m.q; c.globalAlpha = t || m.main ? 1 : 0.7; c.fillStyle = t || m.main ? '#e9b44c' : '#a9c0c8'; c.beginPath(); c.moveTo(x, 25); c.lineTo(x + 6, 32); c.lineTo(x, 39); c.lineTo(x - 6, 32); c.fill(); if (Math.abs(k) < 0.35) { c.font = '13px Alegreya, serif'; c.fillText(`${Math.round(d)} m`, x + 24, 37); } } c.globalAlpha = 1;
  }

  /* ---------- diálogo ---------- */
  clean() { $('#notas').innerHTML = ''; $('#cartel').className = ''; $('#flash').className = ''; $('#pregon').hidden = true; }
  talkOn(v) { $('#charla').hidden = !v; $('#hud').hidden = v; if (v) { $('#notas').innerHTML = ''; $('#cartel').className = ''; $('#pregon').hidden = true; } if (v) document.exitPointerLock?.(); }
  line(n, t, x) { $('#charla .quien').innerHTML = n ? `${n}${t ? `<small>${t}</small>` : ''}` : ''; const l = $('#charla .linea'); l.innerHTML = x; l.className = 'linea' + (n ? '' : ' narra'); l.style.animation = 'none'; void l.offsetWidth; l.style.animation = ''; $('#charla .ops').innerHTML = '<li class="sigue">Espacio o clic para continuar</li>'; }
  options(o) { $('#charla .ops').innerHTML = o.map((q, i) => `<li><button data-i="${i}" class="${q.cls}"><b>${i + 1}</b><span>${q.t}</span>${q.tag ? `<em>${q.tag}</em>` : ''}</button></li>`).join(''); }

  /* ---------- paneles (estética Mozárabe / Códice Calixtino) ---------- */
  get P() { return $('#paneles'); }
  panel(id, html, cls = '') { this.closeSilent(); this.tab = null; const g = this.g; g.mode = 'panel'; this.blur = true; this.open = id; document.exitPointerLock?.(); const p = el(`<section class="panel ${id} ${cls}">${html}</section>`); this.P.append(p); this.onClose = null; return p; }
  closeSilent() { this.P.innerHTML = ''; this.open = null; this.blur = false; if (this.mirror) { this.mirror = false; const P = this.g.player; P.show(false); this.g.camHeld = false; } }
  closePanel() { if (!this.open) return; this.closeSilent(); this.onClose = null; if (this.after) { const f = this.after; this.after = null; f(); return; } this.g.enter(); }
  closeAll() { this.closeSilent(); this.after = null; this.onClose = null; $('#titulo').hidden = true; $('#negro').hidden = true; $('#cine').hidden = true; $('#pregon').hidden = true; this.titled = false; }
  /** Devuelve true si la tecla la consume la interfaz. */
  key(c) {
    if (!$('#negro').hidden) { if (['Space', 'Enter', 'KeyE', 'Escape'].includes(c)) this.nextSlide?.(); return true; } if (this.titled) return true;
    if (this.open) { if (c === 'Escape' || (this.tab && ({ inventario: 'KeyI', mapa: 'KeyM', diario: 'KeyJ', habilidades: 'KeyK', cronica: 'KeyL' }[this.tab] === c))) { if (this.open === 'pausa' && c !== 'Escape') return true; const f = this.onClose; this.onClose = null; if (f) f(); else this.closePanel(); } else if (this.tab) { const t = { KeyI: 'inventario', KeyM: 'mapa', KeyJ: 'diario', KeyK: 'habilidades', KeyL: 'cronica' }[c]; if (t) this.tabs(t); } else if (this.open === 'botin' && c === 'KeyE') this.takeAll?.(); return true; } return false;
  }
  tabs(t) {
    const g = this.g; if (!['juego', 'panel'].includes(g.mode)) return;
    const folio = ROM[TABS.findIndex(([k]) => k === t)] || 'I';
    const box = this.panel('tabla', `<div class="codex-bar"><span>✠ LIBER SANCTI IACOBI · COMPOSTELLA A.D. DCCCCXCVII</span><em>Fol. ${folio} · Jornada ${g.day}, ${hhmm(g.hour)}</em></div><nav>${TABS.map(([k, n, q], idx) => `<button data-t="${k}" class="${k === t ? 'on' : ''}"><i>${ROM[idx]}</i><kbd>${q}</kbd>${n}</button>`).join('')}<button class="x" data-x aria-label="Cerrar">✕</button></nav><div class="cuerpo ${t}"></div>`, t);
    this.tab = t; const of = this.closeSilent; box.addEventListener('click', (e) => { const b = e.target.closest('nav button'); if (!b) return; if ('x' in b.dataset) this.closePanel(); else this.tabs(b.dataset.t); }); g.audio.play('papel', null, 0.6); this[t]($('.cuerpo', box)); void of;
  }

  /* ---------- inventario ---------- */
  inventario(b) {
    const g = this.g, P = g.player; this.blur = false; if (!this.mirror) { this.mirror = true; g.mirrorCam(); }
    const draw = () => {
      const by = {}; for (const id in P.inv) (by[TIPO[ITEMS[id].t]] ??= []).push(id); const eq = new Set(Object.values(P.equip));
      b.innerHTML = `<div class="ficha"><div class="sello-tit"><small>NVNIVS · FILIVS AIRAS</small><h2>Nuño de Iria</h2></div><dl>${Object.entries(SLOTS).map(([s, n]) => `<div><dt><i>${SLOT_IC[s] || '·'}</i>${n}</dt><dd>${P.equip[s] ? `<button data-id="${P.equip[s]}">${ITEMS[P.equip[s]].n}</button>` : '—'}</dd></div>`).join('')}</dl><div class="stats-grid"><span><small>Armadura</small><b>${P.armor}</b></span><span><small>Presencia</small><b>${P.charm}</b></span><span><small>Sigilo</small><b>${P.stealth}</b></span></div><div class="vitals"><p><span>Salud</span><b>${Math.ceil(P.hp)}/${P.maxHp}</b></p><p><span>Alimento</span><b>${Math.round(P.food)} %</b></p><p><span>Descanso</span><b>${Math.round(P.rest)} %</b></p></div></div>
        <div class="lista"><header><span class="mon">❖ <b>${P.oro}</b> monedas</span> <span class="pes ${P.weight > P.maxW ? 'mal' : ''}">${P.weight.toFixed(1)} / ${P.maxW} de peso</span></header><div class="rollo">${ORDEN.filter((k) => by[k]).map((k) => `<h3><i>${CAT_IC[k] || '✦'}</i> ${k}</h3><ul>${by[k].map((id) => `<li><button data-id="${id}" class="${eq.has(id) ? 'eq' : ''} ${ITEMS[id].t === 'mision' ? 'rel' : ''}"><span>${ITEMS[id].n}</span>${P.inv[id] > 1 ? `<em>×${P.inv[id]}</em>` : ''}</button></li>`).join('')}</ul>`).join('')}</div><div class="deta"><i>Pasa el ratón por un objeto para leer su glosa. Clic para usarlo o equiparlo; clic derecho para soltarlo.</i></div></div>`;
    }; draw(); const det = (e) => { const q = e.target.closest('[data-id]'); if (!q) return; const i = ITEMS[q.dataset.id], f = P.filo[q.dataset.id]; $('.deta', b).innerHTML = `<b>${i.n}</b><small>${stat(q.dataset.id)}${f !== undefined ? ` · Filo ${Math.round(f)} %` : ''}</small><p>${i.d}</p>`; };
    b.onmouseover = det; b.onfocusin = det; b.onclick = (e) => { const q = e.target.closest('[data-id]'); if (!q) return; const y = $('.rollo', b).scrollTop; P.use(q.dataset.id); if (this.tab !== 'inventario' || !this.open) return; draw(); $('.rollo', b).scrollTop = y; }; b.oncontextmenu = (e) => { const q = e.target.closest('.lista [data-id]'); if (!q) return; e.preventDefault(); if (ITEMS[q.dataset.id].t === 'mision') return this.note('Esto no se tira.'); P.take(q.dataset.id); draw(); };
  }

  /* ---------- mapa iluminado estilo Beato / Códice Calixtino ---------- */
  drawMap() {
    if (this.mapC) return this.mapC;
    const S = 1000, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), T = this.g.world.terrain, k = S / (WORLD * 2), X = (v) => (v + WORLD) * k;
    const im = x.createImageData(S, S), d = im.data;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const wx = i / k - WORLD, wz = j / k - WORLD, h = T.heightAt(wx, wz);
      const sh = clamp(0.5 + (T.heightAt(wx - 2, wz - 2) - h) * 0.22, 0, 1);
      const n = (Math.sin(i * 12.98 + j * 78.2) * 43758.5) % 1, K = T.kindAt(wx, wz), w = h < 1.95;
      const p = (j * S + i) * 4, f = K[3] * 0.52;
      let r = 222, g = 198, b = 152;
      const s = (0.5 - sh) * 70 - Math.abs(n) * 10, ct = Math.abs(((h / 4) % 1) - 0.5) > 0.47 && h > 3 ? -18 : 0;
      r += s + ct - f * 66; g += s + ct - f * 38; b += s * 0.88 + ct - f * 52;
      if (w) { // Pigmento lapislázuli diluido estilo Beato mozárabe para ríos
        r = 72 - Math.abs(n) * 10; g = 104 - Math.abs(n) * 10; b = 132 - Math.abs(n) * 8;
      }
      d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const line = (l, w, col, dash = []) => { x.beginPath(); l.forEach(([a, b], i) => (i ? x.lineTo(X(a), X(b)) : x.moveTo(X(a), X(b)))); x.setLineDash(dash); x.lineWidth = w; x.strokeStyle = col; x.lineJoin = x.lineCap = 'round'; x.stroke(); x.setLineDash([]); };
    // Trazos de bosque iluminado en verdigris
    for (let i = 0; i < 1600; i++) { const a = Math.random() * 640 - 320, b = Math.random() * 640 - 320; if (T.kindAt(a, b)[3] < 0.48) continue; const q = X(a), r = X(b); x.strokeStyle = 'rgba(42,68,42,.58)'; x.lineWidth = 1.15; x.beginPath(); x.moveTo(q, r + 4.5); x.lineTo(q, r); x.moveTo(q - 3.2, r); x.quadraticCurveTo(q, r - 8.5, q + 3.2, r); x.closePath(); x.stroke(); }
    // Calzadas romanas (doble trazo rojo-ocre) y senderos celtas (punteados en verdigris)
    for (const [rk, r] of Object.entries(ROADS)) {
      if (rk === 'castro' || rk === 'santuario') line(r, 2.2, 'rgba(38,88,62,.75)', [6, 5]);
      else { line(r, 5, 'rgba(122,38,24,.45)'); line(r, 2.4, '#ead7a8'); }
    }
    // Recinto amurallado de Compostela
    x.beginPath(); WALL.forEach(([a, b], i) => (i ? x.lineTo(X(a), X(b)) : x.moveTo(X(a), X(b)))); x.closePath(); x.fillStyle = 'rgba(238,220,174,.74)'; x.fill();
    for (const r of STREETS) line(r, 3, 'rgba(130,84,42,.48)');
    line([...WALL, WALL[0]], 6, '#382012'); line([...WALL, WALL[0]], 2.2, '#c89a42');
    for (const [a, b] of WALL) { x.fillStyle = '#5a1e16'; x.strokeStyle = '#d9a441'; x.lineWidth = 1; x.fillRect(X(a) - 4.5, X(b) - 4.5, 9, 9); x.strokeRect(X(a) - 4.5, X(b) - 4.5, 9, 9); }
    const box = (a, b, r, w, h, col) => { x.save(); x.translate(X(a), X(b)); x.rotate(-r); x.fillStyle = col; x.strokeStyle = '#2a160a'; x.lineWidth = 1; x.fillRect((-w * k) / 2, (-h * k) / 2, w * k, h * k); x.strokeRect((-w * k) / 2, (-h * k) / 2, w * k, h * k); x.restore(); };
    for (const [a, b, r, w, h] of HOUSES) box(a, b, r, w, h, '#8a5832');
    for (const [q, w, h] of [['basilica', 34, 15], ['palacio', 18, 10], ['antealtares', 12, 14], ['pinario', 18, 10], ['taberna', 12, 9], ['herreria', 7, 9], ['vimara', 8, 11], ['gonzalo', 10, 8]]) box(...PLACES[q], 0, w, h, q === 'basilica' ? '#962218' : q === 'palacio' || q === 'antealtares' || q === 'pinario' ? '#244068' : '#6a4022');
    // Círculos megalíticos y castrexos dibujados a pluma sobre el pergamino
    const ring = (id, rad) => { const [px, pz] = PLACES[id]; x.save(); x.strokeStyle = 'rgba(32,88,62,.85)'; x.lineWidth = 2; x.setLineDash([4, 3]); x.beginPath(); x.arc(X(px), X(pz), rad, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(X(px), X(pz), rad * 0.55, 0, Math.PI * 2); x.stroke(); x.restore(); };
    ring('castro', 26); ring('mamoa', 17); ring('petroglifos', 16); ring('santuario', 18);
    // Rotulación caligráfica de ríos, caminos y montes
    x.font = 'italic 18px Alegreya, serif'; x.fillStyle = 'rgba(24,46,74,.88)';
    const lab = (t, a, b, r, col) => { x.save(); x.translate(X(a), X(b)); x.rotate(r); x.textAlign = 'center'; if (col) x.fillStyle = col; x.fillText(t, 0, 0); x.restore(); };
    lab('Flvmen Sar', 174, 40, 1.75); lab('Flvmen Sarela', -166, -70, 1.6);
    lab('Via ad Iriam Flaviam', -34, 262, -1.35, 'rgba(90,32,20,.78)'); lab('Iter Francorum', 262, -6, 0.1, 'rgba(90,32,20,.78)');
    lab('Montes Gallaeciae', -118, -238, 0, 'rgba(34,74,50,.82)');
    // Viñeta cálida de pergamino envejecido
    const v = x.createRadialGradient(S / 2, S / 2, S * 0.4, S / 2, S / 2, S * 0.74); v.addColorStop(0, 'rgba(60,34,10,0)'); v.addColorStop(1, 'rgba(54,28,8,.52)'); x.fillStyle = v; x.fillRect(0, 0, S, S);
    // Marco doble iluminado mozárabe (bermellón, lapislázuli y oro)
    x.strokeStyle = '#8f2218'; x.lineWidth = 10; x.strokeRect(12, 12, S - 24, S - 24);
    x.strokeStyle = '#1c3557'; x.lineWidth = 4; x.strokeRect(22, 22, S - 44, S - 44);
    x.strokeStyle = '#d9a441'; x.lineWidth = 2; x.strokeRect(27, 27, S - 54, S - 54);
    // Cartela superior estilo Códice Calixtino
    x.fillStyle = '#1c3557'; x.fillRect(S / 2 - 235, 16, 470, 34);
    x.strokeStyle = '#d9a441'; x.lineWidth = 2; x.strokeRect(S / 2 - 235, 16, 470, 34);
    x.font = '18px "Uncial Antiqua", serif'; x.fillStyle = '#f2d07a'; x.textAlign = 'center';
    x.fillText('✠ TERRA COMPOSTELLANA · A.D. DCCCCXCVII ✠', S / 2, 39);
    // Rosa de los vientos mozárabe en la esquina inferior derecha
    const rx = S - 102, ry = S - 102;
    x.save(); x.translate(rx, ry);
    x.beginPath(); x.arc(0, 0, 44, 0, Math.PI * 2); x.fillStyle = 'rgba(234,218,176,.88)'; x.fill(); x.strokeStyle = '#1c3557'; x.lineWidth = 2.5; x.stroke();
    x.beginPath(); x.arc(0, 0, 36, 0, Math.PI * 2); x.strokeStyle = '#d9a441'; x.lineWidth = 1.5; x.stroke();
    for (let i = 0; i < 8; i++) {
      x.save(); x.rotate((i * Math.PI) / 4);
      const len = i % 2 === 0 ? 40 : 27;
      x.beginPath(); x.moveTo(0, -len); x.lineTo(7, 0); x.lineTo(0, 4); x.closePath(); x.fillStyle = i === 0 ? '#962218' : i % 2 === 0 ? '#1c3557' : '#c69334'; x.fill();
      x.beginPath(); x.moveTo(0, -len); x.lineTo(-7, 0); x.lineTo(0, 4); x.closePath(); x.fillStyle = i === 0 ? '#d9a441' : '#e6d4a4'; x.fill();
      x.restore();
    }
    x.font = '13px "Uncial Antiqua", serif'; x.fillStyle = '#962218'; x.textAlign = 'center'; x.fillText('N', 0, -48);
    x.fillStyle = '#1c3557'; x.fillText('S', 0, 58); x.fillText('E', 54, 4); x.fillText('O', -54, 4);
    x.restore();
    return (this.mapC = c);
  }
  mapa(b) {
    const g = this.g, P = g.player, c = this.drawMap(), pc = (v) => ((v + WORLD) / (WORLD * 2)) * 100, w = el('<div class="carta"><div class="hoja"></div></div>'), h = $('.hoja', w); h.append(c);
    for (const m of MARKERS) if (g.known.has(m.id)) { const [x, z] = PLACES[m.id]; h.append(el(`<button class="sitio ${m.celta ? 'celta' : ''}" data-m="${m.id}" style="left:${pc(x)}%;top:${pc(z)}%"><i>${m.icon}</i><span>${m.name}</span></button>`)); }
    for (const m of g.marks()) h.append(el(`<div class="meta ${m.main ? '' : 'sec'}" style="left:${pc(m.p[0])}%;top:${pc(m.p[1])}%" title="${QUESTS[m.q].n}"></div>`));
    h.append(el(`<div class="aqui" style="left:${pc(P.pos.x)}%;top:${pc(P.pos.z)}%;transform:translate(-50%,-50%) rotate(${-P.yaw + Math.PI}rad)"></div>`));
    b.append(w, el('<p class="tip"><span><b>✠</b> Villa y templos · <b class="vc">◎</b> Lugares celtas y castrexos · <b class="vo">◆</b> Misión principal · <b class="va">◆</b> Encargo</span> · Clic en un lugar conocido para viajar. Rueda para acercar, arrastra para mover.</p>'));
    let z = 1.6, ox = 0, oy = 0, drag = null, moved = 0; const S = () => w.clientWidth, H = () => w.clientHeight, sz = () => Math.max(S(), H()), ap = () => { const s = sz() * z; ox = clamp(ox, S() - s, 0); oy = clamp(oy, H() - s, 0); h.style.cssText = `width:${s}px;height:${s}px;left:${ox}px;top:${oy}px`; }; const ctr = () => { const s = sz() * z; ox = S() / 2 - (pc(P.pos.x) / 100) * s; oy = H() / 2 - (pc(P.pos.z) / 100) * s; ap(); }; requestAnimationFrame(ctr);
    w.onwheel = (e) => { e.preventDefault(); const r = w.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, o = z; z = clamp(z * (e.deltaY < 0 ? 1.18 : 0.85), 1, 5); ox = mx - ((mx - ox) * z) / o; oy = my - ((my - oy) * z) / o; ap(); }; w.onpointerdown = (e) => { drag = [e.clientX - ox, e.clientY - oy]; moved = 0; }; w.onpointermove = (e) => { if (!drag) return; moved += Math.abs(e.movementX) + Math.abs(e.movementY); ox = e.clientX - drag[0]; oy = e.clientY - drag[1]; ap(); }; w.onpointerup = w.onpointerleave = () => (drag = null); h.onclick = (e) => { const q = e.target.closest('.sitio'); if (q && moved < 6) g.travel(q.dataset.m); };
  }

  /* ---------- diario, habilidades, crónica ---------- */
  diario(b) {
    const g = this.g, ids = Object.keys(g.quests).sort((a, c) => (g.quests[a] >= 100) - (g.quests[c] >= 100) || (QUESTS[c].main || 0) - (QUESTS[a].main || 0)); let sel = g.track ?? ids[0];
    const draw = () => {
      const v = g.quests[sel], st = QUESTS[sel]?.st[v];
      b.innerHTML = `<div class="indice"><div class="rubrica">CHRONICA ITINERIS</div>${ids.map((q) => `<button data-q="${q}" class="${q === sel ? 'on' : ''} ${g.quests[q] >= 100 ? 'hecha' : ''} ${QUESTS[q].main ? 'pri' : 'sec'}"><small>${QUESTS[q].main ? '✠ Crónica principal' : '◎ Encargo y leyenda'}${g.quests[q] >= 100 ? ' · cumplida' : ''}</small>${QUESTS[q].n}</button>`).join('') || '<p>Nada que contar todavía.</p>'}</div><div class="hoja2">${sel ? `<div class="rubrica">${QUESTS[sel].main ? '✠ HISTORIA COMPOSTELLANA' : '◎ CANTIGA Y ENCARGO'}</div><h2>${QUESTS[sel].n}</h2><div class="orn">❧ ✠ ❧</div>${st?.obj ? `<p class="obj">${st.obj}</p>` : ''}${g.log.filter((l) => l.q === sel).reverse().map((l, idx) => `<article><small>Jornada ${l.d}, ${hhmm(l.h)}</small><p class="${idx === 0 ? 'cap' : ''}">${l.t ?? QUESTS[sel].st[l.v].txt}</p></article>`).join('')}` : ''}</div>`;
    };
    draw(); b.onclick = (e) => { const q = e.target.closest('[data-q]'); if (!q) return; sel = q.dataset.q; if (g.quests[sel] < 100) g.track = sel; draw(); };
  }
  habilidades(b) {
    const g = this.g, P = g.player, draw = () => { b.innerHTML = `<div class="skills"><div class="rubrica span2">✠ ARTES ET VIRTVTES</div>${Object.entries(SKILLS).map(([k, [n, d]]) => { const s = P.skills[k]; return `<div class="sk-card"><h3>${n}<b>${s.l}</b></h3><span class="xp"><i style="transform:scaleX(${clamp(s.xp / xpFor(s.l))})"></i></span><p>${d}</p></div>`; }).join('')}</div><div class="perks"><div class="rubrica">✦ DONA ET FAMA</div><h2>Talentos <small>${P.points ? `${P.points} por elegir` : 'Ganas uno cada tres subidas'}</small></h2>${Object.entries(PERKS).map(([k, [n, d]]) => `<button data-p="${k}" class="${P.perks.has(k) ? 'on' : ''}" ${P.perks.has(k) || !P.points ? 'disabled' : ''}><b>${P.perks.has(k) ? '✦ ' : ''}${n}</b>${d}</button>`).join('')}<p class="rep"><b>Fama en Compostela</b> — Vecinos ${g.reput.ciudad | 0} · Guardia ${g.reput.guardia | 0} · Iglesia ${g.reput.iglesia | 0}${g.bounty ? ` · <span class="mal">Multa pendiente: ${g.bounty}</span>` : ''}</p></div>`; }; draw(); b.onclick = (e) => { const q = e.target.closest('[data-p]'); if (!q || q.disabled) return; P.perks.add(q.dataset.p); P.points--; g.audio.play('nivel'); draw(); };
  }
  cronica(b) {
    let i = 0;
    const draw = () => (b.innerHTML = `<div class="indice"><div class="rubrica">CODEX CALIXTINVS</div>${CODEX.map(([t], k) => `<button data-c="${k}" class="${k === i ? 'on' : ''}"><small>Cap. ${ROM[k] || k + 1}</small>${t}</button>`).join('')}</div><div class="hoja2"><div class="rubrica">✠ LIBER SANCTI IACOBI · CAP. ${ROM[i] || i + 1}</div><h2>${CODEX[i][0]}</h2><div class="orn">❧ ✠ ❧</div><p class="cap">${CODEX[i][1]}</p></div>`);
    draw(); b.onclick = (e) => { const q = e.target.closest('[data-c]'); if (q) { i = +q.dataset.c; draw(); } };
  }

  /* ---------- botín y comercio ---------- */
  loot(name, it, onTake) {
    this.tab = null; const g = this.g, P = g.player, b = this.panel('botin', `<h2>${name}</h2><ul></ul><div class="fila"><button class="b" data-all><kbd>E</kbd> Coger todo</button><button class="b" data-x>Cerrar</button></div>`), draw = () => { $('ul', b).innerHTML = Object.entries(it).filter(([, n]) => n > 0).map(([id, n]) => `<li><button data-id="${id}"><span>${id === '_oro' ? 'Monedas' : ITEMS[id].n}</span><em>${n > 1 || id === '_oro' ? `×${n}` : ''}</em></button></li>`).join('') || '<li class="vacio">Vacío</li>'; };
    const take = (id) => { const n = it[id]; if (!n) return; delete it[id]; P.give(id, n); g.audio.play(id === '_oro' ? 'moneda' : 'coger'); if (id === '_oro') this.note(`+${n} monedas`, 'mini', 2.5); onTake?.(id); }; draw(); this.takeAll = () => { for (const id of Object.keys(it)) if (this.open === 'botin') take(id); this.closePanel(); }; b.onclick = (e) => { const q = e.target.closest('button'); if (!q) return; if ('all' in q.dataset) this.takeAll(); else if ('x' in q.dataset) this.closePanel(); else { take(q.dataset.id); draw(); } }; this.blur = false;
  }
  price(id, buy) { const g = this.g, o = g.player.lvl('oratoria'), r = clamp(g.reput.ciudad / 100, -0.3, 0.2), v = ITEMS[id].v; return Math.max(buy ? 1 : 0, Math.round(v * (buy ? 1.45 - o * 0.025 - r : 0.38 + o * 0.02 + r * 0.5))); }
  trade(a, done) {
    this.tab = null; const g = this.g, P = g.player, b = this.panel('trato', '<h2></h2><div class="dos"></div><div class="deta"></div><div class="fila"><button class="b" data-x>Terminar</button></div>'); this.after = done; const draw = () => { const y = [...b.querySelectorAll('.rollo')].map((r) => r.scrollTop); $('h2', b).textContent = `Comercio con ${a.name}`; const col = (inv, buy, t, oro) => `<div><header>${t}<b>${oro} monedas</b></header><div class="rollo"><ul>${Object.keys(inv).filter((id) => inv[id] > 0 && ITEMS[id].t !== 'mision').map((id) => { const p = this.price(id, buy); return `<li><button data-id="${id}" data-b="${buy ? 1 : 0}" class="${(buy ? P.oro : a.oro) < p || (!buy && !p) ? 'no' : ''} ${!buy && Object.values(P.equip).includes(id) ? 'eq' : ''}"><span>${ITEMS[id].n}</span>${inv[id] > 1 ? `<em>×${inv[id]}</em>` : ''}<b>${p}</b></button></li>`; }).join('')}</ul></div></div>`; $('.dos', b).innerHTML = col(a.stock, true, a.name, a.oro) + col(P.inv, false, 'Nuño', P.oro); b.querySelectorAll('.rollo').forEach((r, i) => (r.scrollTop = y[i] || 0)); };
    draw(); b.onmouseover = (e) => { const q = e.target.closest('[data-id]'); if (q) $('.deta', b).innerHTML = `<b>${ITEMS[q.dataset.id].n}</b><small>${stat(q.dataset.id)}</small><p>${ITEMS[q.dataset.id].d}</p>`; }; b.onclick = (e) => { const q = e.target.closest('button'); if (!q) return; if ('x' in q.dataset) return this.closePanel(); const id = q.dataset.id, buy = q.dataset.b === '1', p = this.price(id, buy), n = id === 'flecha' && e.shiftKey ? 10 : 1; for (let i = 0; i < n; i++) { if (buy) { if (P.oro < p || !(a.stock[id] > 0)) break; P.oro -= p; a.oro += p; a.stock[id]--; P.give(id); } else { if (!p || a.oro < p || !P.take(id)) break; P.oro += p; a.oro -= p; a.stock[id] = (a.stock[id] || 0) + 1; } } P.xp('oratoria', 1); g.audio.play('moneda'); draw(); };
  }

  /* ---------- esperar y dormir ---------- */
  waitPanel(sleep) { this.tab = null; const g = this.g, b = this.panel('espera', `<h2>${sleep ? 'Dormir' : 'Esperar'}</h2><p class="hasta"></p><input type="range" min="1" max="12" value="${sleep ? 8 : 2}" aria-label="Horas"><div class="fila"><button class="b oro" data-ok>${sleep ? 'Dormir y guardar' : 'Esperar'}</button><button class="b" data-x>Cancelar</button></div>`), r = $('input', b), d = () => { const h = (g.hour + +r.value) % 24; $('.hasta', b).textContent = `${r.value} ${r.value === '1' ? 'hora' : 'horas'}, hasta las ${hhmm(h)}`; }; d(); r.oninput = d; r.focus(); b.onclick = (e) => { const q = e.target.closest('button'); if (!q) return; const h = +r.value; this.closePanel(); if ('ok' in q.dataset) sleep ? g.sleep(h, true) : g.wait(h); }; }

  /* ---------- transiciones y láminas ---------- */
  black(l, done, hold = 0) { const g = this.g; g.mode = 'slides'; this.hudOn(false); this.run(l, () => { const k = this.runs; done(); g.fadeK = 1; if (g.mode === 'slides' && this.runs === k) g.enter(); }, hold); }
  slides(l, done) { this.run(l, done, 0); }
  run(l, done, hold) {
    document.exitPointerLock?.(); const n = $('#negro'), id = (this.runs = (this.runs || 0) + 1); n.hidden = false; n.classList.remove('sale'); let i = -1, t = 0, busy = false; const show = () => { n.innerHTML = `<p>${l[i].replace(/^#/, '')}</p>${hold ? '' : '<small>Espacio o clic</small>'}`; }; this.nextSlide = () => { if (busy) return; if (++i >= l.length) { busy = true; clearTimeout(t); n.onclick = null; this.nextSlide = null; n.classList.add('sale'); setTimeout(() => { if (this.runs !== id) return; n.hidden = true; n.classList.remove('sale'); n.innerHTML = ''; }, 500); done(); return; } show(); if (hold) t = setTimeout(() => this.nextSlide?.(), hold * 1000); }; n.onclick = () => this.nextSlide?.(); this.nextSlide();
  }

  /* ---------- menús ---------- */
  title() {
    const g = this.g, s = g.saves(); this.closeAll(); this.titled = true; this.hudOn(false); const t = $('#titulo'); t.hidden = false; t.innerHTML = `<div class="velo"></div><div class="tit"><h1>Compostela<b>997</b></h1><p>La campana de Airas</p><nav>${s.length ? '<button data-a="seguir">Continuar</button>' : ''}<button data-a="nueva">Nueva partida</button>${s.length ? '<button data-a="cargar">Cargar partida</button>' : ''}<button data-a="opciones">Opciones</button><button data-a="controles">Controles</button><button data-a="cronica">Crónica histórica</button></nav></div><div class="lado"></div>`; const side = $('.lado', t);
    t.onclick = (e) => { const b = e.target.closest('[data-a]'); if (!b) return; g.audio.start(); const a = b.dataset.a; if (a === 'seguir') { g.load(0); } else if (a === 'nueva') { t.hidden = true; this.titled = false; g.newGame(); } else if (a === 'cargar') this.saveList(side); else if (a === 'opciones') this.options2(side); else if (a === 'controles') side.innerHTML = this.controls(); else if (a === 'cronica') side.innerHTML = `<h2>Crónica</h2>${CODEX.map(([k, x]) => `<h3>${k}</h3><p>${x}</p>`).join('')}`; side.className = 'lado on'; };
  }
  menuFade(k) { if (this.titled) $('#titulo .velo')?.style.setProperty('--f', 1 - k); }
  saveList(box) { const s = this.g.saves(); box.innerHTML = `<h2>Partidas</h2>${s.map((q, i) => `<button class="partida" data-s="${i}"><b>${q.name}</b><small>${q.slot === 'auto' ? 'Automática' : 'Manual'} · jornada ${q.day}, ${hhmm(q.hour)} · ${new Date(q.t).toLocaleString('es')}</small></button>`).join('') || '<p>No hay partidas guardadas.</p>'}`; box.onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) { e.stopPropagation(); box.onclick = null; this.g.load(+b.dataset.s); } }; }
  controls() { return `<h2>Controles</h2><dl class="teclas">${[['WASD', 'Moverse'], ['Ratón', 'Mirar; en combate, elegir la dirección del golpe'], ['Mayús', 'Correr'], ['C', 'Agacharse (sigilo)'], ['Espacio', 'Saltar'], ['E / F / G', 'Interactuar / acción alternativa / robar por la espalda'], ['Clic izq.', 'Golpear · tensar el arco'], ['Clic der.', 'Parar · destensar el arco'], ['R', 'Desenvainar o envainar'], ['B', 'Arco'], ['T', 'Antorcha'], ['Q', 'Vendarse o tomar un bálsamo'], ['Tab', 'Cambiar de rival'], ['Z', 'Esperar'], ['I M J K L', 'Inventario, mapa, diario, habilidades, crónica'], ['Esc', 'Pausa']].map(([a, b]) => `<div><dt><kbd>${a}</kbd></dt><dd>${b}</dd></div>`).join('')}</dl><h3>Combate</h3><p>Para justo cuando el golpe rival brille en rojo: conseguirás una <b>parada perfecta</b> y tu siguiente golpe no se podrá bloquear. Con Armas 5, ataca en ese instante y en la misma dirección para dar un <b>golpe maestro</b>. Si te quedas sin energía, te rompen la guardia.</p>`; }
  options2(box) {
    const o = this.opt, sel = (k, n, l) => `<label>${n}<select data-k="${k}">${l.map(([v, t]) => `<option value="${v}" ${String(o[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`, ran = (k, n, a, b, s) => `<label>${n}<input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${o[k]}"></label>`, chk = (k, n) => `<label class="chk"><input type="checkbox" data-k="${k}" ${o[k] ? 'checked' : ''}>${n}</label>`;
    box.innerHTML = `<h2>Opciones</h2><div class="opc">${sel('dif', 'Dificultad', [['historia', 'Historia'], ['normal', 'Normal'], ['dura', 'Dura']])}${sel('calidad', 'Calidad gráfica', [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta'], ['ultra', 'Ultra']])}${sel('tex', 'Texturas (recarga)', [[1, 'Máxima'], [2, 'Media'], [4, 'Baja']])}${ran('fov', 'Campo de visión', 55, 90, 1)}${ran('bright', 'Brillo', 0.7, 1.6, 0.05)}${ran('sens', 'Sensibilidad', 0.2, 3, 0.05)}${ran('master', 'Volumen general', 0, 1, 0.05)}${ran('music', 'Música', 0, 1, 0.05)}${ran('fx', 'Efectos', 0, 1, 0.05)}${chk('lock', 'Fijar al rival en combate')}${chk('bob', 'Balanceo de la cámara')}${chk('invY', 'Invertir eje vertical')}${chk('voices', 'Voces de personajes y narración')}</div>`;
    box.oninput = (e) => { const i = e.target, k = i.dataset.k; if (!k) return; const v = i.type === 'checkbox' ? i.checked : i.type === 'range' || k === 'tex' ? +i.value : i.value; o[k] = v; this.saveOpt(k); if (k === 'tex' && e.type === 'input') this.note('La resolución de texturas cambiará al recargar la página.'); };
  }
  pause() { if (this.open || !['juego'].includes(this.g.mode)) return; this.tab = null; const g = this.g, b = this.panel('pausa', '<div class="izq"><h2>Pausa</h2><button data-a="seguir">Seguir</button><button data-a="cargar">Cargar partida</button><button data-a="opciones">Opciones</button><button data-a="controles">Controles</button><button data-a="salir">Salir al título</button><p>Se guarda al dormir, al beber hidromiel de romero y al avanzar la historia.</p></div><div class="lado on"></div>'), side = $('.lado', b); side.innerHTML = this.controls(); b.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; side.oninput = side.onclick = null; if (a === 'seguir') this.closePanel(); else if (a === 'cargar') this.saveList(side); else if (a === 'opciones') this.options2(side); else if (a === 'controles') side.innerHTML = this.controls(); else if (a === 'salir') { g.mode = 'menu'; this.title(); } }); }
  death() { this.tab = null; const g = this.g, b = this.panel('muerte', `<h2>Has muerto</h2><p>${g.pick(['Compostela tendrá que defenderse sin campanero.', 'En algún sitio, una campana espera a quien la toque.', 'Ordoño manda cavar otra. Ya no pregunta el nombre.'])}</p><div class="fila"><button class="b oro" data-a="c">Volver a la última partida guardada</button><button class="b" data-a="t">Título</button></div>`); this.onClose = () => {}; b.onclick = (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'c') { if (g.saves().length) g.load(0); else { this.closeAll(); g.newGame(); } } else if (a === 't') { g.mode = 'menu'; this.title(); } }; }
}
