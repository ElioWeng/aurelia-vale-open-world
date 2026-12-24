// Keyboard, mouse and touch input, gathered into one small object
// the game loop reads each frame. Presses are edge-triggered.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    keys,
    mouse: { x: 0, y: 0, down: false, clicked: false },
    touch: { active: false, dx: 0, dy: 0, buttons: new Set() },
    wheelDelta: 0,
    axis() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      if (this.touch.active && (this.touch.dx || this.touch.dy)) {
        x = this.touch.dx;
        y = this.touch.dy;
      }
      const len = Math.hypot(x, y);
      return len > 1 ? { x: x / len, y: y / len } : { x, y };
    },
    down(...names) {
      return names.some((n) => keys.has(n) || this.touch.buttons.has(n));
    },
    wasPressed(name) {
      return pressed.has(name);
    },
    endFrame() {
      pressed.clear();
      this.mouse.clicked = false;
      this.wheelDelta = 0;
    },
  };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    const name = k === ' ' ? 'space' : k;
    if (!keys.has(name)) pressed.add(name);
    keys.add(name);
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys.delete(k === ' ' ? 'space' : k);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouse.down = true;
    input.mouse.clicked = true;
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheelDelta += Math.sign(e.deltaY);
  }, { passive: false });

  // Touch: left half is a floating joystick, right side buttons are
  // drawn by the HUD and reported through touch.buttons.
  let joyId = null;
  let joyOrigin = null;
  canvas.addEventListener('touchstart', (e) => {
    input.touch.active = true;
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth * 0.45 && joyId === null) {
        joyId = t.identifier;
        joyOrigin = { x: t.clientX, y: t.clientY };
      }
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId && joyOrigin) {
        const dx = (t.clientX - joyOrigin.x) / 52;
        const dy = (t.clientY - joyOrigin.y) / 52;
        const len = Math.hypot(dx, dy);
        const scale = len > 1 ? 1 / len : 1;
        input.touch.dx = dx * scale;
        input.touch.dy = dy * scale;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        joyId = null;
        joyOrigin = null;
        input.touch.dx = 0;
        input.touch.dy = 0;
      }
    }
  };
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);

  return input;
}
