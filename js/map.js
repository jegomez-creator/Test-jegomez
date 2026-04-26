const TILE = 40;

const MAPS = [
  // Wave 1-3 map
  [
    '####################',
    '#........#....#....#',
    '#........#....#....#',
    '#....##..........###',
    '#....##..........###',
    '#........####.....##',
    '##.......#....#....#',
    '#........#....#....#',
    '#...##...........###',
    '#...##...........###',
    '#........####.....##',
    '##.......#........##',
    '#.................##',
    '#.................##',
    '####################',
  ],
  // Wave 4-6 map - Urban warehouse
  [
    '####################',
    '#.........##.......#',
    '#..###....##...###.#',
    '#..#...............#',
    '#..#......##.......#',
    '####......##...#####',
    '#.................##',
    '#...####..##.......#',
    '#...#.....##.......#',
    '#...#.....##...###.#',
    '#...####..........##',
    '#.................##',
    '#..###....##.......#',
    '#.........##.......#',
    '####################',
  ],
  // Wave 7+ map - Bunker maze
  [
    '####################',
    '#.#.#.#.....#.#.#.#',
    '#...........#......#',
    '#.###.#####.#.###..#',
    '#.#...#...#.#...#..#',
    '#.#.###.#.###.#.#..#',
    '#.#.....#.....#.#..#',
    '#.#.#####.#####.#..#',
    '#.#...............##',
    '#.###.###.###.###..#',
    '#.....#.....#......#',
    '#.#.#.#.#.#.#.#.#..#',
    '#...................#',
    '#.#.#.#.#.#.#.#.#..#',
    '####################',
  ],
];

class GameMap {
  constructor() {
    this.tileW = TILE;
    this.tileH = TILE;
    this.tiles = [];
    this.walls = [];
    this.spawnPoints = [];
    this.playerSpawn = { x: 0, y: 0 };
    this.items = [];
  }

  load(mapIndex) {
    const raw = MAPS[Math.min(mapIndex, MAPS.length - 1)];
    this.tiles = raw.map(row => row.split(''));
    this.walls = [];
    this.spawnPoints = [];
    this.items = [];

    for (let row = 0; row < this.tiles.length; row++) {
      for (let col = 0; col < this.tiles[row].length; col++) {
        const ch = this.tiles[row][col];
        const wx = col * TILE, wy = row * TILE;

        if (ch === '#') {
          this.walls.push({ x: wx, y: wy, w: TILE, h: TILE });
        } else if (ch === 'P') {
          this.playerSpawn = { x: wx + TILE / 2, y: wy + TILE / 2 };
        } else if (ch === 'E') {
          this.spawnPoints.push({ x: wx + TILE / 2, y: wy + TILE / 2 });
        }
      }
    }

    // Default spawns if none defined
    if (!this.playerSpawn.x) this.playerSpawn = { x: TILE * 1.5, y: TILE * 1.5 };
    if (this.spawnPoints.length === 0) {
      this.spawnPoints = [
        { x: TILE * 17.5, y: TILE * 1.5 },
        { x: TILE * 17.5, y: TILE * 13.5 },
        { x: TILE * 1.5,  y: TILE * 13.5 },
        { x: TILE * 10,   y: TILE * 7 },
      ];
    }

    this.cols = this.tiles[0].length;
    this.rows = this.tiles.length;
    this.pixelW = this.cols * TILE;
    this.pixelH = this.rows * TILE;
  }

  isWall(px, py) {
    const col = Math.floor(px / TILE);
    const row = Math.floor(py / TILE);
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return true;
    return this.tiles[row][col] === '#';
  }

  wallsInRange(x, y, range) {
    return this.walls.filter(w => {
      const cx = w.x + w.w / 2, cy = w.y + w.h / 2;
      return Math.abs(cx - x) < range + w.w && Math.abs(cy - y) < range + w.h;
    });
  }

  hasLOS(ax, ay, bx, by) {
    for (const w of this.walls) {
      if (Utils.lineRect(ax, ay, bx, by, w.x, w.y, w.w, w.h)) return false;
    }
    return true;
  }

  draw(ctx, camX, camY, canvasW, canvasH) {
    const startCol = Math.max(0, Math.floor(camX / TILE));
    const endCol   = Math.min(this.cols, Math.ceil((camX + canvasW) / TILE));
    const startRow = Math.max(0, Math.floor(camY / TILE));
    const endRow   = Math.min(this.rows, Math.ceil((camY + canvasH) / TILE));

    for (let row = startRow; row < endRow; row++) {
      for (let col = startCol; col < endCol; col++) {
        const ch = this.tiles[row][col];
        const sx = col * TILE - camX, sy = row * TILE - camY;

        if (ch === '#') {
          ctx.fillStyle = '#2c3e50';
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = '#34495e';
          ctx.fillRect(sx, sy, TILE - 2, TILE - 2);
          ctx.fillStyle = '#1a252f';
          ctx.fillRect(sx + TILE - 2, sy, 2, TILE);
          ctx.fillRect(sx, sy + TILE - 2, TILE, 2);
        } else {
          ctx.fillStyle = (row + col) % 2 === 0 ? '#1a1a2e' : '#16213e';
          ctx.fillRect(sx, sy, TILE, TILE);
        }
      }
    }
  }

  drawMinimap(ctx, mx, my, mw, mh, entities) {
    ctx.clearRect(0, 0, mw, mh);
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, mw, mh);

    const scaleX = mw / this.pixelW;
    const scaleY = mh / this.pixelH;

    for (const w of this.walls) {
      ctx.fillStyle = '#445';
      ctx.fillRect(w.x * scaleX, w.y * scaleY, w.w * scaleX, w.h * scaleY);
    }

    for (const e of entities) {
      if (e.dead) continue;
      ctx.fillStyle = e.isPlayer ? '#2ecc71' : '#e74c3c';
      ctx.beginPath();
      ctx.arc(e.x * scaleX, e.y * scaleY, e.isPlayer ? 3 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
