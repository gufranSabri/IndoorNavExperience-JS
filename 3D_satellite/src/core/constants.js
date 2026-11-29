// Everything tunable about the look lives here. Heights are deliberately a
// little taller than real life (a 3.6 m wall on a 70 m footprint would read
// as a hairline from above), so the model has the chunky, readable depth of
// a satellite/isometric map.

export const BASE_HEIGHT = 0.6; // meters, the plinth the building sits on
export const BASE_MARGIN = 1.7; // meters the plinth extends past the outer wall
export const WALL_HEIGHT = 5.2; // meters, boundary walls
export const WALL_THICKNESS = 0.62;
export const WALL_CORNER_RADIUS = 0.5; // meters, rounding of the boundary wall's corners
export const ROOM_CORNER_RADIUS = 0.35; // meters, rounding of every room's corners
export const VOID_CORNER_RADIUS = 0.7; // meters, rounding of the stairwell opening
export const ROOM_HEIGHT = 4.1; // meters, "slightly shorter" than the walls
export const ROOM_GAP = 0.26; // meters of empty space between neighbouring rooms
export const NEST_LIFT = 0.15; // meters of extra height per larger room a room sits inside — keeps overlapping roofs from z-fighting
export const BEVEL = 0.07; // meters, chamfer that catches the light on every top edge

export const COLORS = {
  base: 0x22252b,
  wall: 0xe9ecf0,
  room: 0x50565f,
  exclusion: 0x000000,
  accent: 0x4285f4, // google-maps blue — the route line itself
  hover: 0x8ab4f8,
  destination: 0xea4335,
};

export const GLASS_OPACITY = 0.32; // a block room mid-route turns this translucent

// ---- room rendering -----------------------------------------------------
// How a room looks is decided in two steps, both editable right here:
//   1. ROOM_RULES   — boundary.json's `category` + `attributes` pick a profile key.
//   2. ROOM_PROFILES — that key says how the room is drawn, and how it is
//      labelled / grouped in the destination picker.
// Whether a room is a searchable, labelled place is NOT decided here: that is
// simply `room.navigable` in boundary.json.

export const RENDER_MODE = Object.freeze({
  NONE: 'none', // nothing is built — the base shows through
  BLOCK: 'block', // solid extruded box: hoverable, clickable, goes glass when on a route
  GLASS: 'glass', // permanent translucent box (+ edge outline): never picked or animated
});

export const ROOM_PROFILE = Object.freeze({
  FLOOR_HIDDEN: 'floor_hidden', // floor_space without "render"
  FLOOR_PUBLIC: 'floor_public', // floor_space, render, not private
  FLOOR_PRIVATE: 'floor_private', // floor_space, render, private
  WORK_OPEN: 'work_open', // plain open work area
  WORK_CLOSED: 'work_closed',
  WORK_PRIVATE: 'work_private',
  WORK_MEETING: 'work_meeting',
  TOILET: 'toilet',
  FOOD_BEVERAGE: 'food_beverage',
  AMENITY: 'amenity', // amenities / other (shops, services...)
  ELEVATOR: 'elevator',
  UNCLASSIFIED: 'unclassified', // category == null
  LOBBY: 'lobby', // name accent only — see ROOM_NAME_ACCENTS
});

