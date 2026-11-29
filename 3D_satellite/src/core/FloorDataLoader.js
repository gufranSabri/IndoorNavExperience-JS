import { resolveRoomProfile } from './roomProfiles.js';
import { DEFAULT_START, ROOM_PROFILE } from './constants.js';

async function fetchJson(url) {
  // 'no-cache' = always revalidate with the server. A plain static server (python -m http.server)
  // sends no cache headers, so the browser would otherwise keep serving a floor's old JSON for
  // a while after it is re-exported — labels and routes from the previous export.
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  return res.json();
}

// Loads the four editor-produced JSON files for one floor directly from
// static hosting (no API server required) — see docs/MAP_DATA_STORAGE.md.
export async function loadFloorData(baseUrl) {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const [boundary, objects, graph, paths] = await Promise.all([
    fetchJson(`${base}boundary.json`),
    fetchJson(`${base}objects.json`).catch(() => ({})),
    fetchJson(`${base}graph.json`).catch(() => null),
    fetchJson(`${base}paths.json`).catch(() => null),
  ]);
  return { boundary, objects, graph, paths };
}

// Builds a friendly, UI-ready list of selectable start/destination nodes by
// cross-referencing graph.json's positional node ids back to room names
// (boundary.json) and object labels (objects.json).
export function buildRouteNodes(floorData) {
  const { graph, boundary, objects } = floorData;
  if (!graph) return [];

  const roomsById = new Map((boundary?.elements?.rooms || []).map((r) => [r.id, r]));
  const objectLabelsByClass = {};
  // graph.json numbers object nodes by their position across ALL classes
  // (exits-0..3, then wayfinding-kiosk-4), so keep a flat list as well.
  const flatObjects = [];
  for (const [className, items] of Object.entries(objects || {})) {
    objectLabelsByClass[className] = items.map((item) => item.label || null);
    for (const item of items) flatObjects.push({ className, label: item.label || null });
  }

  const nodes = [];
  for (const node of graph.nodes || []) {
    let label = node.id;
    let category = null;
    let profile = null;
    let displayLabel = null; // what the UI shows when it differs from `label` (which stays unique for cross-floor matching)
    let isElevator = false;
    let genericExit = false; // an exit with no name in objects.json
    if (node.class === 'room') {
      const roomId = node.id.replace(/^room-/, '');
      const room = roomsById.get(roomId);
      // graph.json can lag behind boundary.json — boundary.json's own
      // `navigable` flag is the authority on what is a place.
      if (!room || !room.navigable) continue;
      label = room.name || 'Room';
      category = room.category || null;
      profile = resolveRoomProfile(room);
      // "Elevator 4" means nothing to a visitor: every elevator reads "Elevator" and a trip
      // to one routes to the nearest. `label` keeps the real name — planTrip pairs the same
      // elevator across floors by it.
      if (room.category === 'elevator' || profile.key === ROOM_PROFILE.ELEVATOR) { isElevator = true; displayLabel = 'Elevator'; }
    } else {
      const match = node.id.match(/^(.+)-(\d+)$/);
      if (match) {
        const [, className, indexStr] = match;
        const index = Number(indexStr);
        const flat = flatObjects[index];
        const flatLabel = flat && flat.className === className ? flat.label : null;
        const named = flatLabel || objectLabelsByClass[className]?.[index];
        label = named || `${className} ${index + 1}`;
        // A named exit is a place of its own. Unnamed ones can't be told apart, so
        // they are all just "Exit" and a trip to one routes to the nearest.
        if (className === 'exits' && !named) { label = 'Exit'; genericExit = true; }
      }
    }
    nodes.push({
      id: node.id,
      class: node.class,
      label,
      category,
      profile,
      genericExit,
      isElevator,
      displayLabel,
      centroidPx: node.centroid_px,
      reachable: node.reachable !== false,
    });
  }
  return nodes;
}

// The name the UI shows for a node.
export const nodeName = (node) => node.displayLabel || node.label;

// A name can pack a main name and subtext lines as "Main:Sub:Sub" — split
// it into { main, subtexts } for display. Names without a colon are just the main name.
export function splitName(name) {
  const parts = String(name ?? '').split(':').map((p) => p.trim()).filter(Boolean);
  return { main: parts[0] || '', subtexts: parts.slice(1) };
}

// The main name only, for single-line display (e.g. a text input) where subtext would not fit.
export const mainName = (node) => splitName(nodeName(node)).main;

// paths.json stores one entry per unordered reachable pair; index both
// directions so route lookups between any two selected nodes are O(1).
export function buildPathIndex(pathsDoc) {
  const map = new Map();
  for (const entry of pathsDoc?.paths || []) {
    map.set(`${entry.a}|${entry.b}`, entry);
  }
  return map;
}

export function findRoute(pathIndex, startId, destinationId) {
  if (!startId || !destinationId) return null;
  if (startId === destinationId) return { points: [], distance: 0, sameNode: true };

  const forward = pathIndex.get(`${startId}|${destinationId}`);
  if (forward) return { points: forward.points, distance: forward.distance, sameNode: false };

  const backward = pathIndex.get(`${destinationId}|${startId}`);
  if (backward) {
    return { points: backward.points.slice().reverse(), distance: backward.distance, sameNode: false };
  }

  return null;
}

// Two nodes with the same name are the same place to a visitor (e.g. several
// "Toilets"), so the UI lists a name once and the router picks the instance.
export function labelKey(label) {
  return String(label ?? '').trim().toLowerCase();
}

// Keeps the first node for each distinct name.
export function dedupeNodesByLabel(nodes) {
  const seen = new Set();
  return nodes.filter((n) => {
    const key = labelKey(n.label);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Of all nodes sharing the target's name, returns the id of the one with the
// shortest route from `fromId` (falls back to the target if none is routable).
export function resolveNearestByLabel(nodes, pathIndex, fromId, targetId) {
  const target = nodes.find((n) => n.id === targetId);
  if (!target || !fromId) return targetId;
  const key = labelKey(target.label);
  let best = targetId;
  let bestDistance = Infinity;
  for (const node of nodes) {
    if (labelKey(node.label) !== key) continue;
    const route = findRoute(pathIndex, fromId, node.id);
    if (route && route.distance < bestDistance) {
      best = node.id;
      bestDistance = route.distance;
    }
  }
  return best;
}

// The default start (see DEFAULT_START), in order of preference:
//   1. the kiosk labelled "Kiosk 1";
//   2. otherwise any kiosk (the first one in the floor data);
//   3. otherwise any exit (the first one in the floor data);
//   4. otherwise null — nothing is pre-selected.
export function pickDefaultStartNode(nodes) {
  const kiosks = nodes.filter((n) => n.class !== 'room' && DEFAULT_START.nodeClass.test(n.class));
  const preferredKey = labelKey(DEFAULT_START.preferredLabel);
  const preferred = kiosks.find((n) => labelKey(n.label) === preferredKey);
  if (preferred) return preferred.id;
  if (kiosks.length) return kiosks[0].id;
  const exit = nodes.find((n) => n.class === 'exits' && !n.genericExit); // an unnamed "Exit" isn't one place
  return exit ? exit.id : null;
}
