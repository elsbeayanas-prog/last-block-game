import { ALL_LEVEL_IDS, CAMPAIGN_ORDER, OUTFITS, UPGRADE_DEFS } from './config';
import type {
  DistrictId,
  EnemyArchetype,
  LevelProgress,
  ObstacleBox,
  OutfitId,
  PlayerStats,
  SaveData,
  UpgradeKey,
  UpgradeLevels,
  WeaponKind,
} from './types';

export const SAVE_VERSION = 1;

export function createDefaultSave(): SaveData {
  const progress = {} as Record<DistrictId, LevelProgress>;
  for (const id of ALL_LEVEL_IDS) {
    progress[id] = {
      completed: false,
      stars: 0,
      bestTimeSec: null,
      bestCombo: 0,
    };
  }
  return {
    version: SAVE_VERSION,
    coins: 0,
    upgrades: {
      health: 0,
      damage: 0,
      speed: 0,
      special: 0,
    },
    unlockedOutfits: ['classic-teal'],
    equippedOutfit: 'classic-teal',
    highestUnlockedIndex: 0,
    progress,
    settings: {
      sfxEnabled: true,
      musicEnabled: true,
      touchControlsMode: 'auto',
    },
  };
}

export function sanitizeSaveData(raw: unknown): SaveData {
  const fallback = createDefaultSave();
  if (!raw || typeof raw !== 'object') return fallback;
  const src = raw as Partial<SaveData>;
  const safeUpgrades: UpgradeLevels = {
    health: clampInt(src.upgrades?.health, 0, 5),
    damage: clampInt(src.upgrades?.damage, 0, 5),
    speed: clampInt(src.upgrades?.speed, 0, 5),
    special: clampInt(src.upgrades?.special, 0, 5),
  };

  const validOutfitIds = new Set<OutfitId>(OUTFITS.map((o) => o.id));
  const unlockedRaw = Array.isArray(src.unlockedOutfits) ? src.unlockedOutfits : ['classic-teal'];
  const unlockedSet = new Set<OutfitId>(['classic-teal']);
  for (const o of unlockedRaw) {
    if (typeof o === 'string' && validOutfitIds.has(o as OutfitId)) {
      unlockedSet.add(o as OutfitId);
    }
  }
  const equippedOutfit: OutfitId =
    typeof src.equippedOutfit === 'string' && unlockedSet.has(src.equippedOutfit as OutfitId)
      ? (src.equippedOutfit as OutfitId)
      : 'classic-teal';

  const progress = { ...fallback.progress };
  if (src.progress && typeof src.progress === 'object') {
    for (const id of ALL_LEVEL_IDS) {
      const p = src.progress[id];
      if (p && typeof p === 'object') {
        progress[id] = {
          completed: Boolean(p.completed),
          stars: clampInt(p.stars, 0, 3),
          bestTimeSec: typeof p.bestTimeSec === 'number' && p.bestTimeSec > 0 ? p.bestTimeSec : null,
          bestCombo: clampInt(p.bestCombo, 0, 999),
        };
      }
    }
  }

  const touchMode = src.settings?.touchControlsMode;
  const safeTouch =
    touchMode === 'always' || touchMode === 'hidden' || touchMode === 'auto' ? touchMode : 'auto';

  return {
    version: SAVE_VERSION,
    coins: Math.max(0, Math.floor(typeof src.coins === 'number' && Number.isFinite(src.coins) ? src.coins : 0)),
    upgrades: safeUpgrades,
    unlockedOutfits: Array.from(unlockedSet),
    equippedOutfit,
    highestUnlockedIndex: clampInt(src.highestUnlockedIndex, 0, CAMPAIGN_ORDER.length - 1),
    progress,
    settings: {
      sfxEnabled: typeof src.settings?.sfxEnabled === 'boolean' ? src.settings.sfxEnabled : true,
      musicEnabled: typeof src.settings?.musicEnabled === 'boolean' ? src.settings.musicEnabled : true,
      touchControlsMode: safeTouch,
    },
  };
}

