// Senja Wings — game flow. Title screen picks a mission, the sortie
// runs until the objective is done and the wheels are home, or the
// dusk wins. Screenshot poses (?shot=...) stage the same renderer
// for the hand-in pictures without a separate art path.

import { MISSIONS } from "./config.js";
import { RINGS, TOUR_STOPS, islandByName } from "./world.js";
import { newPlane, stepPlane } from "./flight.js";
import { createInput } from "./input.js";
import { createSound } from "./sound.js";
import { render, formatTime } from "./render.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
if (!ctx) document.body.classList.add("no-canvas");

const input = createInput(canvas);
const sound = createSound();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let plane = newPlane();
const state = {
  screen: "title", // title | flying | paused | end
  mission: "rings",
  missions: MISSIONS,
  missionName: MISSIONS[0].name,
  objective: 0, // index into rings / tour stops
  objectiveText: "",
  target: null,
  elapsed: 0,
  score: 0,
  camera: "chase",
  message: "",
  messageUntil: 0,
  won: false,
  endTitle: "",
  endText: "",
  medal: "",
  hull: 100,
  tookOff: false,
  stallBeepAt: 0,
};

function say(text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = performance.now() + seconds * 1000;
}

function currentTarget() {
  if (state.mission === "rings") {
    if (state.objective < RINGS.length) {
      const ring = RINGS[state.objective];
      return { x: ring.x, y: ring.y, z: ring.z, label: `Ring ${state.objective + 1}` };
    }
    return { x: 0, y: 30, z: 0, label: "Home runway" };
  }
  if (state.mission === "tour") {
    if (state.objective < TOUR_STOPS.length) {
      const stop = TOUR_STOPS[state.objective];
      const isle = islandByName(stop.island);
      return { x: isle.x, y: stop.y, z: isle.z, label: stop.island };
    }
    return { x: 0, y: 30, z: 0, label: "Home runway" };
  }
  return null;
}

function refreshObjective() {
  const mission = MISSIONS.find((m) => m.id === state.mission);
  state.missionName = mission.name;
  state.target = currentTarget();
  if (state.mission === "rings") {
    state.objectiveText = state.objective < RINGS.length
      ? `Thread ring ${state.objective + 1} of ${RINGS.length} — follow the gold arrow.`
      : "All rings threaded. Land gently on the home runway.";
  } else if (state.mission === "tour") {
    state.objectiveText = state.objective < TOUR_STOPS.length
      ? `Deliver to ${TOUR_STOPS[state.objective].island} (${state.objective + 1} of ${TOUR_STOPS.length}) — buzz its beacon.`
      : "Mail delivered. Land gently on the home runway.";
  } else {
    state.objectiveText = "Free flight. Land anywhere gentle; R restarts.";
  }
}

function startSortie() {
  plane = newPlane();
  state.screen = "flying";
  state.objective = 0;
  state.elapsed = 0;
  state.score = 0;
  state.tookOff = false;
  state.won = false;
  state.medal = "";
  refreshObjective();
  say("Shift for full throttle — pull S at 65 kt to climb", 4.5);
  sound.unlock();
}

function finish(won, title, text) {
  state.screen = "end";
  state.won = won;
  state.endTitle = title;
  state.endText = text;
  state.hull = plane.hull;
  if (won) {
    const mission = MISSIONS.find((m) => m.id === state.mission);
    state.score += Math.round(plane.hull) * 4 + Math.round(plane.fuel) * 3;
    if (mission.par && state.elapsed <= mission.par) {
      state.medal = "★ GOLD — inside par time ★";
      state.score += 500;
    } else if (mission.par && state.elapsed <= mission.par * 1.5) {
      state.medal = "Silver — a tidy sortie";
      state.score += 250;
    } else if (mission.par) {
      state.medal = "Bronze — home before dark";
      state.score += 100;
    }
    sound.fanfare();
  } else {
    sound.thud();
  }
}

