const express = require('express');
const http    = require('http');
const { Server } = require('socket.io');
const path    = require('path');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: '*' }
});

app.use(express.static(path.join(__dirname)));

// ── Game rooms ────────────────────────────────────
const rooms = {};

function createRoom(roomId) {
  rooms[roomId] = {
    id: roomId,
    players: {},
    state: 'waiting', // waiting | playing
    wave: 1,
    enemies: [],
    enemyIdCounter: 0,
    waveTimer: 0,
  };
  return rooms[roomId];
}

function getOrCreateRoom(roomId) {
  return rooms[roomId] || createRoom(roomId);
}

// ── Socket events ─────────────────────────────────
io.on('connection', socket => {
  let currentRoom = null;
  let playerId    = socket.id;

  socket.on('join_room', ({ roomId, playerName }) => {
    const name = (playerName || 'Jugador').slice(0, 16);
    const room = getOrCreateRoom(roomId || 'lobby');

    if (Object.keys(room.players).length >= 4) {
      socket.emit('room_full');
      return;
    }

    currentRoom = room;
    socket.join(room.id);

    room.players[playerId] = {
      id: playerId,
      name,
      x: 60 + Math.random() * 40,
      y: 60 + Math.random() * 40,
      angle: 0,
      hp: 100,
      armor: 50,
      weapon: 'pistol',
      dead: false,
      score: 0,
      kills: 0,
    };

    socket.emit('joined', {
      playerId,
      roomId: room.id,
      players: room.players,
      wave: room.wave,
      state: room.state,
    });

    socket.to(room.id).emit('player_joined', room.players[playerId]);

    // Start if 1+ players and not already playing
    if (room.state === 'waiting' && Object.keys(room.players).length >= 1) {
      room.state = 'playing';
      io.to(room.id).emit('game_start', { wave: room.wave });
    }
  });

  // Player sends their position update
  socket.on('player_update', data => {
    if (!currentRoom || !currentRoom.players[playerId]) return;
    const p = currentRoom.players[playerId];
    p.x      = data.x;
    p.y      = data.y;
    p.angle  = data.angle;
    p.hp     = data.hp;
    p.armor  = data.armor;
    p.weapon = data.weapon;
    p.dead   = data.dead;
    socket.to(currentRoom.id).emit('player_state', { id: playerId, ...data });
  });

  // Player fired a bullet — relay to all others
  socket.on('bullet_fired', data => {
    if (!currentRoom) return;
    socket.to(currentRoom.id).emit('bullet_fired', { shooterId: playerId, ...data });
  });

  // Player hit an enemy
  socket.on('enemy_hit', ({ enemyId, damage }) => {
    if (!currentRoom) return;
    io.to(currentRoom.id).emit('enemy_hit', { enemyId, damage, hitterId: playerId });
  });

  // Player died
  socket.on('player_died', () => {
    if (!currentRoom || !currentRoom.players[playerId]) return;
    currentRoom.players[playerId].dead = true;
    io.to(currentRoom.id).emit('player_died', { id: playerId });

    // Check if all dead → game over
    const alive = Object.values(currentRoom.players).filter(p => !p.dead);
    if (alive.length === 0) {
      io.to(currentRoom.id).emit('game_over', {
        wave: currentRoom.wave,
        scores: Object.values(currentRoom.players).map(p => ({ name: p.name, score: p.score, kills: p.kills })),
      });
      currentRoom.state = 'waiting';
    }
  });

  // Wave complete
  socket.on('wave_complete', ({ wave }) => {
    if (!currentRoom) return;
    currentRoom.wave = wave + 1;
    // Revive players with partial heal
    for (const p of Object.values(currentRoom.players)) {
      p.hp    = Math.min(100, p.hp + 30);
      p.armor = Math.min(100, p.armor + 25);
      p.dead  = false;
    }
    io.to(currentRoom.id).emit('wave_start', {
      wave: currentRoom.wave,
      players: currentRoom.players,
    });
  });

  // Score update
  socket.on('score_update', ({ score, kills }) => {
    if (!currentRoom || !currentRoom.players[playerId]) return;
    currentRoom.players[playerId].score = score;
    currentRoom.players[playerId].kills = kills;
    io.to(currentRoom.id).emit('score_update', { id: playerId, score, kills });
  });

  socket.on('disconnect', () => {
    if (!currentRoom) return;
    delete currentRoom.players[playerId];
    io.to(currentRoom.id).emit('player_left', { id: playerId });

    if (Object.keys(currentRoom.players).length === 0) {
      delete rooms[currentRoom.id];
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Tactical Shooter server running on http://localhost:${PORT}`);
});