function clampInt(val: unknown, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function computePlayerStats(upgrades: UpgradeLevels): PlayerStats {
  return {
    maxHp: 120 + upgrades.health * 25,
    baseDamage: Math.round(22 * (1 + upgrades.damage * 0.18)),
    moveSpeed: Number((7.2 * (1 + upgrades.speed * 0.08)).toFixed(2)),
    specialDamage: Math.round(68 * (1 + upgrades.special * 0.25)),
    specialCost: Math.max(35, 50 - upgrades.special * 3),
    maxEnergy: 100,
  };
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number | null {
  const def = UPGRADE_DEFS.find((d) => d.key === key);
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.baseCost + currentLevel * def.costStep;
}

export function applyUpgrade(save: SaveData, key: UpgradeKey): { save: SaveData; purchased: boolean } {
  const current = save.upgrades[key];
  const cost = getUpgradeCost(key, current);
  if (cost === null || save.coins < cost) {
    return { save, purchased: false };
  }
  return {
    purchased: true,
    save: {
      ...save,
      coins: save.coins - cost,
      upgrades: {
        ...save.upgrades,
        [key]: current + 1,
      },
    },
  };
}

export function purchaseOrEquipOutfit(
  save: SaveData,
  outfitId: OutfitId
): { save: SaveData; changed: boolean } {
  const def = OUTFITS.find((o) => o.id === outfitId);
  if (!def) return { save, changed: false };
  if (save.unlockedOutfits.includes(outfitId)) {
    if (save.equippedOutfit === outfitId) return { save, changed: false };
    return {
      changed: true,
      save: {
        ...save,
        equippedOutfit: outfitId,
      },
    };
  }
  if (save.coins < def.cost) return { save, changed: false };
  return {
    changed: true,
    save: {
      ...save,
      coins: save.coins - def.cost,
      unlockedOutfits: [...save.unlockedOutfits, outfitId],
      equippedOutfit: outfitId,
    },
  };
}

export function isLevelUnlocked(save: SaveData, levelId: DistrictId): boolean {
  if (levelId === 'coastal-chase') return true;
  const idx = CAMPAIGN_ORDER.indexOf(levelId);
  if (idx <= 0) return true;
  return idx <= save.highestUnlockedIndex;
}

export function calculateStars(params: {
  hpRemainingRatio: number;
  clearTimeSec: number;
  targetTimeSec: number;
  maxCombo: number;
}): number {
  let stars = 1; // completing the level always grants at least 1 star
  if (params.hpRemainingRatio >= 0.45 || params.maxCombo >= 6) {
    stars += 1;
  }
  if (params.hpRemainingRatio >= 0.65 && params.clearTimeSec <= params.targetTimeSec) {
    stars += 1;
  }
  return Math.min(3, stars);
}

export function recordLevelClear(
  save: SaveData,
  levelId: DistrictId,
  result: { stars: number; coinsEarned: number; clearTimeSec: number; maxCombo: number }
): SaveData {
  const prev = save.progress[levelId] ?? {
    completed: false,
    stars: 0,
    bestTimeSec: null,
    bestCombo: 0,
  };
  const campaignIdx = CAMPAIGN_ORDER.indexOf(levelId);
  const nextHighest =
    campaignIdx >= 0
      ? Math.min(CAMPAIGN_ORDER.length - 1, Math.max(save.highestUnlockedIndex, campaignIdx + 1))
      : save.highestUnlockedIndex;

  return {
    ...save,
    coins: save.coins + Math.max(0, Math.floor(result.coinsEarned)),
    highestUnlockedIndex: nextHighest,
    progress: {
      ...save.progress,
      [levelId]: {
        completed: true,
        stars: Math.max(prev.stars, clampInt(result.stars, 1, 3)),
        bestTimeSec:
          prev.bestTimeSec === null ? result.clearTimeSec : Math.min(prev.bestTimeSec, result.clearTimeSec),
        bestCombo: Math.max(prev.bestCombo, result.maxCombo),
      },
    },
  };
}

export interface HitCalculationInput {
  baseDamage: number;
  comboStep: 1 | 2 | 3; // 3-hit combo step
  isHeavy: boolean;
  weapon: WeaponKind;
  isCounter: boolean;
  targetIsBoss: boolean;
}

export interface HitCalculationResult {
  damage: number;
  knockback: number;
  hitstopSec: number;
  energyGain: number;
}

export function calculateHitDamage(input: HitCalculationInput): HitCalculationResult {
  const stepMult = input.comboStep === 3 ? 1.55 : input.comboStep === 2 ? 1.2 : 1.0;
  const heavyMult = input.isHeavy ? 1.45 : 1.0;
  const weaponMult =
    input.weapon === 'pipe' ? 1.55 : input.weapon === 'bat' ? 1.4 : input.weapon === 'crate' ? 1.9 : 1.0;
  const counterMult = input.isCounter ? 1.5 : 1.0;

  let damage = Math.round(input.baseDamage * stepMult * heavyMult * weaponMult * counterMult);
  if (input.targetIsBoss) {
    damage = Math.max(10, Math.round(damage * 0.88));
  }

  const isFinisher = input.comboStep === 3 || input.isHeavy || input.isCounter || input.weapon !== 'none';
  const knockback = (isFinisher ? 4.4 : 1.8) * (input.targetIsBoss ? 0.45 : 1.0);
  const hitstopSec = isFinisher ? 0.055 : 0.025;
  const energyGain = input.isCounter ? 16 : input.comboStep === 3 ? 12 : 8;

  return { damage, knockback, hitstopSec, energyGain };
}

export function resolveObstacleCollisions(
  x: number,
  z: number,
  radius: number,
  obstacles: ReadonlyArray<ObstacleBox>,
  arenaHalfW: number,
  arenaHalfD: number
): { x: number; z: number } {
  let nx = x;
  let nz = z;

  for (const box of obstacles) {
    const closestX = Math.max(box.x - box.halfW, Math.min(nx, box.x + box.halfW));
    const closestZ = Math.max(box.z - box.halfD, Math.min(nz, box.z + box.halfD));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      } else {
        // Center is inside box: push out along smallest penetration axis
        const penX = box.halfW + radius - Math.abs(nx - box.x);
        const penZ = box.halfD + radius - Math.abs(nz - box.z);
        if (penX < penZ) {
          nx += nx >= box.x ? penX : -penX;
        } else {
          nz += nz >= box.z ? penZ : -penZ;
        }
      }
    }
  }

  nx = Math.max(-arenaHalfW + radius, Math.min(arenaHalfW - radius, nx));
  nz = Math.max(-arenaHalfD + radius, Math.min(arenaHalfD - radius, nz));
  return { x: nx, z: nz };
}

