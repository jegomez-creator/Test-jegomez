const Input = {
  keys: {},
  mouse: { x: 0, y: 0, left: false, right: false },
  justPressed: {},
  justReleased: {},

  init(canvas) {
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
  },

  isDown(code) { return !!this.keys[code]; },

  wasPressed(code) { return !!this.justPressed[code]; },

  flush() {
    this.justPressed = {};
    this.justReleased = {};
  }
};
