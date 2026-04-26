class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 14;
    this.speed = 160;
    this.sprintMulti = 1.7;
    this.angle = 0;
    this.isPlayer = true;
    this.dead = false;

    this.hp = 100;
    this.maxHp = 100;
    this.armor = 50;
    this.maxArmor = 100;

    this.weapons = {
      pistol:  { ...WEAPONS.pistol,  ammo: WEAPONS.pistol.magSize,  reserve: WEAPONS.pistol.reserveMax  },
      shotgun: { ...WEAPONS.shotgun, ammo: WEAPONS.shotgun.magSize, reserve: WEAPONS.shotgun.reserveMax },
      rifle:   { ...WEAPONS.rifle,   ammo: WEAPONS.rifle.magSize,   reserve: WEAPONS.rifle.reserveMax   },
    };
    this.currentWeapon = 'pistol';

    this.fireCooldown = 0;
    this.reloading = false;
    this.reloadTimer = 0;

    this.score = 0;
    this.kills = 0;

    this.invincibleTimer = 0;
  }

  get weapon() { return this.weapons[this.currentWeapon]; }

  switchWeapon(name) {
    if (this.weapons[name] && name !== this.currentWeapon) {
      this.currentWeapon = name;
      this.reloading = false;
      this.reloadTimer = 0;
    }
  }

  update(dt, map, bullets) {
    if (this.dead) return;

    this.invincibleTimer = Math.max(0, this.invincibleTimer - dt);

    // Movement (joystick or keyboard)
    let mx = Input.joystick.active ? Input.joystick.dx : 0;
    let my = Input.joystick.active ? Input.joystick.dy : 0;
    if (!Input.joystick.active) {
      if (Input.isDown('KeyW') || Input.isDown('ArrowUp'))    my -= 1;
      if (Input.isDown('KeyS') || Input.isDown('ArrowDown'))  my += 1;
      if (Input.isDown('KeyA') || Input.isDown('ArrowLeft'))  mx -= 1;
      if (Input.isDown('KeyD') || Input.isDown('ArrowRight')) mx += 1;
    }

    const sprinting = Input.isDown('ShiftLeft') && (mx !== 0 || my !== 0);
    const spd = this.speed * (sprinting ? this.sprintMulti : 1);

    const mLen = Math.sqrt(mx * mx + my * my);
    if (mLen > 1) { mx /= mLen; my /= mLen; }

    this._move(mx * spd * dt, 0, map);
    this._move(0, my * spd * dt, map);

    // Aim: canvas touch takes priority, otherwise joystick direction, then mouse
    if (Input.touch.aimTouchId !== null) {
      this.angle = Utils.angle(this, { x: Input.mouse.x + Game.camX, y: Input.mouse.y + Game.camY });
    } else if (Input.joystick.active && (mx !== 0 || my !== 0)) {
      this.angle = Math.atan2(my, mx);
    } else {
      this.angle = Utils.angle(this, { x: Input.mouse.x + Game.camX, y: Input.mouse.y + Game.camY });
    }

    // Weapon switch
    if (Input.wasPressed('Digit1')) this.switchWeapon('pistol');
    if (Input.wasPressed('Digit2')) this.switchWeapon('shotgun');
    if (Input.wasPressed('Digit3')) this.switchWeapon('rifle');

    // Reload
    if (Input.wasPressed('KeyR') && !this.reloading && this.weapon.ammo < this.weapon.magSize && this.weapon.reserve > 0) {
      this._startReload();
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) this._finishReload();
    }

    // Fire
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    const wantFire = this.weapon.auto ? Input.mouse.left : Input.mouse.left;
    if (wantFire && !this.reloading && this.fireCooldown <= 0) {
      if (this.weapon.ammo > 0) {
        this._fire(bullets);
      } else if (this.weapon.reserve > 0) {
        this._startReload();
      }
    }
  }

  _fire(bullets) {
    const w = this.weapon;
    const pellets = w.pellets || 1;

    for (let i = 0; i < pellets; i++) {
      const spread = (Math.random() - 0.5) * w.spread * 2;
      const bx = this.x + Math.cos(this.angle) * (this.radius + 4);
      const by = this.y + Math.sin(this.angle) * (this.radius + 4);
      const ba = this.angle + spread;
      const bullet = new Bullet(bx, by, ba, w.speed, w.damage, true, w.range);
      bullets.push(bullet);
      if (typeof MP !== 'undefined') MP.sendBullet(bullet);
    }

    w.ammo--;
    this.fireCooldown = w.fireRate;
    this._updateHUD();
  }

  _startReload() {
    this.reloading = true;
    this.reloadTimer = this.weapon.reloadTime;
  }

  _finishReload() {
    const w = this.weapon;
    const needed = w.magSize - w.ammo;
    const take   = Math.min(needed, w.reserve);
    w.ammo    += take;
    w.reserve -= take;
    this.reloading = false;
    this._updateHUD();
  }

  takeDamage(dmg) {
    if (this.invincibleTimer > 0 || this.dead) return;

    // Armor absorbs 50%
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg * 0.5);
      this.armor -= absorbed;
      dmg -= absorbed;
    }

    this.hp = Math.max(0, this.hp - dmg);
    this.invincibleTimer = 0.15;

    this._updateHUD();
    Game.flashDamage();

    if (this.hp <= 0) this.dead = true;
  }

  _move(dx, dy, map) {
    const nx = this.x + dx;
    const ny = this.y + dy;
    const r  = this.radius;

    if (!map.isWall(nx + r, this.y) && !map.isWall(nx - r, this.y) &&
        !map.isWall(nx, this.y + r) && !map.isWall(nx, this.y - r)) {
      this.x = nx;
    }
    if (!map.isWall(this.x + r, ny) && !map.isWall(this.x - r, ny) &&
        !map.isWall(this.x, ny + r) && !map.isWall(this.x, ny - r)) {
      this.y = ny;
    }
  }

  _updateHUD() {
    document.getElementById('health-bar').style.width  = (this.hp / this.maxHp * 100) + '%';
    document.getElementById('armor-bar').style.width   = (this.armor / this.maxArmor * 100) + '%';
    document.getElementById('health-text').textContent = Math.ceil(this.hp);

    const hpPct = this.hp / this.maxHp;
    document.getElementById('health-bar').style.background =
      hpPct > 0.6 ? '#2ecc71' : hpPct > 0.3 ? '#f39c12' : '#e74c3c';

    document.getElementById('weapon-name').textContent  = WEAPONS[this.currentWeapon].name;
    document.getElementById('ammo-current').textContent = this.weapon.ammo;
    document.getElementById('ammo-reserve').textContent = this.weapon.reserve;

    const reloadEl = document.getElementById('reload-indicator');
    if (this.reloading) reloadEl.classList.remove('hidden');
    else                reloadEl.classList.add('hidden');
  }

  draw(ctx, camX, camY) {
    const sx = this.x - camX, sy = this.y - camY;

    // Shadow
    ctx.beginPath();
    ctx.ellipse(sx, sy + this.radius - 2, this.radius * 0.8, this.radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fill();

    // Body
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(this.angle);

    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#27ae60';
    ctx.fill();
    ctx.strokeStyle = '#1a7a44';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Gun barrel
    ctx.fillStyle = '#1a252f';
    ctx.fillRect(this.radius - 2, -3, 14, 6);

    // Head dot
    ctx.beginPath();
    ctx.arc(4, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#f39c12';
    ctx.fill();

    ctx.restore();

    // Name tag
    ctx.fillStyle = '#2ecc71';
    ctx.font = 'bold 10px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('RODRIGO', sx, sy - this.radius - 6);

    // HP bar above
    const bw = 30, bh = 4;
    ctx.fillStyle = '#333';
    ctx.fillRect(sx - bw / 2, sy - this.radius - 18, bw, bh);
    ctx.fillStyle = this.hp > 60 ? '#2ecc71' : this.hp > 30 ? '#f39c12' : '#e74c3c';
    ctx.fillRect(sx - bw / 2, sy - this.radius - 18, bw * (this.hp / this.maxHp), bh);
  }
}
