// Langit Lentera — input.js
// Keyboard and mouse, both steering the same stick. Keys are the
// primary control; moving the mouse steers toward the cursor too,
// so the game answers at every speed on either device.

export function createInput() {
  return {
    keys: new Set(),
    mouseX: 0.5, // 0..1 across the screen
    mouseY: 0.5,
    mouseActive: false,
    mouseDown: false,
    anyKey: false,
  };
}

export function attachInput(input, canvas) {
  const down = (e) => {
    input.keys.add(e.code);
    input.anyKey = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  };
  const up = (e) => input.keys.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) / rect.width;
    input.mouseY = (e.clientY - rect.top) / rect.height;
    input.mouseActive = true;
  });
  canvas.addEventListener('mousedown', () => { input.mouseDown = true; });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

// Stick values in [-1, 1]: pitch (up positive), roll (right positive),
// throttle change (-1 idle, +1 full). Mouse adds a gentle pull.
export function readStick(input) {
  let pitch = 0;
  let roll = 0;
  let throttle = 0;
  if (input.keys.has('ArrowUp') || input.keys.has('KeyW')) pitch += 1;
  if (input.keys.has('ArrowDown') || input.keys.has('KeyS')) pitch -= 1;
  if (input.keys.has('ArrowLeft') || input.keys.has('KeyA')) roll -= 1;
  if (input.keys.has('ArrowRight') || input.keys.has('KeyD')) roll += 1;
  if (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight') || input.keys.has('KeyE')) throttle += 1;
  if (input.keys.has('ControlLeft') || input.keys.has('KeyQ')) throttle -= 1;
  if (input.mouseActive) {
    roll += (input.mouseX - 0.5) * 1.4;
    pitch += (0.5 - input.mouseY) * 1.1;
    if (input.mouseDown) throttle += 0.6;
  }
  return {
    pitch: Math.max(-1, Math.min(1, pitch)),
    roll: Math.max(-1, Math.min(1, roll)),
    throttle: Math.max(-1, Math.min(1, throttle)),
  };
}

export function pressed(input, ...codes) {
  return codes.some((c) => input.keys.has(c));
}
