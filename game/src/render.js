// Canvas renderer for Lantern Vale. Everything is drawn with paths and
// gradients (no images), sorted by y so roofs and treetops overlap the
// courier correctly. A soft day tint and vignette finish each frame.
import { WORLD, LANDMARKS, ROADS, RIVER, BRIDGES, biomeAt } from './world.js';

const BIOME_FILL = {
  grass: '#79b657', pine: '#5d9c5f', snow: '#eef3f6',
  sand: '#ecd29a', coast: '#a8d08d', meadow: '#8fce6e',
};

export function drawWorld(ctx, view, state, t) {
  const { cam, w, h } = view;
  // Sea around the vale, then the landmass with rounded coasts.
  const sea = ctx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#2e7fb8'); sea.addColorStop(1, '#1d5f8f');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawLand(ctx, cam, w, h);
  drawRiver(ctx, t);
  drawRoads(ctx);
  drawBridges(ctx);
  drawRoute(ctx, state, t);
  const sprites = [];
  for (const d of state.decor.items) {
    if (d.x < cam.x - 90 || d.x > cam.x + w + 90 || d.y < cam.y - 120 || d.y > cam.y + h + 60) continue;
    sprites.push({ y: d.y, draw: () => drawDecor(ctx, d, t) });
  }
  for (const house of state.decor.houses)
    sprites.push({ y: house.y + 30, draw: () => drawHouse(ctx, house, t) });
  for (const lm of LANDMARKS)
    sprites.push({ y: lm.y + 40, draw: () => drawLandmark(ctx, lm, t, state) });
  for (const npc of state.npcs)
    sprites.push({ y: npc.y, draw: () => drawPerson(ctx, npc.x, npc.y, npc.color, npc.name, t, false) });
  sprites.push({ y: state.player.y, draw: () => drawPlayer(ctx, state, t) });
  sprites.sort((a, b) => a.y - b.y);
  for (const s of sprites) s.draw();
  drawStars(ctx, state, t);
  drawMarker(ctx, state, t);
  ctx.restore();
  drawDayTint(ctx, w, h, state.dayT);
  drawVignette(ctx, w, h);
}

function drawLand(ctx, cam, w, h) {
  // Biome patches on a coarse grid, clipped to the island shape.
  ctx.save();
  islandPath(ctx);
  ctx.clip();
  const cell = 200;
  const x0 = Math.max(0, Math.floor(cam.x / cell) * cell);
  const y0 = Math.max(0, Math.floor(cam.y / cell) * cell);
  for (let x = x0; x < Math.min(WORLD.w, cam.x + w + cell); x += cell)
    for (let y = y0; y < Math.min(WORLD.h, cam.y + h + cell); y += cell) {
      ctx.fillStyle = BIOME_FILL[biomeAt(x + cell / 2, y + cell / 2)];
      ctx.fillRect(x - 1, y - 1, cell + 2, cell + 2);
    }
  // Sandy rim where land meets sea on the east coast.
  ctx.fillStyle = '#f2dfae';
  ctx.fillRect(3300, 0, 300, WORLD.h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = 7; islandPath(ctx); ctx.stroke();
}

function islandPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(140, 260);
  ctx.bezierCurveTo(500, 40, 1500, 30, 2300, 90);
  ctx.bezierCurveTo(3050, 150, 3520, 420, 3500, 1050);
  ctx.bezierCurveTo(3480, 1750, 3300, 2420, 2550, 2520);
  ctx.bezierCurveTo(1700, 2630, 620, 2580, 280, 2280);
  ctx.bezierCurveTo(60, 2050, 40, 700, 140, 260);
  ctx.closePath();
}

