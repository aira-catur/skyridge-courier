// The whole picture, drawn on one 2D canvas with a hand-rolled perspective projection:
// Skyridge Valley as coloured terrain strips receding to a hazy ridge line, the river, the
// ring course, the runway — then the mail plane in chase view, a lit cockpit frame along
// the bottom with a working artificial horizon, altimeter and airspeed dial, and the HUD
// strip across the top carrying altitude, speed, heading, fuel and score.

import { CONTROLS_HELP, RING_COUNT, RUNWAY } from './config.js';
import { PHASE_CRASHED, PHASE_LANDED, PHASE_TITLE, headingLabel } from './flight.js';
import { CLOUDS, RINGS, riverCenter, terrainHeight, treeAt } from './world.js';

const DEG = Math.PI / 180;

function makeProjector(f, w, h) {
  const headingRad = f.headingDeg * DEG;
  const sinH = Math.sin(headingRad);
  const cosH = Math.cos(headingRad);
  const focal = h * 1.02;
  const horizonY = h * 0.44 + f.pitchDeg * 3.2;
  const rollRad = -f.bankDeg * 0.30 * DEG;
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const cx = w / 2;
  return function project(wx, wy, wz) {
    const dx = wx - f.x;
    const dy = wy - f.y;
    const dz = wz - f.z;
    const lateral = dx * cosH - dz * sinH;
    const depth = dx * sinH + dz * cosH + 30;
    if (depth < 4) return null;
    const scale = focal / depth;
    let sx = cx + lateral * scale;
    let sy = horizonY - (dy - 9) * scale;
    // Roll the whole world a little against the bank so turns feel like turning.
    const ox = sx - cx;
    const oy = sy - horizonY;
    sx = cx + ox * cosR - oy * sinR;
    sy = horizonY + ox * sinR + oy * cosR;
    return { x: sx, y: sy, scale, depth };
  };
}

