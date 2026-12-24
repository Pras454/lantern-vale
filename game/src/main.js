// Lantern Vale — an open-world courier game. Walk or ride the sail-cart
// across one big valley, follow the gold route from landmark to landmark,
// talk to the people who live there, gather waystars, and bring the last
// parcel home to Emberwick Village before the lanterns are lit.
import { WORLD, LANDMARKS, TASKS, NPCS, buildDecor, landmarkById } from './world.js';
import { drawWorld, drawMap, label, roundRect } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  mode: shot ? 'play' : 'title', // title | play | map | win
  player: { x: 620, y: 1560, vx: 0, vy: 0, facing: 1, walk: 0, speed: 0 },
  riding: false,
  cart: { x: 700, y: 1585 },
  taskIndex: 0,
  target: landmarkById(TASKS[0].to),
  stars: 0,
  coins: 0,
  stamina: 1,
  dayT: 0.34,
  startedAt: performance.now(),
  finishedIn: null,
  toast: '',
  toastUntil: 0,
  talk: null,
  decor: buildDecor(),
  npcs: NPCS.map((n) => ({ ...n, phase: Math.random() * 9 })),
  keys: new Set(),
  pointer: null,
};

const cam = { x: 0, y: 0 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let view = { w: 1280, h: 800 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view = { w: window.innerWidth, h: window.innerHeight };
  canvas.width = view.w * dpr;
  canvas.height = view.h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Screenshot staging: each shot is a real frame of the live game, posed at
// a landmark so the cover, route, map and cart all show in the dossier.
if (shot === 'cover') {
  state.mode = 'title';
  placeAt(620, 1560);
} else if (shot === 'route') {
  placeAt(1040, 1040);
  state.taskIndex = 0;
  state.target = landmarkById('windmill');
  state.stars = 6; state.coins = 45;
  toast('Deliver a sack of star-wheat to Old Mill Hill');
} else if (shot === 'map') {
  placeAt(2050, 1240);
  state.taskIndex = 3;
  state.target = landmarkById('market');
  state.mode = 'map';
} else if (shot === 'cart') {
  placeAt(3165, 1330);
  state.riding = true;
  state.player.facing = 1;
  state.taskIndex = 5;
  state.target = landmarkById('lighthouse');
  state.stars = 17; state.coins = 160;
  toast('Riding the sail-cart up the coast road');
}

function placeAt(x, y) {
  state.player.x = x; state.player.y = y;
  cam.x = clamp(x - view.w / 2, 0, Math.max(0, WORLD.w - view.w));
  cam.y = clamp(y - view.h / 2, 0, Math.max(0, WORLD.h - view.h));
}
function toast(text, seconds = 4.5) {
  state.toast = text;
  state.toastUntil = performance.now() / 1000 + seconds;
  statusEl.textContent = text;
}

// ---- input ---------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (state.mode === 'title' && (k === 'enter' || k === ' ')) return startGame();
  if (state.mode === 'win' && (k === 'enter' || k === 'r')) return restart();
  if (k === 'm') state.mode = state.mode === 'map' ? 'play' : 'map';
  if (k === 'escape' && state.mode === 'map') state.mode = 'play';
  if (k === 'e') interact();
  if (k === 'r' && state.mode === 'play') toggleCart();
  state.keys.add(k);
});
window.addEventListener('keyup', (e) => state.keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointerdown', (e) => {
  if (state.mode === 'title') return startGame();
  if (state.mode === 'win') return restart();
  if (state.mode === 'map') { state.mode = 'play'; return; }
  state.pointer = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', (e) => {
  if (state.pointer) state.pointer = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointerup', () => { state.pointer = null; });

function startGame() {
  state.mode = 'play';
  state.startedAt = performance.now();
  toast('First parcel: star-wheat for Old Mill Hill. Follow the gold route!');
}
function restart() {
  state.player.x = 620; state.player.y = 1560;
  state.riding = false; state.taskIndex = 0;
  state.target = landmarkById(TASKS[0].to);
  state.stars = 0; state.coins = 0; state.finishedIn = null;
  state.decor = buildDecor();
  state.mode = 'play';
  state.startedAt = performance.now();
  toast('A new day, a new route. The vale is yours again.');
}

function toggleCart() {
  if (state.riding) {
    state.riding = false;
    state.cart = { x: state.player.x + 60, y: state.player.y + 20 };
    toast('You hop off the sail-cart. It waits where you left it.');
  } else if (Math.hypot(state.player.x - state.cart.x, state.player.y - state.cart.y) < 150) {
    state.riding = true;
    toast('Sail up! The cart crosses the vale three times faster.');
  } else {
    toast('The sail-cart is parked elsewhere — its bell icon marks the map edge.');
  }
}

function interact() {
  if (state.mode !== 'play') return;
  const p = state.player;
  for (const npc of state.npcs) {
    if (Math.hypot(p.x - npc.x, p.y - npc.y) < 110) {
      state.talk = { name: npc.name, line: npc.line, until: performance.now() / 1000 + 4 };
      return;
    }
  }
  toggleCart();
}

// ---- simulation ----------------------------------------------------------
let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  const t = nowMs / 1000;
  if (state.mode === 'play') step(dt, t);
  // Camera glides after the courier and never leaves the vale.
  const tx = clamp(state.player.x - view.w / 2, 0, Math.max(0, WORLD.w - view.w));
  const ty = clamp(state.player.y - view.h / 2, 0, Math.max(0, WORLD.h - view.h));
  cam.x += (tx - cam.x) * Math.min(1, dt * 5);
  cam.y += (ty - cam.y) * Math.min(1, dt * 5);
  drawWorld(ctx, { cam, w: view.w, h: view.h }, state, t);
  if (state.mode === 'map') drawMap(ctx, view, state, t);
  else if (state.mode === 'play') drawHud(t);
  if (state.mode === 'title') drawTitle(t);
  if (state.mode === 'win') drawWin(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function step(dt, t) {
  const p = state.player;
  let dx = 0, dy = 0;
  const k = state.keys;
  if (k.has('a') || k.has('arrowleft')) dx -= 1;
  if (k.has('d') || k.has('arrowright')) dx += 1;
  if (k.has('w') || k.has('arrowup')) dy -= 1;
  if (k.has('s') || k.has('arrowdown')) dy += 1;
  if (state.pointer) {
    const wx = state.pointer.x + cam.x, wy = state.pointer.y + cam.y;
    const d = Math.hypot(wx - p.x, wy - p.y);
    if (d > 26) { dx = (wx - p.x) / d; dy = (wy - p.y) / d; }
  }
  const len = Math.hypot(dx, dy) || 1;
  const sprinting = (k.has('shift')) && !state.riding && state.stamina > 0.02;
  const speed = state.riding ? 560 : sprinting ? 330 : 215;
  if (dx || dy) {
    p.x = clamp(p.x + (dx / len) * speed * dt, 90, WORLD.w - 90);
    p.y = clamp(p.y + (dy / len) * speed * dt, 90, WORLD.h - 70);
    if (dx) p.facing = dx > 0 ? 1 : -1;
    p.walk += dt * (state.riding ? 0 : sprinting ? 13 : 9.5);
    p.speed = speed;
    if (state.riding) state.cart = { x: p.x, y: p.y };
  } else p.speed = 0;
  state.stamina = clamp(state.stamina + (sprinting && (dx || dy) ? -dt * 0.32 : dt * 0.22), 0, 1);
  state.dayT = (state.dayT + dt / 240) % 1; // a full day every four minutes

  // NPCs amble around their home landmark.
  for (const npc of state.npcs) {
    npc.x += Math.sin(t * 0.35 + npc.phase) * dt * 14;
    npc.y += Math.cos(t * 0.27 + npc.phase) * dt * 10;
  }
  // Waystars.
  for (const s of state.decor.stars) {
    if (!s.taken && Math.hypot(p.x - s.x, p.y - s.y) < 52) {
      s.taken = true; state.stars++; state.coins += 5;
      toast(`Waystar gathered! ${state.stars} of 40 · +5 coins`, 2.4);
    }
  }
  // Delivery.
  if (state.target && Math.hypot(p.x - state.target.x, p.y - state.target.y) < 130) {
    const done = TASKS[state.taskIndex];
    state.coins += 25 + state.taskIndex * 5;
    state.taskIndex++;
    if (state.taskIndex >= TASKS.length) {
      state.target = null;
      state.finishedIn = Math.round((performance.now() - state.startedAt) / 1000);
      state.mode = 'win';
    } else {
      const next = TASKS[state.taskIndex];
      state.target = landmarkById(next.to);
      toast(`Delivered ${done.item}! Next: ${next.item} for ${state.target.name}.`, 6);
    }
  }
}

// ---- HUD and screens -----------------------------------------------------
function drawHud(t) {
  const { w, h } = view;
  // Quest card, top-left.
  ctx.fillStyle = 'rgba(24,40,32,.78)';
  roundRect(ctx, 18, 18, 392, state.target ? 108 : 74, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.65)'; ctx.lineWidth = 2;
  roundRect(ctx, 18, 18, 392, state.target ? 108 : 74, 16); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(`COURIER ROUTE · ${Math.min(state.taskIndex + 1, TASKS.length)} / ${TASKS.length}`, 38, 48);
  ctx.fillStyle = '#fff7e0';
  ctx.font = '700 21px Georgia, serif';
  if (state.target) {
    const task = TASKS[state.taskIndex];
    ctx.fillText(`Deliver ${task.item}`, 38, 78);
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,247,224,.85)';
    const dist = Math.round(Math.hypot(state.player.x - state.target.x, state.player.y - state.target.y) / 10);
    ctx.fillText(`→ ${state.target.name} · ${dist} paces ${state.riding ? '· by sail-cart' : '· on foot'}`, 38, 104);
  } else {
    ctx.fillText('Route complete — the vale thanks you!', 38, 78);
  }
  // Purse, top-right.
  ctx.fillStyle = 'rgba(24,40,32,.78)';
  roundRect(ctx, w - 268, 18, 250, 58, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.65)';
  roundRect(ctx, w - 268, 18, 250, 58, 16); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`★ ${state.stars}/40`, w - 244, 55);
  ctx.fillStyle = '#fff7e0';
  ctx.fillText(`● ${state.coins} coins`, w - 142, 55);
  // Minimap, bottom-right.
  drawMinimap(w - 252, h - 196, 234, 168);
  // Stamina + controls, bottom-left.
  ctx.fillStyle = 'rgba(24,40,32,.72)';
  roundRect(ctx, 18, h - 92, 430, 74, 14); ctx.fill();
  ctx.fillStyle = 'rgba(255,247,224,.92)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(state.riding
    ? 'WASD / arrows / hold mouse: drive · R: hop off · M: map'
    : 'WASD / arrows / hold mouse: walk · Shift: sprint · E: talk · R: sail-cart · M: map', 36, h - 56);
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  roundRect(ctx, 36, h - 42, 220, 10, 5); ctx.fill();
  ctx.fillStyle = '#7bc950';
  roundRect(ctx, 36, h - 42, 220 * state.stamina, 10, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,247,224,.8)'; ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('stamina', 266, h - 32);
  // Toast + talk bubble.
  if (state.toast && t < state.toastUntil) {
    ctx.font = '700 20px system-ui, sans-serif';
    const tw = ctx.measureText(state.toast).width + 44;
    ctx.fillStyle = 'rgba(60,40,10,.85)';
    roundRect(ctx, (w - tw) / 2, h - 152, tw, 46, 23); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    roundRect(ctx, (w - tw) / 2, h - 152, tw, 46, 23); ctx.stroke();
    ctx.fillStyle = '#fff7e0'; ctx.textAlign = 'center';
    ctx.fillText(state.toast, w / 2, h - 122);
    ctx.textAlign = 'left';
  }
  if (state.talk && t < state.talk.until) {
    const text = `${state.talk.name}: “${state.talk.line}”`;
    ctx.font = 'italic 700 19px Georgia, serif';
    const tw = ctx.measureText(text).width + 44;
    ctx.fillStyle = 'rgba(255,247,224,.94)';
    roundRect(ctx, (w - tw) / 2, 142, tw, 46, 23); ctx.fill();
    ctx.fillStyle = '#4a3b2a'; ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, 172);
    ctx.textAlign = 'left';
  }
  drawCompass(t);
}

