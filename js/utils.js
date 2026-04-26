const Utils = {
  dist(a, b) {
    const dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  },

  angle(from, to) {
    return Math.atan2(to.y - from.y, to.x - from.x);
  },

  normalize(v) {
    const len = Math.sqrt(v.x * v.x + v.y * v.y);
    if (len === 0) return { x: 0, y: 0 };
    return { x: v.x / len, y: v.y / len };
  },

  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  },

  lerp(a, b, t) {
    return a + (b - a) * t;
  },

  randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },

  randFloat(min, max) {
    return Math.random() * (max - min) + min;
  },

  rectCollide(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  },

  circleRect(cx, cy, cr, rx, ry, rw, rh) {
    const nearX = Utils.clamp(cx, rx, rx + rw);
    const nearY = Utils.clamp(cy, ry, ry + rh);
    const dx = cx - nearX, dy = cy - nearY;
    return dx * dx + dy * dy < cr * cr;
  },

  lineRect(x1, y1, x2, y2, rx, ry, rw, rh) {
    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
    if (maxX < rx || minX > rx + rw || maxY < ry || minY > ry + rh) return false;

    const dx = x2 - x1, dy = y2 - y1;
    const edges = [
      [rx, ry, rx + rw, ry],
      [rx + rw, ry, rx + rw, ry + rh],
      [rx, ry + rh, rx + rw, ry + rh],
      [rx, ry, rx, ry + rh],
    ];
    for (const [ex1, ey1, ex2, ey2] of edges) {
      const edx = ex2 - ex1, edy = ey2 - ey1;
      const denom = dx * edy - dy * edx;
      if (Math.abs(denom) < 1e-8) continue;
      const t = ((ex1 - x1) * edy - (ey1 - y1) * edx) / denom;
      const u = ((ex1 - x1) * dy - (ey1 - y1) * dx) / denom;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
    }
    return false;
  }
};