export interface EnemyDecisionInput {
  archetype: EnemyArchetype;
  dxToPlayer: number;
  dzToPlayer: number;
  distance: number;
  attackCooldown: number;
  hasAttackToken: boolean;
  bossPhase: number;
  strafeSign: number;
}

export interface EnemyDecision {
  moveX: number;
  moveZ: number;
  startMeleeTelegraph: boolean;
  startRangedTelegraph: boolean;
  startShockwaveTelegraph: boolean;
}

export function decideEnemyAction(input: EnemyDecisionInput): EnemyDecision {
  const len = Math.max(0.001, input.distance);
  const dirX = input.dxToPlayer / len;
  const dirZ = input.dzToPlayer / len;
  const perpX = -dirZ * input.strafeSign;
  const perpZ = dirX * input.strafeSign;

  // Trickster: Kiter/Ranged policy (retreats when close, fires gadget orb from mid-range)
  if (input.archetype === 'trickster') {
    if (input.distance < 4.2) {
      return {
        moveX: -dirX * 0.85 + perpX * 0.45,
        moveZ: -dirZ * 0.85 + perpZ * 0.45,
        startMeleeTelegraph: false,
        startRangedTelegraph: false,
        startShockwaveTelegraph: false,
      };
    }
    if (input.distance <= 9.2 && input.attackCooldown <= 0 && input.hasAttackToken) {
      return {
        moveX: 0,
        moveZ: 0,
        startMeleeTelegraph: false,
        startRangedTelegraph: true,
        startShockwaveTelegraph: false,
      };
    }
    if (input.distance > 8.6) {
      return {
        moveX: dirX * 0.85,
        moveZ: dirZ * 0.85,
        startMeleeTelegraph: false,
        startRangedTelegraph: false,
        startShockwaveTelegraph: false,
      };
    }
    return {
      moveX: perpX * 0.75,
      moveZ: perpZ * 0.75,
      startMeleeTelegraph: false,
      startRangedTelegraph: false,
      startShockwaveTelegraph: false,
    };
  }

  // Boss: Multi-phase policy (uses shockwave slam in phase 2 or close bursts, dashes/strikes)
  if (input.archetype === 'boss') {
    if (input.bossPhase >= 2 && input.distance < 5.0 && input.attackCooldown <= 0) {
      return {
        moveX: 0,
        moveZ: 0,
        startMeleeTelegraph: false,
        startRangedTelegraph: false,
        startShockwaveTelegraph: true,
      };
    }
    if (input.distance <= 2.7 && input.attackCooldown <= 0) {
      return {
        moveX: 0,
        moveZ: 0,
        startMeleeTelegraph: true,
        startRangedTelegraph: false,
        startShockwaveTelegraph: false,
      };
    }
    return {
      moveX: dirX,
      moveZ: dirZ,
      startMeleeTelegraph: false,
      startRangedTelegraph: false,
      startShockwaveTelegraph: false,
    };
  }

  // Bruiser: Heavy Charger / Brawler (marches steadily, telegraphs big smash)
  if (input.archetype === 'bruiser') {
    if (input.distance <= 2.35 && input.attackCooldown <= 0 && input.hasAttackToken) {
      return {
        moveX: 0,
        moveZ: 0,
        startMeleeTelegraph: true,
        startRangedTelegraph: false,
        startShockwaveTelegraph: false,
      };
    }
    return {
      moveX: dirX,
      moveZ: dirZ,
      startMeleeTelegraph: false,
      startRangedTelegraph: false,
      startShockwaveTelegraph: false,
    };
  }

  // Runner & Elite: Agile Flanker (circles at angle while closing in, dashes in when holding token)
  const meleeReach = input.archetype === 'elite' ? 2.15 : 1.9;
  if (input.distance <= meleeReach && input.attackCooldown <= 0 && input.hasAttackToken) {
    return {
      moveX: 0,
      moveZ: 0,
      startMeleeTelegraph: true,
      startRangedTelegraph: false,
      startShockwaveTelegraph: false,
    };
  }
  if (!input.hasAttackToken && input.distance < 4.4) {
    // Orbit around player waiting for an attack opening
    return {
      moveX: perpX * 0.85 - dirX * 0.15,
      moveZ: perpZ * 0.85 - dirZ * 0.15,
      startMeleeTelegraph: false,
      startRangedTelegraph: false,
      startShockwaveTelegraph: false,
    };
  }
  const flankBlend = input.archetype === 'runner' ? 0.45 : 0.3;
  return {
    moveX: dirX * (1 - flankBlend * 0.35) + perpX * flankBlend,
    moveZ: dirZ * (1 - flankBlend * 0.35) + perpZ * flankBlend,
    startMeleeTelegraph: false,
    startRangedTelegraph: false,
    startShockwaveTelegraph: false,
  };
}

export interface ChaseStepInput {
  x: number;
  steerInput: number; // -1..1
  speed: number;
  boosting: boolean;
  distance: number;
  targetDistance: number;
  dt: number;
  roadHalfWidth: number;
}

export interface ChaseStepResult {
  x: number;
  speed: number;
  distance: number;
  progress: number;
  finished: boolean;
}

export function stepChasePhysics(input: ChaseStepInput): ChaseStepResult {
  const desiredSpeed = input.boosting ? 46 : 31;
  const speed = input.speed + (desiredSpeed - input.speed) * Math.min(1, input.dt * 4.5);
  const lateralSpeed = input.boosting ? 13.5 : 11.2;
  const margin = 1.1;
  const x = Math.max(
    -input.roadHalfWidth + margin,
    Math.min(input.roadHalfWidth - margin, input.x + input.steerInput * lateralSpeed * input.dt)
  );
  const distance = input.distance + speed * input.dt;
  const progress = Math.max(0, Math.min(1, distance / Math.max(1, input.targetDistance)));
  return {
    x,
    speed,
    distance,
    progress,
    finished: distance >= input.targetDistance,
  };
}