function drawMinimap(x, y, w, h) {
  ctx.fillStyle = 'rgba(20,52,74,.88)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.7)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  const sx = (wx) => x + 10 + (wx / WORLD.w) * (w - 20);
  const sy = (wy) => y + 10 + (wy / WORLD.h) * (h - 20);
  ctx.fillStyle = '#79b657';
  roundRect(ctx, sx(120), sy(80), sx(3480) - sx(120), sy(2520) - sy(80), 18); ctx.fill();
  ctx.strokeStyle = '#4fa8d8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx(1750), sy(0)); ctx.lineTo(sx(1820), sy(900));
  ctx.lineTo(sx(1760), sy(1400)); ctx.lineTo(sx(1860), sy(2600)); ctx.stroke();
  for (const lm of LANDMARKS) {
    ctx.fillStyle = state.target && state.target.id === lm.id ? '#ffd166' : '#fff7e0';
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), state.target && state.target.id === lm.id ? 6 : 4, 0, Math.PI * 2); ctx.fill();
  }
  if (!state.riding) { // parked cart bell
    ctx.fillStyle = '#e76f51';
    ctx.beginPath(); ctx.arc(sx(state.cart.x), sy(state.cart.y), 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e63946'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx(state.player.x), sy(state.player.y), 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff7e0'; ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('LANTERN VALE · M', x + 14, y + 22);
}

function drawCompass(t) {
  if (!state.target || state.mode !== 'play') return;
  const p = state.player;
  const sx = p.x - cam.x, sy = p.y - cam.y;
  const angle = Math.atan2(state.target.y - p.y, state.target.x - p.x);
  const ax = sx + Math.cos(angle) * 96, ay = sy - 70 + Math.sin(angle) * 60;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(angle);
  ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#9a6b1f'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-5, 0); ctx.lineTo(-12, 11);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawTitle(t) {
  const { w, h } = view;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(18,38,52,.30)');
  grad.addColorStop(0.55, 'rgba(18,38,52,.08)');
  grad.addColorStop(1, 'rgba(18,38,52,.55)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,209,102,.95)';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('A N   O P E N - W O R L D   C O U R I E R   T A L E', w / 2, h * 0.16);
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#fff7e0';
  ctx.font = '900 104px Georgia, serif';
  ctx.fillText('Lantern Vale', w / 2, h * 0.16 + 104);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.font = 'italic 700 27px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Cross the whole valley — on foot or by sail-cart —', w / 2, h * 0.16 + 152);
  ctx.fillText('and light every landmark along the route.', w / 2, h * 0.16 + 188);
  // Feature chips.
  const chips = ['🗺  Full map & gold route', '🏰  8 landmarks', '📦  8 deliveries', '⛵  Sail-cart vehicle', '★  40 waystars'];
  ctx.font = '700 18px system-ui, sans-serif';
  const widths = chips.map((c) => ctx.measureText(c).width + 34);
  let cx = (w - widths.reduce((a, b) => a + b + 12, -12)) / 2;
  chips.forEach((chip, i) => {
    ctx.fillStyle = 'rgba(24,40,32,.78)';
    roundRect(ctx, cx, h * 0.16 + 216, widths[i], 42, 21); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.7)'; ctx.lineWidth = 1.6;
    roundRect(ctx, cx, h * 0.16 + 216, widths[i], 42, 21); ctx.stroke();
    ctx.fillStyle = '#fff7e0';
    ctx.fillText(chip, cx + widths[i] / 2, h * 0.16 + 244);
    cx += widths[i] + 12;
  });
  const pulse = 1 + Math.sin(t * 3) * 0.03;
  ctx.save(); ctx.translate(w / 2, h - 118); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e76f51';
  roundRect(ctx, -190, -34, 380, 68, 34); ctx.fill();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 3;
  roundRect(ctx, -190, -34, 380, 68, 34); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('▶  START THE ROUTE', 0, 10);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,247,224,.92)';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('WASD / arrows / mouse to travel · E talk · R sail-cart · M map · Shift sprint', w / 2, h - 44);
  ctx.textAlign = 'left';
}