// Profile fields:
//   label   group name in the destination picker (profiles sharing a label share a bucket)
//   icon    key in ui/icons.js        tint  CSS color of the label badge / picker button
//   mode    a RENDER_MODE
//   fill    box color                 edge  outline color, or null for none
//   opacity (GLASS) fill opacity      height box height in meters
//   metalness / roughness (BLOCK) optional material overrides
//   roof    (BLOCK) optional glowing cap { color, inset, thickness } with an arrows plate on top
//   door    (BLOCK) optional elevator door { heightFactor, panel, frame, light } at each door opening
//   padding (GLASS) extra inward inset in meters, on top of ROOM_GAP — makes the box
//           read as floating inside the room instead of filling it edge to edge
const P = ROOM_PROFILE;
const M = RENDER_MODE;
const BLOCK_HEIGHT = ROOM_HEIGHT;
export const ROOM_PROFILES = {
  [P.FLOOR_HIDDEN]: { label: 'Area', icon: 'pin', tint: '#9aa4b2', mode: M.NONE },
  [P.FLOOR_PUBLIC]: {
    label: 'Area', icon: 'pin', tint: '#5fcf8a',
    mode: M.GLASS, fill: 0xe3f7e9, edge: 0x34a853, opacity: 0.3, height: 2.4, padding: 0.4,
  },
  [P.FLOOR_PRIVATE]: {
    label: 'Private area', icon: 'lock', tint: '#9aa4b2',
    mode: M.GLASS, fill: 0x9aa0a6, edge: 0xffffff, opacity: 0.32, height: 2.4, padding: 0.4,
  },
  [P.WORK_OPEN]: {
    label: 'Open office', icon: 'users', tint: '#6ea8fe',
    mode: M.GLASS, fill: 0x4a7fd6, edge: 0x4285f4, opacity: 0.32, height: BLOCK_HEIGHT, padding: 0.6,
  },
  [P.WORK_CLOSED]: {
    label: 'Office', icon: 'briefcase', tint: '#6ea8fe',
    mode: M.BLOCK, fill: 0x535d6e, edge: null, height: BLOCK_HEIGHT,
  },
  [P.WORK_PRIVATE]: {
    label: 'Private office', icon: 'lock', tint: '#8b94a3',
    mode: M.BLOCK, fill: 0x464b54, edge: null, height: BLOCK_HEIGHT,
  },
  [P.WORK_MEETING]: {
    label: 'Meeting room', icon: 'presentation', tint: '#b391ff',
    mode: M.BLOCK, fill: 0x57476b, edge: null, height: BLOCK_HEIGHT,
  },
  [P.TOILET]: {
    label: 'Restroom', icon: 'toilet', tint: '#ffb454',
    mode: M.BLOCK, fill: 0x744e5c, edge: null, height: BLOCK_HEIGHT,
  },
  [P.FOOD_BEVERAGE]: {
    label: 'Food & Beverage', icon: 'utensils', tint: '#fb923c',
    mode: M.BLOCK, fill: 0x6b5332, edge: null, height: BLOCK_HEIGHT,
  },
  [P.AMENITY]: {
    label: 'Shops & Services', icon: 'store', tint: '#f472b6',
    mode: M.BLOCK, fill: 0x6b5a3a, edge: null, height: BLOCK_HEIGHT,
  },
  [P.ELEVATOR]: {
    label: 'Elevator', icon: 'elevator', tint: '#8fb4ff',
    mode: M.BLOCK, fill: 0x50565f, edge: null, height: BLOCK_HEIGHT,
  },
  [P.UNCLASSIFIED]: {
    label: 'Room', icon: 'box', tint: '#8b94a3',
    mode: M.BLOCK, fill: 0x50565f, edge: null, height: BLOCK_HEIGHT,
  },
  // Only ever applied on top of another profile (icon / tint / label group).
  [P.LOBBY]: { label: 'Lobby', icon: 'sofa', tint: '#4fd1a5' },
};

// First rule whose `category` matches and whose `has` attributes are ALL present wins.
// Order matters within a category: put the most specific rule first.
export const ROOM_RULES = [
  { category: 'floor_space', has: ['render', 'private'], profile: P.FLOOR_PRIVATE },
  { category: 'floor_space', has: ['render'], profile: P.FLOOR_PUBLIC },
  { category: 'floor_space', profile: P.FLOOR_HIDDEN },
  // work_space attributes are independent checkboxes (private / closed / meeting_room),
  // so combinations occur: meeting_room is the most specific and wins over private/closed.
  { category: 'work_space', has: ['meeting_room'], profile: P.WORK_MEETING },
  { category: 'work_space', has: ['private'], profile: P.WORK_PRIVATE },
  { category: 'work_space', has: ['closed'], profile: P.WORK_CLOSED },
  { category: 'work_space', profile: P.WORK_OPEN },
  { category: 'amenities', has: ['toilet'], profile: P.TOILET },
  { category: 'amenities', has: ['food_beverage'], profile: P.FOOD_BEVERAGE },
  { category: 'amenities', has: ['other'], profile: P.AMENITY },
  { category: 'amenities', profile: P.AMENITY },
  { category: 'elevator', profile: P.ELEVATOR },
];
export const ROOM_FALLBACK_PROFILE = P.UNCLASSIFIED;

