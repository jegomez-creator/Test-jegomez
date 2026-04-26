const Game = {
  canvas: null,
  ctx: null,
  minimap: null,
  mCtx: null,

  state: 'menu', // menu | playing | paused | gameover
  lastTime: 0,

  map: null,
  player: null,
  enemies: [],
  bullets: [],
  particles: [],

  wave: 1,
  waveEnemiesLeft: 0,
  waveSpawning: false,
  spawnQueue: [],
  spawnTimer: 0,

  camX: 0, camY: 0,
  canvasW: 900, canvasH: 600,

  damageFlash: 0,

  init() {
    this.canvas  = document.getElementById('gameCanvas');
    this.minimap = document.getElementById('minimap');
    this.ctx     = this.canvas.getContext('2d');
    this.mCtx    = this.minimap.getContext('2d');

    this.canvas.width  = this.canvasW;
    this.canvas.height = this.canvasH;
    this.minimap.width  = 140;
    this.minimap.height = 140;

    Input.init(this.canvas);

    // Add vignette div
    const vign = document.createElement('div');
    vign.id = 'damage-vignette';
    document.getElementById('game-container').appendChild(vign);

    // UI buttons
    document.getElementById('btn-start').onclick   = () => this.startGame();
    document.getElementById('btn-restart').onclick  = () => this.startGame();
    document.getElementById('btn-menu').onclick     = () => this.showMenu();
    document.getElementById('btn-menu2').onclick    = () => this.showMenu();
    document.getElementById('btn-resume').onclick   = () => this.resume();
    document.getElementById('btn-controls').onclick = () => {
      const p = document.getElementById('controls-panel');
      p.classList.toggle('hidden');
    };

    document.getElementById('btn-multiplayer').onclick = () => {
      const name   = (document.getElementById('input-name').value.trim() || 'Rodrigo').slice(0, 16);
      const room   = (document.getElementById('input-room').value.trim() || 'sala1').slice(0, 12);
      const status = document.getElementById('mp-status');
      status.textContent = 'Conectando...';

      const serverUrl = window.location.origin;
      MP.connect(serverUrl, room, name, (ok, data) => {
        if (!ok) {
          status.textContent = data && data.reason === 'full' ? 'Sala llena (máx 4)' : 'Sin servidor — modo online no disponible';
          return;
        }
        status.textContent = `Sala: ${room} · ID: ${MP.playerId.slice(0,6)}`;
        this.startGame();
      });
    };

    window.addEventListener('keydown', e => {
      if (e.code === 'Escape' && this.state === 'playing') this.pause();
      else if (e.code === 'Escape' && this.state === 'paused') this.resume();
    });

    this.map = new GameMap();

    requestAnimationFrame(t => this.loop(t));
  },

  startGame() {
    this.wave       = 1;
    this.enemies    = [];
    this.bullets    = [];
    this.particles  = [];
    this.damageFlash = 0;

    this.map.load(0);
    this.player = new Player(this.map.playerSpawn.x, this.map.playerSpawn.y);
    this.player._updateHUD();

    document.getElementById('score').textContent = 0;
    document.getElementById('wave').textContent  = 1;

    this._setScreen('playing');
    this.state = 'playing';
    this._startWave();
  },

  showMenu() {
    this._setScreen('menu');
    this.state = 'menu';
  },

  pause() {
    this.state = 'paused';
    this._setScreen('paused');
  },

  resume() {
    this.state = 'playing';
    this._setScreen('playing');
    this.lastTime = performance.now();
  },

  _setScreen(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    if (name === 'menu')    document.getElementById('menu-screen').classList.add('active');
    if (name === 'gameover')document.getElementById('gameover-screen').classList.add('active');
    if (name === 'paused')  document.getElementById('paused-screen').classList.add('active');
    if (name === 'playing') {
      // no overlay
    }
  },

  _startWave() {
    const count   = 4 + this.wave * 2;
    const mapIdx  = Math.min(Math.floor((this.wave - 1) / 3), 2);
    this.map.load(mapIdx);
    this.player.x = this.map.playerSpawn.x;
    this.player.y = this.map.playerSpawn.y;

    // Rebuild spawn queue
    this.spawnQueue = [];
    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      let type = 'grunt';
      if (this.wave >= 3 && roll < 0.15) type = 'heavy';
      else if (this.wave >= 2 && roll < 0.25) type = 'sniper';
      else if (this.wave >= 4 && roll < 0.35) type = 'fast';
      this.spawnQueue.push(type);
    }

    this.waveEnemiesLeft = count;
    this.enemies         = [];
    this.bullets         = [];
    this.spawnTimer      = 0;
    this.waveSpawning    = true;

    const mapNames = ['ALMACÉN', 'FÁBRICA', 'BÚNKER'];
    document.getElementById('wave').textContent = this.wave;
    this._showWaveBanner(`OLA ${this.wave} — ${mapNames[mapIdx]}`);
    this._updateEnemyCount();
  },

  _showWaveBanner(text) {
    const banner = document.getElementById('wave-banner');
    const span   = document.getElementById('wave-text');
    span.textContent = text;
    banner.classList.remove('hidden');
    setTimeout(() => banner.classList.add('hidden'), 2600);
  },

  _spawnEnemy() {
    if (this.spawnQueue.length === 0) {
      this.waveSpawning = false;
      return;
    }
    const type  = this.spawnQueue.shift();
    const pts   = this.map.spawnPoints;
    const spawn = pts[Utils.randInt(0, pts.length - 1)];
    // Pick spawn away from player
    let best = spawn;
    let bestDist = Utils.dist({ x: spawn.x, y: spawn.y }, this.player);
    for (const pt of pts) {
      const d = Utils.dist(pt, this.player);
      if (d > bestDist) { bestDist = d; best = pt; }
    }
    this.enemies.push(new Enemy(best.x + Utils.randFloat(-10, 10), best.y + Utils.randFloat(-10, 10), type));
  },

  _updateEnemyCount() {
    const alive = this.enemies.filter(e => !e.dead).length + this.spawnQueue.length;
    document.getElementById('enemies-left').textContent = alive;
    // Update active weapon button on mobile
    const wMap = { pistol: 'btn-w1', shotgun: 'btn-w2', rifle: 'btn-w3' };
    for (const [w, id] of Object.entries(wMap)) {
      const btn = document.getElementById(id);
      if (btn) btn.classList.toggle('active-weapon', this.player && this.player.currentWeapon === w);
    }
  },

  flashDamage() {
    this.damageFlash = 1;
  },

  loop(timestamp) {
    requestAnimationFrame(t => this.loop(t));

    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    if (this.state !== 'playing') return;

    this.update(dt);
    this.render();
    Input.flush();
  },

  update(dt) {
    // Spawning
    if (this.waveSpawning) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnEnemy();
        this.spawnTimer = 0.7;
      }
    }

    this.player.update(dt, this.map, this.bullets);

    for (const e of this.enemies) {
      e.update(dt, this.map, this.player, this.bullets, this.particles);
    }

    // Bullets
    for (const b of this.bullets) {
      b.update(dt, this.map);

      if (b.dead) continue;

      if (b.isPlayer) {
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Utils.dist(b, e) < e.radius + b.radius) {
            e.takeDamage(b.damage, this.particles);
            b.dead = true;
            if (e.dead) {
              this.player.score += e.score;
              this.player.kills++;
              this.waveEnemiesLeft--;
              document.getElementById('score').textContent = this.player.score;
              this._updateEnemyCount();
            }
            break;
          }
        }
      } else {
        if (Utils.dist(b, this.player) < this.player.radius + b.radius) {
          this.player.takeDamage(b.damage);
          b.dead = true;
        }
      }
    }

    this.bullets    = this.bullets.filter(b => !b.dead);
    this.enemies    = this.enemies.filter(e => !e.dead || true);
    this.particles  = this.particles.filter(p => !p.dead);

    for (const p of this.particles) p.update(dt);

    // Multiplayer sync
    if (MP.enabled) {
      MP.sendPlayerUpdate(this.player);
      MP.updateRemoteBullets(dt, this.map);

      // Remote bullets hit enemies
      for (const b of MP.remoteBullets) {
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Utils.dist(b, e) < e.radius + b.radius) {
            e.takeDamage(b.damage, this.particles);
            b.dead = true;
            break;
          }
        }
      }
    }

    this._updateEnemyCount();

    // Camera
    const targetX = this.player.x - this.canvasW / 2;
    const targetY = this.player.y - this.canvasH / 2;
    this.camX = Utils.clamp(Utils.lerp(this.camX, targetX, 0.1), 0, Math.max(0, this.map.pixelW - this.canvasW));
    this.camY = Utils.clamp(Utils.lerp(this.camY, targetY, 0.1), 0, Math.max(0, this.map.pixelH - this.canvasH));

    // Damage flash
    this.damageFlash = Math.max(0, this.damageFlash - dt * 4);
    const vign = document.getElementById('damage-vignette');
    if (vign) vign.style.opacity = this.damageFlash;

    // Check wave complete
    const aliveEnemies = this.enemies.filter(e => !e.dead).length;
    if (!this.waveSpawning && aliveEnemies === 0 && this.spawnQueue.length === 0) {
      this.player.hp     = Math.min(this.player.maxHp, this.player.hp + 30);
      this.player.armor  = Math.min(this.player.maxArmor, this.player.armor + 25);
      this.player._updateHUD();

      if (MP.enabled) MP.sendWaveComplete(this.wave);

      this.wave++;
      setTimeout(() => this._startWave(), 2000);
    }

    // Game over
    if (this.player.dead) {
      if (MP.enabled) MP.sendDeath();
      document.getElementById('final-score').textContent = this.player.score;
      document.getElementById('final-wave').textContent  = this.wave;
      document.getElementById('final-kills').textContent = this.player.kills;
      this._setScreen('gameover');
      this.state = 'gameover';
    }
  },

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvasW, this.canvasH);

    this.map.draw(ctx, this.camX, this.camY, this.canvasW, this.canvasH);

    for (const p of this.particles) p.draw(ctx, this.camX, this.camY);

    for (const b of this.bullets)   b.draw(ctx, this.camX, this.camY);

    if (MP.enabled) {
      MP.drawRemoteBullets(ctx, this.camX, this.camY);
      MP.drawRemotePlayers(ctx, this.camX, this.camY);
    }

    for (const e of this.enemies) {
      if (!e.dead) e.draw(ctx, this.camX, this.camY);
    }

    this.player.draw(ctx, this.camX, this.camY);

    // Minimap
    const remoteAsEntities = MP.enabled
      ? Object.values(MP.remotePlayers).map(p => ({ ...p, isPlayer: true }))
      : [];
    const allEntities = [this.player, ...this.enemies, ...remoteAsEntities];
    this.map.drawMinimap(this.mCtx, 0, 0, 140, 140, allEntities);
  }
};

window.addEventListener('DOMContentLoaded', () => Game.init());
