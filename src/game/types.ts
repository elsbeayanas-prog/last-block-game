export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'brawler' | 'chase';

export type EnemyArchetype = 'runner' | 'bruiser' | 'trickster' | 'elite' | 'boss';

export type WeaponKind = 'none' | 'bat' | 'pipe' | 'crate';

export type PickupKind = 'coin' | 'medkit' | 'energy' | 'bat' | 'pipe';

export type DistrictId =
  | 'old-quarter'
  | 'rooftop-run'
  | 'street-market'
  | 'underground-garage'
  | 'black-hq'
  | 'coastal-chase';

export type OutfitId = 'classic-teal' | 'sunset-bomber' | 'midnight-stealth' | 'champion-gold';

export type UpgradeKey = 'health' | 'damage' | 'speed' | 'special';

export interface UpgradeLevels {
  health: number;
  damage: number;
  speed: number;
  special: number;
}

export interface LevelProgress {
  completed: boolean;
  stars: number; // 0..3
  bestTimeSec: number | null;
  bestCombo: number;
}

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  touchControlsMode: 'auto' | 'always' | 'hidden';
}

export interface SaveData {
  version: number;
  coins: number;
  upgrades: UpgradeLevels;
  unlockedOutfits: OutfitId[];
  equippedOutfit: OutfitId;
  highestUnlockedIndex: number; // index into CAMPAIGN_ORDER (0..4); chase unlocked too
  progress: Record<DistrictId, LevelProgress>;
  settings: GameSettings;
}

export interface PlayerStats {
  maxHp: number;
  baseDamage: number;
  moveSpeed: number;
  specialDamage: number;
  specialCost: number;
  maxEnergy: number;
}

export interface DialogueLine {
  speaker: string;
  role: 'hero' | 'boss' | 'thug';
  text: string;
  durationSec?: number;
}

export interface WaveEnemySpec {
  archetype: Exclude<EnemyArchetype, 'boss'>;
  x: number;
  z: number;
  isMiniBoss?: boolean;
  name?: string;
}

export interface ObstacleBox {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  kind: 'crate' | 'barrel' | 'car' | 'pillar' | 'stall' | 'hvac' | 'wall';
  destructible?: boolean;
  hp?: number;
  color?: number;
}

export interface LevelConfig {
  id: DistrictId;
  index: number;
  mode: GameMode;
  name: string;
  subtitle: string;
  bossName: string;
  bossTitle: string;
  bossArchetypeTheme: 'ghost' | 'ninja' | 'beast' | 'iron-captain' | 'the-boss' | 'chase';
  arenaHalfW: number;
  arenaHalfD: number;
  skyColor: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  floorTheme: 'cobble' | 'rooftop' | 'market' | 'garage' | 'neon' | 'highway';
  rewardCoins: number;
  bossBonusCoins: number;
  targetClearTimeSec: number;
  introDialogue: DialogueLine[];
  miniBossDialogue: DialogueLine;
  bossDialogue: DialogueLine[];
  victoryQuip: string;
  waves: WaveEnemySpec[][];
  obstacles: ObstacleBox[];
  initialPickups: Array<{ kind: PickupKind; x: number; z: number }>;
  chaseDistance?: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  levelId: DistrictId;
  levelName: string;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  specialReady: boolean;
  coins: number;
  runCoins: number;
  combo: number;
  maxCombo: number;
  weapon: WeaponKind;
  weaponUses: number;
  counterWindow: boolean;
  objectiveText: string;
  waveIndex: number;
  totalWaves: number;
  bossActive: boolean;
  bossName: string;
  bossTitle: string;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  calloutText: string;
  calloutId: number;
  dialogue: DialogueLine | null;
  chaseProgress: number; // 0..1
  chaseSpeedKmh: number;
  chaseBoostReady: boolean;
  nearbyThrowable: boolean;
}

export interface ResultSummary {
  won: boolean;
  levelId: DistrictId;
  levelName: string;
  stars: number;
  coinsEarned: number;
  enemiesDefeated: number;
  maxCombo: number;
  clearTimeSec: number;
  damageTaken: number;
  bossHpPercentRemaining: number;
  quip: string;
  nextLevelId: DistrictId | null;
}
