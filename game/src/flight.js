// Flight model: a friendly arcade aeroplane. Throttle makes speed,
// bank makes turns, pitch trades speed for altitude, and the ground
// is forgiving exactly once per landing — then it keeps the change.

import { PLANE, WORLD } from "./config.js";
import { terrainHeight, overRunway } from "./world.js";

export function newPlane() {
  return {
    x: PLANE.startX,
    z: PLANE.startZ,
    alt: PLANE.startAlt,
    heading: PLANE.startHeading,
    pitch: 0,
    bank: 0,
    speed: 0,
    throttle: 0,
    fuel: PLANE.fuelStart,
    hull: PLANE.hullStart,
    airborne: false,
    crashed: false,
    landed: false,
    stall: false,
    vsi: 0, // vertical speed, m/s, for the HUD
    gForce: 1,
    touchdown: null, // { sink, speed, onRunway } once wheels meet earth
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// input: { pitch: -1..1 (1 = nose up), bank: -1..1, throttleDelta,
//          boost, brake } already shaped by input.js.
export function stepPlane(p, input, dt) {
  if (p.crashed) return;
  const wasAirborne = p.airborne;

  // Throttle lever moves, then the engine answers.
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.7, 0, 1);
  const boost = input.boost && p.fuel > 0 ? 1.45 : 1;
  const thrust = p.throttle * PLANE.accel * boost;
  const drag = PLANE.drag * p.speed * Math.abs(p.speed);
  const gravityAlongPath = -Math.sin(p.pitch) * PLANE.gravity * 1.6;
  p.speed = clamp(p.speed + (thrust - drag + gravityAlongPath) * dt, 0, 165);
  if (input.brake && !p.airborne) p.speed = Math.max(0, p.speed - 26 * dt);
  if (!p.airborne && p.throttle < 0.05) p.speed = Math.max(0, p.speed - 4 * dt);

  // Fuel: idle sips, full throttle and boost drink.
  if (p.fuel > 0) {
    p.fuel = Math.max(0, p.fuel - PLANE.fuelBurn * (0.15 + p.throttle * boost) * dt);
    if (p.fuel === 0) p.throttle = 0;
  }

  // Controls bite harder with airflow; on the ground the rudder rules.
  const authority = clamp(p.speed / 55, 0.25, 1.15);
  const targetBank = input.bank * PLANE.maxBank;
  p.bank += (targetBank - p.bank) * Math.min(1, dt * 3.2);
  const pitchInput = input.pitch * PLANE.pitchRate * authority;
  p.pitch = clamp(p.pitch + pitchInput * dt, -PLANE.maxPitch, PLANE.maxPitch);
  if (Math.abs(input.pitch) < 0.05 && p.airborne) {
    p.pitch += (0 - p.pitch) * Math.min(1, dt * 0.55); // gentle self-level
  }

  // Stall: too slow and nose-high, lift gives up and the nose drops.
  p.stall = p.airborne && p.speed < PLANE.stallSpeed;
  if (p.stall) p.pitch = clamp(p.pitch - dt * 0.85, -PLANE.maxPitch, PLANE.maxPitch);

  // Banked flight turns; the tighter the bank, the harder the pull.
  const turn = Math.sin(p.bank) * PLANE.turnRate * clamp(p.speed / 60, 0.2, 1.1);
  if (p.airborne) p.heading += turn * dt;
  else p.heading += input.bank * clamp(p.speed / 40, 0, 1) * 0.5 * dt;
  p.gForce = 1 / Math.max(0.35, Math.cos(p.bank));

  // Move through the world.
  const climb = Math.sin(p.pitch) * p.speed * (p.stall ? 0.25 : 1);
  const groundSpeed = Math.cos(p.pitch) * p.speed;
  p.x += Math.sin(p.heading) * groundSpeed * dt;
  p.z -= Math.cos(p.heading) * groundSpeed * dt;
  p.vsi = p.airborne ? climb : 0;
  p.alt += climb * dt;

  // Soft world edge: a dusk wind leans you back toward the isles.
  const distHome = Math.hypot(p.x, p.z);
  if (distHome > WORLD.bounds) {
    const home = Math.atan2(-p.x, p.z);
    let diff = home - p.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.heading += clamp(diff, -0.35, 0.35) * dt;
  }

  // Ground contact: takeoff, landing, or the other thing.
  const ground = terrainHeight(p.x, p.z);
  const wheelAlt = ground + 2;
  if (!p.airborne) {
    p.alt = wheelAlt;
    p.pitch = clamp(p.pitch, -0.05, 0.3);
    if (p.speed >= PLANE.rotateSpeed && input.pitch > 0.25) {
      p.airborne = true;
      p.landed = false;
      p.alt = wheelAlt + 1;
    }
  } else if (p.alt <= wheelAlt) {
    const sink = -p.vsi;
    const onRunway = overRunway(p.x, p.z);
    p.touchdown = { sink, speed: p.speed, onRunway, bank: Math.abs(p.bank) };
    const gentle = sink < 4.5 && Math.abs(p.bank) < 0.45 && p.speed < 78;
    if (gentle && (onRunway || ground < 6)) {
      p.airborne = false;
      p.landed = true;
      p.alt = wheelAlt;
      p.pitch = 0;
      p.bank *= 0.3;
      if (!onRunway) p.hull = Math.max(0, p.hull - 12); // rough field tax
    } else {
      p.crashed = true;
      p.hull = 0;
      p.alt = wheelAlt;
    }
  }
  if (wasAirborne && !p.airborne && p.landed) p.touchdown.at = performance.now();
}

export function headingDegrees(p) {
  const deg = (p.heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

export function compassPoint(deg) {
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return points[Math.round(deg / 45) % 8];
}

// Bearing from the plane to a world point, degrees, for HUD arrows.
export function bearingTo(p, x, z) {
  const deg = (Math.atan2(x - p.x, -(z - p.z)) * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}
