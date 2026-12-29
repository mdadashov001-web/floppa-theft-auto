import type {
  AabbCollider,
  BuildingDef,
  CollectibleDef,
  DistrictDef,
  DistrictId,
  PoolDef,
  RoadDef,
  StreetLampDef,
  TreeDef,
  VehicleSpawnDef,
} from './types';

export const WORLD_HALF = 86;
export const GROUND_Y = 0;
export const ROAD_Y = 0.02;
export const SIDEWALK_Y = 0.14;

export const DISTRICTS: DistrictDef[] = [
  { id: 'plaza', name: 'Caracal Plaza', x: 0, z: 0, radius: 22, accent: '#f2a93b' },
  { id: 'roastery', name: 'Roastery Row', x: -28, z: -26, radius: 20, accent: '#c98249' },
  { id: 'garage', name: "Sogga's Garage", x: 30, z: -24, radius: 20, accent: '#e07a5f' },
  { id: 'club', name: 'Bingus Lounge', x: -30, z: 28, radius: 22, accent: '#e6559a' },
  { id: 'precinct', name: 'Precinct Hill', x: 30, z: 28, radius: 22, accent: '#5aa6e8' },
  { id: 'harbor', name: 'Harbor Docks', x: 0, z: -60, radius: 24, accent: '#48b9c7' },
  { id: 'market', name: 'Night Market', x: -58, z: 0, radius: 20, accent: '#f2b84b' },
  { id: 'lighthouse', name: 'Point Lighthouse', x: 58, z: -56, radius: 20, accent: '#ffd685' },
];

export const ROADS: RoadDef[] = [
  // Central horizontal avenues
  { x: 0, z: -12, w: 152, d: 10, orientation: 'x' },
  { x: 0, z: 12, w: 152, d: 10, orientation: 'x' },
  { x: 0, z: -42, w: 140, d: 9, orientation: 'x' },
  { x: 0, z: 42, w: 132, d: 9, orientation: 'x' },
  // Vertical avenues
  { x: -16, z: 0, w: 10, d: 112, orientation: 'z' },
  { x: 16, z: 0, w: 10, d: 112, orientation: 'z' },
  { x: -46, z: 0, w: 9, d: 102, orientation: 'z' },
  { x: 46, z: 0, w: 9, d: 102, orientation: 'z' },
];

