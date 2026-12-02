// Keyboard + mouse input. One file, one job: raw keys in, named actions
// out. The game never reads KeyboardEvent directly.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: true only on the frame a key goes down
  const clicks = []; // {x, y} in canvas pixels, consumed by the game each frame

  function keyName(e) {
    if (e.key === ' ') return 'Space';
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  function onKeyDown(e) {
    const k = keyName(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
    }
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  }

  function onKeyUp(e) {
    keys.delete(keyName(e));
  }

  function onMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    clicks.push({
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  function down(...names) {
    return names.some((n) => keys.has(n));
  }

  function wasPressed(...names) {
    return names.some((n) => pressed.has(n));
  }

  function consumeClicks() {
    const out = clicks.splice(0, clicks.length);
    return out;
  }

  // Call once per frame after the game has read the input.
  function endFrame() {
    pressed.clear();
  }

  return { down, wasPressed, consumeClicks, endFrame };
}
