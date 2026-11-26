// Keyboard and mouse together: arrows / WASD bank and pitch, W/S and Shift/Ctrl (or the
// mouse wheel) work the throttle, and moving the mouse steers the same axes so a player can
// fly with either hand. The module only reads devices and hands back one plain intent
// object; flight.js decides what the intent does to the plane.

export function createInput(canvas) {
  const keys = new Set();
  const intent = { bank: 0, pitch: 0, throttleDelta: 0 };
  let mouseBank = 0;
  let mousePitch = 0;
  let mouseActive = false;
  let wheelThrottle = 0;
  let startPressed = false;

  addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Space') startPressed = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouseBank = Math.max(-1, Math.min(1, nx * 1.25));
    mousePitch = Math.max(-1, Math.min(1, -ny * 1.1));
    mouseActive = true;
  });
  canvas.addEventListener('mousedown', () => { startPressed = true; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    wheelThrottle += e.deltaY < 0 ? 0.07 : -0.07;
  }, { passive: false });

  function read() {
    let bank = 0;
    let pitch = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) bank -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) bank += 1;
    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowDown')) pitch -= 1;
    if (bank === 0 && mouseActive) bank = mouseBank;
    if (pitch === 0 && mouseActive) pitch = mousePitch;

    let throttleDelta = wheelThrottle;
    wheelThrottle = 0;
    if (keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight')) throttleDelta += 1;
    if (keys.has('KeyS') || keys.has('ControlLeft') || keys.has('ControlRight')) throttleDelta -= 1;

    intent.bank = bank;
    intent.pitch = pitch;
    intent.throttleDelta = throttleDelta;
    return intent;
  }

  function takeStart() {
    const was = startPressed;
    startPressed = false;
    return was;
  }

  return { read, takeStart };
}