function drawWin(t) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(18,38,52,.62)'; ctx.fillRect(0, 0, w, h);
  // Firework lanterns.
  for (let i = 0; i < 26; i++) {
    const fx = ((i * 173) % w) + Math.sin(t * 0.8 + i) * 22;
    const fy = h - ((t * 42 + i * 97) % (h + 80));
    ctx.fillStyle = ['#ffd166', '#ff8fab', '#7bc950', '#6fc0e8'][i % 4];
    ctx.globalAlpha = 0.85;
    roundRect(ctx, fx, fy, 15, 19, 5); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('R O U T E   C O M P L E T E', w / 2, h * 0.3);
  ctx.fillStyle = '#fff7e0';
  ctx.font = '900 76px Georgia, serif';
  ctx.fillText('Every Lantern Lit!', w / 2, h * 0.3 + 82);
  ctx.font = 'italic 700 25px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Eight parcels delivered across the whole vale.', w / 2, h * 0.3 + 132);
  const mins = Math.floor((state.finishedIn || 0) / 60);
  const secs = (state.finishedIn || 0) % 60;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Time ${mins}:${String(secs).padStart(2, '0')}   ·   ★ ${state.stars}/40 waystars   ·   ● ${state.coins} coins`, w / 2, h * 0.3 + 190);
  ctx.fillStyle = '#e76f51';
  roundRect(ctx, w / 2 - 170, h * 0.3 + 228, 340, 62, 31); ctx.fill();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 3;
  roundRect(ctx, w / 2 - 170, h * 0.3 + 228, 340, 62, 31); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText('↻  WALK IT AGAIN', w / 2, h * 0.3 + 268);
  ctx.textAlign = 'left';
}
