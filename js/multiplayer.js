const MP = {
  socket: null,
  enabled: false,
  playerId: null,
  roomId: null,
  remotePlayers: {},   // id → { x, y, angle, hp, weapon, dead, name }
  remoteBullets: [],

  connect(serverUrl, roomId, playerName, onReady) {
    if (typeof io === 'undefined') {
      console.warn('Socket.IO not loaded — single-player mode');
      onReady && onReady(false);
      return;
    }

    this.socket   = io(serverUrl);
    this.enabled  = false;

    this.socket.on('connect', () => {
      this.socket.emit('join_room', { roomId, playerName });
    });

    this.socket.on('joined', data => {
      this.playerId = data.playerId;
      this.roomId   = data.roomId;
      this.enabled  = true;

      // Populate remote players (exclude self)
      for (const [id, p] of Object.entries(data.players)) {
        if (id !== this.playerId) this.remotePlayers[id] = p;
      }

      onReady && onReady(true, data);
    });

    this.socket.on('room_full', () => {
      onReady && onReady(false, { reason: 'full' });
    });

    this.socket.on('player_joined', p => {
      if (p.id !== this.playerId) this.remotePlayers[p.id] = p;
      UI.showNotification(`${p.name} se unió a la partida`);
    });

    this.socket.on('player_state', data => {
      if (data.id === this.playerId) return;
      if (!this.remotePlayers[data.id]) this.remotePlayers[data.id] = {};
      Object.assign(this.remotePlayers[data.id], data);
    });

    this.socket.on('bullet_fired', data => {
      if (data.shooterId === this.playerId) return;
      this.remoteBullets.push(new Bullet(data.x, data.y, data.angle, data.speed, data.damage, true, data.range));
    });

    this.socket.on('enemy_hit', ({ enemyId, damage, hitterId }) => {
      if (hitterId === this.playerId) return;
      const e = Game.enemies.find(en => en.mpId === enemyId);
      if (e) e.takeDamage(damage, Game.particles);
    });

    this.socket.on('player_died', ({ id }) => {
      if (id === this.playerId) return;
      if (this.remotePlayers[id]) this.remotePlayers[id].dead = true;
    });

    this.socket.on('player_left', ({ id }) => {
      delete this.remotePlayers[id];
      UI.showNotification('Un jugador se desconectó');
    });

    this.socket.on('wave_start', ({ wave, players }) => {
      Game.wave = wave;
      for (const [id, p] of Object.entries(players)) {
        if (id === this.playerId) {
          Game.player.hp    = p.hp;
          Game.player.armor = p.armor;
          Game.player.dead  = false;
          Game.player._updateHUD();
        } else {
          if (this.remotePlayers[id]) {
            this.remotePlayers[id].hp    = p.hp;
            this.remotePlayers[id].dead  = false;
          }
        }
      }
    });

    this.socket.on('game_over', ({ wave, scores }) => {
      Game.player.dead = true; // triggers game over screen via normal flow
    });

    this.socket.on('score_update', ({ id, score, kills }) => {
      if (this.remotePlayers[id]) {
        this.remotePlayers[id].score = score;
        this.remotePlayers[id].kills = kills;
      }
    });
  },

  sendPlayerUpdate(player) {
    if (!this.enabled) return;
    this.socket.emit('player_update', {
      x: player.x, y: player.y, angle: player.angle,
      hp: player.hp, armor: player.armor,
      weapon: player.currentWeapon, dead: player.dead,
    });
  },

  sendBullet(bullet) {
    if (!this.enabled) return;
    this.socket.emit('bullet_fired', {
      x: bullet.x, y: bullet.y,
      angle: Math.atan2(bullet.vy, bullet.vx),
      speed: Math.sqrt(bullet.vx * bullet.vx + bullet.vy * bullet.vy),
      damage: bullet.damage, range: bullet.maxRange,
    });
  },

  sendEnemyHit(enemy, damage) {
    if (!this.enabled || !enemy.mpId) return;
    this.socket.emit('enemy_hit', { enemyId: enemy.mpId, damage });
  },

  sendDeath() {
    if (!this.enabled) return;
    this.socket.emit('player_died');
  },

  sendWaveComplete(wave) {
    if (!this.enabled) return;
    this.socket.emit('wave_complete', { wave });
  },

  sendScoreUpdate(player) {
    if (!this.enabled) return;
    this.socket.emit('score_update', { score: player.score, kills: player.kills });
  },

  drawRemotePlayers(ctx, camX, camY) {
    for (const p of Object.values(this.remotePlayers)) {
      if (p.dead) continue;
      const sx = p.x - camX, sy = p.y - camY;
      const r  = 14;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p.angle || 0);

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#2980b9';
      ctx.fill();
      ctx.strokeStyle = '#1a5c8a';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#1a252f';
      ctx.fillRect(r - 2, -3, 14, 6);

      ctx.beginPath();
      ctx.arc(4, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#f39c12';
      ctx.fill();

      ctx.restore();

      ctx.fillStyle = '#3498db';
      ctx.font = 'bold 10px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText(p.name || 'Jugador', sx, sy - r - 6);

      const bw = 30, bh = 4;
      ctx.fillStyle = '#333';
      ctx.fillRect(sx - bw / 2, sy - r - 18, bw, bh);
      const hpPct = (p.hp || 0) / 100;
      ctx.fillStyle = hpPct > 0.6 ? '#2980b9' : hpPct > 0.3 ? '#f39c12' : '#e74c3c';
      ctx.fillRect(sx - bw / 2, sy - r - 18, bw * hpPct, bh);
    }
  },

  updateRemoteBullets(dt, map) {
    for (const b of this.remoteBullets) b.update(dt, map);
    this.remoteBullets = this.remoteBullets.filter(b => !b.dead);
  },

  drawRemoteBullets(ctx, camX, camY) {
    for (const b of this.remoteBullets) b.draw(ctx, camX, camY);
  },

  getPlayerCount() {
    return Object.keys(this.remotePlayers).length + (this.enabled ? 1 : 0);
  },
};

// Simple notification helper
const UI = {
  showNotification(text) {
    let el = document.getElementById('mp-notification');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mp-notification';
      el.style.cssText = 'position:absolute;top:70px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.75);color:#3498db;font-family:Courier New,monospace;font-size:12px;padding:4px 12px;border-radius:4px;pointer-events:none;z-index:20;transition:opacity 0.5s;letter-spacing:1px;';
      document.getElementById('game-container').appendChild(el);
    }
    el.textContent = text;
    el.style.opacity = '1';
    clearTimeout(el._timer);
    el._timer = setTimeout(() => { el.style.opacity = '0'; }, 3000);
  }
};
