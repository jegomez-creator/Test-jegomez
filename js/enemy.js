const ENEMY_TYPES = {
  grunt: {
    name: 'UBER',
    hp: 60, speed: 90, damage: 12, fireRate: 1.2,
    range: 280, sightRange: 300, radius: 13,
    color: '#c0392b', headColor: '#e74c3c',
    score: 100,
  },
  heavy: {
    name: 'UBER-X',
    hp: 180, speed: 55, damage: 20, fireRate: 1.8,
    range: 250, sightRange: 280, radius: 17,
    color: '#7f0000', headColor: '#c0392b',
    score: 250,
  },
  sniper: {
    name: 'UBER-PRO',
    hp: 45, speed: 70, damage: 40, fireRate: 2.5,
    range: 600, sightRange: 500, radius: 12,
    color: '#1a237e', headColor: '#3949ab',
    score: 300,
  },
  fast: {
    name: 'UBER-RUSH',
    hp: 35, speed: 180, damage: 8, fireRate: 0.6,
    range: 200, sightRange: 320, radius: 10,
    color: '#4a148c', headColor: '#7b1fa2',
    score: 150,
  },
};

const AI_STATES = { PATROL: 0, ALERT: 1, CHASE: 2, ATTACK: 3, SEARCH: 4 };

class Enemy {
  constructor(x, y, typeName) {
    const t = ENEMY_TYPES[typeName] || ENEMY_TYPES.grunt;
    Object.assign(this, { ...t });
    this.maxHp  = this.hp;
    this.x = x; this.y = y;
    this.angle  = Math.random() * Math.PI * 2;
    this.radius = t.radius;
    this.dead   = false;
    this.isPlayer = false;
    this.typeName  = typeName;

    this.state      = AI_STATES.PATROL;
    this.fireCooldown = Math.random() * this.fireRate;
    this.patrolTimer  = Utils.randFloat(1, 3);
    this.patrolAngle  = this.angle;
    this.searchTimer  = 0;
    this.alertTimer   = 0;

    this.lastKnownX = x;
    this.lastKnownY = y;
    this.stuckTimer = 0;
    this.prevX = x; this.prevY = y;
  }

  update(dt, map, player, bullets, particles) {
    if (this.dead) return;

    this.fireCooldown -= dt;

    const canSee  = !player.dead && map.hasLOS(this.x, this.y, player.x, player.y);
    const distP   = Utils.dist(this, player);
    const inSight = canSee && distP < this.sightRange;

    if (inSight) {
      this.lastKnownX = player.x;
      this.lastKnownY = player.y;
    }

    switch (this.state) {
      case AI_STATES.PATROL:
        this._patrol(dt, map);
        if (inSight) {
          this.state = AI_STATES.ALERT;
          this.alertTimer = 0.4;
        }
        break;

      case AI_STATES.ALERT:
        this.alertTimer -= dt;
        if (this.alertTimer <= 0) this.state = AI_STATES.CHASE;
        break;

      case AI_STATES.CHASE:
        if (inSight && distP < this.range) {
          this.state = AI_STATES.ATTACK;
        } else if (inSight) {
          this._moveTo(dt, this.lastKnownX, this.lastKnownY, map);
        } else {
          this._moveTo(dt, this.lastKnownX, this.lastKnownY, map);
          if (Utils.dist(this, { x: this.lastKnownX, y: this.lastKnownY }) < 30) {
            this.state = AI_STATES.SEARCH;
            this.searchTimer = Utils.randFloat(2, 4);
          }
        }
        break;

      case AI_STATES.ATTACK:
        this.angle = Utils.angle(this, player);
        if (inSight && distP < this.range) {
          if (this.fireCooldown <= 0 && !player.dead) {
            this._fire(bullets, player);
          }
          // Strafe slightly
          const strafe = Math.sin(Date.now() * 0.002) * 40 * dt;
          const perpAngle = this.angle + Math.PI / 2;
          this._move(Math.cos(perpAngle) * strafe, Math.sin(perpAngle) * strafe, map);
        } else {
          this.state = inSight ? AI_STATES.CHASE : AI_STATES.SEARCH;
          this.searchTimer = 2;
        }
        break;

      case AI_STATES.SEARCH:
        this.searchTimer -= dt;
        this._patrol(dt, map);
        if (inSight) this.state = AI_STATES.CHASE;
        else if (this.searchTimer <= 0) this.state = AI_STATES.PATROL;
        break;
    }

    // Stuck detection
    this.stuckTimer += dt;
    if (this.stuckTimer > 0.8) {
      const moved = Utils.dist(this, { x: this.prevX, y: this.prevY });
      if (moved < 5 && (this.state === AI_STATES.CHASE || this.state === AI_STATES.ATTACK)) {
        this.patrolAngle = Math.random() * Math.PI * 2;
        this.state = AI_STATES.SEARCH;
        this.searchTimer = 1;
      }
      this.prevX = this.x; this.prevY = this.y;
      this.stuckTimer = 0;
    }
  }

