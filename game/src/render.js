// Renderer: a painterly pseudo-3D chase view on one canvas. World
// points are rotated into plane space and projected; islands, rings
// and lanterns are drawn far-to-near so the dusk layers correctly.

import { VIEW, COLORS, KEYS_HELP } from "./config.js";
import { ISLANDS, RINGS, DECOR, STARS, terrainHeight } from "./world.js";
import { headingDegrees, compassPoint, bearingTo } from "./flight.js";

const W = VIEW.width;
const H = VIEW.height;

// Project a world point. Returns null behind the camera.
function project(cam, x, y, z) {
  const dx = x - cam.x;
  const dz = z - cam.z;
  const sin = Math.sin(-cam.heading);
  const cos = Math.cos(-cam.heading);
  const right = dx * cos - dz * sin;
  const fwd = -(dx * sin + dz * cos);
  if (fwd < VIEW.near || fwd > VIEW.far) return null;
  const scale = VIEW.focal / fwd;
  let sx = W / 2 + right * scale;
  let sy = cam.horizonY - (y - cam.alt) * scale;
  if (cam.roll) {
    const rx = sx - W / 2;
    const ry = sy - H / 2;
    const c = Math.cos(cam.roll);
    const s = Math.sin(cam.roll);
    sx = W / 2 + rx * c - ry * s;
    sy = H / 2 + rx * s + ry * c;
  }
  return { x: sx, y: sy, scale, fwd };
}

function makeCamera(plane, mode, t) {
  if (mode === "cockpit") {
    return {
      x: plane.x, z: plane.z, alt: plane.alt + 3,
      heading: plane.heading, roll: -plane.bank * 0.55,
      horizonY: H * VIEW.horizon + plane.pitch * 340,
    };
  }
  if (mode === "orbit") {
    const a = plane.heading + Math.sin(t * 0.00022) * 1.1;
    return {
      x: plane.x - Math.sin(a) * 95, z: plane.z + Math.cos(a) * 95,
      alt: plane.alt + 30, heading: a, roll: 0,
      horizonY: H * 0.42 + plane.pitch * 120,
    };
  }
  // Chase: tucked behind and above, lagging the bank a little.
  const back = 46;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    z: plane.z + Math.cos(plane.heading) * back,
    alt: plane.alt + 13,
    heading: plane.heading, roll: -plane.bank * 0.38,
    horizonY: H * VIEW.horizon + plane.pitch * 300,
  };
}

