// Keyboard input manager with single-frame justPressed, input buffering, and double-tap dash detection

const PREVENT_DEFAULT = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

export class InputManager {
  constructor() {
    this.down = new Set();
    this.justPressedSet = new Set();
    this.buffer = new Map(); // code -> frames remaining
    this.lastTap = new Map(); // code -> timestamp ms
    this.dashQueue = new Set(); // codes that just double-tapped
    this.onFirstInteraction = null;
    this._interacted = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);

    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }

  _onKeyDown(e) {
    if (PREVENT_DEFAULT.has(e.code)) {
      e.preventDefault();
    }
    if (!this._interacted && this.onFirstInteraction) {
      this._interacted = true;
      this.onFirstInteraction();
    }
    if (e.repeat) return;

    const now = performance.now();
    const prev = this.lastTap.get(e.code) || 0;
    if (now - prev < 260) {
      this.dashQueue.add(e.code);
    }
    this.lastTap.set(e.code, now);

    this.down.add(e.code);
    this.justPressedSet.add(e.code);
    this.buffer.set(e.code, 10);
  }

  _onKeyUp(e) {
    this.down.delete(e.code);
  }

  _onBlur() {
    this.down.clear();
    this.justPressedSet.clear();
    this.dashQueue.clear();
    this.buffer.clear();
  }

  tick() {
    this.justPressedSet.clear();
    this.dashQueue.clear();
    for (const [code, frames] of this.buffer.entries()) {
      if (frames <= 1) {
        this.buffer.delete(code);
      } else {
        this.buffer.set(code, frames - 1);
      }
    }
  }

  isDown(...codes) {
    return codes.some((c) => this.down.has(c));
  }

  wasPressed(...codes) {
    return codes.some((c) => this.justPressedSet.has(c));
  }

  consumeBuffer(...codes) {
    for (const c of codes) {
      if (this.buffer.has(c)) {
        this.buffer.delete(c);
        return true;
      }
    }
    return false;
  }

  wasDoubleTap(...codes) {
    return codes.some((c) => this.dashQueue.has(c));
  }

  getFighterInput(slot, versusLocal) {
    if (slot === 0) {
      // In single-player modes, let P1 comfortably use either WASD+FGHR or Arrows+JKLO/ZXCV
      const allowAlt = !versusLocal;
      const left = this.isDown('KeyA') || (allowAlt && this.isDown('ArrowLeft'));
      const right = this.isDown('KeyD') || (allowAlt && this.isDown('ArrowRight'));
      const up = this.isDown('KeyW') || (allowAlt && this.isDown('ArrowUp'));
      const down = this.isDown('KeyS') || (allowAlt && this.isDown('ArrowDown'));
      const dashLeft = this.wasDoubleTap('KeyA') || (allowAlt && this.wasDoubleTap('ArrowLeft'));
      const dashRight = this.wasDoubleTap('KeyD') || (allowAlt && this.wasDoubleTap('ArrowRight'));
      const light = this.consumeBuffer(
        ...(allowAlt ? ['KeyF', 'KeyJ', 'KeyZ'] : ['KeyF'])
      );
      const heavy = this.consumeBuffer(
        ...(allowAlt ? ['KeyG', 'KeyK', 'KeyX'] : ['KeyG'])
      );
      const special = this.consumeBuffer(
        ...(allowAlt ? ['KeyH', 'KeyL', 'KeyC'] : ['KeyH'])
      );
      const superBtn = this.consumeBuffer(
        ...(allowAlt ? ['KeyR', 'KeyO', 'KeyV'] : ['KeyR'])
      );
      return { left, right, up, down, dashLeft, dashRight, light, heavy, special, superBtn };
    } else {
      const left = this.isDown('ArrowLeft');
      const right = this.isDown('ArrowRight');
      const up = this.isDown('ArrowUp');
      const down = this.isDown('ArrowDown');
      const dashLeft = this.wasDoubleTap('ArrowLeft');
      const dashRight = this.wasDoubleTap('ArrowRight');
      const light = this.consumeBuffer('KeyJ', 'Numpad1');
      const heavy = this.consumeBuffer('KeyK', 'Numpad2');
      const special = this.consumeBuffer('KeyL', 'Numpad3');
      const superBtn = this.consumeBuffer('KeyO', 'Numpad0');
      return { left, right, up, down, dashLeft, dashRight, light, heavy, special, superBtn };
    }
  }
}