export const BUILDINGS: BuildingDef[] = [
  // Roastery Row (NW corner) — charming neighborhood coffee roastery tribute!
  {
    id: 'caracal-roastery',
    x: -31,
    z: -27,
    w: 15,
    d: 13,
    h: 11,
    wallColor: 0x5c3c2e,
    trimColor: 0xd9a86c,
    awningColor: 0x8f3a29,
    signText: 'CARACAL ROASTERY',
    signColor: '#ffd48a',
    style: 'cafe',
  },
  {
    id: 'roastery-lofts',
    x: -62,
    z: -27,
    w: 15,
    d: 14,
    h: 19,
    wallColor: 0x3b404c,
    trimColor: 0x8b7e74,
    style: 'brick',
  },
  // Sogga's Garage (NE)
  {
    id: 'soggas-garage',
    x: 31,
    z: -27,
    w: 16,
    d: 13,
    h: 8.5,
    wallColor: 0x454b54,
    trimColor: 0xe07a5f,
    awningColor: 0x3b2d26,
    signText: "SOGGA'S GARAGE",
    signColor: '#ff966b',
    style: 'garage',
  },
  {
    id: 'east-tower-n',
    x: 62,
    z: -27,
    w: 14,
    d: 14,
    h: 24,
    wallColor: 0x2c3442,
    trimColor: 0x5f748f,
    style: 'modern',
    hasNeonRoof: true,
  },
  // Bingus Lounge / Club (SW)
  {
    id: 'bingus-lounge',
    x: -31,
    z: 27,
    w: 16,
    d: 14,
    h: 14,
    wallColor: 0x2a2338,
    trimColor: 0xd64b8d,
    awningColor: 0x731d4c,
    signText: 'BINGUS LOUNGE',
    signColor: '#ff70b8',
    style: 'club',
    hasNeonRoof: true,
  },
  {
    id: 'west-hotel',
    x: -62,
    z: 27,
    w: 15,
    d: 14,
    h: 26,
    wallColor: 0x343742,
    trimColor: 0xc29e65,
    style: 'modern',
    hasNeonRoof: true,
  },
  // Precinct Hill / City Hall (SE)
  {
    id: 'precinct-hq',
    x: 31,
    z: 27,
    w: 16,
    d: 14,
    h: 16,
    wallColor: 0x3a4659,
    trimColor: 0x6ea6db,
    signText: 'CCPD PRECINCT',
    signColor: '#8ec7ff',
    style: 'precinct',
  },
  {
    id: 'east-bank',
    x: 62,
    z: 27,
    w: 15,
    d: 15,
    h: 28,
    wallColor: 0x323b4a,
    trimColor: 0xd1b379,
    style: 'modern',
    hasNeonRoof: true,
  },
  // Night Market / West blocks
  {
    id: 'market-hall',
    x: -63,
    z: 0,
    w: 13,
    d: 11,
    h: 7.5,
    wallColor: 0x52392d,
    trimColor: 0xf2b84b,
    awningColor: 0xb85c2e,
    signText: 'NIGHT MARKET',
    signColor: '#ffd270',
    style: 'cafe',
  },
  // East skyline block
  {
    id: 'caracal-times',
    x: 64,
    z: 0,
    w: 14,
    d: 12,
    h: 22,
    wallColor: 0x2f3645,
    trimColor: 0x9aa9bd,
    signText: 'CARACAL PRESS',
    signColor: '#e0ecff',
    style: 'modern',
  },
  // South skyline strip
  {
    id: 'south-apt-w',
    x: -31,
    z: 58,
    w: 16,
    d: 12,
    h: 24,
    wallColor: 0x3d383c,
    trimColor: 0x9e7d6c,
    style: 'brick',
  },
  {
    id: 'south-spire',
    x: 0,
    z: 60,
    w: 16,
    d: 13,
    h: 34,
    wallColor: 0x262f3e,
    trimColor: 0xf2a93b,
    signText: 'CARACAL TOWER',
    signColor: '#ffd080',
    style: 'modern',
    hasNeonRoof: true,
  },
  {
    id: 'south-apt-e',
    x: 31,
    z: 58,
    w: 16,
    d: 12,
    h: 20,
    wallColor: 0x383e4a,
    trimColor: 0x8291a8,
    style: 'brick',
  },
  // Harbor Warehouses (North)
  {
    id: 'harbor-warehouse-w',
    x: -32,
    z: -56,
    w: 16,
    d: 11,
    h: 9,
    wallColor: 0x3c454f,
    trimColor: 0x768999,
    signText: 'PIER 4 CARGO',
    signColor: '#90e2ed',
    style: 'warehouse',
  },
  {
    id: 'harbor-warehouse-e',
    x: 24,
    z: -56,
    w: 13,
    d: 10,
    h: 8.5,
    wallColor: 0x453e3b,
    trimColor: 0xa1775c,
    signText: 'SHRIMP CO.',
    signColor: '#ffb57d',
    style: 'warehouse',
  },
  // Lighthouse tall vista landmark on NE coast
  {
    id: 'point-lighthouse',
    x: 58,
    z: -58,
    w: 7,
    d: 7,
    h: 28,
    wallColor: 0xd9d2c5,
    trimColor: 0xb83c32,
    style: 'lighthouse',
  },
];




// Central reflection basin + wet harbor canal + puddle sheets
export const POOLS: PoolDef[] = [
  { id: 'plaza-pool', x: 0, z: 0, w: 9.5, d: 9.5, y: 0.18, kind: 'fountain' },
  { id: 'harbor-water', x: 0, z: -84, w: 220, d: 44, y: -0.22, kind: 'harbor' },
  { id: 'wet-strip-w', x: -16, z: -2, w: 6.2, d: 10, y: 0.036, kind: 'puddle' },
  { id: 'wet-strip-e', x: 16, z: 2, w: 6.2, d: 10, y: 0.036, kind: 'puddle' },
];