function drawSky(ctx, f, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  g.addColorStop(0, '#2d5f9e');
  g.addColorStop(0.55, '#7db3e8');
  g.addColorStop(1, '#dceefb');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Sun, low and golden over the ridge.
  const sunX = w * 0.80;
  const sunY = h * 0.15;
  const rg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
  rg.addColorStop(0, 'rgba(255,244,190,0.95)');
  rg.addColorStop(0.25, 'rgba(255,226,130,0.55)');
  rg.addColorStop(1, 'rgba(255,226,130,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(sunX - 95, sunY - 95, 190, 190);
  // Distant haze ridge so the valley has somewhere to end.
  ctx.fillStyle = 'rgba(120,150,190,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.46);
  for (let x = 0; x <= w; x += 40) {
    ctx.lineTo(x, h * 0.46 - 26 - 20 * Math.sin(x * 0.008 + f.z * 0.0004) - 12 * Math.sin(x * 0.021));
  }
  ctx.lineTo(w, h * 0.5);
  ctx.lineTo(0, h * 0.5);
  ctx.closePath();
  ctx.fill();
}

function sliceColor(xMid, zMid, height, nearPlane = false) {
  if (height <= 0.5) {
    const nearRunway = zMid > RUNWAY.start - 220 && zMid < RUNWAY.end + 220;
    if (!nearRunway && !nearPlane && Math.abs(xMid - riverCenter(zMid)) < 11) return '#3f8fbf';
    const band = Math.floor(zMid / 90) % 2 === 0;
    return band ? '#69a84f' : '#5f9c47';
  }
  if (height > 235) return '#e8edf2';
  if (height > 170) return '#8d8578';
  if (height > 95) return '#77684f';
  return '#5d7a3c';
}

function drawTerrain(ctx, f, project, w, h) {
  const FAR = 1500;
  // Base meadow fill from the far floor line down, so low flight never shows sky under
  // the valley: the strips overdraw it everywhere they reach.
  const farFloor = project(f.x, 0, f.z + 1400);
  if (farFloor) {
    ctx.fillStyle = '#5f9c47';
    ctx.fillRect(0, farFloor.y - 2, w, h - farFloor.y + 2);
  }
  const xs = [];
  for (let x = -380; x <= 380; x += 28) xs.push(x);
  let prev = null;
  for (let d = FAR; d >= 8; d -= d > 260 ? 46 : 16) {
    const wz = f.z + d + 30;
    const row = xs.map((x) => project(x, terrainHeight(x, wz), wz));
    if (prev) {
      for (let i = 0; i < xs.length - 1; i++) {
        const a = prev.row[i], b = prev.row[i + 1], c = row[i + 1], e = row[i];
        if (!a || !b || !c || !e) continue;
        const xMid = (xs[i] + xs[i + 1]) / 2;
        const hMid = terrainHeight(xMid, (wz + prev.wz) / 2);
        const colour = sliceColor(xMid, (wz + prev.wz) / 2, hMid, prev.wz - f.z < 130);
        ctx.fillStyle = colour;
        ctx.strokeStyle = colour;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.lineTo(e.x, e.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      drawTrees(ctx, prev.wz, prev.row, xs);
    }
    prev = { row, wz };
  }
}

function drawTrees(ctx, wz, row, xs) {
  ctx.fillStyle = '#2e5d2a';
  for (let i = 0; i < xs.length; i += 2) {
    const p = row[i];
    if (!p || p.depth > 760) continue;
    if (terrainHeight(xs[i], wz) > 1) continue;
    if (Math.abs(xs[i] - riverCenter(wz)) < 16) continue;
    if (treeAt(Math.round(wz / 46) * 131 + i * 17) < 0.45) continue;
    const s = Math.max(2, p.scale * 0.16);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 2.4);
    ctx.lineTo(p.x - s * 0.8, p.y);
    ctx.lineTo(p.x + s * 0.8, p.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRunway(ctx, f, project) {
  if (f.z > RUNWAY.end + 60) return;
  if (RUNWAY.start - f.z > 1500) return; // too far to read as a runway; keep it out of the sky
  const drawStart = Math.max(RUNWAY.start, f.z + 45); // clip the end already behind the camera
  const corners = [
    project(-RUNWAY.halfWidth, 0.6, drawStart),
    project(RUNWAY.halfWidth, 0.6, drawStart),
    project(RUNWAY.halfWidth, 0.6, RUNWAY.end),
    project(-RUNWAY.halfWidth, 0.6, RUNWAY.end),
  ];
  if (corners.some((c) => !c)) return;
  ctx.fillStyle = '#3c4148';
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fill();
  // Centreline dashes and threshold bars.
  ctx.fillStyle = '#f4f6f8';
  for (let z = drawStart + 60; z < RUNWAY.end - 40; z += 90) {
    const a = project(-1.6, 0.7, z);
    const b = project(1.6, 0.7, z);
    const c = project(1.6, 0.7, z + 42);
    const d = project(-1.6, 0.7, z + 42);
    if (!a || !b || !c || !d) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
  }
  // Edge lights, warm and lit.
  for (let z = drawStart; z <= RUNWAY.end; z += 100) {
    for (const side of [-1, 1]) {
      const p = project(side * (RUNWAY.halfWidth + 3), 1, z);
      if (!p) continue;
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.4, p.scale * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The word on the tarmac, readable on final.
  const label = project(0, 0.7, RUNWAY.start + 150);
  if (label && label.depth < 900) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `bold ${Math.max(10, label.scale * 0.55)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('SKYRIDGE 09', label.x, label.y);
  }
}

function drawRings(ctx, f, project) {
  const order = [...RINGS].sort((a, b) => b.z - a.z);
  for (const ring of order) {
    const centre = project(ring.x, ring.y, ring.z);
    if (!centre || centre.depth > 1600) continue;
    const state = ring.index < f.ringsPassed ? 'passed' : ring.index === f.ringsPassed ? 'next' : 'waiting';
    const colour = state === 'next' ? '#ffc21f' : state === 'passed' ? '#37d67a' : '#37c8e8';
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      const p = project(ring.x + Math.cos(a) * ring.radius, ring.y + Math.sin(a) * ring.radius, ring.z);
      if (!p) continue;
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(2, centre.scale * 0.14);
    ctx.shadowColor = colour;
    ctx.shadowBlur = state === 'next' ? 16 : 6;
    ctx.globalAlpha = state === 'passed' ? 0.4 : 0.95;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    if (state === 'next') {
      const label = `RING ${ring.index + 1}`;
      const fontPx = Math.max(11, centre.scale * 0.34);
      ctx.font = `bold ${fontPx}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      const above = project(ring.x, ring.y + ring.radius + 8, ring.z);
      if (above) {
        const tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = 'rgba(8,14,24,0.62)';
        ctx.fillRect(above.x - tw / 2, above.y - fontPx - 4, tw, fontPx + 8);
        ctx.fillStyle = '#ffc21f';
        ctx.fillText(label, above.x, above.y);
      }
    }
  }
}

function drawClouds(ctx, f, project) {
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (const cloud of CLOUDS) {
    const p = project(cloud.x, cloud.y, cloud.z);
    if (!p || p.depth > 1900) continue;
    const s = p.scale * cloud.size * 0.02;
    if (s < 3) continue;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, s * 2.4, s * 0.75, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - s * 1.5, p.y + s * 0.2, s * 1.3, s * 0.5, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + s * 1.6, p.y + s * 0.18, s * 1.4, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlane(ctx, f, w, h) {
  const px = w / 2;
  const py = h * 0.585 + Math.sin(f.elapsed * 2.1) * 2.5;
  const s = h / 540; // sprite scale against a 540-tall design frame
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(f.bankDeg * 0.72 * DEG);
  ctx.scale(s, s);
  // Soft shadow blob on the fuselage underside.
  ctx.fillStyle = 'rgba(20,26,34,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 26, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
  // Tailplane (nearest the chase camera, at the bottom of the sprite).
  ctx.fillStyle = '#c8402e';
  ctx.beginPath();
  ctx.moveTo(-34, 18); ctx.lineTo(34, 18); ctx.lineTo(26, 30); ctx.lineTo(-26, 30);
  ctx.closePath(); ctx.fill();
  // Vertical fin.
  ctx.fillStyle = '#a93224';
  ctx.beginPath();
  ctx.moveTo(0, -2); ctx.lineTo(7, 24); ctx.lineTo(-7, 24);
  ctx.closePath(); ctx.fill();
  // Fuselage, nose up-screen.
  const body = ctx.createLinearGradient(-14, 0, 14, 0);
  body.addColorStop(0, '#e8ddc4');
  body.addColorStop(0.5, '#fdf6e0');
  body.addColorStop(1, '#d9cba6');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.quadraticCurveTo(13, -30, 12, 2);
  ctx.quadraticCurveTo(11, 22, 6, 30);
  ctx.lineTo(-6, 30);
  ctx.quadraticCurveTo(-11, 22, -12, 2);
  ctx.quadraticCurveTo(-13, -30, 0, -52);
  ctx.fill();
  // Main wing.
  ctx.fillStyle = '#c8402e';
  ctx.beginPath();
  ctx.moveTo(-72, -6); ctx.lineTo(72, -6); ctx.lineTo(62, 6); ctx.lineTo(-62, 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8ddc4';
  ctx.fillRect(-72, -6, 12, 12);
  ctx.fillRect(60, -6, 12, 12);
  // Canopy.
  ctx.fillStyle = '#274b73';
  ctx.beginPath(); ctx.ellipse(0, -18, 7.5, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,210,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-2.5, -23, 3, 6, -0.3, 0, Math.PI * 2); ctx.fill();
  // Prop blur at the nose: a faint disc with two blade streaks, never a hard bar.
  ctx.fillStyle = 'rgba(50,52,60,0.13)';
  ctx.beginPath(); ctx.ellipse(0, -52, 15, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(40,40,46,0.4)';
  ctx.lineWidth = 2;
  const pa = f.propAngle;
  ctx.beginPath();
  ctx.moveTo(Math.cos(pa) * -14, -52 + Math.sin(pa) * 3.5);
  ctx.lineTo(Math.cos(pa) * 14, -52 - Math.sin(pa) * 3.5);
  ctx.stroke();
  // Mail satchel stripe.
  ctx.fillStyle = '#2e6da8';
  ctx.fillRect(-11, 8, 22, 5);
  ctx.restore();
}

function gauge(ctx, x, y, r, label, needleDeg, ticks, redFrom) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#10151d'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#3d4a5c'; ctx.stroke();
  ctx.shadowColor = 'rgba(255,190,80,0.8)'; ctx.shadowBlur = 5;
  ctx.strokeStyle = '#ffb84d';
  ctx.lineWidth = 2;
  for (const t of ticks) {
    const a = t * DEG;
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * (r - 7), y - Math.cos(a) * (r - 7));
    ctx.lineTo(x + Math.sin(a) * (r - 2), y - Math.cos(a) * (r - 2));
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  if (redFrom !== null) {
    ctx.strokeStyle = '#e5484d';
    ctx.beginPath(); ctx.arc(x, y, r - 4, (redFrom - 90) * DEG, 55 * DEG); ctx.stroke();
  }
  const na = needleDeg * DEG;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(na) * (r - 9), y - Math.cos(na) * (r - 9)); ctx.stroke();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfe3f5';
  ctx.font = `bold ${Math.max(8, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r + 13);
  ctx.restore();
}

function drawCockpit(ctx, f, w, h) {
  const panelH = h * 0.205;
  const top = h - panelH;
  // Side pillars of the cockpit frame.
  ctx.fillStyle = '#232a35';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.30); ctx.lineTo(w * 0.055, h * 0.42); ctx.lineTo(w * 0.035, h); ctx.lineTo(0, h);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, h * 0.30); ctx.lineTo(w * 0.945, h * 0.42); ctx.lineTo(w * 0.965, h); ctx.lineTo(w, h);
  ctx.closePath(); ctx.fill();
  // Dashboard.
  const dash = ctx.createLinearGradient(0, top, 0, h);
  dash.addColorStop(0, '#2b333f');
  dash.addColorStop(1, '#161c25');
  ctx.fillStyle = dash;
  ctx.beginPath();
  ctx.moveTo(w * 0.03, h);
  ctx.lineTo(w * 0.06, top + 12);
  ctx.quadraticCurveTo(w / 2, top - 14, w * 0.94, top + 12);
  ctx.lineTo(w * 0.97, h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#46536a'; ctx.lineWidth = 2; ctx.stroke();

  const cy = top + panelH * 0.52;
  const r = Math.min(panelH * 0.34, w * 0.045);
  // Airspeed, knots mapped over a -120..140 degree dial.
  const knots = f.speed * 1.944;
  gauge(ctx, w * 0.335, cy, r, 'AIRSPEED KT', -120 + (knots / 190) * 260,
    [-120, -65, -10, 45, 100], 118);
  // Altimeter, feet over the same sweep, one lap = 2000 ft.
  const feet = f.y * 3.281;
  gauge(ctx, w * 0.665, cy, r, 'ALTIMETER FT', -120 + ((feet % 2000) / 2000) * 260,
    [-120, -65, -10, 45, 100], null);

  // Artificial horizon in the centre.
  const hx = w / 2, hy = cy, hr = r * 1.12;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-f.bankDeg * DEG);
  const pitchPx = f.pitchDeg * 1.6;
  ctx.fillStyle = '#3d7ac2'; ctx.fillRect(-hr, -hr + pitchPx, hr * 2, hr * 2);
  ctx.fillStyle = '#7a5a34'; ctx.fillRect(-hr, pitchPx, hr * 2, hr * 2);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-hr, pitchPx); ctx.lineTo(hr, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#3d4a5c'; ctx.stroke();
  ctx.strokeStyle = '#ffc21f'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx - hr * 0.55, hy); ctx.lineTo(hx - hr * 0.18, hy); ctx.lineTo(hx, hy + hr * 0.16);
  ctx.lineTo(hx + hr * 0.18, hy); ctx.lineTo(hx + hr * 0.55, hy);
  ctx.stroke();
  ctx.fillStyle = '#cfe3f5';
  ctx.font = `bold ${Math.max(8, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', hx, hy + hr + 13);

  // Throttle quadrant, right of the panel.
  const tx = w * 0.80, ty = top + panelH * 0.22, th = panelH * 0.56;
  ctx.fillStyle = '#0d1117'; ctx.fillRect(tx, ty, 10, th);
  ctx.fillStyle = '#ffc21f';
  ctx.beginPath(); ctx.arc(tx + 5, ty + th * (1 - f.throttle), 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfe3f5';
  ctx.font = `bold ${Math.max(8, r * 0.24)}px system-ui, sans-serif`;
  ctx.fillText('THR', tx + 5, ty + th + 15);

  // Fuel gauge, left of the panel: a lit vertical bar that reddens as it empties.
  const fx = w * 0.185, fy = top + panelH * 0.22, fh = panelH * 0.56;
  ctx.fillStyle = '#0d1117'; ctx.fillRect(fx, fy, 12, fh);
  ctx.fillStyle = f.fuel < 25 ? '#e5484d' : '#37d67a';
  ctx.fillRect(fx + 1.5, fy + fh * (1 - f.fuel / 100), 9, fh * (f.fuel / 100));
  ctx.fillStyle = '#cfe3f5';
  ctx.fillText('FUEL', fx + 6, fy + fh + 15);
}

function drawHUD(ctx, f, w, h) {
  ctx.fillStyle = 'rgba(8,14,24,0.72)';
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = '#59d7ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SKYRIDGE COURIER', 14, 29);
  const feet = Math.round(f.y * 3.281);
  const knots = Math.round(f.speed * 1.944);
  const hdg = ((Math.round(f.headingDeg) % 360) + 360) % 360;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px ui-monospace, monospace';
  const items = [
    `ALT ${feet} FT`,
    `SPD ${knots} KT`,
    `HDG ${String(hdg).padStart(3, '0')}° ${headingLabel(f.headingDeg)}`,
    `RINGS ${f.ringsPassed}/${RING_COUNT}`,
    `SCORE ${f.score}`,
  ];
  let x = w * 0.235;
  for (const item of items) {
    ctx.fillText(item, x, 29);
    x += ctx.measureText(item).width + 30;
  }
  if (f.messageT > 0 && f.message) {
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,14,24,0.66)';
    const tw = ctx.measureText(f.message).width + 36;
    ctx.fillRect(w / 2 - tw / 2, 58, tw, 36);
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(f.message, w / 2, 83);
  }
  if (f.fuel < 25 && f.phase === 'flying') {
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = Math.floor(f.elapsed * 2) % 2 ? '#ff6b6b' : '#ffffff';
    ctx.fillText('LOW FUEL', w - 14, 70);
  }
  if (f.ringFlash > 0) {
    ctx.strokeStyle = `rgba(55,214,122,${f.ringFlash * 0.5})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  }
}

function drawPanel(ctx, w, h, title, lines, accent) {
  ctx.fillStyle = 'rgba(7,12,20,0.78)';
  const pw = Math.min(w * 0.62, 560), ph = 218;
  const px = (w - pw) / 2, py = h * 0.16;
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 14); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(title, w / 2, py + 52);
  ctx.fillStyle = '#eaf3fb';
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, w / 2, py + 92 + i * 25));
}

export function renderFrame(ctx, f, w, h) {
  const project = makeProjector(f, w, h);
  drawSky(ctx, f, w, h);
  drawClouds(ctx, f, project);
  drawTerrain(ctx, f, project, w, h);
  drawRunway(ctx, f, project);
  drawRings(ctx, f, project);
  drawPlane(ctx, f, w, h);
  drawCockpit(ctx, f, w, h);
  drawHUD(ctx, f, w, h);

  if (f.phase === PHASE_TITLE) {
    drawPanel(ctx, w, h, 'SKYRIDGE COURIER', [
      'Thread 8 glowing rings down the valley, then land the mail',
      'on the Skyridge runway before your fuel runs dry.',
      ...CONTROLS_HELP.slice(0, 2),
      'Press SPACE or click to take off',
    ], '#ffc21f');
  } else if (f.phase === PHASE_LANDED) {
    drawPanel(ctx, w, h, 'MAIL DELIVERED!', [
      f.landingGrade,
      `Rings threaded and the valley behind you.`,
      `Final score: ${f.score}   •   Fuel left: ${Math.round(f.fuel)}%`,
      'Press SPACE to fly the route again',
    ], '#37d67a');
  } else if (f.phase === PHASE_CRASHED) {
    drawPanel(ctx, w, h, 'SORTIE OVER', [
      f.endReason,
      `Rings: ${f.ringsPassed}/${RING_COUNT}   •   Score: ${f.score}`,
      'The valley keeps the mail this time.',
      'Press SPACE to try again',
    ], '#e5484d');
  }
}
