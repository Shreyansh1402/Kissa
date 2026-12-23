// Rasterises Natural Earth land (no political borders) into a half-degree dot grid.
// Output: site/land.json  {w,h,top,step,b64}  — one bit per cell, row-major, north to south.
const fs = require('fs');
const path = require('path');
const { feature } = require('topojson-client');
const topo = require('world-atlas/land-50m.json');

const STEP = 0.5, TOP = 84, BOTTOM = -58;
const W = Math.round(360 / STEP), H = Math.round((TOP - BOTTOM) / STEP);

const fc = feature(topo, topo.objects.land);
const feats = fc.type === 'FeatureCollection' ? fc.features : [fc];
const polys = [];
for (const f of feats) {
  const g = f.geometry;
  const list = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  for (const rings of list) {
    let x0 = 180, x1 = -180, y0 = 90, y1 = -90;
    for (const [x, y] of rings[0]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    polys.push({ rings, x0, x1, y0, y1 });
  }
}

function inRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function isLand(x, y) {
  for (const p of polys) {
    if (x < p.x0 || x > p.x1 || y < p.y0 || y > p.y1) continue;
    if (!inRing(p.rings[0], x, y)) continue;
    let hole = false;
    for (let r = 1; r < p.rings.length; r++) if (inRing(p.rings[r], x, y)) { hole = true; break; }
    if (!hole) return true;
  }
  return false;
}

const bits = new Uint8Array(Math.ceil((W * H) / 8));
let n = 0;
for (let j = 0; j < H; j++) {
  const lat = TOP - (j + 0.5) * STEP;
  for (let i = 0; i < W; i++) {
    const lon = -180 + (i + 0.5) * STEP;
    if (isLand(lon, lat)) { const k = j * W + i; bits[k >> 3] |= 128 >> (k & 7); n++; }
  }
}
const out = { w: W, h: H, top: TOP, step: STEP, b64: Buffer.from(bits).toString('base64') };
fs.writeFileSync(path.join(__dirname, '..', 'site', 'land.json'), JSON.stringify(out));
console.log(`land.json: ${W}x${H}, ${n} land cells (${((100 * n) / (W * H)).toFixed(1)}%), ${(JSON.stringify(out).length / 1024).toFixed(1)} KB`);