export const STREET_LAMPS: StreetLampDef[] = [
  // Plaza corners (dynamic warm point lights on key 4 corners)
  { x: -10.5, z: -6.5, rotY: Math.PI * 0.25, hasDynamicLight: true, color: 0xffb866 },
  { x: 10.5, z: -6.5, rotY: -Math.PI * 0.25, hasDynamicLight: true, color: 0xffb866 },
  { x: -10.5, z: 6.5, rotY: Math.PI * 0.75, hasDynamicLight: true, color: 0xffb866 },
  { x: 10.5, z: 6.5, rotY: -Math.PI * 0.75, hasDynamicLight: true, color: 0xffb866 },
  // Avenue lamps (emissive + volumetric cone, zero extra point light cost)
  { x: -22, z: -18, rotY: 0 },
  { x: -40, z: -18, rotY: 0 },
  { x: 22, z: -18, rotY: 0 },
  { x: 40, z: -18, rotY: 0 },
  { x: -22, z: 18, rotY: Math.PI, color: 0xff70b8 },
  { x: -40, z: 18, rotY: Math.PI, color: 0xff70b8 },
  { x: 22, z: 18, rotY: Math.PI, color: 0x7cb8ff },
  { x: 40, z: 18, rotY: Math.PI, color: 0x7cb8ff },
  { x: -10, z: -36, rotY: 0 },
  { x: 10, z: -36, rotY: 0 },
  { x: -10, z: 36, rotY: Math.PI },
  { x: 10, z: 36, rotY: Math.PI },
  { x: -52, z: -12, rotY: Math.PI * 0.5 },
  { x: -52, z: 12, rotY: Math.PI * 0.5 },
  { x: 52, z: -12, rotY: -Math.PI * 0.5 },
  { x: 52, z: 12, rotY: -Math.PI * 0.5 },
  { x: -8, z: -50, rotY: 0, hasDynamicLight: true, color: 0x5cd3e0 },
  { x: 8, z: -50, rotY: 0 },
  { x: -30, z: 48, rotY: Math.PI },
  { x: 30, z: 48, rotY: Math.PI },
];

export const TREES: TreeDef[] = [
  { x: -9.5, z: -1.5, scale: 1.05 },
  { x: 9.5, z: -1.5, scale: 0.96 },
  { x: -9.5, z: 2.5, scale: 0.92 },
  { x: 9.5, z: 2.5, scale: 1.08 },
  { x: -41, z: -35, scale: 1.15 },
  { x: -20, z: -35, scale: 1.0 },
  { x: 20, z: -35, scale: 1.02 },
  { x: 41, z: -35, scale: 1.1 },
  { x: -41, z: 36, scale: 0.95 },
  { x: 41, z: 36, scale: 1.04 },
  { x: -52, z: -42, scale: 1.2 },
  { x: -72, z: -14, scale: 1.1 },
  { x: -72, z: 14, scale: 1.05 },
  { x: 72, z: -14, scale: 1.12 },
  { x: 72, z: 14, scale: 0.98 },
  { x: -20, z: 49, scale: 1.0 },
  { x: 20, z: 49, scale: 1.08 },
  { x: 48, z: -48, scale: 1.18 },
  { x: 68, z: -46, scale: 1.05 },
  { x: -48, z: -50, scale: 1.1 },
  { x: -74, z: -42, scale: 1.22 },
  { x: -74, z: 42, scale: 1.15 },
  { x: 74, z: 42, scale: 1.18 },
];

export const VEHICLE_SPAWNS: VehicleSpawnDef[] = [
  {
    id: 'floppa-coupe',
    name: 'Caracal GT Coupe',
    kind: 'coupe',
    x: 7.5,
    z: -12,
    rotY: -Math.PI / 2,
    color: 0xd96b27,
    maxSpeed: 28,
    accel: 18,
  },
  {
    id: 'roastery-van',
    name: 'Roastery Espresso Van',
    kind: 'van',
    x: -24,
    z: -15,
    rotY: Math.PI / 2,
    color: 0x6b4226,
    maxSpeed: 20,
    accel: 12,
  },
  {
    id: 'sogga-sedan',
    name: 'Sogga Midnight Sedan',
    kind: 'sedan',
    x: 24,
    z: -14,
    rotY: -Math.PI / 2,
    color: 0x2c4b6e,
    maxSpeed: 24,
    accel: 15,
  },
  {
    id: 'bingus-coupe',
    name: 'Bingus Velvet Coupe',
    kind: 'coupe',
    x: -22,
    z: 14,
    rotY: Math.PI / 2,
    color: 0x9b285f,
    maxSpeed: 27,
    accel: 17,
  },
  {
    id: 'police-cruiser-1',
    name: 'CCPD Interceptor',
    kind: 'police',
    x: 24,
    z: 14,
    rotY: -Math.PI / 2,
    color: 0x1b2638,
    maxSpeed: 29,
    accel: 19,
  },
  {
    id: 'harbor-van',
    name: 'Dockside Cargo Van',
    kind: 'van',
    x: -4,
    z: -42,
    rotY: Math.PI / 2,
    color: 0x3b5d66,
    maxSpeed: 19,
    accel: 11,
  },
];