function drawRiver(ctx, t) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [width, color] of [[118, '#8fd0e8'], [96, '#4fa8d8'], [60, '#6fc0e8']]) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    RIVER.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]); ctx.lineDashOffset = -t * 60;
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => (i ? ctx.lineTo(x + 14, y) : ctx.moveTo(x + 14, y)));
  ctx.stroke(); ctx.setLineDash([]);
  // Mirror Falls pool.
  const g = ctx.createRadialGradient(1620, 2280, 10, 1620, 2280, 150);
  g.addColorStop(0, '#bfe9ff'); g.addColorStop(1, 'rgba(111,192,232,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(1620, 2280, 170, 105, 0, 0, Math.PI * 2); ctx.fill();
}

function drawRoads(ctx) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.strokeStyle = '#d9bd8a'; ctx.lineWidth = 46;
    path(ctx, road); ctx.stroke();
    ctx.strokeStyle = '#c9a96f'; ctx.lineWidth = 34;
    path(ctx, road); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,214,.65)'; ctx.lineWidth = 3;
    ctx.setLineDash([4, 26]); path(ctx, road); ctx.stroke(); ctx.setLineDash([]);
  }
}
const path = (ctx, pts) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
};

function drawBridges(ctx) {
  for (const b of BRIDGES) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle);
    ctx.fillStyle = '#9a6b43'; ctx.fillRect(-95, -34, 190, 68);
    ctx.fillStyle = '#b58355';
    for (let x = -88; x < 90; x += 18) ctx.fillRect(x, -34, 12, 68);
    ctx.fillStyle = '#7c5330';
    ctx.fillRect(-95, -42, 190, 9); ctx.fillRect(-95, 33, 190, 9);
    ctx.restore();
  }
}

function drawRoute(ctx, state, t) {
  if (!state.target) return;
  const p = state.player, tg = state.target;
  ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = 6;
  ctx.setLineDash([16, 14]); ctx.lineDashOffset = -t * 70;
  ctx.beginPath(); ctx.moveTo(p.x, p.y);
  const mx = (p.x + tg.x) / 2, my = (p.y + tg.y) / 2 - 90;
  ctx.quadraticCurveTo(mx, my, tg.x, tg.y);
  ctx.stroke(); ctx.setLineDash([]);
}

function drawMarker(ctx, state, t) {
  if (!state.target) return;
  const { x, y } = state.target;
  const bob = Math.sin(t * 3) * 10;
  ctx.fillStyle = 'rgba(255,209,102,.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 26, 58 + Math.sin(t * 3) * 8, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#9a6b1f'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 34 + bob); ctx.lineTo(x - 20, y - 86 + bob);
  ctx.arc(x, y - 86 + bob, 20, Math.PI, 0); ctx.lineTo(x, y - 34 + bob);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath(); ctx.arc(x, y - 86 + bob, 9, 0, Math.PI * 2); ctx.fill();
  label(ctx, state.target.name, x, y - 128 + bob, '#fff7e0', 'rgba(60,40,10,.72)');
}