  _patrol(dt, map) {
    this.patrolTimer -= dt;
    if (this.patrolTimer <= 0) {
      this.patrolAngle  = Math.random() * Math.PI * 2;
      this.patrolTimer  = Utils.randFloat(1.5, 3.5);
    }
    this.angle = this.patrolAngle;
    const spd  = this.speed * 0.4 * dt;
    this._move(Math.cos(this.patrolAngle) * spd, Math.sin(this.patrolAngle) * spd, map);
  }

  _moveTo(dt, tx, ty, map) {
    const a = Utils.angle(this, { x: tx, y: ty });
    this.angle = a;
    const spd = this.speed * dt;
    this._move(Math.cos(a) * spd, Math.sin(a) * spd, map);
  }

  _move(dx, dy, map) {
    const nx = this.x + dx, ny = this.y + dy;
    const r  = this.radius - 1;
    if (!map.isWall(nx + r, this.y) && !map.isWall(nx - r, this.y) &&
        !map.isWall(nx, this.y + r) && !map.isWall(nx, this.y - r)) {
      this.x = nx;
    }
    if (!map.isWall(this.x + r, ny) && !map.isWall(this.x - r, ny) &&
        !map.isWall(this.x, ny + r) && !map.isWall(this.x, ny - r)) {
      this.y = ny;
    }
  }

  _fire(bullets, player) {
    const spread  = (Math.random() - 0.5) * 0.15;
    const angle   = Utils.angle(this, player) + spread;
    bullets.push(new Bullet(
      this.x + Math.cos(angle) * (this.radius + 4),
      this.y + Math.sin(angle) * (this.radius + 4),
      angle, 500, this.damage, false, this.range
    ));
    this.fireCooldown = this.fireRate;
  }

  takeDamage(dmg, particles) {
    if (this.dead) return;
    this.hp -= dmg;

    if (particles) {
      for (let i = 0; i < 6; i++) {
        particles.push(new Particle(this.x, this.y, '#e74c3c', 'blood'));
      }
    }

    if (this.hp <= 0) {
      this.dead = true;
      if (particles) {
        for (let i = 0; i < 16; i++) {
          particles.push(new Particle(this.x, this.y, this.color, 'death'));
        }
      }
    }
  }

  draw(ctx, camX, camY) {
    const sx = this.x - camX, sy = this.y - camY;

    // Alert indicator
    if (this.state === AI_STATES.ALERT) {
      ctx.fillStyle = '#f1c40f';
      ctx.font = '16px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('!', sx, sy - this.radius - 14);
    } else if (this.state === AI_STATES.SEARCH) {
      ctx.fillStyle = '#e67e22';
      ctx.font = '13px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('?', sx, sy - this.radius - 14);
    }

    // Shadow
    ctx.beginPath();
    ctx.ellipse(sx, sy + this.radius - 2, this.radius * 0.8, this.radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fill();

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(this.angle);

    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Gun
    ctx.fillStyle = '#111';
    ctx.fillRect(this.radius - 2, -2.5, 12, 5);

    // Head
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = this.headColor;
    ctx.fill();

    ctx.restore();

    // Name
    ctx.fillStyle = '#e74c3c';
    ctx.font = '9px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(this.name, sx, sy - this.radius - 5);

    // HP bar
    const bw = 26, bh = 3;
    ctx.fillStyle = '#555';
    ctx.fillRect(sx - bw / 2, sy - this.radius - 16, bw, bh);
    ctx.fillStyle = this.hp / this.maxHp > 0.5 ? '#e74c3c' : '#c0392b';
    ctx.fillRect(sx - bw / 2, sy - this.radius - 16, bw * (this.hp / this.maxHp), bh);
  }
}