export const COLLECTIBLES: CollectibleDef[] = [
  { id: 'shrimp-1', kind: 'shrimp', label: 'Golden Shrimp #1', x: -6, z: -7, value: 150 },
  { id: 'espresso-1', kind: 'espresso', label: 'Single-Origin Shot', x: -29, z: -18.5, value: 120 },
  { id: 'cash-1', kind: 'cash', label: 'Alley Stash', x: -50, z: -20, value: 200 },
  { id: 'tape-1', kind: 'tape', label: 'Floppa Mixtape Vol.1', x: 32, z: -18, value: 180 },
  { id: 'shrimp-2', kind: 'shrimp', label: 'Golden Shrimp #2', x: 0, z: -53, value: 200 },
  { id: 'cash-2', kind: 'cash', label: 'Harbor Envelope', x: -21, z: -50, value: 250 },
  { id: 'tape-2', kind: 'tape', label: 'Midnight Jazz Tape', x: -34, z: 18, value: 180 },
  { id: 'espresso-2', kind: 'espresso', label: 'Dark Roast Reserve', x: -54, z: 4, value: 150 },
  { id: 'medkit-1', kind: 'medkit', label: 'Plaza First Aid', x: 6, z: 7, value: 50 },
  { id: 'shrimp-3', kind: 'shrimp', label: 'Golden Shrimp #3', x: 52, z: -52, value: 300 },
  { id: 'cash-3', kind: 'cash', label: 'Precinct Bail Fund', x: 20, z: 22, value: 220 },
  { id: 'tape-3', kind: 'tape', label: 'Caracal Anthem Tape', x: 0, z: 50, value: 250 },
  { id: 'medkit-2', kind: 'medkit', label: 'Garage First Aid', x: 40, z: -24, value: 50 },
  { id: 'shrimp-4', kind: 'shrimp', label: 'Golden Shrimp #4', x: -60, z: 15, value: 250 },
];

export function buildColliders(): AabbCollider[] {
  const cols: AabbCollider[] = BUILDINGS.map((b) => ({
    id: b.id,
    minX: b.x - b.w * 0.5,
    maxX: b.x + b.w * 0.5,
    minZ: b.z - b.d * 0.5,
    maxZ: b.z + b.d * 0.5,
    height: b.h,
    blocksCamera: true,
    label: b.signText ?? b.id,
  }));
  // Fountain basin rim in plaza (small low obstacle)
  cols.push({
    id: 'plaza-fountain-rim',
    minX: -2.2,
    maxX: 2.2,
    minZ: -2.2,
    maxZ: 2.2,
    height: 1.6,
    blocksCamera: false,
    label: 'Fountain Sculpture',
  });
  return cols;
}

export const WORLD_COLLIDERS: AabbCollider[] = buildColliders();

export const PLAYER_SPAWN = {
  x: 0,
  z: -8.5,
  rotY: 0, // Facing South (+Z) across Caracal Plaza toward Fountain, Uncle Sogga & Caracal Tower
};

export function getGroundHeightAt(x: number, z: number): number {
  if (Math.abs(x) <= 11 && Math.abs(z) <= 8) return SIDEWALK_Y;
  return GROUND_Y;
}

export function getDistrictAt(x: number, z: number): DistrictDef {
  let best = DISTRICTS[0];
  let bestDist = Infinity;
  for (const d of DISTRICTS) {
    const dx = x - d.x;
    const dz = z - d.z;
    const dist = Math.hypot(dx, dz);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

export function getDistrictById(id: DistrictId): DistrictDef {
  return DISTRICTS.find((d) => d.id === id) ?? DISTRICTS[0];
}