export function label(ctx, text, x, y, fg = '#fff', bg = 'rgba(20,30,20,.55)', size = 19) {
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  const wdt = ctx.measureText(text).width + 22;
  ctx.fillStyle = bg;
  roundRect(ctx, x - wdt / 2, y - size - 6, wdt, size + 14, 9); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - size / 2 + 2);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shadow(ctx, x, y, rx, ry = rx * 0.32) {
  ctx.fillStyle = 'rgba(30,50,30,.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

function drawDecor(ctx, d, t) {
  const s = d.s;
  ctx.save(); ctx.translate(d.x, d.y); if (d.flip) ctx.scale(-1, 1);
  shadow(ctx, 4, 4, 30 * s);
  if (d.kind === 'pine' || d.kind === 'snowpine') {
    ctx.fillStyle = '#7c5330'; ctx.fillRect(-5 * s, -16 * s, 10 * s, 20 * s);
    const greens = d.kind === 'pine' ? ['#2d6a4f', '#35805c', '#40916c'] : ['#3a7d63', '#4c9778', '#e8f4f8'];
    greens.forEach((c, i) => {
      ctx.fillStyle = c;
      const wdt = (64 - i * 16) * s, top = (-96 + i * 26) * s;
      ctx.beginPath();
      ctx.moveTo(0, top); ctx.lineTo(-wdt / 2, top + 52 * s); ctx.lineTo(wdt / 2, top + 52 * s);
      ctx.closePath(); ctx.fill();
    });
  } else if (d.kind === 'oak') {
    ctx.fillStyle = '#8a5a36'; ctx.fillRect(-6 * s, -26 * s, 12 * s, 30 * s);
    const tones = ['#3f9142', '#55a84e', '#6fbf5a'];
    tones.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc((i - 1) * 20 * s, (-58 - (i === 1 ? 16 : 0)) * s, 34 * s, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#e76f51';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(Math.sin(d.hue * 40 + i * 2.4) * 30 * s, (-52 + Math.cos(i * 1.7) * 20) * s, 4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (d.kind === 'palm') {
    ctx.strokeStyle = '#a97c50'; ctx.lineWidth = 9 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(10 * s, -46 * s, 24 * s, -78 * s); ctx.stroke();
    ctx.strokeStyle = '#2a9d5c'; ctx.lineWidth = 7 * s;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + d.hue;
      ctx.beginPath(); ctx.moveTo(24 * s, -78 * s);
      ctx.quadraticCurveTo((24 + Math.cos(a) * 34) * s, (-78 + Math.sin(a) * 16 - 14) * s,
        (24 + Math.cos(a) * 56) * s, (-78 + Math.sin(a) * 30 + 12) * s);
      ctx.stroke();
    }
  } else if (d.kind === 'cactus') {
    ctx.fillStyle = '#3a9d6e';
    roundRect(ctx, -11 * s, -72 * s, 22 * s, 74 * s, 11 * s); ctx.fill();
    roundRect(ctx, -30 * s, -52 * s, 14 * s, 30 * s, 7 * s); ctx.fill();
    roundRect(ctx, 16 * s, -62 * s, 14 * s, 34 * s, 7 * s); ctx.fill();
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath(); ctx.arc(0, -76 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
  } else if (d.kind === 'rock' || d.kind === 'ice') {
    ctx.fillStyle = d.kind === 'ice' ? '#cfe9f5' : '#9aa3a8';
    ctx.beginPath();
    ctx.moveTo(-30 * s, 2); ctx.lineTo(-16 * s, -30 * s); ctx.lineTo(8 * s, -40 * s);
    ctx.lineTo(30 * s, -14 * s); ctx.lineTo(26 * s, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath();
    ctx.moveTo(-16 * s, -30 * s); ctx.lineTo(8 * s, -40 * s); ctx.lineTo(14 * s, -18 * s);
    ctx.lineTo(-6 * s, -16 * s); ctx.closePath(); ctx.fill();
  } else if (d.kind === 'flowers') {
    const cols = ['#ff8fab', '#ffd166', '#c77dff', '#ffffff'];
    for (let i = 0; i < 9; i++) {
      const fx = Math.sin(d.hue * 30 + i * 2.1) * 30 * s;
      const fy = Math.cos(d.hue * 20 + i * 1.6) * 13 * s;
      ctx.strokeStyle = '#3f9142'; ctx.lineWidth = 2.4 * s;
      ctx.beginPath(); ctx.moveTo(fx, fy + 8 * s); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.fillStyle = cols[i % 4];
      ctx.beginPath(); ctx.arc(fx, fy - 3 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(fx, fy - 3 * s, 2 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else { // bush
    ctx.fillStyle = '#4c9a52';
    for (const [bx, by, r] of [[-18, -12, 20], [0, -22, 25], [18, -12, 20]]) {
      ctx.beginPath(); ctx.arc(bx * s, by * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#e63946';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(Math.sin(i * 2.3 + d.hue * 9) * 24 * s, (-16 + Math.cos(i * 1.9) * 10) * s, 3.4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawHouse(ctx, house, t) {
  const { x, y, w, h } = house;
  shadow(ctx, x + 6, y + h / 2 + 8, w * 0.62);
  ctx.fillStyle = house.stall ? '#f6e3c5' : '#fdf3df';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = 'rgba(122,82,48,.5)'; ctx.lineWidth = 3;
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  // Roof: two slabs meeting at a ridge, with a warm window glow.
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 12, y - h / 2 + 6); ctx.lineTo(x, y - h / 2 - 42);
  ctx.lineTo(x + w / 2 + 12, y - h / 2 + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.16)';
  ctx.beginPath();
  ctx.moveTo(x, y - h / 2 - 42); ctx.lineTo(x + w / 2 + 12, y - h / 2 + 6);
  ctx.lineTo(x, y - h / 2 + 6); ctx.closePath(); ctx.fill();
  if (house.stall) {
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 4; i++) ctx.fillRect(x - w / 2 - 6 + i * (w / 3.4), y - h / 2 - 20 + Math.abs(i - 1.5) * 7, 13, 30);
  }
  ctx.fillStyle = '#7c5330';
  ctx.fillRect(x - 11, y + 2, 22, h / 2 - 2);
  const glow = 0.75 + Math.sin(t * 2 + x) * 0.2;
  ctx.fillStyle = `rgba(255,205,90,${glow})`;
  ctx.fillRect(x - w / 2 + 13, y - 12, 17, 17);
  ctx.fillRect(x + w / 2 - 30, y - 12, 17, 17);
  ctx.strokeStyle = '#7c5330'; ctx.lineWidth = 2.4;
  ctx.strokeRect(x - w / 2 + 13, y - 12, 17, 17);
  ctx.strokeRect(x + w / 2 - 30, y - 12, 17, 17);
}

function drawLandmark(ctx, lm, t, state) {
  const { x, y } = lm;
  shadow(ctx, x + 8, y + 46, 86, 24);
  if (lm.kind === 'windmill') {
    ctx.fillStyle = '#f3e5cf';
    ctx.beginPath();
    ctx.moveTo(x - 44, y + 48); ctx.lineTo(x - 26, y - 92); ctx.lineTo(x + 26, y - 92);
    ctx.lineTo(x + 44, y + 48); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5523c';
    ctx.beginPath(); ctx.moveTo(x - 34, y - 90); ctx.lineTo(x, y - 138); ctx.lineTo(x + 34, y - 90);
    ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(x, y - 96); ctx.rotate(t * 0.55);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#fff7e0'; ctx.strokeStyle = '#9a6b43'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(13, -96); ctx.lineTo(38, -96); ctx.lineTo(10, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#7c5330'; ctx.fillRect(x - 13, y + 8, 26, 40);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 9, y - 58, 18, 18);
  } else if (lm.kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#e63946' : '#fdf3df';
      const wTop = 34 - i * 3.4, wBot = 38 - i * 3.4, yy = y + 48 - i * 38;
      ctx.beginPath();
      ctx.moveTo(x - wBot, yy); ctx.lineTo(x - wTop, yy - 38);
      ctx.lineTo(x + wTop, yy - 38); ctx.lineTo(x + wBot, yy);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#33415c'; ctx.fillRect(x - 26, y - 168, 52, 14);
    const beam = ctx.createRadialGradient(x, y - 182, 4, x, y - 182, 70);
    beam.addColorStop(0, 'rgba(255,240,170,.95)'); beam.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.arc(x, y - 182, 70, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe66d'; ctx.fillRect(x - 16, y - 196, 32, 28);
    ctx.fillStyle = '#33415c';
    ctx.beginPath(); ctx.moveTo(x - 24, y - 196); ctx.lineTo(x, y - 228); ctx.lineTo(x + 24, y - 196);
    ctx.closePath(); ctx.fill();
    // Rotating light sweep over the sea.
    ctx.save(); ctx.translate(x, y - 182); ctx.rotate(Math.sin(t * 0.4) * 0.7 - 0.4);
    const sweep = ctx.createLinearGradient(0, 0, 430, 0);
    sweep.addColorStop(0, 'rgba(255,240,170,.4)'); sweep.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = sweep;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(430, -66); ctx.lineTo(430, 66); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (lm.kind === 'tower') {
    ctx.fillStyle = '#8d99ae';
    ctx.fillRect(x - 42, y - 150, 84, 198);
    ctx.fillStyle = '#77879c';
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 42 + i * 23, y - 176, 16, 28);
    ctx.fillStyle = '#5f7adb';
    ctx.beginPath(); ctx.moveTo(x - 52, y - 172); ctx.lineTo(x, y - 238); ctx.lineTo(x + 52, y - 172);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eef3f6';
    ctx.beginPath(); ctx.moveTo(x - 22, y - 208); ctx.lineTo(x, y - 238); ctx.lineTo(x + 22, y - 208);
    ctx.lineTo(x + 8, y - 198); ctx.lineTo(x - 8, y - 204); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 10, y - 118, 20, 26);
    ctx.fillRect(x - 10, y - 56, 20, 26);
    ctx.fillStyle = '#4a3b2a'; ctx.fillRect(x - 14, y + 6, 28, 42);
    // Pennant.
    ctx.strokeStyle = '#4a3b2a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y - 238); ctx.lineTo(x, y - 272); ctx.stroke();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.moveTo(x, y - 272);
    ctx.quadraticCurveTo(x + 26, y - 266 + Math.sin(t * 6) * 4, x + 44, y - 258);
    ctx.lineTo(x, y - 248); ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'arch') {
    ctx.fillStyle = '#b8a88f';
    ctx.beginPath();
    ctx.moveTo(x - 110, y + 48); ctx.lineTo(x - 96, y - 90);
    ctx.quadraticCurveTo(x, y - 190, x + 96, y - 90);
    ctx.lineTo(x + 110, y + 48); ctx.lineTo(x + 58, y + 48);
    ctx.lineTo(x + 48, y - 60); ctx.quadraticCurveTo(x, y - 128, x - 48, y - 60);
    ctx.lineTo(x - 58, y + 48); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(90,75,55,.35)';
    for (const [sx, sy, r] of [[-78, -40, 15], [70, -70, 12], [-20, -138, 13], [34, -116, 10]]) {
      ctx.beginPath(); ctx.arc(x + sx, y + sy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,240,190,.8)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x, y - 40, 34 + i * 22 + Math.sin(t * 2.4 + i) * 4, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (lm.kind === 'falls') {
    ctx.fillStyle = '#8d99ae';
    ctx.beginPath();
    ctx.moveTo(x - 150, y + 40); ctx.lineTo(x - 96, y - 150); ctx.lineTo(x + 96, y - 150);
    ctx.lineTo(x + 150, y + 40); ctx.closePath(); ctx.fill();
    const fall = ctx.createLinearGradient(0, y - 150, 0, y + 60);
    fall.addColorStop(0, '#dff6ff'); fall.addColorStop(1, '#6fc0e8');
    ctx.fillStyle = fall;
    ctx.fillRect(x - 42, y - 148, 84, 196);
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 4;
    ctx.setLineDash([18, 16]); ctx.lineDashOffset = -t * 160;
    for (const off of [-24, 0, 24]) {
      ctx.beginPath(); ctx.moveTo(x + off, y - 146); ctx.lineTo(x + off, y + 46); ctx.stroke();
    }
    ctx.setLineDash([]);
    const rainbow = ['#e63946', '#f4845f', '#ffd166', '#7bc950', '#4fa8d8'];
    rainbow.forEach((c, i) => {
      ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.arc(x, y + 52, 128 - i * 9, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  } else if (lm.kind === 'harbor') {
    // Pier, boats and gulls.
    ctx.fillStyle = '#9a6b43'; ctx.fillRect(x + 40, y + 70, 260, 26);
    ctx.fillStyle = '#7c5330';
    for (let i = 0; i < 6; i++) ctx.fillRect(x + 56 + i * 46, y + 70, 8, 44);
    for (const [bx, by, hull, sail] of [[150, 150, '#e63946', '#fff7e0'], [250, 40, '#4361a8', '#ffe8ec'], [190, 230, '#2a9d8f', '#fff7e0']]) {
      const bobY = Math.sin(t * 1.6 + bx) * 5;
      ctx.fillStyle = hull;
      ctx.beginPath();
      ctx.moveTo(x + bx - 52, y + by + bobY); ctx.lineTo(x + bx + 52, y + by + bobY);
      ctx.lineTo(x + bx + 34, y + by + 24 + bobY); ctx.lineTo(x + bx - 34, y + by + 24 + bobY);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7c5330'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x + bx, y + by + bobY); ctx.lineTo(x + bx, y + by - 84 + bobY); ctx.stroke();
      ctx.fillStyle = sail;
      ctx.beginPath();
      ctx.moveTo(x + bx + 4, y + by - 80 + bobY); ctx.lineTo(x + bx + 4, y + by - 8 + bobY);
      ctx.lineTo(x + bx + 44, y + by - 8 + bobY); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const gx = x + 90 + i * 70 + Math.sin(t + i * 2) * 16;
      const gy = y - 90 - i * 22 + Math.cos(t * 1.3 + i) * 8;
      ctx.beginPath();
      ctx.moveTo(gx - 13, gy); ctx.quadraticCurveTo(gx - 4, gy - 8, gx, gy);
      ctx.quadraticCurveTo(gx + 4, gy - 8, gx + 13, gy); ctx.stroke();
    }
  } else if (lm.kind === 'village' || lm.kind === 'market') {
    // Central lantern post / market fountain as the anchor prop.
    if (lm.kind === 'village') {
      ctx.strokeStyle = '#4a3b2a'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(x, y + 40); ctx.lineTo(x, y - 96); ctx.stroke();
      const glow = ctx.createRadialGradient(x, y - 112, 4, x, y - 112, 92);
      glow.addColorStop(0, 'rgba(255,214,120,.9)'); glow.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y - 112, 92, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166'; roundRect(ctx, x - 17, y - 130, 34, 38, 8); ctx.fill();
      ctx.strokeStyle = '#9a6b1f'; ctx.lineWidth = 3;
      roundRect(ctx, x - 17, y - 130, 34, 38, 8); ctx.stroke();
      ctx.fillStyle = '#b5523c';
      ctx.beginPath(); ctx.moveTo(x - 26, y - 130); ctx.lineTo(x, y - 156); ctx.lineTo(x + 26, y - 130);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#b8c4ce';
      ctx.beginPath(); ctx.ellipse(x, y + 26, 86, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7fc8e8';
      ctx.beginPath(); ctx.ellipse(x, y + 20, 72, 23, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8d99ae'; ctx.fillRect(x - 9, y - 66, 18, 86);
      ctx.strokeStyle = 'rgba(220,245,255,.9)'; ctx.lineWidth = 4;
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(x, y - 72);
        ctx.quadraticCurveTo(x + dir * 42, y - 96, x + dir * 58, y + 14); ctx.stroke();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(x, y - 80, 11, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (!state.target || state.target.id !== lm.id)
    label(ctx, lm.name, x, y + 92, '#ffffff', 'rgba(24,44,30,.52)', 17);
}

export function drawPerson(ctx, x, y, color, name, t, isPlayer, facing = 1, walk = 0) {
  shadow(ctx, x, y + 4, 20, 7);
  const bob = Math.abs(Math.sin(walk)) * 4;
  const legSwing = Math.sin(walk) * 9;
  ctx.strokeStyle = '#4a3b2a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y - 16 - bob); ctx.lineTo(x - 7 + legSwing * 0.5, y + 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 16 - bob); ctx.lineTo(x + 7 - legSwing * 0.5, y + 2); ctx.stroke();
  // Coat / tunic.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 15, y - 14 - bob); ctx.lineTo(x - 11, y - 46 - bob);
  ctx.lineTo(x + 11, y - 46 - bob); ctx.lineTo(x + 15, y - 14 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.fillRect(x - 11, y - 46 - bob, 7, 32);
  // Arms.
  ctx.strokeStyle = color; ctx.lineWidth = 6.4;
  ctx.beginPath(); ctx.moveTo(x - 10, y - 42 - bob);
  ctx.lineTo(x - 19, y - 24 - bob + Math.sin(walk) * 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 10, y - 42 - bob);
  ctx.lineTo(x + 19, y - 24 - bob - Math.sin(walk) * 5); ctx.stroke();
  // Head, hair, eyes.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(x, y - 58 - bob, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isPlayer ? '#5b3a29' : '#3b2f2f';
  ctx.beginPath(); ctx.arc(x, y - 63 - bob, 13, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - 13, y - 63 - bob, 26, 5);
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(x + facing * 4 - 4, y - 56 - bob, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + facing * 4 + 4, y - 56 - bob, 1.9, 0, Math.PI * 2); ctx.fill();
  if (isPlayer) {
    // Courier satchel and a lit hand lantern.
    ctx.fillStyle = '#b5523c'; roundRect(ctx, x - 20, y - 34 - bob, 15, 17, 4); ctx.fill();
    ctx.fillStyle = '#ffd166'; roundRect(ctx, x - 20, y - 34 - bob, 15, 6, 3); ctx.fill();
    const lx = x + 24, ly = y - 20 - bob + Math.sin(t * 3) * 2;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 44);
    glow.addColorStop(0, 'rgba(255,220,130,.85)'); glow.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; roundRect(ctx, lx - 6, ly - 8, 12, 15, 3); ctx.fill();
    ctx.strokeStyle = '#9a6b1f'; ctx.lineWidth = 2;
    roundRect(ctx, lx - 6, ly - 8, 12, 15, 3); ctx.stroke();
  }
  if (name) label(ctx, name, x, y - 84 - bob, '#fff', 'rgba(24,44,30,.5)', 15);
}

function drawPlayer(ctx, state, t) {
  const p = state.player;
  if (state.riding) {
    // Sail-cart: wooden bed, big wheels, canvas sail that catches the wind.
    shadow(ctx, p.x, p.y + 16, 66, 18);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.facing, 1);
    ctx.fillStyle = '#9a6b43'; roundRect(ctx, -58, -26, 116, 34, 8); ctx.fill();
    ctx.fillStyle = '#b58355'; roundRect(ctx, -58, -26, 116, 12, 6); ctx.fill();
    for (const wx of [-38, 38]) {
      ctx.fillStyle = '#6b4a2c';
      ctx.beginPath(); ctx.arc(wx, 14, 19, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d9bd8a'; ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const a = t * 4 + (i * Math.PI) / 2;
        ctx.beginPath(); ctx.moveTo(wx, 14);
        ctx.lineTo(wx + Math.cos(a) * 16, 14 + Math.sin(a) * 16); ctx.stroke();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(wx, 14, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#7c5330'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(-6, -118); ctx.stroke();
    const billow = Math.sin(t * 2.2) * 8;
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.moveTo(-2, -116); ctx.quadraticCurveTo(52 + billow, -84, 40, -34);
    ctx.lineTo(-2, -34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e76f51';
    ctx.beginPath();
    ctx.moveTo(-2, -116); ctx.quadraticCurveTo(30 + billow * 0.6, -96, 34, -72);
    ctx.lineTo(-2, -72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.moveTo(-6, -118); ctx.lineTo(26, -110 + Math.sin(t * 6) * 3); ctx.lineTo(-6, -100);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    drawPerson(ctx, p.x - 30 * p.facing, p.y - 18, '#2a9d8f', null, t, true, p.facing, 0);
    label(ctx, 'Sail-Cart', p.x, p.y - 148, '#fff7e0', 'rgba(60,40,10,.6)', 16);
  } else {
    drawPerson(ctx, p.x, p.y, '#2a9d8f', 'You · Courier', t, true, p.facing, p.walk);
  }
}

function drawStars(ctx, state, t) {
  for (const s of state.decor.stars) {
    if (s.taken) continue;
    const bob = Math.sin(t * 2.6 + s.bob) * 6;
    ctx.save(); ctx.translate(s.x, s.y - 26 + bob); ctx.rotate(Math.sin(t + s.bob) * 0.3);
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#c98a1b'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 8 : 18, a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawDayTint(ctx, w, h, dayT) {
  // dayT 0..1 across a full cycle; dusk and night get a gentle wash.
  const night = Math.max(0, Math.sin((dayT - 0.62) * Math.PI * 2)) * 0.34;
  if (night > 0.01) {
    ctx.fillStyle = `rgba(24,32,84,${night})`;
    ctx.fillRect(0, 0, w, h);
  }
  const dusk = Math.max(0, 1 - Math.abs(dayT - 0.58) * 9) * 0.16;
  if (dusk > 0.01) {
    ctx.fillStyle = `rgba(255,140,66,${dusk})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawVignette(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,24,18,.34)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

// Full-map overlay: the same island, roads, river and landmarks, with the
// courier route and the player's position — the "map" deliverable.
export function drawMap(ctx, view, state, t) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(16,34,44,.86)'; ctx.fillRect(0, 0, w, h);
  const pad = 46;
  const scale = Math.min((w - pad * 2) / WORLD.w, (h - pad * 2 - 54) / WORLD.h);
  const ox = (w - WORLD.w * scale) / 2, oy = 64 + (h - 64 - WORLD.h * scale) / 2;
  ctx.save(); ctx.translate(ox, oy); ctx.scale(scale, scale);
  ctx.fillStyle = '#2e7fb8';
  roundRect(ctx, -160, -160, WORLD.w + 320, WORLD.h + 320, 120); ctx.fill();
  ctx.save(); islandPath(ctx); ctx.clip();
  const cell = 200;
  for (let x = 0; x < WORLD.w; x += cell)
    for (let y = 0; y < WORLD.h; y += cell) {
      ctx.fillStyle = BIOME_FILL[biomeAt(x + 100, y + 100)];
      ctx.fillRect(x - 1, y - 1, cell + 2, cell + 2);
    }
  ctx.fillStyle = '#f2dfae'; ctx.fillRect(3300, 0, 300, WORLD.h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 9 / scale * 0.4 + 4;
  islandPath(ctx); ctx.stroke();
  drawRiver(ctx, t);
  drawRoads(ctx);
  drawBridges(ctx);
  drawRoute(ctx, state, t);
  for (const lm of LANDMARKS) {
    const isTarget = state.target && state.target.id === lm.id;
    ctx.fillStyle = isTarget ? '#ffd166' : '#fff7e0';
    ctx.strokeStyle = '#7c5330'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(lm.x, lm.y, isTarget ? 34 : 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b5523c';
    ctx.beginPath(); ctx.arc(lm.x, lm.y, 10, 0, Math.PI * 2); ctx.fill();
  }
  // Player arrow.
  const p = state.player;
  ctx.fillStyle = '#e63946'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Labels in screen space so they stay readable at any window size.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7e0';
  ctx.font = '800 34px Georgia, serif';
  ctx.fillText('Map of Lantern Vale', w / 2, 42);
  for (const lm of LANDMARKS) {
    const sx = ox + lm.x * scale, sy = oy + lm.y * scale;
    label(ctx, lm.name, sx, sy - 18, '#fff7e0', 'rgba(20,40,30,.68)', 16);
  }
  label(ctx, 'You are here', ox + p.x * scale, oy + p.y * scale + 44, '#ffd166', 'rgba(90,20,20,.75)', 16);
  ctx.fillStyle = 'rgba(255,247,224,.85)';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('Gold dashes: your courier route · M or Esc closes the map', w / 2, h - 18);
}
