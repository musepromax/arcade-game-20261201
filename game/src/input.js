// NEON VOID — keyboard + mouse input.
// The world reads a plain input snapshot each tick:
//   { up, down, left, right, fire, aimX, aimY }
// In the browser, Input builds that snapshot from real devices; in a
// headless simulation the caller fills the snapshot by hand.

export class Input {
  constructor() {
    this.keys = new Set();
    this.mouseX = 640;
    this.mouseY = 300;
    this.mouseDown = false;
    this._onKeyDown = (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      this.keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    };
    this._onKeyUp = (event) => {
      this.keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    };
    this._onMouseMove = (event) => {
      const rect = this._canvas ? this._canvas.getBoundingClientRect() : null;
      if (rect) {
        this.mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
        this.mouseY = ((event.clientY - rect.top) / rect.height) * 720;
      } else {
        this.mouseX = event.clientX;
        this.mouseY = event.clientY;
      }
    };
    this._onMouseDown = (event) => {
      if (event.button === 0) this.mouseDown = true;
    };
    this._onMouseUp = (event) => {
      if (event.button === 0) this.mouseDown = false;
    };
    this._onBlur = () => {
      this.keys.clear();
      this.mouseDown = false;
    };
    this._canvas = null;
  }

  // Wire the listeners to a canvas (and the window for keys).
  attach(canvas) {
    this._canvas = canvas;
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    if (this._canvas) {
      this._canvas.removeEventListener('mousemove', this._onMouseMove);
      this._canvas.removeEventListener('mousedown', this._onMouseDown);
    }
    window.removeEventListener('mouseup', this._onMouseUp);
  }

  // The snapshot the world consumes each tick.
  snapshot() {
    const k = this.keys;
    return {
      up: k.has('w') || k.has('ArrowUp'),
      down: k.has('s') || k.has('ArrowDown'),
      left: k.has('a') || k.has('ArrowLeft'),
      right: k.has('d') || k.has('ArrowRight'),
      fire: this.mouseDown || k.has(' '),
      aimX: this.mouseX,
      aimY: this.mouseY,
    };
  }

  // One-shot key checks for menus (Enter to start, R to restart).
  pressed(key) {
    return this.keys.has(key);
  }
}

// A blank snapshot: no keys, no fire, aim at the centre. Handy for
// simulations and for the idle (no-input) playthrough.
export function blankInput() {
  return { up: false, down: false, left: false, right: false, fire: false, aimX: 640, aimY: 360 };
}
