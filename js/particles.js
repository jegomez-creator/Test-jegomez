class Particle {
  constructor(x, y, color, type) {
    this.x = x; this.y = y;
    this.color = color;
    this.dead = false;

    if (type === 'blood') {
      this.vx = Utils.randFloat(-120, 120);
      this.vy = Utils.randFloat(-120, 120);
      this.life = Utils.randFloat(0.2, 0.5);
      this.maxLife = this.life;
      this.radius = Utils.randFloat(2, 5);
    } else if (type === 'death') {
      this.vx = Utils.randFloat(-200, 200);
      this.vy = Utils.randFloat(-200, 200);
      this.life = Utils.randFloat(0.4, 1.0);
      this.maxLife = this.life;
      this.radius = Utils.randFloat(3, 8);
    } else if (type === 'muzzle') {
      this.vx = Utils.randFloat(-60, 60);
      this.vy = Utils.randFloat(-60, 60);
      this.life = Utils.randFloat(0.05, 0.15);
      this.maxLife = this.life;
      this.radius = Utils.randFloat(2, 6);
    } else {
      this.vx = Utils.randFloat(-80, 80);
      this.vy = Utils.randFloat(-80, 80);
      this.life = 0.3;
      this.maxLife = 0.3;
      this.radius = 3;
    }
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.92;
    this.vy *= 0.92;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx, camX, camY) {
    const alpha = Utils.clamp(this.life / this.maxLife, 0, 1);
    const sx = this.x - camX, sy = this.y - camY;
    ctx.beginPath();
    ctx.arc(sx, sy, this.radius * alpha, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.globalAlpha = alpha;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
