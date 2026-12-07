// Keyboard and mouse input, gathered into one state object the match
// reads each step. Keys are tracked by physical code so WASD and arrows
// both work on any layout; the mouse position is the aim point.

export function createInput(canvas) {
  const input = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    aimX: 900,
    aimY: 360,
    mouseDown: false,
    mouseHeldFor: 0,
    passPressed: false,
    throughPressed: false,
    tacklePressed: false,
    pressHeld: false,
    switchPressed: false,
    shootHeld: false,
    shootReleased: false,
    pausePressed: false,
    confirmPressed: false,
    anyPressed: false,
    clicked: null, // {x, y} of the last click, consumed by menus
  };

  const held = new Set();
  const pressed = new Set();

  function refreshMove() {
    const left = held.has('KeyA') || held.has('ArrowLeft');
    const right = held.has('KeyD') || held.has('ArrowRight');
    const up = held.has('KeyW') || held.has('ArrowUp');
    const down = held.has('KeyS') || held.has('ArrowDown');
    input.moveX = (right ? 1 : 0) - (left ? 1 : 0);
    input.moveY = (down ? 1 : 0) - (up ? 1 : 0);
    const len = Math.hypot(input.moveX, input.moveY);
    if (len > 1) {
      input.moveX /= len;
      input.moveY /= len;
    }
    input.sprint = held.has('ShiftLeft') || held.has('ShiftRight');
    input.pressHeld = held.has('KeyL');
    input.shootHeld = held.has('KeyK') || input.mouseDown;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    input.anyPressed = true;
    if (event.code === 'Space') input.passPressed = true;
    if (event.code === 'KeyJ') input.passPressed = true;
    if (event.code === 'KeyE') input.throughPressed = true;
    if (event.code === 'KeyL') input.tacklePressed = true;
    if (event.code === 'KeyQ' || event.code === 'Tab') input.switchPressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
    if (event.code === 'Enter' || event.code === 'Space') input.confirmPressed = true;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    refreshMove();
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (event.code === 'KeyK') input.shootReleased = true;
    refreshMove();
  });

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = toLogical(event);
    input.aimX = point.x;
    input.aimY = point.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const point = toLogical(event);
    input.aimX = point.x;
    input.aimY = point.y;
    if (event.button === 0) {
      input.mouseDown = true;
      input.mouseHeldFor = 0;
      input.clicked = point;
      input.anyPressed = true;
    }
    if (event.button === 2) input.throughPressed = true;
    refreshMove();
  });

  window.addEventListener('mouseup', (event) => {
    if (event.button === 0 && input.mouseDown) {
      input.mouseDown = false;
      // A short click is a pass; a held click charges and releases a shot.
      if (input.mouseHeldFor < 0.22) input.passPressed = true;
      else input.shootReleased = true;
    }
    refreshMove();
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // Called once per simulation step: ages the mouse hold and clears the
  // one-step pressed flags after the match has read them.
  input.tick = (dt) => {
    if (input.mouseDown) input.mouseHeldFor += dt;
  };
  input.consume = () => {
    input.passPressed = false;
    input.throughPressed = false;
    input.tacklePressed = false;
    input.switchPressed = false;
    input.shootReleased = false;
    input.pausePressed = false;
    input.confirmPressed = false;
    input.anyPressed = false;
    pressed.clear();
  };
  input.takeClick = () => {
    const click = input.clicked;
    input.clicked = null;
    return click;
  };
  input.wasPressed = (code) => pressed.has(code);

  return input;
}