function checkObjective() {
  const target = state.target;
  if (target && state.mission !== "free") {
    const dx = plane.x - target.x;
    const dz = plane.z - target.z;
    const dy = plane.alt - target.y;
    if (state.mission === "rings" && state.objective < RINGS.length) {
      const ring = RINGS[state.objective];
      if (Math.hypot(dx, dy, dz) < ring.r * 0.95) {
        state.objective += 1;
        state.score += 150;
        sound.ring();
        say(state.objective >= RINGS.length
          ? "Last ring! Bring her home to Lantern Cay"
          : `Ring ${state.objective} threaded — ${RINGS.length - state.objective} to go`);
        refreshObjective();
        return;
      }
    }
    if (state.mission === "tour" && state.objective < TOUR_STOPS.length) {
      if (Math.hypot(dx, dz) < 190 && Math.abs(dy) < 95) {
        const stop = TOUR_STOPS[state.objective];
        state.objective += 1;
        state.score += 150;
        sound.beacon();
        say(`Mail away over ${stop.island}!`);
        refreshObjective();
        return;
      }
    }
  }

  // Endings: crash, or a landing after the objective is complete.
  if (plane.crashed) {
    finish(false, "The dusk wins",
      "She came down hard among the lanterns. The isles forgive; the hull does not. " +
      "Flare gently, wings level, under 150 kt.");
    return;
  }
  const objectiveDone =
    state.mission === "free" ||
    (state.mission === "rings" && state.objective >= RINGS.length) ||
    (state.mission === "tour" && state.objective >= TOUR_STOPS.length);
  if (state.tookOff && plane.landed && !plane.airborne && plane.speed < 6) {
    if (objectiveDone && plane.touchdown?.onRunway) {
      const sink = plane.touchdown.sink;
      finish(true, "Home for supper",
        sink < 1.6
          ? "A greaser of a landing — the lanterns barely flickered. The mail, the rings, and the pilot all home."
          : "Down safe on Lantern Cay with the last of the light. The kettle is already on.");
    } else if (objectiveDone) {
      finish(true, "Down safe, off-strip",
        "You set her down away from the runway and walked away grinning. Next time, the lanterns mark home.");
    } else if (state.mission !== "free") {
      say("Landed early — the objective still waits. Throttle up and go again", 4);
      state.tookOff = false;
    }
  }
}

function handleKeys() {
  if (input.tapped("m")) say(sound.toggleMute() ? "Sound off" : "Sound on", 1.6);
  if (input.tapped("c")) {
    state.camera = state.camera === "chase" ? "cockpit" : state.camera === "cockpit" ? "orbit" : "chase";
    say(`Camera: ${state.camera}`, 1.6);
  }
  if (state.screen === "title") {
    if (input.tapped("1")) state.mission = "rings";
    if (input.tapped("2")) state.mission = "tour";
    if (input.tapped("3")) state.mission = "free";
    refreshObjective();
    if (input.tapped("enter", " ")) startSortie();
  } else if (state.screen === "flying") {
    if (input.tapped("p", "escape")) state.screen = "paused";
    if (input.tapped("r")) startSortie();
  } else if (state.screen === "paused") {
    if (input.tapped("p", "escape", "enter")) state.screen = "flying";
    if (input.tapped("r")) startSortie();
  } else if (state.screen === "end") {
    if (input.tapped("r", "enter")) {
      state.screen = "title";
      plane = newPlane();
      refreshObjective();
    }
  }
}

// Staged poses for screenshots: same plane, same renderer, parked at
// the moments that show the game — title, ring chase, final, cockpit.
function stageShot(name) {
  state.screen = "flying";
  state.mission = "rings";
  state.objective = 2;
  state.elapsed = 74;
  state.score = 300;
  plane = newPlane();
  plane.airborne = true;
  plane.throttle = 0.82;
  plane.fuel = 76;
  if (name === "title") {
    state.screen = "title";
    plane.x = 0; plane.z = -700; plane.alt = 120;
    plane.heading = 0.35; plane.bank = 0.32; plane.speed = 72;
  } else if (name === "rings") {
    plane.x = 470; plane.z = -760; plane.alt = 138;
    plane.heading = 0.62; plane.bank = 0.42; plane.pitch = 0.06; plane.speed = 84;
  } else if (name === "landing") {
    state.objective = RINGS.length;
    plane.x = 6; plane.z = -920; plane.alt = 96;
    plane.heading = Math.PI - 0.02; plane.bank = 0.05; plane.pitch = -0.07; plane.speed = 49;
    plane.throttle = 0.3;
  } else if (name === "cockpit") {
    state.camera = "cockpit";
    plane.x = -640; plane.z = -1480; plane.alt = 300;
    plane.heading = -0.7; plane.bank = -0.38; plane.pitch = 0.04; plane.speed = 96;
  }
  refreshObjective();
}

if (shot) stageShot(shot);
else refreshObjective();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    handleKeys();
    if (state.screen === "flying") {
      state.elapsed += dt;
      const wasAirborne = plane.airborne;
      stepPlane(plane, input.flight(), dt);
      if (!wasAirborne && plane.airborne) {
        state.tookOff = true;
        say("Airborne! Follow the gold arrow", 2.6);
      }
      if (plane.stall && now - state.stallBeepAt > 700) {
        state.stallBeepAt = now;
        sound.stallHorn(true);
      }
      checkObjective();
    } else if (state.screen === "title") {
      // The title backdrop is a slow scenic orbit, flown by nobody.
      plane.heading += dt * 0.045;
      plane.bank = Math.sin(now * 0.0004) * 0.3;
      plane.x += Math.sin(plane.heading) * 26 * dt;
      plane.z -= Math.cos(plane.heading) * 26 * dt;
      plane.alt = 130 + Math.sin(now * 0.0003) * 22;
      plane.speed = 72;
      plane.airborne = true;
    }
    sound.engine(plane.throttle, plane.speed, plane.airborne);
    if (state.message && now > state.messageUntil) state.message = "";
    input.endFrame();
  }
  render(ctx, plane, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for curious pilots in the console.
window.senjaWings = { get plane() { return plane; }, state, formatTime };
