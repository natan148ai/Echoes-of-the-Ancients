// World layout. The bridge runs along x. All numbers in metres.
export const BRIDGE = { x0: -12, x1: 12, halfWidth: 1.2, deckY: 1.0 };
export const NICHE = { x: 0, halfLen: 1.0, depth: 1.1 }; // alcove on the far (-z) side of the deck
export const WEST_BANK = { x0: -20, x1: -12, z0: -4, z1: 4 };
export const EAST_BANK = { x0: 12, x1: 20, z0: -4, z1: 4 };
export const PAVILION = { x: -15.5, z: -1.6 };
export const HOUSE = { x: 17.2, z: -1.0, doorX: 15.2 };
export const LEVER = { x: 13.6, z: 2.0 };
export const TAM_START = { x: -17, z: 1.0 };

// Everything the player must always see (used to fit the camera).
export const PLAY_BOUNDS = { min: [-20, 0, -5], max: [20, 5, 5] };
