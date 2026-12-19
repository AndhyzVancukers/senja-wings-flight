// Keyboard and mouse input. Keys are tracked as a set so chords like
// bank-plus-boost just work; the mouse can steer by holding and
// dragging, for pilots who would rather fly with one hand.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered, cleared each frame read
  const mouse = { down: false, x: 0, y: 0, cx: 0, cy: 0 };

  const GAME_KEYS = new Set([
    "arrowup", "arrowdown", "arrowleft", "arrowright", " ",
    "w", "a", "s", "d", "b", "c", "m", "p", "r", "1", "2", "3",
    "shift", "control", "escape", "enter",
  ]);

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (GAME_KEYS.has(key)) event.preventDefault();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener("keyup", (event) => {
    keys.delete(event.key.toLowerCase());
  });
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointerdown", (event) => {
    mouse.down = true;
    mouse.cx = event.clientX;
    mouse.cy = event.clientY;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });
  const release = () => { mouse.down = false; };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  const has = (...names) => names.some((n) => keys.has(n));

  return {
    // Continuous flight controls, shaped to -1..1.
    flight() {
      let pitch = 0;
      let bank = 0;
      if (has("s", "arrowdown")) pitch += 1; // pull back, nose up
      if (has("w", "arrowup")) pitch -= 1;
      if (has("a", "arrowleft")) bank -= 1;
      if (has("d", "arrowright")) bank += 1;
      if (mouse.down) {
        bank += Math.max(-1, Math.min(1, (mouse.x - mouse.cx) / 130));
        pitch += Math.max(-1, Math.min(1, (mouse.y - mouse.cy) / 130));
      }
      let throttleDelta = 0;
      if (has("shift")) throttleDelta += 1;
      if (has("control")) throttleDelta -= 1;
      return {
        pitch: Math.max(-1, Math.min(1, pitch)),
        bank: Math.max(-1, Math.min(1, bank)),
        throttleDelta,
        boost: has(" "),
        brake: has("b"),
      };
    },
    // True once per physical press; reading consumes the press.
    tapped(...names) {
      let hit = false;
      for (const name of names) {
        if (pressed.has(name)) { hit = true; pressed.delete(name); }
      }
      return hit;
    },
    endFrame() {
      pressed.clear();
    },
  };
}
