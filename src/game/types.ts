export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type EndOutcome = 'none' | 'victory' | 'wasted' | 'busted';
export type TimeOfDay = 'twilight' | 'night' | 'golden';
export type WeatherMode = 'rain' | 'clear' | 'mist';

export interface Vec2 {
  x: number;
  z: number;
}

export interface AabbCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  blocksCamera?: boolean;
  label?: string;
}

export type DistrictId =
  | 'plaza'
  | 'roastery'
  | 'garage'
  | 'club'
  | 'precinct'
  | 'harbor'
  | 'market'
  | 'lighthouse';

export interface DistrictDef {
  id: DistrictId;
  name: string;
  x: number;
  z: number;
  radius: number;
  accent: string;
}

export interface BuildingDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  wallColor: number;
  trimColor: number;
  awningColor?: number;
  signText?: string;
  signColor?: string;
  style: 'modern' | 'brick' | 'cafe' | 'garage' | 'club' | 'warehouse' | 'precinct' | 'lighthouse';
  hasNeonRoof?: boolean;
}

export interface RoadDef {
  x: number;
  z: number;
  w: number;
  d: number;
  orientation: 'x' | 'z' | 'intersection';
}

export interface StreetLampDef {
  x: number;
  z: number;
  rotY: number;
  hasDynamicLight?: boolean;
  color?: number;
}

export interface PoolDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  kind: 'fountain' | 'harbor' | 'puddle';
}

export interface TreeDef {
  x: number;
  z: number;
  scale: number;
}

export type VehicleKind = 'coupe' | 'sedan' | 'van' | 'police';

export interface VehicleSpawnDef {
  id: string;
  name: string;
  kind: VehicleKind;
  x: number;
  z: number;
  rotY: number;
  color: number;
  maxSpeed: number;
  accel: number;
}

export type NpcRole =
  | 'mentor'
  | 'barista'
  | 'detective'
  | 'fixer'
  | 'mobster'
  | 'mechanic'
  | 'captain'
  | 'dj'
  | 'professor'
  | 'courier'
  | 'mayor'
  | 'hacker'
  | 'chef'
  | 'poet'
  | 'bouncer'
  | 'reporter'
  | 'hermit'
  | 'civilian';

export interface NpcDef {
  id: string;
  name: string;
  title: string;
  role: NpcRole;
  district: DistrictId;
  x: number;
  z: number;
  rotY: number;
  furColor: number;
  jacketColor: number;
  accentColor: number;
  earStyle: 'tufted' | 'folded' | 'short' | 'tall';
  accessory: 'none' | 'shades' | 'apron' | 'badge' | 'hat' | 'bandana' | 'headphones' | 'glasses' | 'crown';
  voicePitch: number;
  bio: string;
  idleLines: string[];
}

export interface DialogueChoice {
  label: string;
  nextNodeId: string | null;
  karmaDelta?: number;
  cashDelta?: number;
  respectDelta?: number;
  wantedDelta?: number;
  healPlayer?: number;
  triggerHostiles?: EnemyWaveSpec;
  completeMissionId?: string;
  grantItem?: string;
  tag?: string;
}

export interface DialogueNode {
  id: string;
  speakerId: string;
  mood: 'neutral' | 'angry' | 'smirk' | 'shock' | 'warm' | 'urgent';
  text: string;
  nextNodeId?: string | null;
  choices?: DialogueChoice[];
}

export interface EnemyWaveSpec {
  id: string;
  centerX: number;
  centerZ: number;
  count: number;
  archetypes: EnemyArchetype[];
  wantedIncrease?: number;
  label?: string;
}

export type EnemyArchetype = 'chaser' | 'kiter' | 'bruiser';

export type MissionObjectiveType = 'talk' | 'goto' | 'collect' | 'defeat' | 'drive';

export interface MissionDef {
  id: string;
  act: number;
  actTitle: string;
  order: number;
  title: string;
  summary: string;
  giverNpcId: string;
  targetNpcId?: string;
  targetDistrict?: DistrictId;
  targetPos: Vec2;
  targetRadius: number;
  objectiveType: MissionObjectiveType;
  objectiveText: string;
  dialogueStartNodeId: string;
  completionNodeId?: string;
  requiredCount?: number;
  spawnWave?: EnemyWaveSpec;
  rewardCash: number;
  rewardRespect: number;
  rewardItem?: string;
  nextMissionId: string | null;
}

export interface CollectibleDef {
  id: string;
  kind: 'shrimp' | 'espresso' | 'tape' | 'cash' | 'medkit';
  label: string;
  x: number;
  z: number;
  value: number;
}

export interface SaveData {
  version: number;
  missionIndex: number;
  completedMissionIds: string[];
  collectedIds: string[];
  items: string[];
  cash: number;
  respect: number;
  karma: number;
  bestCash: number;
  playtimeSec: number;
  enemiesDefeated: number;
  dialoguesRead: number;
  decisionsMade: number;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  playerX: number;
  playerZ: number;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: 'npc' | 'mission' | 'vehicle' | 'enemy' | 'collectible' | 'police';
  label?: string;
}

export interface ActiveDialogueView {
  npcId: string;
  speakerName: string;
  speakerTitle: string;
  role: NpcRole;
  furColor: number;
  jacketColor: number;
  accentColor: number;
  earStyle: NpcDef['earStyle'];
  accessory: NpcDef['accessory'];
  mood: DialogueNode['mood'];
  text: string;
  nodeId: string;
  choices: DialogueChoice[];
  hasNext: boolean;
  missionTitle?: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  outcome: EndOutcome;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  cash: number;
  respect: number;
  karma: number;
  wanted: number;
  speedKmh: number;
  inVehicle: boolean;
  vehicleName: string;
  districtName: string;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  muted: boolean;
  playtimeSec: number;
  missionIndex: number;
  totalMissions: number;
  activeMissionTitle: string;
  activeMissionAct: string;
  activeMissionObjective: string;
  missionDistanceM: number;
  enemiesRemaining: number;
  completedCount: number;
  collectiblesFound: number;
  totalCollectibles: number;
  items: string[];
  enemiesDefeated: number;
  dialoguesRead: number;
  decisionsMade: number;
  promptText: string | null;
  toastText: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraYaw: number;
  blips: MinimapBlip[];
  dialogue: ActiveDialogueView | null;
  bestCash: number;
  hasSave: boolean;
  hitFlash: boolean;
  mobileControls: boolean;
}
