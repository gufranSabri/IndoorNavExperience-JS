import { mainName } from './FloorDataLoader.js';
import { MAX_VIEW_METERS } from './constants.js';

// "What is the user passing by?" — answered from boundary.json alone, in the map's
// pixel space: a place counts when one of its doors can be seen from the user's
// position along a straight line that no wall crosses.
//
// buildSpatialIndex() runs once per floor; placePassingBy() runs on every slider tick,
// so it only does arithmetic over the (few hundred) walls and doors.

const EPS = 1e-6;

function cross(ax, ay, bx, by) { return ax * by - ay * bx; }

// True when segment P→Q properly crosses segment A→B (touching at an end doesn't count).
function segmentsCross(p, q, a, b) {
  const rx = q[0] - p[0], ry = q[1] - p[1];
  const sx = b[0] - a[0], sy = b[1] - a[1];
  const denom = cross(rx, ry, sx, sy);
  if (Math.abs(denom) < EPS) return false; // parallel / collinear
  const t = cross(a[0] - p[0], a[1] - p[1], sx, sy) / denom;
  const u = cross(a[0] - p[0], a[1] - p[1], rx, ry) / denom;
  return t > EPS && t < 1 - EPS && u > EPS && u < 1 - EPS;
}

function pointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** `boundary` is boundary.json; `nodes` is the floor's route nodes (only named places can be "passed by"). */
export function buildSpatialIndex(boundary, nodes) {
  const el = boundary?.elements;
  if (!el) return null;
  const nodeByRoomId = new Map();
  for (const n of nodes) if (n.class === 'room') nodeByRoomId.set(n.id.replace(/^room-/, ''), n);

  const roomsByWall = new Map(); // wall id → the named places that wall belongs to
  const polygons = new Map(); // room id → polygon
  for (const room of el.rooms || []) {
    const node = nodeByRoomId.get(room.id);
    if (!node) continue;
    polygons.set(room.id, room.polygon);
    for (const wallId of room.wall_ids || []) {
      if (!roomsByWall.has(wallId)) roomsByWall.set(wallId, []);
      roomsByWall.get(wallId).push({ roomId: room.id, node });
    }
  }

  const doors = [];
  for (const d of el.doors || []) {
    const owners = roomsByWall.get(d.wall_id);
    if (!owners) continue; // a door between two unnamed spaces
    doors.push({ wallId: d.wall_id, mid: [(d.start[0] + d.end[0]) / 2, (d.start[1] + d.end[1]) / 2], owners });
  }
  const walls = (el.walls || []).filter((w) => w.points?.length === 2).map((w) => ({ id: w.id, a: w.points[0], b: w.points[1] }));
  return { mpp: boundary.scale?.metersPerPixel || 0.06, walls, doors, polygons };
}

/** The nearest place whose door is in unobstructed view of `pointPx` ([x, y]), as a route node — or null. */
export function placePassingBy(index, pointPx, { maxMeters = MAX_VIEW_METERS } = {}) {
  if (!index || !pointPx) return null;
  const maxPx = maxMeters / index.mpp;
  let best = null;
  let bestDist = Infinity;
  for (const door of index.doors) {
    const dist = Math.hypot(door.mid[0] - pointPx[0], door.mid[1] - pointPx[1]);
    if (dist >= bestDist || dist > maxPx) continue;
    // Standing inside a place, its own doors aren't "passing by".
    const owners = door.owners.filter((o) => !pointInPolygon(pointPx, index.polygons.get(o.roomId)));
    if (!owners.length) continue;
    let blocked = false;
    for (const w of index.walls) {
      if (w.id === door.wallId) continue; // the door sits in this wall
      if (segmentsCross(pointPx, door.mid, w.a, w.b)) { blocked = true; break; }
    }
    if (blocked) continue;
    best = owners[0].node;
    bestDist = dist;
  }
  return best;
}

/** The point `fraction` (0..1) of the way along a polyline of [x, y] points, by length. */
export function pointAlong(points, fraction) {
  if (!points?.length) return null;
  if (points.length === 1) return points[0];
  const lengths = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const l = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    lengths.push(l);
    total += l;
  }
  let remaining = Math.min(1, Math.max(0, fraction)) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] ? Math.min(1, remaining / lengths[i]) : 0;
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t];
    }
    remaining -= lengths[i];
  }
  return points[points.length - 1];
}

/** The place in view at `fraction` of a route leg, as { name, node } (main name only — "Main:Sub" names drop the subtext), or null. */
export function placeInView(floor, route, fraction) {
  const node = placePassingBy(floor?.spatial, pointAlong(route?.points, fraction));
  return node ? { name: mainName(node), node } : null;
}
