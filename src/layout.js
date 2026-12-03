// World layout. x = east, z = south (toward the camera). Metres. Ground top is y = 1.
// Route: yard (opening) → lane (crate) → alley (baker's cart) → river path (curve) → pavilion → bridge → study house.
export const GROUND_Y = 1.0;
export const BRIDGE = { x0: -12, x1: 12, halfWidth: 1.2, deckY: 1.0 };
// Alcoves on the upwind (north, -z) side of the deck; their back wall blocks the gust.
// Three segments of 8 m: west end → niche at -4 → niche at +4 → east end.
export const NICHES = [{ x: -4, halfLen: 1.0, depth: 1.1 }, { x: 4, halfLen: 1.0, depth: 1.1 }];
export const RAIL_NICHE = NICHES[1]; // the keeper's middle stop
export const PAVILION = { x: -15.5, z: -1.6 };
// The house's door and window are on its south face (facing the camera).
export const HOUSE = { x: 17.2, z: -1.0, doorX: 16.4, doorZ: 1.0, windowX: 18.3 };
export const HOOK = { x: 18.3, y: 2.2, z: 1.1 };      // under the dark window: Tam hangs the lantern here
export const LEVER = { x: 13.6, z: 2.0 };          // east lever (Tam's, for the finale)
export const WEST_LEVER = { x: -12.9, z: -1.5 };   // the keeper's lever, by the pavilion: he holds it with his other hand
export const TAM_START = { x: -35.5, z: 20 };
export const LANTERN = { x: -34.3, z: 20.5 };

const rect = (x0, x1, z0, z1, name) => ({ x0, x1, z0, z1, name });
// The crate on the upwind (north) edge of the lane: its south side is out of the wind.
export const CRATE = { x: -26, z0: 18.5, z1: 19.7, half: 0.6 };
// Baker's cart: stuck at the alley mouth (filling the alley), then pushed north and into the bakery doorway.
export const CART = { path: [[-20, 17.4], [-20, 8.0], [-23, 8.0]], plank: [-22.6, 21.0] };
export const FIRST_WARNING_AFTER = 2.0; // s after taking the lantern; a walking Tam is then just short of the crate
// Walking surfaces (outer edges are walls; Tam keeps his radius inside the union).
export const AREAS = [
  rect(-38, -31, 16, 24, 'yard'),
  rect(-31, -18.5, 18.5, 21.5, 'lane'),
  rect(-21.5, -18.5, 6, 21.5, 'alley'),
  rect(-24.5, -21.5, 6.8, 9.2, 'recess'),          // the baker's doorway off the alley
  rect(-21.5, -12, 4.5, 7.5, 'riverpath'),
  rect(-17.5, -11.9, -3.5, 7.5, 'plaza'),           // west bridge head, by the pavilion
  rect(BRIDGE.x0 - 0.2, BRIDGE.x1 + 0.2, -BRIDGE.halfWidth, BRIDGE.halfWidth, 'deck'),
  rect(11.9, 19.5, -3.5, 3.5, 'eastbank'),
];
export function nicheArea(n) { return rect(n.x - n.halfLen, n.x + n.halfLen, -BRIDGE.halfWidth - n.depth + 0.15, -BRIDGE.halfWidth + 0.01, 'niche'); }

// Fixed solids (Tam's radius is added in tam.js).
export const SOLIDS = [
  rect(-16.6, -14.4, -2.7, -0.5, 'pavilion'),
  rect(15.2, 19.2, -3.0, 1.0, 'house'),
  rect(LEVER.x - 0.2, LEVER.x + 0.2, LEVER.z - 0.2, LEVER.z + 0.2, 'lever'),
  rect(WEST_LEVER.x - 0.2, WEST_LEVER.x + 0.2, WEST_LEVER.z - 0.2, WEST_LEVER.z + 0.2, 'westlever'),
  rect(CRATE.x - CRATE.half, CRATE.x + CRATE.half, CRATE.z0, CRATE.z1, 'crate'),
];

// Where the gust can reach you. Everywhere else is sheltered.
export const EXPOSED = [
  rect(-31, -23, 18.5, 21.5, 'lane'),
  rect(-21.5, -18.5, 7.5, 18.5, 'alley'),
  rect(BRIDGE.x0, BRIDGE.x1, -BRIDGE.halfWidth - 2, BRIDGE.halfWidth, 'deck'),
];

// Camera zones: each box is fully framed while Tam is in that zone.
export const ZONES = {
  open:    { min: [-38, 0, -5], max: [21, 5, 25] },   // opening: yard, with the bridge and the dark window in view
  village: { min: [-38, 0, 3], max: [-15, 4, 25] },
  river:   { min: [-24, 0, -4], max: [-6, 5, 9] },
  bridge:  { min: [-20, 0, -5], max: [20, 5, 5] },
};
// `current` adds hysteresis: a zone is only left 0.3 m past its line, so standing on the line never makes the camera flip.
export function zoneFor(x, z, lanternTaken, current = null) {
  if (!lanternTaken) return 'open';
  const H = 0.3;
  const bridgeLine = BRIDGE.x0 - 0.2 + (current === 'bridge' ? -H : H);
  if (x > bridgeLine) return 'bridge';
  const riverLine = 7 + (current === 'river' ? H : current === 'village' ? -H : 0);
  return z < riverLine ? 'river' : 'village';
}
