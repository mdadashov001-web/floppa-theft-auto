import { MISSIONS } from './storyData';
import type { DialogueChoice, MissionDef, SaveData, TimeOfDay, WeatherMode } from './types';

export const SAVE_STORAGE_KEY = 'grand_floppa_caracal_save_v1';
export const MAX_WANTED = 5;

export function getActiveMission(missionIndex: number): MissionDef | null {
  if (missionIndex < 0 || missionIndex >= MISSIONS.length) return null;
  return MISSIONS[missionIndex];
}

export function clampWanted(level: number): number {
  return Math.max(0, Math.min(MAX_WANTED, Math.round(level)));
}

export function calculateAttackDamage(
  baseDamage: number,
  isHeavy: boolean,
  karma: number
): { damage: number; hitstop: number; shake: number } {
  const moraleBonus = karma >= 50 ? 1.1 : 1.0;
  const damage = Math.round(baseDamage * (isHeavy ? 1.65 : 1.0) * moraleBonus);
  return {
    damage,
    hitstop: isHeavy ? 0.055 : 0.025,
    shake: isHeavy ? 0.52 : 0.22,
  };
}

export function applyIncomingDamage(
  health: number,
  armor: number,
  incoming: number
): { health: number; armor: number; defeated: boolean } {
  const dmg = Math.max(0, Math.round(incoming));
  const absorbed = Math.min(armor, Math.round(dmg * 0.65));
  const nextArmor = Math.max(0, armor - absorbed);
  const nextHealth = Math.max(0, health - (dmg - absorbed));
  return {
    health: nextHealth,
    armor: nextArmor,
    defeated: nextHealth <= 0,
  };
}

export interface ChoiceEffectResult {
  cash: number;
  respect: number;
  karma: number;
  wanted: number;
  health: number;
  items: string[];
  decisionsMade: number;
}

export function applyChoiceEffects(
  current: {
    cash: number;
    respect: number;
    karma: number;
    wanted: number;
    health: number;
    maxHealth: number;
    items: string[];
    decisionsMade: number;
  },
  choice: DialogueChoice
): ChoiceEffectResult {
  const items = [...current.items];
  if (choice.grantItem && !items.includes(choice.grantItem)) {
    items.push(choice.grantItem);
  }
  return {
    cash: Math.max(0, current.cash + (choice.cashDelta ?? 0)),
    respect: Math.max(0, current.respect + (choice.respectDelta ?? 0)),
    karma: Math.max(-100, Math.min(100, current.karma + (choice.karmaDelta ?? 0))),
    wanted: clampWanted(current.wanted + (choice.wantedDelta ?? 0)),
    health: Math.min(current.maxHealth, Math.max(1, current.health + (choice.healPlayer ?? 0))),
    items,
    decisionsMade: current.decisionsMade + 1,
  };
}

export function createInitialSave(): SaveData {
  return {
    version: 1,
    missionIndex: 0,
    completedMissionIds: [],
    collectedIds: [],
    items: ['Uncle’s GT Key Fob'],
    cash: 250,
    respect: 0,
    karma: 10,
    bestCash: 250,
    playtimeSec: 0,
    enemiesDefeated: 0,
    dialoguesRead: 0,
    decisionsMade: 0,
    timeOfDay: 'twilight',
    weather: 'rain',
    playerX: 0,
    playerZ: -8.5,
  };
}

export function parseSaveData(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) return null;
    const validTimes: TimeOfDay[] = ['twilight', 'night', 'golden'];
    const validWeather: WeatherMode[] = ['rain', 'clear', 'mist'];
    const missionIndex =
      typeof parsed.missionIndex === 'number' && parsed.missionIndex >= 0
        ? Math.min(MISSIONS.length, Math.floor(parsed.missionIndex))
        : 0;
    return {
      version: 1,
      missionIndex,
      completedMissionIds: Array.isArray(parsed.completedMissionIds)
        ? parsed.completedMissionIds.filter((s) => typeof s === 'string')
        : [],
      collectedIds: Array.isArray(parsed.collectedIds)
        ? parsed.collectedIds.filter((s) => typeof s === 'string')
        : [],
      items: Array.isArray(parsed.items) ? parsed.items.filter((s) => typeof s === 'string') : [],
      cash: typeof parsed.cash === 'number' && Number.isFinite(parsed.cash) ? Math.max(0, parsed.cash) : 250,
      respect: typeof parsed.respect === 'number' && Number.isFinite(parsed.respect) ? Math.max(0, parsed.respect) : 0,
      karma: typeof parsed.karma === 'number' && Number.isFinite(parsed.karma) ? parsed.karma : 0,
      bestCash: typeof parsed.bestCash === 'number' && Number.isFinite(parsed.bestCash) ? parsed.bestCash : 250,
      playtimeSec:
        typeof parsed.playtimeSec === 'number' && Number.isFinite(parsed.playtimeSec)
          ? Math.max(0, parsed.playtimeSec)
          : 0,
      enemiesDefeated:
        typeof parsed.enemiesDefeated === 'number' && Number.isFinite(parsed.enemiesDefeated)
          ? Math.max(0, parsed.enemiesDefeated)
          : 0,
      dialoguesRead:
        typeof parsed.dialoguesRead === 'number' && Number.isFinite(parsed.dialoguesRead)
          ? Math.max(0, parsed.dialoguesRead)
          : 0,
      decisionsMade:
        typeof parsed.decisionsMade === 'number' && Number.isFinite(parsed.decisionsMade)
          ? Math.max(0, parsed.decisionsMade)
          : 0,
      timeOfDay: validTimes.includes(parsed.timeOfDay as TimeOfDay)
        ? (parsed.timeOfDay as TimeOfDay)
        : 'twilight',
      weather: validWeather.includes(parsed.weather as WeatherMode)
        ? (parsed.weather as WeatherMode)
        : 'rain',
      playerX: typeof parsed.playerX === 'number' && Number.isFinite(parsed.playerX) ? parsed.playerX : 0,
      playerZ: typeof parsed.playerZ === 'number' && Number.isFinite(parsed.playerZ) ? parsed.playerZ : -8.5,
    };
  } catch {
    return null;
  }
}

export function loadSaveFromStorage(): SaveData | null {
  try {
    return parseSaveData(window.localStorage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function persistSaveToStorage(data: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSaveFromStorage(): void {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function formatPlaytime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
