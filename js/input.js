const Input = {
  keys: {},
  mouse: { x: 0, y: 0, left: false, right: false },
  justPressed: {},
  justReleased: {},

  // Virtual joystick state
  joystick: { active: false, dx: 0, dy: 0, touchId: null, baseX: 0, baseY: 0 },
  touch: { aimX: 0, aimY: 0, aimTouchId: null },

  init(canvas) {
    // Keyboard
    window.addEventListener('keydown', e => {
      if (!this.keys[e.code]) this.justPressed[e.code] = true;
      this.keys[e.code] = true;
      if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))
        e.preventDefault();
    });

    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;
      this.justReleased[e.code] = true;
    });

    // Mouse
    canvas.addEventListener('mousemove', e => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.mouse.x = (e.clientX - rect.left) * scaleX;
      this.mouse.y = (e.clientY - rect.top) * scaleY;

      const ch = document.getElementById('crosshair');
      if (ch) {
        ch.style.left = e.clientX - rect.left + 'px';
        ch.style.top  = e.clientY - rect.top  + 'px';
      }
    });

    canvas.addEventListener('mousedown', e => {
      if (e.button === 0) this.mouse.left = true;
      if (e.button === 2) this.mouse.right = true;
      e.preventDefault();
    });

    canvas.addEventListener('mouseup', e => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });

    canvas.addEventListener('contextmenu', e => e.preventDefault());

    // Canvas touch → aim & shoot
    canvas.addEventListener('touchstart', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (this.touch.aimTouchId === null) {
          this.touch.aimTouchId = t.identifier;
          this._updateAim(canvas, t);
          this.mouse.left = true;
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.aimTouchId) {
          this._updateAim(canvas, t);
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchend', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.aimTouchId) {
          this.touch.aimTouchId = null;
          this.mouse.left = false;
        }
      }
    }, { passive: false });

    // Virtual joystick
    this._initJoystick();

    // Action buttons
    this._initActionButtons();
  },

  _updateAim(canvas, touch) {
    const rect   = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    this.mouse.x = (touch.clientX - rect.left) * scaleX;
    this.mouse.y = (touch.clientY - rect.top)  * scaleY;
  },

  _initJoystick() {
    const base = document.getElementById('joystick-base');
    const knob = document.getElementById('joystick-knob');
    if (!base) return;

    const maxDist = 28;

    const onStart = e => {
      e.preventDefault();
      const t = e.changedTouches[0];
      if (this.joystick.active) return;
      this.joystick.active  = true;
      this.joystick.touchId = t.identifier;
      const r = base.getBoundingClientRect();
      this.joystick.baseX = r.left + r.width  / 2;
      this.joystick.baseY = r.top  + r.height / 2;
    };

    const onMove = e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== this.joystick.touchId) continue;
        const dx = t.clientX - this.joystick.baseX;
        const dy = t.clientY - this.joystick.baseY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const clamped = Math.min(dist, maxDist);
        const nx = dist > 0 ? (dx / dist) * clamped : 0;
        const ny = dist > 0 ? (dy / dist) * clamped : 0;

        this.joystick.dx = dist > 6 ? dx / Math.max(dist, 1) : 0;
        this.joystick.dy = dist > 6 ? dy / Math.max(dist, 1) : 0;

        knob.style.transform = `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;
      }
    };

    const onEnd = e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joystick.touchId) {
          this.joystick.active  = false;
          this.joystick.touchId = null;
          this.joystick.dx = 0;
          this.joystick.dy = 0;
          knob.style.transform = 'translate(-50%, -50%)';
        }
      }
    };

    base.addEventListener('touchstart', onStart, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd, { passive: false });
  },

  _initActionButtons() {
    const fireBtn   = document.getElementById('btn-fire');
    const reloadBtn = document.getElementById('btn-reload');
    const w1 = document.getElementById('btn-w1');
    const w2 = document.getElementById('btn-w2');
    const w3 = document.getElementById('btn-w3');

    if (!fireBtn) return;

    const hold = (btn, down, up) => {
      btn.addEventListener('touchstart', e => { e.preventDefault(); down(); }, { passive: false });
      btn.addEventListener('touchend',   e => { e.preventDefault(); up();   }, { passive: false });
      btn.addEventListener('mousedown',  down);
      btn.addEventListener('mouseup',    up);
    };

    hold(fireBtn,
      () => { this.mouse.left = true; },
      () => { this.mouse.left = false; }
    );

    reloadBtn.addEventListener('touchstart', e => {
      e.preventDefault();
      this.justPressed['KeyR'] = true;
    }, { passive: false });
    reloadBtn.addEventListener('click', () => { this.justPressed['KeyR'] = true; });

    const wMap = [['btn-w1','Digit1'], ['btn-w2','Digit2'], ['btn-w3','Digit3']];
    for (const [id, code] of wMap) {
      const btn = document.getElementById(id);
      if (!btn) continue;
      const press = () => { this.justPressed[code] = true; };
      btn.addEventListener('touchstart', e => { e.preventDefault(); press(); }, { passive: false });
      btn.addEventListener('click', press);
    }
  },

  isDown(code) {
    if (code === 'KeyW' && this.joystick.dy < -0.3) return true;
    if (code === 'KeyS' && this.joystick.dy >  0.3) return true;
    if (code === 'KeyA' && this.joystick.dx < -0.3) return true;
    if (code === 'KeyD' && this.joystick.dx >  0.3) return true;
    return !!this.keys[code];
  },

  wasPressed(code) { return !!this.justPressed[code]; },

  flush() {
    this.justPressed  = {};
    this.justReleased = {};
  }
};
