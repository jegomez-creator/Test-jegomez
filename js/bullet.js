class Bullet {
  constructor(x, y, angle, speed, damage, isPlayer, range) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.damage = damage;
    this.isPlayer = isPlayer;
    this.maxRange = range || 500;
    this.traveled = 0;
    this.dead = false;
    this.radius = 3;
    this.trail = [];
  }

  update(dt, map) {
    const dist = Math.sqrt(this.vx * this.vx + this.vy * this.vy) * dt;
    this.traveled += dist;

    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 5) this.trail.shift();

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.traveled > this.maxRange) { this.dead = true; return; }
    if (map.isWall(this.x, this.y)) { this.dead = true; }
  }

  draw(ctx, camX, camY) {
    const sx = this.x - camX, sy = this.y - camY;

    // Trail
    for (let i = 0; i < this.trail.length; i++) {
      const alpha = (i / this.trail.length) * 0.4;
      const size  = this.radius * (i / this.trail.length) * 0.6;
      ctx.beginPath();
      ctx.arc(this.trail[i].x - camX, this.trail[i].y - camY, size, 0, Math.PI * 2);
      ctx.fillStyle = this.isPlayer
        ? `rgba(255, 220, 50, ${alpha})`
        : `rgba(255, 60, 60, ${alpha})`;
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(sx, sy, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.isPlayer ? '#ffd700' : '#ff4444';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sx, sy, this.radius * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
}

const WEAPONS = {
  pistol: {
    name: 'PISTOLA',
    damage: 20,
    speed: 700,
    range: 400,
    fireRate: 0.35,
    spread: 0.04,
    magSize: 12,
    reserveMax: 60,
    reloadTime: 1.2,
    auto: false,
  },
  shotgun: {
    name: 'ESCOPETA',
    damage: 15,
    speed: 600,
    range: 280,
    fireRate: 0.8,
    spread: 0.18,
    pellets: 6,
    magSize: 8,
    reserveMax: 32,
    reloadTime: 2.0,
    auto: false,
  },
  rifle: {
    name: 'RIFLE',
    damage: 35,
    speed: 900,
    range: 700,
    fireRate: 0.12,
    spread: 0.015,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 1.8,
    auto: true,
  },
};