function drawSky(ctx, cam, t) {
  const horizon = cam.horizonY;
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, Math.max(horizon, 0));

  // Stars fade in overhead; they wheel slowly with heading.
  const shift = (-cam.heading / (Math.PI * 2)) * W;
  for (const star of STARS) {
    const x = ((star.x * W + shift) % W + W) % W;
    const y = star.y * horizon;
    const tw = 0.45 + 0.4 * Math.sin(t * 0.002 + star.tw);
    ctx.globalAlpha = tw * (1 - star.y * 1.6);
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath();
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The sun sits low in the west; find it by bearing like everything.
  const sunBearing = 262;
  let rel = ((sunBearing - headingDegrees({ heading: cam.heading }) + 540) % 360) - 180;
  if (Math.abs(rel) < 70) {
    const sx = W / 2 + (rel / 55) * (W / 2);
    const sy = horizon - 46;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 240);
    glow.addColorStop(0, COLORS.sunGlow);
    glow.addColorStop(1, "rgba(255,140,80,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 240, sy - 240, 480, 480);
    ctx.fillStyle = COLORS.sunCore;
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sea below the horizon, with a glitter path under the sun side.
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, COLORS.seaFar);
  sea.addColorStop(1, COLORS.seaNear);
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, W, H - horizon);
  ctx.strokeStyle = COLORS.seaSparkle;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) {
    const row = i / 46;
    const y = horizon + 6 + row * row * (H - horizon - 10);
    const wob = Math.sin(t * 0.0016 + i * 2.7) * 26;
    const cx = W / 2 + wob + Math.sin(i * 12.9) * 320 * row;
    const len = 14 + row * 90;
    ctx.globalAlpha = 0.12 + row * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx - len / 2, y);
    ctx.lineTo(cx + len / 2, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawIsland(ctx, cam, isle) {
  const centre = project(cam, isle.x, 0, isle.z);
  if (!centre) return;
  const rx = isle.r * centre.scale;
  if (rx < 3) return;
  const peak = project(cam, isle.x, isle.h, isle.z);
  const topY = peak ? peak.y : centre.y - isle.h * centre.scale;
  const baseY = centre.y + rx * 0.16;

  // Shoreline sand, then the green dome, then a lit ridge.
  ctx.fillStyle = COLORS.islandSand;
  ctx.beginPath();
  ctx.ellipse(centre.x, baseY, rx, rx * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  const dome = ctx.createLinearGradient(0, topY, 0, baseY);
  dome.addColorStop(0, isle.kind === "volcano" ? COLORS.volcano : COLORS.islandGrass);
  dome.addColorStop(1, COLORS.islandDark);
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.moveTo(centre.x - rx * 0.94, baseY);
  ctx.quadraticCurveTo(centre.x - rx * 0.4, topY + (baseY - topY) * 0.25, centre.x, topY);
  ctx.quadraticCurveTo(centre.x + rx * 0.4, topY + (baseY - topY) * 0.25, centre.x + rx * 0.94, baseY);
  ctx.closePath();
  ctx.fill();
  if (isle.kind === "volcano") {
    ctx.fillStyle = "rgba(255,150,90,0.85)";
    ctx.beginPath();
    ctx.ellipse(centre.x, topY + 2, Math.max(2, rx * 0.07), Math.max(1, rx * 0.02), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Name label when close enough to read, like a chart annotation.
  if (centre.fwd < 2100 && rx > 60) {
    ctx.fillStyle = "rgba(255,233,196,0.75)";
    ctx.font = "600 15px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(isle.name, centre.x, topY - 12);
  }
}

function drawRunway(ctx, cam, t) {
  const corners = [
    [-17, -260], [17, -260], [17, 260], [-17, 260],
  ].map(([x, z]) => project(cam, x, 2.2, z));
  if (corners.some((c) => !c)) return;
  ctx.fillStyle = COLORS.runway;
  ctx.beginPath();
  corners.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
  ctx.closePath();
  ctx.fill();
  // Centreline dashes and threshold bars.
  ctx.strokeStyle = COLORS.runwayLine;
  ctx.lineWidth = Math.max(1, corners[0].scale * 1.6);
  ctx.setLineDash([14, 18]);
  const a = project(cam, 0, 2.4, -250);
  const b = project(cam, 0, 2.4, 250);
  if (a && b) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Edge lanterns, breathing gently so home is findable at dusk.
  for (let z = -260; z <= 260; z += 52) {
    for (const x of [-21, 21]) {
      const p = project(cam, x, 4, z);
      if (!p) continue;
      const r = Math.max(1.6, p.scale * 1.5) * (1 + 0.18 * Math.sin(t * 0.004 + z));
      ctx.fillStyle = COLORS.lantern;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawDecor(ctx, cam, t) {
  const items = [];
  for (const d of DECOR) {
    const ground = terrainHeight(d.x, d.z);
    const p = project(cam, d.x, ground, d.z);
    if (p && p.fwd < 2600) items.push({ d, p, ground });
  }
  items.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { d, p } of items) {
    const s = p.scale * d.s;
    if (s < 0.12) continue;
    if (d.kind === "palm") {
      const hgt = 15 * s;
      ctx.strokeStyle = "#4a3428";
      ctx.lineWidth = Math.max(1, 1.1 * s);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + d.lean * hgt, p.y - hgt * 0.6, p.x + d.lean * hgt * 1.6, p.y - hgt);
      ctx.stroke();
      ctx.strokeStyle = "#2f6e4c";
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + d.lean;
        ctx.beginPath();
        ctx.moveTo(p.x + d.lean * hgt * 1.6, p.y - hgt);
        ctx.quadraticCurveTo(
          p.x + d.lean * hgt * 1.6 + Math.cos(a) * 7 * s,
          p.y - hgt - Math.abs(Math.sin(a)) * 3.4 * s,
          p.x + d.lean * hgt * 1.6 + Math.cos(a) * 10 * s,
          p.y - hgt + 2.6 * s,
        );
        ctx.stroke();
      }
    } else if (d.kind === "house") {
      const w = 13 * s;
      const h = 8 * s;
      ctx.fillStyle = "#6e4a3a";
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = "#4a2f3a";
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - h);
      ctx.lineTo(p.x, p.y - h - 4.5 * s);
      ctx.lineTo(p.x + w * 0.62, p.y - h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = d.warm > 0.4 ? COLORS.lantern : "#ffe9c4";
      ctx.fillRect(p.x - w * 0.16, p.y - h * 0.62, w * 0.32, h * 0.4);
    } else if (d.kind === "lighthouse") {
      const h = 42 * s;
      ctx.fillStyle = "#f2e7d5";
      ctx.fillRect(p.x - 3.4 * s, p.y - h, 6.8 * s, h);
      ctx.fillStyle = COLORS.planeAccent;
      ctx.fillRect(p.x - 3.4 * s, p.y - h * 0.72, 6.8 * s, h * 0.16);
      ctx.fillRect(p.x - 3.4 * s, p.y - h * 0.38, 6.8 * s, h * 0.16);
      const beam = 0.5 + 0.5 * Math.sin(t * 0.0011 + d.x);
      ctx.fillStyle = `rgba(255,217,138,${0.35 + beam * 0.6})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - h - 2.4 * s, Math.max(2, 3.4 * s), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRings(ctx, cam, state, t) {
  RINGS.forEach((ring, i) => {
    const p = project(cam, ring.x, ring.y, ring.z);
    if (!p) return;
    const r = ring.r * p.scale;
    if (r < 2) return;
    const isNext = state.mission === "rings" && i === state.objective;
    const done = state.mission === "rings" && i < state.objective;
    ctx.strokeStyle = done ? COLORS.ringDone : isNext ? COLORS.ringNext : COLORS.ringIdle;
    ctx.lineWidth = Math.max(2, p.scale * 2.2);
    if (isNext) ctx.lineWidth *= 1 + 0.16 * Math.sin(t * 0.006);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Lanterns around the rim.
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + t * 0.0004;
      ctx.fillStyle = COLORS.lantern;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.92, Math.max(1.4, p.scale * 1.3), 0, Math.PI * 2);
      ctx.fill();
    }
    if (isNext && p.fwd < 2400) {
      ctx.fillStyle = COLORS.ringNext;
      ctx.font = "700 16px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`Ring ${i + 1}`, p.x, p.y - r - 12);
    }
  });
}

function drawBeacon(ctx, cam, target, t) {
  if (!target) return;
  const p = project(cam, target.x, target.y, target.z);
  if (!p) return;
  const bob = Math.sin(t * 0.003) * 6;
  ctx.fillStyle = COLORS.lantern;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, Math.max(3, p.scale * 3), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,202,122,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + bob);
  ctx.lineTo(p.x, p.y + 260 * p.scale);
  ctx.stroke();
  ctx.fillStyle = COLORS.hud;
  ctx.font = "700 16px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(target.label, p.x, p.y + bob - 18);
}

// The aeroplane herself: a cream-and-coral taildragger seen from
// behind, banking and pitching with the flight model.
function drawPlane(ctx, plane, mode, t) {
  if (mode === "cockpit") return drawCockpit(ctx, plane, t);
  const cx = W / 2;
  const cy = mode === "orbit" ? H * 0.52 : H * 0.68 - plane.pitch * 90;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.85);
  const s = mode === "orbit" ? 0.8 : 1.15;
  ctx.scale(s, s * (1 - Math.abs(plane.pitch) * 0.18));

  // Wings with coral tips, slight dihedral.
  ctx.fillStyle = COLORS.planeBody;
  ctx.beginPath();
  ctx.moveTo(-190, 6);
  ctx.quadraticCurveTo(-95, -14, -18, -4);
  ctx.lineTo(18, -4);
  ctx.quadraticCurveTo(95, -14, 190, 6);
  ctx.lineTo(186, 18);
  ctx.quadraticCurveTo(90, 8, 0, 12);
  ctx.quadraticCurveTo(-90, 8, -186, 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.planeAccent;
  ctx.fillRect(-190, 4, 34, 13);
  ctx.fillRect(156, 4, 34, 13);
  // Wing struts down to the fuselage.
  ctx.strokeStyle = COLORS.planeTrim;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-70, 8); ctx.lineTo(-16, 34);
  ctx.moveTo(70, 8); ctx.lineTo(16, 34);
  ctx.stroke();
  // Fuselage and tail.
  const body = ctx.createLinearGradient(0, -34, 0, 46);
  body.addColorStop(0, "#fff6e6");
  body.addColorStop(1, "#d9c3a5");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 8, 27, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.planeAccent;
  ctx.beginPath();
  ctx.moveTo(-58, 40);
  ctx.quadraticCurveTo(0, 28, 58, 40);
  ctx.lineTo(52, 50);
  ctx.quadraticCurveTo(0, 40, -52, 50);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.planeTrim;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(7, 44);
  ctx.lineTo(-7, 44);
  ctx.closePath();
  ctx.fill();
  // Canopy glass catching the sunset.
  const glass = ctx.createLinearGradient(-14, -30, 14, 2);
  glass.addColorStop(0, "#ffd98a");
  glass.addColorStop(0.55, "#7a5a8e");
  glass.addColorStop(1, "#2a2a5e");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -12, 15, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  // Propeller blur ahead of the nose, wheels when slow or grounded.
  ctx.fillStyle = "rgba(240,230,210,0.20)";
  ctx.beginPath();
  ctx.ellipse(0, -38, 52, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!plane.airborne || plane.speed < 45) {
    ctx.fillStyle = "#26263a";
    for (const x of [-34, 34]) {
      ctx.beginPath();
      ctx.ellipse(x, 44, 8, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Navigation lanterns: red port, green starboard, white tail.
  const blink = Math.sin(t * 0.01) > 0.55;
  ctx.fillStyle = "#ff5a4e";
  ctx.beginPath(); ctx.arc(-190, 10, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#4eff8a";
  ctx.beginPath(); ctx.arc(190, 10, 4.5, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, 48, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCockpit(ctx, plane, t) {
  // Dashboard arc with three lit dials and the windscreen frame.
  ctx.fillStyle = "#241a3e";
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H - 118);
  ctx.quadraticCurveTo(W / 2, H - 196, W, H - 118);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,202,122,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, H - 118);
  ctx.quadraticCurveTo(W / 2, H - 196, W, H - 118);
  ctx.stroke();
  const dials = [
    { label: "SPD", value: plane.speed * 1.94, max: 260, x: W / 2 - 190 },
    { label: "ALT", value: Math.max(0, plane.alt) * 3.28 / 10, max: 160, x: W / 2 },
    { label: "RPM", value: plane.throttle * 26, max: 30, x: W / 2 + 190 },
  ];
  for (const dial of dials) {
    const y = H - 74;
    ctx.fillStyle = "#17102e";
    ctx.beginPath();
    ctx.arc(dial.x, y, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.lantern;
    ctx.lineWidth = 2;
    ctx.stroke();
    const a = Math.PI * 0.75 + (Math.min(dial.value, dial.max) / dial.max) * Math.PI * 1.5;
    ctx.strokeStyle = COLORS.planeAccent;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(dial.x, y);
    ctx.lineTo(dial.x + Math.cos(a) * 36, y + Math.sin(a) * 36);
    ctx.stroke();
    ctx.fillStyle = COLORS.hud;
    ctx.font = "700 13px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(dial.label, dial.x, y + 30);
  }
  // Yoke that leans with the bank.
  ctx.save();
  ctx.translate(W / 2, H - 26);
  ctx.rotate(plane.bank * 0.7);
  ctx.strokeStyle = "#0f0a24";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(0, 0, 54, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.restore();
  void t;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,202,122,0.28)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawHud(ctx, plane, state) {
  const deg = headingDegrees(plane);
  // Top-left: the three numbers a pilot actually flies by.
  panel(ctx, 22, 22, 252, 118);
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = "700 13px Trebuchet MS, sans-serif";
  ctx.fillText("ALTITUDE", 40, 50);
  ctx.fillText("AIRSPEED", 40, 86);
  ctx.fillText("HEADING", 40, 122);
  ctx.fillStyle = COLORS.hud;
  ctx.font = "800 25px Trebuchet MS, sans-serif";
  ctx.fillText(`${Math.max(0, Math.round(plane.alt * 3.28))} ft`, 140, 52);
  ctx.fillText(`${Math.round(plane.speed * 1.94)} kt`, 140, 88);
  ctx.fillText(`${String(Math.round(deg)).padStart(3, "0")}° ${compassPoint(deg)}`, 140, 124);

  // Compass ribbon across the top.
  panel(ctx, W / 2 - 210, 22, 420, 44);
  ctx.font = "700 16px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 15) {
    const heading = ((Math.round(deg / 15) * 15 + d) % 360 + 360) % 360;
    const x = W / 2 + (d - (deg % 15)) * 3.1;
    const label = heading % 90 === 0 ? compassPoint(heading)
      : heading % 30 === 0 ? String(heading / 10) : "";
    ctx.fillStyle = heading % 90 === 0 ? COLORS.lantern : COLORS.hudDim;
    if (label) ctx.fillText(label, x, 50);
    ctx.fillRect(x - 1, 54, 2, 7);
  }
  ctx.fillStyle = COLORS.planeAccent;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 7, 66);
  ctx.lineTo(W / 2 + 7, 66);
  ctx.lineTo(W / 2, 76);
  ctx.closePath();
  ctx.fill();

  // Objective card, top-right.
  panel(ctx, W - 342, 22, 320, 118);
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.lantern;
  ctx.font = "800 17px Trebuchet MS, sans-serif";
  ctx.fillText(state.missionName, W - 322, 52);
  ctx.fillStyle = COLORS.hud;
  ctx.font = "600 15px Trebuchet MS, sans-serif";
  wrapText(ctx, state.objectiveText, W - 322, 78, 282, 20);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = "700 14px Trebuchet MS, sans-serif";
  ctx.fillText(`Time ${formatTime(state.elapsed)}   Score ${state.score}`, W - 322, 126);

  // Fuel and hull bars, bottom-left; throttle beside them.
  panel(ctx, 22, H - 116, 252, 94);
  bar(ctx, 40, H - 88, 150, "FUEL", plane.fuel / 100, plane.fuel < 18 ? COLORS.warn : COLORS.lantern);
  bar(ctx, 40, H - 56, 150, "HULL", plane.hull / 100, plane.hull < 35 ? COLORS.warn : COLORS.good);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = "700 12px Trebuchet MS, sans-serif";
  ctx.fillText("THR", 212, H - 92);
  ctx.fillStyle = "rgba(255,233,196,0.18)";
  ctx.fillRect(212, H - 86, 34, 52);
  ctx.fillStyle = COLORS.planeAccent;
  ctx.fillRect(212, H - 86 + 52 * (1 - plane.throttle), 34, 52 * plane.throttle);

  // Attitude ball, bottom centre-right.
  const ax = W - 96;
  const ay = H - 96;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, 52, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-plane.bank);
  ctx.fillStyle = "#7a4a8e";
  ctx.fillRect(-70, -70 + plane.pitch * 90, 140, 70);
  ctx.fillStyle = "#2c3a6e";
  ctx.fillRect(-70, plane.pitch * 90, 140, 70);
  ctx.strokeStyle = COLORS.hud;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-70, plane.pitch * 90);
  ctx.lineTo(70, plane.pitch * 90);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,202,122,0.5)";
  ctx.beginPath();
  ctx.arc(ax, ay, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = COLORS.lantern;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ax - 30, ay);
  ctx.lineTo(ax - 9, ay);
  ctx.lineTo(ax, ay + 7);
  ctx.lineTo(ax + 9, ay);
  ctx.lineTo(ax + 30, ay);
  ctx.stroke();

  drawMinimap(ctx, plane, state);
  if (state.target) drawTargetArrow(ctx, plane, state.target);
  if (plane.stall) banner(ctx, "STALL — nose down, add power", COLORS.warn);
  else if (plane.fuel <= 0 && plane.airborne) banner(ctx, "ENGINE QUIET — glide her home", COLORS.warn);
  else if (state.message) banner(ctx, state.message, COLORS.lantern);
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = "700 12px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = "rgba(255,233,196,0.16)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 12, 6);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.min(1, frac)), 12, 6);
  ctx.fill();
}

function banner(ctx, text, color) {
  ctx.font = "800 24px Trebuchet MS, sans-serif";
  const w = ctx.measureText(text).width + 44;
  panel(ctx, W / 2 - w / 2, 92, w, 46);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.fillText(text, W / 2, 123);
}

function drawMinimap(ctx, plane, state) {
  const mx = W - 252;
  const my = H - 252;
  const size = 208;
  panel(ctx, mx - 10, my - 10, size + 20, size + 20);
  const toMap = (x, z) => [
    mx + size / 2 + (x / 3600) * size,
    my + size / 2 + (z / 3600) * size,
  ];
  for (const isle of ISLANDS) {
    const [x, y] = toMap(isle.x, isle.z);
    ctx.fillStyle = isle.kind === "home" ? COLORS.lantern : "#4a7d5e";
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, (isle.r / 3600) * size), 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.mission === "rings") {
    RINGS.forEach((ring, i) => {
      const [x, y] = toMap(ring.x, ring.z);
      ctx.fillStyle = i < state.objective ? COLORS.good : i === state.objective ? COLORS.ringNext : "rgba(255,209,102,0.4)";
      ctx.beginPath();
      ctx.arc(x, y, i === state.objective ? 5 : 3.4, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  if (state.target) {
    const [x, y] = toMap(state.target.x, state.target.z);
    ctx.strokeStyle = COLORS.ringNext;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  const [px, py] = toMap(plane.x, plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(plane.heading);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = "700 11px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("LANTERN ISLES", mx, my - 16 + 12);
}

function drawTargetArrow(ctx, plane, target) {
  const dist = Math.hypot(target.x - plane.x, target.z - plane.z);
  let rel = bearingTo(plane, target.x, target.z) - headingDegrees(plane);
  rel = ((rel + 540) % 360) - 180;
  const cx = W / 2;
  const cy = 168;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rel * Math.PI) / 180);
  ctx.fillStyle = COLORS.ringNext;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(10, 8);
  ctx.lineTo(0, 2);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.hud;
  ctx.font = "700 15px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${target.label} · ${dist >= 1000 ? (dist / 1000).toFixed(1) + " km" : Math.round(dist) + " m"}`, cx, cy + 38);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = "rgba(18,11,40,0.42)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.lantern;
  ctx.font = "800 92px Trebuchet MS, sans-serif";
  ctx.fillText("SENJA WINGS", W / 2, 158);
  ctx.fillStyle = COLORS.hud;
  ctx.font = "italic 600 24px Trebuchet MS, sans-serif";
  ctx.fillText("last light over the Lantern Isles", W / 2, 198);

  state.missions.forEach((mission, i) => {
    const y = 258 + i * 86;
    const chosen = state.mission === mission.id;
    panel(ctx, W / 2 - 330, y, 660, 72);
    if (chosen) {
      ctx.strokeStyle = COLORS.ringNext;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 330, y, 660, 72, 12);
      ctx.stroke();
    }
    ctx.textAlign = "left";
    ctx.fillStyle = chosen ? COLORS.ringNext : COLORS.hud;
    ctx.font = "800 23px Trebuchet MS, sans-serif";
    ctx.fillText(`${i + 1}. ${mission.name}`, W / 2 - 300, y + 32);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = "600 16px Trebuchet MS, sans-serif";
    ctx.fillText(mission.blurb, W / 2 - 300, y + 57);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = Math.sin(t * 0.005) > -0.2 ? COLORS.hud : COLORS.hudDim;
  ctx.font = "800 25px Trebuchet MS, sans-serif";
  ctx.fillText("Press Enter to take off — Shift for throttle, pull S to climb", W / 2, 560);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = "600 15px Trebuchet MS, sans-serif";
  const help = KEYS_HELP.slice(0, 5).map(([k, v]) => `${k}: ${v}`).join("    ");
  ctx.fillText(help, W / 2, 604);
  ctx.fillText("C camera · M mute · P pause · R restart · mouse-drag also steers", W / 2, 632);
}

function drawEnd(ctx, state) {
  ctx.fillStyle = "rgba(18,11,40,0.55)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 150, 660, 400);
  ctx.textAlign = "center";
  ctx.fillStyle = state.won ? COLORS.good : COLORS.warn;
  ctx.font = "800 52px Trebuchet MS, sans-serif";
  ctx.fillText(state.endTitle, W / 2, 232);
  ctx.fillStyle = COLORS.hud;
  ctx.font = "600 20px Trebuchet MS, sans-serif";
  wrapText(ctx, state.endText, W / 2 - 270, 282, 540, 28);
  ctx.font = "800 24px Trebuchet MS, sans-serif";
  ctx.fillStyle = COLORS.lantern;
  ctx.fillText(`Score ${state.score}   ·   Time ${formatTime(state.elapsed)}   ·   Hull ${Math.round(state.hull)}%`, W / 2, 420);
  if (state.medal) {
    ctx.font = "800 30px Trebuchet MS, sans-serif";
    ctx.fillText(state.medal, W / 2, 468);
  }
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = "700 19px Trebuchet MS, sans-serif";
  ctx.fillText("Press R or Enter to fly again", W / 2, 516);
}

export function render(ctx, plane, state, t) {
  const cam = makeCamera(plane, state.camera, t);
  drawSky(ctx, cam, t);
  // Islands far to near, then runway, decor, rings, beacon.
  const sorted = [...ISLANDS].sort(
    (a, b) => Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z),
  );
  for (const isle of sorted) drawIsland(ctx, cam, isle);
  drawRunway(ctx, cam, t);
  drawDecor(ctx, cam, t);
  drawRings(ctx, cam, state, t);
  if (state.mission === "tour" && state.target) drawBeacon(ctx, cam, state.target, t);
  drawPlane(ctx, plane, state.camera, t);
  if (state.screen === "title") drawTitle(ctx, state, t);
  else {
    drawHud(ctx, plane, state);
    if (state.screen === "paused") banner(ctx, "PAUSED — P to resume", COLORS.hud);
    if (state.screen === "end") drawEnd(ctx, state);
  }
}