// A room whose name matches keeps its rule-picked look (mode, colors) but takes
// the accent profile's label / icon / tint — for places the data has no
// attribute for, e.g. a lobby (a plain floor_space).
export const ROOM_NAME_ACCENTS = [{ match: /^lobby\b/i, profile: P.LOBBY }];

// Destination picker filters: one button per entry, in this order. `match`
// takes a route node ({ class, category, profile }) and says whether it belongs.
// A node can fall in no filter (it is still listed / searchable, just not under
// a button) — except the `PICKER_HIDDEN` ones, which are never listed at all.
const isRoom = (n) => n.class === 'room';
export const PICKER_CATEGORIES = [
  { id: 'meeting', label: 'Meeting Rooms', icon: 'presentation', tint: '#b391ff', match: (n) => isRoom(n) && n.profile?.key === P.WORK_MEETING },
  { id: 'toilets', label: 'Toilets', icon: 'toilet', tint: '#ffb454', match: (n) => isRoom(n) && n.profile?.key === P.TOILET },
  { id: 'amenities', label: 'Amenities', icon: 'store', tint: '#f472b6', match: (n) => isRoom(n) && n.category === 'amenities' && n.profile?.key !== P.TOILET },
];

// Never listed or searchable in the destination picker: stairs. (Elevators are listed as one collapsed "Elevator".)
export const PICKER_HIDDEN = (n) => n.class === 'stairs';

export const pickerCategoryOf = (node) => PICKER_CATEGORIES.find((c) => c.match(node)) || null;

// Rooms with these ids are never built (the editor's whole-floor "Floor" room
// would otherwise be one giant box covering everything).
export const SKIP_ROOM_IDS = ['floor-space'];

// ---- stairs ---------------------------------------------------------
export const STAIR_RISE = 0.2; // meters per step (a little tall, like the rest of the model)
export const STAIR_TREAD = 0.34; // meters of run per step
export const STAIR_LIGHT = 0xa9b0bc; // top-of-stairs color; vertex colors fade it to black with depth (descending stairs only)
export const STAIR_DARK = 0x08090b;
export const LANDING_COLOR = 0x8d9199; // neutral gray, a shade darker than STAIR_LIGHT - flat, no depth-fade, so a landing always reads as a landing regardless of how deep its stair core goes, while still sitting in the same gray family as the stairs instead of standing out as a different material
export const VOID_COLOR = 0x040405;
export const DEFAULT_VOID_DEPTH = -3; // meters below the floor, used for an exclusion zone with no stairs of its own

export const OBJECT_STYLE = {
  exits: { label: 'Exit', color: '#4ade80', icon: 'exit' },
  stairs: { label: 'Stairs', color: '#fbbf24', icon: 'stairs' },
  'fire-extinguisher': { label: 'Fire extinguisher', color: '#f87171', icon: 'flame' },
  'fire-alarm': { label: 'Fire alarm', color: '#f87171', icon: 'bell' },
  default: { label: 'Point', color: '#c084fc', icon: 'pin' },
};

// ---- default start ----------------------------------------------------
// The start pre-selected on a floor (and where the "you are here" dot begins):
// the kiosk labelled `preferredLabel`, else any kiosk, else any exit, else none
// (see pickDefaultStartNode in FloorDataLoader.js).
export const DEFAULT_START = {
  nodeClass: /kiosk/i, // matched against a node's `class` (objects.json key)
  preferredLabel: 'Kiosk 1', // compared case- and whitespace-insensitively
  exitLabel: /^main exit/i, // kiosk screens face the nearest exit with a matching label
};

// ---- kiosk -------------------------------------------------------------
// The 3D kiosk placed at every kiosk object (DEFAULT_START.nodeClass), its
// screen turned toward the nearest exit matching DEFAULT_START.exitLabel.
export const KIOSK = {
  width: 1.7, // meters, screen housing width
  depth: 1.0, // plinth depth
  headDepth: 0.16,
  plinthHeight: 0.32,
  screenY: 1.95, // height of the screen's center
  screenHeight: 1.25,
  tilt: 0.2, // radians the screen leans back
  bodyColor: 0xe9ecf0,
  baseColor: 0x2a2d34,
  accentColor: 0x4285f4,
  height: 2.75, // total, used to lift the map label above it
};

