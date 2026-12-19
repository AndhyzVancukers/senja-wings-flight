// Senja Wings tuning: every number the flight model, renderer and
// missions share lives here so balancing never means hunting literals.

export const VIEW = {
  width: 1280,
  height: 720,
  horizon: 0.46, // fraction of height where sea meets sky at level pitch
  focal: 620, // perspective focal length in pixels
  near: 6, // closest world distance we still project
  far: 5200, // farthest island / ring we bother drawing
};

export const PLANE = {
  startX: 0,
  startZ: -260,
  startAlt: 0, // parked on the runway, wheels down
  startHeading: 0, // radians, 0 = north (-z), grows clockwise
  maxSpeed: 118, // metres per second at full throttle, level
  stallSpeed: 26, // below this the nose drops and lift fades
  rotateSpeed: 34, // speed where pulling up lifts the wheels
  accel: 15, // throttle response, m/s^2 at full power
  drag: 0.011, // quadratic drag coefficient
  turnRate: 0.85, // rad/s at full bank, scaled by speed
  pitchRate: 0.9, // rad/s of pitch change at full deflection
  maxPitch: 0.62,
  maxBank: 1.05,
  gravity: 9.8,
  fuelStart: 100,
  fuelBurn: 0.55, // percent per second at full throttle
  hullStart: 100,
};

export const WORLD = {
  seaLevel: 0,
  runway: { x: 0, z: 0, length: 520, width: 34, heading: 0 },
  bounds: 3400, // soft wall: the wind pushes you back inside
};

export const COLORS = {
  skyTop: "#2a1e5c",
  skyMid: "#7a3d7e",
  skyLow: "#e86a5e",
  sunCore: "#ffd98a",
  sunGlow: "rgba(255,170,90,0.55)",
  seaFar: "#3d2a6e",
  seaNear: "#1d2a5e",
  seaSparkle: "rgba(255,190,130,0.5)",
  islandSand: "#e8b07d",
  islandGrass: "#3f7d5a",
  islandDark: "#2c5c46",
  volcano: "#5a4360",
  runway: "#33334a",
  runwayLine: "#ffd98a",
  lantern: "#ffca7a",
  ringNext: "#ffd166",
  ringDone: "rgba(140,255,190,0.85)",
  ringIdle: "rgba(255,209,102,0.45)",
  hud: "#ffe9c4",
  hudDim: "rgba(255,233,196,0.55)",
  hudPanel: "rgba(20,14,44,0.55)",
  warn: "#ff7a6b",
  good: "#8cffbe",
  planeBody: "#f2e7d5",
  planeAccent: "#e86a5e",
  planeTrim: "#2a6e7e",
};

export const MISSIONS = [
  {
    id: "rings",
    name: "Lantern Ring Run",
    blurb: "Thread all 8 lantern rings over the isles, then land back home.",
    par: 150, // seconds for a gold finish
  },
  {
    id: "tour",
    name: "Island Post Tour",
    blurb: "Buzz the beacon over 5 named islands and bring the mail home.",
    par: 210,
  },
  {
    id: "free",
    name: "Free Dusk Flight",
    blurb: "No clock, no cargo. Just the last light and a full tank.",
    par: 0,
  },
];

export const KEYS_HELP = [
  ["W / S or ↑ / ↓", "pitch nose down / up"],
  ["A / D or ← / →", "bank left / right"],
  ["Shift / Ctrl", "throttle up / down"],
  ["Space", "boost (burns extra fuel)"],
  ["B", "wheel brakes on the ground"],
  ["C", "camera: chase / cockpit / orbit"],
  ["M", "mute engine and chimes"],
  ["P or Esc", "pause"],
  ["R", "restart the sortie"],
  ["1 / 2 / 3", "pick a mission on the title screen"],
];