// ---- performance --------------------------------------------------------
// Render quality: 'auto' picks a tier from the device (see core/perf.js) and steps
// down if the frame rate is poor. Or force one: 'high' | 'low' | 'minimal'.
// The page can override with ?quality=low.
export const QUALITY = 'auto';
export const LOW_POWER_PIXEL_RATIO = 1.5;
export const NORMAL_PIXEL_RATIO = 2;
export const LOW_POWER_SHADOW_SIZE = 2048;
export const NORMAL_SHADOW_SIZE = 4096;
export const MINIMAL_PIXEL_RATIO = 1;

// ---- camera ---------------------------------------------------------
export const CAMERA_FOV = 32;
export const CAMERA_MAX_PITCH = 68; // degrees from straight down
export const CAMERA_DEFAULT_PITCH = 50;
export const CAMERA_MIN_DISTANCE = 7; // meters
export const CAMERA_MAX_DISTANCE_FACTOR = 1.6; // x the "fit whole building" distance
export const LABEL_ZOOM_DISTANCE_FACTOR = 0.93; // labels appear once closer than this x the fit distance
export const INTRO_ZOOM_DISTANCE_FACTOR = 0.8; // where the intro flight settles — inside LABEL_ZOOM_DISTANCE_FACTOR so labels are already on by the time it ends
export const USER_LOCATE_ZOOM_DISTANCE_FACTOR = 0.4; // the "center on me" button's zoom — closer than the intro view, like a "my location" button on a consumer map app

// ---- route ----------------------------------------------------------
export const ROUTE_WORLD_WIDTH = 1.5; // meters, line width at a comfortable zoom
export const ROUTE_MIN_PX = 10; // ...but never thinner / thicker than this on screen
export const ROUTE_MAX_PX = 22;
export const ROUTE_CORNER_RADIUS = 3.4; // meters, fillet on every turn
export const ROUTE_DRAW_MPS = 38; // draw-on animation speed
export const PLAYBACK_MPS = 3.0; // preview walking speed
export const WALK_MPS = 1.3; // real walking speed used for the time estimate

// ---- brand wordmark font ----------------------------------------------
// The Arabic "مسار" in the planner header. To try a font, change BRAND_FONT to one
// of the names below and reload — TripPlanner loads that family from Google Fonts
// (needs a network connection; offline it falls back to a system Arabic font).
// All of these are Google Fonts Arabic faces; `weight` is the weight loaded.
export const BRAND_FONTS = [
  { name: 'Aref Ruqaa', weight: 700, note: 'Ruqaa calligraphy, flowing and warm' },
  { name: 'Aref Ruqaa Ink', weight: 700, note: 'Ruqaa with a brushed-ink texture' },
  { name: 'Katibeh', weight: 400, note: 'Handwritten-style calligraphy, elegant' },
  { name: 'Amiri', weight: 700, note: 'Classical Naskh, book-like' },
  { name: 'Scheherazade New', weight: 700, note: 'Traditional Naskh, formal' },
  { name: 'Lateef', weight: 700, note: 'Soft, rounded Naskh/Nastaliq feel' },
  { name: 'Mirza', weight: 700, note: 'Light calligraphic, Nastaliq-flavoured' },
  { name: 'Reem Kufi', weight: 700, note: 'Geometric Kufi, clean and modern' },
  { name: 'El Messiri', weight: 700, note: 'Sharp, stylish display' },
  { name: 'Harmattan', weight: 700, note: 'Compact Naskh, readable' },
  { name: 'Lalezar', weight: 400, note: 'Bold, chunky display' },
  { name: 'Rakkas', weight: 400, note: 'Heavy, decorative display' },
  { name: 'Jomhuria', weight: 400, note: 'Tall, condensed display' },
  { name: 'Marhey', weight: 700, note: 'Playful, friendly rounded' },
  { name: 'Blaka', weight: 400, note: 'Bold, brushy and decorative' },
];
// export const BRAND_FONT = 'Aref Ruqaa Ink';
export const BRAND_FONT = BRAND_FONTS[0].name;

// 0 1 7 8 11 14
// ---- "Passing by" ------------------------------------------------------
// The location pill names the nearest place whose door is in unobstructed view;
// a door farther away than this (meters) isn't "passing by" (see core/spatial.js).
export const MAX_VIEW_METERS = 10;
