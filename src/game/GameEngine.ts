import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  animateCharacterRig,
  buildEnemyRig,
  buildHeroRig,
  setHeroWeaponVisual,
  type CharacterRig,
} from './characters';
import { CAMPAIGN_ORDER, LEVELS } from './config';
import {
  calculateHitDamage,
  calculateStars,
  computePlayerStats,
  decideEnemyAction,
  resolveObstacleCollisions,
  stepChasePhysics,
} from './rules';
import { createContactShadowTexture, createTelegraphRingTexture } from './textures';
import type {
  DialogueLine,
  DistrictId,
  EnemyArchetype,
  GamePhase,
  HudSnapshot,
  LevelConfig,
  ObstacleBox,
  PickupKind,
  ResultSummary,
  SaveData,
  WeaponKind,
} from './types';
import { buildDistrictWorld, buildPickupMesh, type BuiltWorld } from './worldBuilder';

const MAX_PARTICLES = 140;

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

interface ActiveEnemy {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  isMiniBoss: boolean;
  rig: CharacterRig;
  telegraphRing: THREE.Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackCooldown: number;
  telegraphTimer: number;
  telegraphKind: 'none' | 'melee' | 'ranged' | 'shockwave';
  attackAnimTimer: number;
  hurtTimer: number;
  flashTimer: number;
  gaitPhase: number;
  strafeSign: number;
  bossPhase: number;
  koTimer: number;
  dead: boolean;
}

interface ActivePickup {
  id: number;
  kind: PickupKind;
  mesh: THREE.Group;
  x: number;
  z: number;
  life: number;
  bobPhase: number;
}

interface ActiveProjectile {
  fromPlayer: boolean;
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  life: number;
  spin: number;
}

interface ChaseEntity {
  kind: 'coin' | 'barrier' | 'cone' | 'sedan';
  mesh: THREE.Object3D;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  collected: boolean;
}

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFinish: (result: ResultSummary) => void;
  onPhaseChange: (phase: GamePhase) => void;
}

// Pre-allocated scratch math objects (Zero GC inside render loop)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public audio: SoundEngine;
  private save: SaveData;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private shadowTex: THREE.CanvasTexture;
  private telegraphTex: THREE.CanvasTexture;
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private world: BuiltWorld | null = null;
  private dynamicGroup: THREE.Group;
  private heroRig: CharacterRig | null = null;

  private phase: GamePhase = 'title';
  private currentLevel: LevelConfig = LEVELS['old-quarter'];

  // Loop & timing
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsedTime = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private hudSyncAccum = 0;
  private finishPendingTimer = -1;
  private pendingResult: ResultSummary | null = null;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private attackBufferTimer = 0;
  private weaponBufferTimer = 0;
  private dodgeBufferTimer = 0;
  private specialBufferTimer = 0;

  // Player simulation state
  private player = {
    x: -4.2,
    z: 1.5,
    vx: 0,
    vz: 0,
    rotY: Math.PI / 2,
    radius: 0.62,
    hp: 120,
    maxHp: 120,
    energy: 35,
    maxEnergy: 100,
    gaitPhase: 0,
    comboStep: 1 as 1 | 2 | 3,
    comboWindowTimer: 0,
    comboCount: 0,
    maxCombo: 0,
    comboDecayTimer: 0,
    attackTimer: 0,
    attackDuration: 0.28,
    attackHasHit: false,
    attackIsHeavy: false,
    attackCooldown: 0,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: 1,
    dodgeDirZ: 0,
    invulnTimer: 0,
    counterWindowTimer: 0,
    specialTimer: 0,
    specialDuration: 0.55,
    specialTriggered: false,
    hurtTimer: 0,
    flashTimer: 0,
    weapon: 'none' as WeaponKind,
    weaponUses: 0,
    damageTaken: 0,
    koTimer: 0,
  };

  // Wave, enemies, pickups, projectiles, dialogue
  private nextEntityId = 1;
  private waveIndex = 0;
  private bossSpawned = false;
  private enemiesDefeated = 0;
  private runCoins = 0;
  private runTimeSec = 0;
  private enemies: ActiveEnemy[] = [];
  private pickups: ActivePickup[] = [];
  private projectiles: ActiveProjectile[] = [];
  private shockwaves: Array<{ mesh: THREE.Mesh; life: number; maxLife: number; maxScale: number }> = [];

  private calloutText = '';
  private calloutId = 0;
  private calloutTimer = 0;
  private dialogueQueue: DialogueLine[] = [];
  private activeDialogue: DialogueLine | null = null;
  private dialogueTimer = 0;

  // Vehicle chase state
  private chase = {
    x: 0,
    speed: 30,
    distance: 0,
    targetDistance: 950,
    boostTimer: 0,
    boostCooldown: 0,
    spawnTimer: 0,
    finishBanner: null as THREE.Group | null,
    entities: [] as ChaseEntity[],
  };

  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, initialSave: SaveData, callbacks: EngineCallbacks) {
    this.container = container;
    this.save = initialSave;
    this.callbacks = callbacks;
    this.audio = new SoundEngine();
    this.audio.configure(initialSave.settings.sfxEnabled, initialSave.settings.musicEnabled);

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    // WebGL context safety handlers
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.scene = new THREE.Scene();

    // Mandatory studio environment reflections (RoomEnvironment) on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 220);
    this.camera.position.set(11, 12.5, 16.5);
    _camCurrentLook.set(0, 1.2, 0);
    this.camera.lookAt(_camCurrentLook);

    // Balanced 3-point warm/cool lighting rig (single shadow caster)
    this.hemiLight = new THREE.HemisphereLight(0x9cd3ff, 0xa6744e, 1.0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe4b5, 2.2);
    this.keyLight.position.set(18, 28, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 75;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.65);
    this.rimLight.position.set(-18, 14, -18);
    this.scene.add(this.rimLight);

    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);

    this.shadowTex = createContactShadowTexture();
    this.telegraphTex = createTelegraphRingTexture();

    // Pooled InstancedMesh cartoon particles (zero GC in render loop)
    const pGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.4,
      metalness: 0.05,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        size: 1,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Load the live Old Quarter title showcase immediately!
    this.loadTitleShowcase();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind global listeners
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('resize', this.handleResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  public updateSaveData(newSave: SaveData): void {
    const outfitChanged = newSave.equippedOutfit !== this.save.equippedOutfit;
    this.save = newSave;
    this.audio.configure(newSave.settings.sfxEnabled, newSave.settings.musicEnabled);
    if (outfitChanged && this.heroRig && this.currentLevel.mode === 'brawler') {
      this.rebuildHeroMesh();
    }
    this.pushHud(true);
  }

  private rebuildHeroMesh(): void {
    const prevX = this.player.x;
    const prevZ = this.player.z;
    const prevRot = this.player.rotY;
    if (this.heroRig) {
      this.dynamicGroup.remove(this.heroRig.root);
    }
    this.heroRig = buildHeroRig(this.save.equippedOutfit, this.shadowTex);
    this.heroRig.root.position.set(prevX, 0, prevZ);
    this.heroRig.root.rotation.y = prevRot;
    setHeroWeaponVisual(this.heroRig, this.player.weapon);
    this.dynamicGroup.add(this.heroRig.root);
  }

  private clearDynamicWorld(): void {
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.disposables.forEach((d) => d.dispose());
      this.world = null;
    }
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }
    this.heroRig = null;
    this.enemies = [];
    this.pickups = [];
    this.projectiles = [];
    this.shockwaves = [];
    this.chase.entities = [];
    this.chase.finishBanner = null;
    this.dialogueQueue = [];
    this.activeDialogue = null;
    this.dialogueTimer = 0;
    this.calloutText = '';
    this.calloutTimer = 0;
    this.finishPendingTimer = -1;
    this.pendingResult = null;
  }

  private applyLevelAtmosphere(level: LevelConfig): void {
    this.scene.background = new THREE.Color(level.skyColor);
    this.scene.fog = new THREE.Fog(level.fogColor, level.fogNear, level.fogFar);
    this.keyLight.color.setHex(level.sunColor);
    this.keyLight.intensity = level.sunIntensity;
    this.hemiLight.color.setHex(level.hemiSky);
    this.hemiLight.groundColor.setHex(level.hemiGround);
    this.hemiLight.intensity = level.hemiIntensity;
  }

  public loadTitleShowcase(): void {
    this.clearDynamicWorld();
    this.currentLevel = LEVELS['old-quarter'];
    this.applyLevelAtmosphere(this.currentLevel);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildDistrictWorld(this.currentLevel, maxAniso);
    this.scene.add(this.world.group);

    this.player.x = 2.2;
    this.player.z = 1.6;
    this.player.rotY = -0.35;
    this.player.weapon = 'none';
    this.rebuildHeroMesh();

    // Stage two distant gang thugs lounging in the background plaza for living-world flavor
    const thug1 = buildEnemyRig('runner', 'ghost', false, this.shadowTex);
    thug1.root.position.set(-5.8, 0, -4.6);
    thug1.root.rotation.y = 0.7;
    if (thug1.hpBarBg) thug1.hpBarBg.visible = false;
    if (thug1.hpBarFill) thug1.hpBarFill.visible = false;
    this.dynamicGroup.add(thug1.root);

    const thug2 = buildEnemyRig('bruiser', 'ghost', false, this.shadowTex);
    thug2.root.position.set(8.2, 0, -4.2);
    thug2.root.rotation.y = -0.9;
    if (thug2.hpBarBg) thug2.hpBarBg.visible = false;
    if (thug2.hpBarFill) thug2.hpBarFill.visible = false;
    this.dynamicGroup.add(thug2.root);

    this.setPhase('title');
    this.audio.stopMusic();
    this.camera.position.set(5.4, 3.8, 8.2);
    _camCurrentLook.set(0.2, 1.35, 1.2);
    this.camera.lookAt(_camCurrentLook);
    this.renderer.render(this.scene, this.camera);
    this.pushHud(true);
  }

  public startLevel(levelId: DistrictId): void {
    this.audio.unlock();
    this.clearDynamicWorld();
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;

    const level = LEVELS[levelId] ?? LEVELS['old-quarter'];
    this.currentLevel = level;
    this.applyLevelAtmosphere(level);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildDistrictWorld(level, maxAniso);
    this.scene.add(this.world.group);

    const stats = computePlayerStats(this.save.upgrades);
    this.player = {
      x: -5.2,
      z: 1.8,
      vx: 0,
      vz: 0,
      rotY: Math.PI / 2,
      radius: 0.62,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      energy: 40,
      maxEnergy: stats.maxEnergy,
      gaitPhase: 0,
      comboStep: 1,
      comboWindowTimer: 0,
      comboCount: 0,
      maxCombo: 0,
      comboDecayTimer: 0,
      attackTimer: 0,
      attackDuration: 0.27,
      attackHasHit: false,
      attackIsHeavy: false,
      attackCooldown: 0,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      dodgeDirX: 1,
      dodgeDirZ: 0,
      invulnTimer: 0.8, // brief spawn protection
      counterWindowTimer: 0,
      specialTimer: 0,
      specialDuration: 0.55,
      specialTriggered: false,
      hurtTimer: 0,
      flashTimer: 0,
      weapon: 'none',
      weaponUses: 0,
      damageTaken: 0,
      koTimer: 0,
    };

    this.waveIndex = 0;
    this.bossSpawned = false;
    this.enemiesDefeated = 0;
    this.runCoins = 0;
    this.runTimeSec = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;

    if (level.mode === 'brawler') {
      this.rebuildHeroMesh();
      // Spawn initial pickups (bat/pipe, medkit, energy)
      for (const p of level.initialPickups) {
        this.spawnPickup(p.kind, p.x, p.z, 999);
      }
      // Immediately populate Wave 1 so action starts within the first 2 seconds!
      this.spawnWave(0);
      this.camera.position.set(this.player.x, 12.2, this.player.z + 12.8);
      _camCurrentLook.set(this.player.x + 1.5, 1.0, this.player.z);
    } else {
      // Vehicle Chase initialization
      this.chase = {
        x: 0,
        speed: 30,
        distance: 0,
        targetDistance: level.chaseDistance ?? 950,
        boostTimer: 0,
        boostCooldown: 0,
        spawnTimer: 0.35,
        finishBanner: null,
        entities: [],
      };
      this.camera.position.set(0, 7.8, 17.5);
      _camCurrentLook.set(0, 1.3, -10);
      this.camera.lookAt(_camCurrentLook);
      this.spawnChaseOpeningLine();
    }

    this.enqueueDialogue(level.introDialogue);
    this.setPhase('playing');
    this.audio.startMusic(level.mode === 'chase');
    this.renderer.render(this.scene, this.camera);
    this.pushHud(true);
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
    if (next === 'paused') {
      this.audio.stopMusic();
      this.keys.clear();
    } else if (next === 'playing') {
      this.audio.startMusic(this.currentLevel.mode === 'chase' || this.bossSpawned);
    } else if (next === 'gameover') {
      this.audio.stopMusic();
    }
    this.callbacks.onPhaseChange(next);
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  public dismissDialogue(): void {
    if (this.dialogueQueue.length > 0) {
      this.activeDialogue = this.dialogueQueue.shift() ?? null;
      this.dialogueTimer = this.activeDialogue?.durationSec ?? 3.5;
    } else {
      this.activeDialogue = null;
      this.dialogueTimer = 0;
    }
    this.pushHud(true);
  }

  public setJoystickInput(x: number, y: number): void {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
  }

  public triggerAttack(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.currentLevel.mode === 'chase') {
      this.triggerBoost();
      return;
    }
    this.attackBufferTimer = 0.14;
  }

  public triggerWeaponAction(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.currentLevel.mode === 'chase') {
      this.triggerBoost();
      return;
    }
    this.weaponBufferTimer = 0.14;
  }

  public triggerDodge(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.currentLevel.mode === 'chase') {
      this.triggerBoost();
      return;
    }
    this.dodgeBufferTimer = 0.14;
  }

  public triggerSpecial(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.currentLevel.mode === 'chase') {
      this.triggerBoost();
      return;
    }
    this.specialBufferTimer = 0.14;
  }

  private triggerBoost(): void {
    if (this.chase.boostCooldown > 0 || this.chase.boostTimer > 0) return;
    this.chase.boostTimer = 2.0;
    this.chase.boostCooldown = 4.2;
    this.trauma = Math.min(1, this.trauma + 0.25);
    this.audio.playBoost();
    this.showCallout('TURBO BOOST!');
    this.emitBurst(this.chase.x, 0.7, 4.2, 0x38bdf8, 16);
  }

  private showCallout(text: string): void {
    this.calloutText = text;
    this.calloutId++;
    this.calloutTimer = 1.25;
  }

  private enqueueDialogue(lines: DialogueLine[]): void {
    if (lines.length === 0) return;
    this.dialogueQueue.push(...lines);
    if (!this.activeDialogue) {
      this.dismissDialogue();
    }
  }

  private spawnWave(idx: number): void {
    const wave = this.currentLevel.waves[idx];
    if (!wave) return;
    const difficultyScale = 1 + this.currentLevel.index * 0.16;
    for (const spec of wave) {
      this.spawnEnemy(spec.archetype, spec.x, spec.z, Boolean(spec.isMiniBoss), spec.name, difficultyScale);
      if (spec.isMiniBoss) {
        this.enqueueDialogue([this.currentLevel.miniBossDialogue]);
        this.showCallout(`${spec.name?.toUpperCase() ?? 'MINI-BOSS'} ARRIVES!`);
      }
    }
  }

  private spawnBoss(): void {
    this.bossSpawned = true;
    const difficultyScale = 1 + this.currentLevel.index * 0.2;
    this.spawnEnemy('boss', 9.5, 0, false, this.currentLevel.bossName, difficultyScale);
    this.audio.playBossIntro();
    this.audio.startMusic(true);
    this.trauma = Math.min(1, this.trauma + 0.5);
    this.showCallout(`${this.currentLevel.bossName} ENTERS!`);
    this.enqueueDialogue(this.currentLevel.bossDialogue);
    // Drop a helpful medkit & weapon when boss arrives
    this.spawnPickup('medkit', -8.5, -3.5, 999);
    this.spawnPickup(this.currentLevel.index % 2 === 0 ? 'bat' : 'pipe', -7.5, 4.0, 999);
  }

  private spawnEnemy(
    archetype: EnemyArchetype,
    x: number,
    z: number,
    isMiniBoss: boolean,
    customName?: string,
    diffScale = 1
  ): void {
    const rig = buildEnemyRig(archetype, this.currentLevel.bossArchetypeTheme, isMiniBoss, this.shadowTex);
    rig.root.position.set(x, 0, z);
    this.dynamicGroup.add(rig.root);

    const ringRadius = archetype === 'boss' ? 3.8 : archetype === 'bruiser' ? 2.1 : 1.5;
    const telegraphRing = new THREE.Mesh(
      new THREE.CircleGeometry(ringRadius, 24),
      new THREE.MeshBasicMaterial({
        map: this.telegraphTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    telegraphRing.rotation.x = -Math.PI / 2;
    telegraphRing.position.set(x, 0.04, z);
    this.dynamicGroup.add(telegraphRing);

    const baseStats: Record<EnemyArchetype, { hp: number; speed: number; dmg: number; r: number }> = {
      runner: { hp: 48, speed: 5.2, dmg: 11, r: 0.56 },
      bruiser: { hp: 105, speed: 3.1, dmg: 20, r: 0.76 },
      trickster: { hp: 58, speed: 4.1, dmg: 13, r: 0.55 },
      elite: { hp: 92, speed: 4.5, dmg: 17, r: 0.64 },
      boss: { hp: 360, speed: 3.8, dmg: 24, r: 0.95 },
    };

    const st = baseStats[archetype];
    const miniMult = isMiniBoss ? 1.65 : 1.0;
    const maxHp = Math.round(st.hp * miniMult * diffScale);

    this.enemies.push({
      id: this.nextEntityId++,
      archetype,
      name: customName ?? archetype.toUpperCase(),
      isMiniBoss,
      rig,
      telegraphRing,
      x,
      z,
      vx: 0,
      vz: 0,
      rotY: -Math.PI / 2,
      radius: st.r * (isMiniBoss ? 1.15 : 1),
      hp: maxHp,
      maxHp,
      speed: st.speed * (1 + this.currentLevel.index * 0.04),
      damage: Math.round(st.dmg * (isMiniBoss ? 1.2 : 1) * (1 + this.currentLevel.index * 0.08)),
      attackCooldown: 0.7 + Math.random() * 0.9,
      telegraphTimer: 0,
      telegraphKind: 'none',
      attackAnimTimer: 0,
      hurtTimer: 0,
      flashTimer: 0,
      gaitPhase: Math.random() * Math.PI * 2,
      strafeSign: Math.random() > 0.5 ? 1 : -1,
      bossPhase: 1,
      koTimer: 0,
      dead: false,
    });

    this.emitBurst(x, 1.0, z, 0x38bdf8, 10);
  }

  private spawnPickup(kind: PickupKind, x: number, z: number, life = 18): void {
    const mesh = buildPickupMesh(kind);
    mesh.position.set(x, 0, z);
    this.dynamicGroup.add(mesh);
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      mesh,
      x,
      z,
      life,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnShockwave(x: number, z: number, color: number, maxScale: number): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.85, 28),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.08, z);
    this.dynamicGroup.add(ring);
    this.shockwaves.push({ mesh: ring, life: 0.36, maxLife: 0.36, maxScale });
  }

  private emitBurst(x: number, y: number, z: number, colorHex: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 5.2;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = 2.4 + Math.random() * 4.5;
      slot.vz = Math.sin(angle) * spd;
      slot.maxLife = 0.28 + Math.random() * 0.28;
      slot.life = slot.maxLife;
      slot.size = 0.7 + Math.random() * 0.9;
      slot.color.setHex(colorHex);
    }
  }

  private getSolidObstacles(): ObstacleBox[] {
    if (!this.world) return [];
    const list: ObstacleBox[] = [];
    for (const box of this.currentLevel.obstacles) {
      if (!box.destructible) {
        list.push(box);
      } else {
        const dest = this.world.destructibles.find((d) => d.id === box.id);
        if (dest && !dest.destroyed) {
          list.push(box);
        }
      }
    }
    return list;
  }

  private findNearbyDestructible(maxDist: number) {
    if (!this.world) return null;
    let best = null;
    let bestD = maxDist;
    for (const d of this.world.destructibles) {
      if (d.destroyed) continue;
      const dist = Math.hypot(d.box.x - this.player.x, d.box.z - this.player.z);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  private destroyDestructible(dest: { id: string; mesh: THREE.Group; box: ObstacleBox; destroyed: boolean }, dropCoins = true): void {
    if (dest.destroyed) return;
    dest.destroyed = true;
    dest.mesh.visible = false;
    this.emitBurst(dest.box.x, 0.8, dest.box.z, dest.box.kind === 'crate' ? 0xd49a5d : 0x38bdf8, 16);
    this.audio.playPunch(3, true);
    this.trauma = Math.min(1, this.trauma + 0.18);
    if (dropCoins) {
      this.spawnPickup('coin', dest.box.x - 0.4, dest.box.z, 20);
      this.spawnPickup('coin', dest.box.x + 0.4, dest.box.z + 0.2, 20);
      if (Math.random() < 0.35) {
        this.spawnPickup(Math.random() < 0.5 ? 'medkit' : 'energy', dest.box.x, dest.box.z - 0.3, 22);
      }
    }
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }
    if (this.phase !== 'playing') return;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    const wasHeld = this.keys.has(code);
    this.keys.add(code);

    // Edge-triggered one-shot actions
    if (!wasHeld) {
      if (code === 'Space') this.triggerAttack();
      else if (code === 'ShiftLeft' || code === 'ShiftRight') this.triggerDodge();
      else if (code === 'KeyE') this.triggerSpecial();
      else if (code === 'KeyF') this.triggerWeaponAction();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.joyX = 0;
      this.joyY = 0;
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private getMoveInput(): { x: number; z: number } {
    let x = this.joyX;
    let z = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimeMs) / 1000);
    this.lastTimeMs = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTime += dt;

    if (this.phase === 'title') {
      this.updateTitleShowcase(dt);
    } else if (this.phase === 'playing') {
      // Hitstop freezes simulation physics briefly while trauma shake & particles remain alive
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.updateVisualFX(dt);
      } else {
        if (this.currentLevel.mode === 'brawler') {
          this.updateBrawler(dt);
        } else {
          this.updateChase(dt);
        }
        this.updateVisualFX(dt);
      }

      if (this.finishPendingTimer > 0) {
        this.finishPendingTimer -= dt;
        if (this.finishPendingTimer <= 0 && this.pendingResult) {
          const res = this.pendingResult;
          this.pendingResult = null;
          this.setPhase('gameover');
          this.callbacks.onFinish(res);
        }
      }
    } else if (this.phase === 'gameover') {
      this.updateVisualFX(dt);
      if (this.heroRig && this.currentLevel.mode === 'brawler') {
        animateCharacterRig(this.heroRig, {
          mode: this.player.hp > 0 ? 'victory' : 'ko',
          time: this.elapsedTime,
          gaitPhase: 0,
          actionProgress: 1,
          speedRatio: 0,
          flashTimer: 0,
        });
      }
    }

    this.renderer.render(this.scene, this.camera);

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.09) {
      this.hudSyncAccum = 0;
      this.pushHud(false);
    }

    this.scheduleNextFrame();
  }

  private updateTitleShowcase(dt: number): void {
    const orbit = Math.sin(this.elapsedTime * 0.35) * 1.4;
    _camTargetPos.set(5.4 + orbit, 3.85, 8.2);
    _camLookAt.set(0.2, 1.35, 1.2);
    const k = 1 - Math.exp(-3.5 * dt);
    this.camera.position.lerp(_camTargetPos, k);
    _camCurrentLook.lerp(_camLookAt, k);
    this.camera.lookAt(_camCurrentLook);

    if (this.heroRig) {
      this.heroRig.root.rotation.y = -0.3 + Math.sin(this.elapsedTime * 0.6) * 0.22;
      animateCharacterRig(this.heroRig, {
        mode: 'idle',
        time: this.elapsedTime,
        gaitPhase: 0,
        actionProgress: 0,
        speedRatio: 0,
        flashTimer: 0,
      });
    }
  }

  private updateBrawler(dt: number): void {
    this.runTimeSec += dt;
    const p = this.player;
    const stats = computePlayerStats(this.save.upgrades);

    // Timers
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.counterWindowTimer = Math.max(0, p.counterWindowTimer - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.flashTimer = Math.max(0, p.flashTimer - dt);
    p.comboWindowTimer = Math.max(0, p.comboWindowTimer - dt);
    if (p.comboWindowTimer <= 0) p.comboStep = 1;
    p.comboDecayTimer = Math.max(0, p.comboDecayTimer - dt);
    if (p.comboDecayTimer <= 0) p.comboCount = 0;

    this.attackBufferTimer = Math.max(0, this.attackBufferTimer - dt);
    this.weaponBufferTimer = Math.max(0, this.weaponBufferTimer - dt);
    this.dodgeBufferTimer = Math.max(0, this.dodgeBufferTimer - dt);
    this.specialBufferTimer = Math.max(0, this.specialBufferTimer - dt);

    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.calloutText = '';
    }
    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this.dismissDialogue();
    }

    const move = this.getMoveInput();
    const isFinishLocked = this.finishPendingTimer > 0;

    // Consume buffered player actions
    if (!isFinishLocked && p.hurtTimer <= 0 && p.specialTimer <= 0 && p.dodgeTimer <= 0) {
      // Special Ability
      if (this.specialBufferTimer > 0 && p.energy >= stats.specialCost) {
        this.specialBufferTimer = 0;
        p.energy -= stats.specialCost;
        p.specialTimer = p.specialDuration;
        p.specialTriggered = false;
        p.invulnTimer = Math.max(p.invulnTimer, 0.72);
        this.audio.playSpecial();
        this.showCallout('BLOCK BUSTER!');
        this.pushHud(true);
      }
      // Dodge Roll
      else if (this.dodgeBufferTimer > 0 && p.dodgeCooldown <= 0) {
        this.dodgeBufferTimer = 0;
        p.dodgeTimer = 0.28;
        p.dodgeCooldown = 0.65;
        p.invulnTimer = Math.max(p.invulnTimer, 0.44);
        if (Math.hypot(move.x, move.z) > 0.15) {
          const l = Math.hypot(move.x, move.z);
          p.dodgeDirX = move.x / l;
          p.dodgeDirZ = move.z / l;
        } else {
          p.dodgeDirX = Math.sin(p.rotY);
          p.dodgeDirZ = Math.cos(p.rotY);
        }
        p.rotY = Math.atan2(p.dodgeDirX, p.dodgeDirZ);
        this.audio.playDodge();
        this.emitBurst(p.x, 0.4, p.z, 0x2dd4bf, 8);
        // Check for Perfect Dodge near an enemy telegraphing an attack -> grant Counterattack bonus!
        for (const e of this.enemies) {
          if (!e.dead && e.telegraphTimer > 0 && Math.hypot(e.x - p.x, e.z - p.z) < 4.5) {
            p.counterWindowTimer = 1.6;
            this.audio.playCounter();
            this.showCallout('PERFECT DODGE · COUNTER READY!');
            break;
          }
        }
      }
      // Weapon / Crate Throw Action
      else if (this.weaponBufferTimer > 0 && p.attackCooldown <= 0) {
        this.weaponBufferTimer = 0;
        const nearCrate = this.findNearbyDestructible(2.2);
        if (nearCrate && p.weapon === 'none') {
          // Throw the crate/barrel as a spinning cartoon projectile!
          this.destroyDestructible(nearCrate, false);
          this.throwCrateProjectile(nearCrate.box.kind === 'crate' ? 0xc88d51 : 0x2563eb);
          p.attackTimer = 0.24;
          p.attackDuration = 0.24;
          p.attackHasHit = true;
          p.attackCooldown = 0.34;
          this.showCallout('CRATE TOSS!');
        } else {
          // Heavy cleave (with equipped weapon or heavy haymaker)
          this.beginMeleeAttack(true);
        }
      }
      // Standard 3-Hit Combo Attack
      else if (this.attackBufferTimer > 0 && p.attackCooldown <= 0) {
        this.attackBufferTimer = 0;
        this.beginMeleeAttack(false);
      }
    }

    // Player movement & active states
    const solidObstacles = this.getSolidObstacles();
    if (p.specialTimer > 0) {
      p.specialTimer = Math.max(0, p.specialTimer - dt);
      const prog = 1 - p.specialTimer / p.specialDuration;
      if (!p.specialTriggered && prog >= 0.55) {
        p.specialTriggered = true;
        this.executeSpecialImpact(stats.specialDamage);
      }
    } else if (p.dodgeTimer > 0) {
      p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
      const rollSpeed = stats.moveSpeed * 2.15;
      p.x += p.dodgeDirX * rollSpeed * dt;
      p.z += p.dodgeDirZ * rollSpeed * dt;
    } else if (p.attackTimer > 0) {
      p.attackTimer = Math.max(0, p.attackTimer - dt);
      const prog = 1 - p.attackTimer / p.attackDuration;
      // Slight forward lunge on strike
      if (prog < 0.45) {
        p.x += Math.sin(p.rotY) * 2.8 * dt;
        p.z += Math.cos(p.rotY) * 2.8 * dt;
      }
      if (!p.attackHasHit && prog >= 0.3) {
        p.attackHasHit = true;
        this.resolvePlayerMeleeHit(stats.baseDamage);
      }
    } else if (!isFinishLocked && p.hurtTimer <= 0) {
      const targetVx = move.x * stats.moveSpeed;
      const targetVz = move.z * stats.moveSpeed;
      const accel = 1 - Math.exp(-15 * dt);
      p.vx += (targetVx - p.vx) * accel;
      p.vz += (targetVz - p.vz) * accel;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const spd = Math.hypot(p.vx, p.vz);
      if (spd > 0.35) {
        const desiredRot = Math.atan2(p.vx, p.vz);
        let diff = desiredRot - p.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.rotY += diff * Math.min(1, dt * 16);
        p.gaitPhase += spd * dt * 2.05;
      }
    } else {
      // Knockback slide decay
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vx *= Math.exp(-9 * dt);
      p.vz *= Math.exp(-9 * dt);
    }

    const resolvedP = resolveObstacleCollisions(
      p.x,
      p.z,
      p.radius,
      solidObstacles,
      this.currentLevel.arenaHalfW,
      this.currentLevel.arenaHalfD
    );
    p.x = resolvedP.x;
    p.z = resolvedP.z;

    // Update Hero 3D visual & pose
    if (this.heroRig) {
      this.heroRig.root.position.set(p.x, 0, p.z);
      this.heroRig.root.rotation.y = p.rotY;
      const spdRatio = Math.min(1, Math.hypot(p.vx, p.vz) / Math.max(1, stats.moveSpeed));
      let mode: Parameters<typeof animateCharacterRig>[1]['mode'] = 'idle';
      let prog = 0;
      if (p.hp <= 0) {
        p.koTimer += dt;
        mode = 'ko';
        prog = Math.min(1, p.koTimer / 0.45);
      } else if (p.specialTimer > 0) {
        mode = 'special';
        prog = 1 - p.specialTimer / p.specialDuration;
      } else if (p.dodgeTimer > 0) {
        mode = 'dodge';
        prog = 1 - p.dodgeTimer / 0.28;
      } else if (p.hurtTimer > 0) {
        mode = 'hurt';
        prog = 1 - p.hurtTimer / 0.24;
      } else if (p.attackTimer > 0) {
        mode = p.attackIsHeavy || p.weapon !== 'none'
          ? 'weapon'
          : p.comboStep === 3
            ? 'attack3'
            : p.comboStep === 2
              ? 'attack2'
              : 'attack1';
        prog = 1 - p.attackTimer / p.attackDuration;
      } else if (spdRatio > 0.12) {
        mode = 'walk';
      }

      animateCharacterRig(this.heroRig, {
        mode,
        time: this.elapsedTime,
        gaitPhase: p.gaitPhase,
        actionProgress: prog,
        speedRatio: spdRatio,
        flashTimer: p.flashTimer,
      });

      // Counter / Invuln aura ring under Hero
      if (this.heroRig.auraRing) {
        const ringMat = this.heroRig.auraRing.material as THREE.MeshBasicMaterial;
        if (p.counterWindowTimer > 0) {
          ringMat.color.setHex(0xfbbf24);
          ringMat.opacity = 0.72;
          const sc = 1.0 + Math.sin(this.elapsedTime * 18) * 0.12;
          this.heroRig.auraRing.scale.setScalar(sc);
        } else if (p.energy >= stats.specialCost) {
          ringMat.color.setHex(0x38bdf8);
          ringMat.opacity = 0.34;
          this.heroRig.auraRing.scale.setScalar(1.0);
        } else {
          ringMat.opacity = 0;
        }
      }
    }

    // Update Enemies (with attack token pool of max 2 concurrent attackers)
    this.updateEnemies(dt, solidObstacles);

    // Update Pickups & Projectiles
    this.updatePickups(dt);
    this.updateProjectiles(dt, solidObstacles);

    // Check Wave & Boss Progression
    if (!isFinishLocked) {
      const aliveCount = this.enemies.filter((e) => !e.dead).length;
      if (aliveCount === 0) {
        if (this.waveIndex + 1 < this.currentLevel.waves.length) {
          this.waveIndex++;
          this.spawnWave(this.waveIndex);
          this.pushHud(true);
        } else if (!this.bossSpawned) {
          this.spawnBoss();
          this.pushHud(true);
        } else {
          // Boss defeated! Trigger Victory celebration!
          this.triggerRunFinish(true);
        }
      }
    }

    // Smooth Isometric Camera Following with Trauma Shake
    const shakeAmt = this.trauma * this.trauma * 0.65;
    const sx = (Math.random() * 2 - 1) * shakeAmt;
    const sy = (Math.random() * 2 - 1) * shakeAmt;
    const clampedTargetX = Math.max(-7.5, Math.min(7.5, p.x * 0.68));
    const clampedTargetZ = Math.max(-4.5, Math.min(5.2, p.z * 0.62));
    _camTargetPos.set(clampedTargetX + sx, 13.0 + sy, clampedTargetZ + 14.2);
    _camLookAt.set(clampedTargetX, 1.0, clampedTargetZ - 1.2);
    const camDamp = 1 - Math.exp(-6.5 * dt);
    this.camera.position.lerp(_camTargetPos, camDamp);
    _camCurrentLook.lerp(_camLookAt, camDamp);
    this.camera.lookAt(_camCurrentLook);
  }

  private beginMeleeAttack(isHeavy: boolean): void {
    const p = this.player;
    // Soft target-assist: face nearest enemy within 4.2m for crisp beat 'em up feel!
    let nearest: ActiveEnemy | null = null;
    let bestD = 4.4;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < bestD) {
        bestD = d;
        nearest = e;
      }
    }
    if (nearest) {
      p.rotY = Math.atan2(nearest.x - p.x, nearest.z - p.z);
    }

    p.attackIsHeavy = isHeavy;
    p.attackDuration = isHeavy ? 0.34 : p.comboStep === 3 ? 0.35 : 0.24;
    p.attackTimer = p.attackDuration;
    p.attackCooldown = isHeavy ? 0.36 : p.comboStep === 3 ? 0.34 : 0.19;
    p.attackHasHit = false;
    this.audio.playSwing();
  }

  private resolvePlayerMeleeHit(baseDamage: number): void {
    const p = this.player;
    const fwdX = Math.sin(p.rotY);
    const fwdZ = Math.cos(p.rotY);
    const reach = p.weapon !== 'none' ? 3.2 : p.attackIsHeavy || p.comboStep === 3 ? 2.85 : 2.55;
    const isCounter = p.counterWindowTimer > 0;
    let landed = false;

    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x;
      const dz = e.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + e.radius) continue;
      const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.001, dist);
      // 3rd combo spinning kick & heavy weapon cleave hit wide arcs
      const minDot = p.comboStep === 3 || p.attackIsHeavy ? -0.35 : 0.12;
      if (dot < minDot && dist > 1.35) continue;

      const hit = calculateHitDamage({
        baseDamage,
        comboStep: p.comboStep,
        isHeavy: p.attackIsHeavy,
        weapon: p.weapon,
        isCounter,
        targetIsBoss: e.archetype === 'boss',
      });
      this.damageEnemy(e, hit.damage, hit.knockback, dx / Math.max(0.01, dist), dz / Math.max(0.01, dist));
      p.energy = Math.min(p.maxEnergy, p.energy + hit.energyGain);
      this.hitstopTimer = Math.max(this.hitstopTimer, hit.hitstopSec);
      landed = true;
    }

    // Also allow punching destructible crates & barrels!
    if (this.world) {
      for (const dest of this.world.destructibles) {
        if (dest.destroyed) continue;
        const dx = dest.box.x - p.x;
        const dz = dest.box.z - p.z;
        if (Math.hypot(dx, dz) < reach + 0.7) {
          dest.hp -= 20;
          this.emitBurst(dest.box.x, 0.8, dest.box.z, 0xfbbf24, 6);
          if (dest.hp <= 0) {
            this.destroyDestructible(dest, true);
          }
          landed = true;
        }
      }
    }

    if (landed) {
      this.audio.playPunch(p.comboStep, p.weapon !== 'none');
      p.comboCount++;
      p.maxCombo = Math.max(p.maxCombo, p.comboCount);
      p.comboDecayTimer = 2.6;
      if (isCounter) {
        p.counterWindowTimer = 0;
        this.showCallout('COUNTER SMASH!');
        this.trauma = Math.min(1, this.trauma + 0.32);
      } else if (p.comboStep === 3) {
        this.showCallout(p.comboCount >= 5 ? `${p.comboCount}x FINISHER!` : 'WHAM!');
        this.trauma = Math.min(1, this.trauma + 0.24);
      } else if (p.comboCount >= 4 && p.comboCount % 3 === 0) {
        this.showCallout(`${p.comboCount}x COMBO!`);
      }

      if (p.weapon !== 'none') {
        p.weaponUses--;
        if (p.weaponUses <= 0) {
          p.weapon = 'none';
          if (this.heroRig) setHeroWeaponVisual(this.heroRig, 'none');
          this.showCallout('WEAPON BROKE!');
        }
      }

      // Advance 3-hit combo chain
      p.comboStep = p.comboStep === 1 ? 2 : p.comboStep === 2 ? 3 : 1;
      p.comboWindowTimer = 0.85;
      this.pushHud(true);
    } else {
      p.comboStep = p.comboStep === 1 ? 2 : 1;
      p.comboWindowTimer = 0.55;
    }
  }

  private executeSpecialImpact(specialDamage: number): void {
    const p = this.player;
    this.spawnShockwave(p.x, p.z, 0x38bdf8, 6.2);
    this.emitBurst(p.x, 0.9, p.z, 0x38bdf8, 26);
    this.emitBurst(p.x, 1.1, p.z, 0xfbbf24, 16);
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.hitstopTimer = 0.065;

    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x;
      const dz = e.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 5.8 + e.radius) {
        const len = Math.max(0.01, dist);
        this.damageEnemy(e, specialDamage, 6.5, dx / len, dz / len);
        p.comboCount++;
        p.maxCombo = Math.max(p.maxCombo, p.comboCount);
        p.comboDecayTimer = 2.8;
      }
    }
    if (this.world) {
      for (const dest of this.world.destructibles) {
        if (!dest.destroyed && Math.hypot(dest.box.x - p.x, dest.box.z - p.z) < 5.5) {
          this.destroyDestructible(dest, true);
        }
      }
    }
    this.pushHud(true);
  }

  private throwCrateProjectile(colorHex: number): void {
    const p = this.player;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.95),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72 })
    );
    const fx = Math.sin(p.rotY);
    const fz = Math.cos(p.rotY);
    mesh.position.set(p.x + fx * 1.0, 1.0, p.z + fz * 1.0);
    this.dynamicGroup.add(mesh);
    const stats = computePlayerStats(this.save.upgrades);
    this.projectiles.push({
      fromPlayer: true,
      mesh,
      x: mesh.position.x,
      y: 1.0,
      z: mesh.position.z,
      vx: fx * 15.5,
      vz: fz * 15.5,
      radius: 0.75,
      damage: Math.round(stats.baseDamage * 1.9),
      life: 1.4,
      spin: 9,
    });
  }

  private damageEnemy(e: ActiveEnemy, dmg: number, knockback: number, dirX: number, dirZ: number): void {
    e.hp = Math.max(0, e.hp - dmg);
    e.flashTimer = 0.08;
    e.hurtTimer = e.archetype === 'boss' ? 0.1 : 0.24;
    e.vx = dirX * knockback * 2.4;
    e.vz = dirZ * knockback * 2.4;

    // Interrupt non-boss telegraphs on heavy knockback
    if (e.archetype !== 'boss' && knockback >= 3.2) {
      e.telegraphTimer = 0;
      e.telegraphKind = 'none';
    }

    this.emitBurst(e.x, 1.25, e.z, 0xffd166, knockback > 3 ? 14 : 7);

    // Boss Phase 2 transition at 50% HP!
    if (e.archetype === 'boss' && e.bossPhase === 1 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.bossPhase = 2;
      e.speed *= 1.18;
      this.spawnShockwave(e.x, e.z, 0xef4444, 5.2);
      this.audio.playBossIntro();
      this.showCallout(`${e.name} ENRAGED!`);
      this.enqueueDialogue([
        {
          speaker: e.name,
          role: 'boss',
          text: 'Alright, no more warm-ups! Time for Phase Two!',
          durationSec: 3.0,
        },
      ]);
    }

    if (e.hp <= 0 && !e.dead) {
      e.dead = true;
      e.koTimer = 0;
      e.telegraphRing.visible = false;
      this.enemiesDefeated++;
      this.audio.playKO();
      this.emitBurst(e.x, 1.0, e.z, 0x2dd4bf, 18);
      // Drop gold coins + occasional powerup
      const dropCount = e.archetype === 'boss' ? 8 : e.isMiniBoss ? 5 : 2;
      for (let i = 0; i < dropCount; i++) {
        const a = (i / dropCount) * Math.PI * 2;
        this.spawnPickup('coin', e.x + Math.cos(a) * 0.9, e.z + Math.sin(a) * 0.9, 25);
      }
      if (e.isMiniBoss) {
        this.spawnPickup('medkit', e.x, e.z, 25);
        this.showCallout('MINI-BOSS KO!');
      } else if (e.archetype === 'boss') {
        this.showCallout(`${e.name} DEFEATED!`);
        this.hitstopTimer = 0.08;
        this.trauma = 0.65;
      }
    }
  }

  private damagePlayer(dmg: number, fromX: number, fromZ: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || p.hp <= 0 || this.finishPendingTimer > 0) return;

    p.hp = Math.max(0, p.hp - dmg);
    p.damageTaken += dmg;
    p.invulnTimer = 0.68;
    p.hurtTimer = 0.24;
    p.flashTimer = 0.1;
    p.comboCount = 0;
    const dx = p.x - fromX;
    const dz = p.z - fromZ;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    p.vx = (dx / len) * 6.5;
    p.vz = (dz / len) * 6.5;
    this.audio.playHurt();
    this.trauma = Math.min(1, this.trauma + 0.38);
    this.emitBurst(p.x, 1.2, p.z, 0xef4444, 14);
    this.pushHud(true);

    if (p.hp <= 0) {
      this.triggerRunFinish(false);
    }
  }

  private updateEnemies(dt: number, solidObstacles: ObstacleBox[]): void {
    const p = this.player;
    // Attack token pool: max 2 regular enemies attacking/telegraphing simultaneously (Boss always has a token)
    let activeAttackers = this.enemies.filter(
      (e) => !e.dead && e.archetype !== 'boss' && (e.telegraphTimer > 0 || e.attackAnimTimer > 0)
    ).length;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.flashTimer = Math.max(0, e.flashTimer - dt);

      // KO topple transition before removing mesh
      if (e.dead) {
        e.koTimer += dt;
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.vx *= Math.exp(-6 * dt);
        e.vz *= Math.exp(-6 * dt);
        e.rig.root.position.set(e.x, 0, e.z);
        animateCharacterRig(e.rig, {
          mode: 'ko',
          time: this.elapsedTime,
          gaitPhase: 0,
          actionProgress: Math.min(1, e.koTimer / 0.42),
          speedRatio: 0,
          flashTimer: e.flashTimer,
        });
        if (e.koTimer > 0.55) {
          this.dynamicGroup.remove(e.rig.root);
          this.dynamicGroup.remove(e.telegraphRing);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.hurtTimer = Math.max(0, e.hurtTimer - dt);
      e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);

      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const dist = Math.hypot(dx, dz);

      let poseMode: Parameters<typeof animateCharacterRig>[1]['mode'] = 'idle';
      let poseProg = 0;
      let speedRatio = 0;

      if (e.hurtTimer > 0) {
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.vx *= Math.exp(-8 * dt);
        e.vz *= Math.exp(-8 * dt);
        poseMode = 'hurt';
        poseProg = 1 - e.hurtTimer / 0.24;
      } else if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        e.rotY = Math.atan2(dx, dz);
        poseMode = 'telegraph';

        // Animate ground warning ring expanding & glowing
        const ringMat = e.telegraphRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = 0.78;
        e.telegraphRing.position.set(e.x, 0.05, e.z);
        const pulse = 0.85 + Math.sin(this.elapsedTime * 25) * 0.12;
        e.telegraphRing.scale.setScalar(pulse);

        if (e.telegraphTimer <= 0) {
          ringMat.opacity = 0;
          this.executeEnemyAttack(e, dx, dz, dist);
        }
      } else if (e.attackAnimTimer > 0) {
        poseMode = 'attack1';
        poseProg = 1 - e.attackAnimTimer / 0.3;
      } else {
        const hasToken = e.archetype === 'boss' || activeAttackers < 2;
        const decision = decideEnemyAction({
          archetype: e.archetype,
          dxToPlayer: dx,
          dzToPlayer: dz,
          distance: dist,
          attackCooldown: e.attackCooldown,
          hasAttackToken: hasToken,
          bossPhase: e.bossPhase,
          strafeSign: e.strafeSign,
        });

        if (decision.startShockwaveTelegraph) {
          e.telegraphKind = 'shockwave';
          e.telegraphTimer = 0.62;
          this.audio.playTelegraph();
        } else if (decision.startRangedTelegraph) {
          e.telegraphKind = 'ranged';
          e.telegraphTimer = 0.45;
          activeAttackers++;
          this.audio.playTelegraph();
        } else if (decision.startMeleeTelegraph) {
          e.telegraphKind = 'melee';
          e.telegraphTimer = e.archetype === 'bruiser' || e.archetype === 'boss' ? 0.52 : 0.34;
          if (e.archetype !== 'boss') activeAttackers++;
          this.audio.playTelegraph();
        } else {
          const mvLen = Math.hypot(decision.moveX, decision.moveZ);
          if (mvLen > 0.05) {
            const nx = (decision.moveX / mvLen) * e.speed;
            const nz = (decision.moveZ / mvLen) * e.speed;
            e.x += nx * dt;
            e.z += nz * dt;
            e.rotY = Math.atan2(dx, dz);
            e.gaitPhase += e.speed * dt * 2.0;
            poseMode = 'walk';
            speedRatio = 1;
          }
        }
      }

      // Soft separation between enemies so they don't stack into one mesh
      for (const other of this.enemies) {
        if (other === e || other.dead) continue;
        const ox = e.x - other.x;
        const oz = e.z - other.z;
        const od = Math.hypot(ox, oz);
        const minSep = e.radius + other.radius + 0.25;
        if (od > 0.001 && od < minSep) {
          const push = (minSep - od) * 0.5;
          e.x += (ox / od) * push;
          e.z += (oz / od) * push;
        }
      }

      const resolvedE = resolveObstacleCollisions(
        e.x,
        e.z,
        e.radius,
        solidObstacles,
        this.currentLevel.arenaHalfW,
        this.currentLevel.arenaHalfD
      );
      e.x = resolvedE.x;
      e.z = resolvedE.z;

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.rotY;

      // Update floating 3D HP bar facing camera
      if (e.rig.hpBarBg && e.rig.hpBarFill) {
        const showBar = e.hp < e.maxHp || e.isMiniBoss;
        e.rig.hpBarBg.visible = showBar;
        e.rig.hpBarFill.visible = showBar;
        if (showBar) {
          e.rig.hpBarBg.quaternion.copy(this.camera.quaternion);
          e.rig.hpBarFill.quaternion.copy(this.camera.quaternion);
          const ratio = Math.max(0.01, e.hp / e.maxHp);
          e.rig.hpBarFill.scale.x = ratio;
        }
      }

      animateCharacterRig(e.rig, {
        mode: poseMode,
        time: this.elapsedTime,
        gaitPhase: e.gaitPhase,
        actionProgress: poseProg,
        speedRatio,
        flashTimer: e.flashTimer,
      });
    }
  }

  private executeEnemyAttack(e: ActiveEnemy, dx: number, dz: number, dist: number): void {
    const kind = e.telegraphKind;
    e.telegraphKind = 'none';
    e.attackAnimTimer = 0.3;

    if (kind === 'shockwave') {
      e.attackCooldown = 2.0;
      this.spawnShockwave(e.x, e.z, 0xef4444, 5.2);
      this.audio.playSpecial();
      this.trauma = Math.min(1, this.trauma + 0.35);
      if (dist <= 4.8 + this.player.radius) {
        this.damagePlayer(Math.round(e.damage * 1.25), e.x, e.z);
      }
    } else if (kind === 'ranged') {
      e.attackCooldown = 2.1;
      const len = Math.max(0.01, dist);
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 10, 8),
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x06b6d4,
          emissiveIntensity: 1.4,
          roughness: 0.2,
        })
      );
      orb.position.set(e.x, 1.15, e.z);
      this.dynamicGroup.add(orb);
      this.projectiles.push({
        fromPlayer: false,
        mesh: orb,
        x: e.x,
        y: 1.15,
        z: e.z,
        vx: (dx / len) * 9.5,
        vz: (dz / len) * 9.5,
        radius: 0.38,
        damage: e.damage,
        life: 2.2,
        spin: 6,
      });
      this.audio.playSwing();
    } else {
      e.attackCooldown = e.archetype === 'boss' ? 1.15 : e.archetype === 'runner' ? 1.25 : 1.55;
      const hitRange = e.archetype === 'boss' ? 3.2 : e.archetype === 'bruiser' ? 2.6 : 2.25;
      if (dist <= hitRange + this.player.radius) {
        this.damagePlayer(e.damage, e.x, e.z);
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.bobPhase += dt * 3.5;
      pk.mesh.rotation.y += dt * 2.4;
      pk.mesh.position.y = Math.sin(pk.bobPhase) * 0.14;

      const dist = Math.hypot(pk.x - p.x, pk.z - p.z);
      // Magnetic coin pull when close
      if (pk.kind === 'coin' && dist < 3.4) {
        const pull = 9.5 * dt;
        pk.x += ((p.x - pk.x) / Math.max(0.1, dist)) * pull;
        pk.z += ((p.z - pk.z) / Math.max(0.1, dist)) * pull;
        pk.mesh.position.x = pk.x;
        pk.mesh.position.z = pk.z;
      }

      if (dist < 1.35) {
        if (pk.kind === 'coin') {
          this.runCoins += 10;
          this.audio.playCoin();
          this.emitBurst(pk.x, 0.8, pk.z, 0xfbbf24, 6);
        } else if (pk.kind === 'medkit') {
          const heal = Math.round(p.maxHp * 0.35);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.audio.playPickup();
          this.showCallout(`+${heal} HP!`);
          this.emitBurst(pk.x, 0.8, pk.z, 0x10b981, 10);
        } else if (pk.kind === 'energy') {
          p.energy = Math.min(p.maxEnergy, p.energy + 45);
          this.audio.playPickup();
          this.showCallout('SPECIAL CHARGED!');
          this.emitBurst(pk.x, 0.8, pk.z, 0x38bdf8, 10);
        } else if (pk.kind === 'bat' || pk.kind === 'pipe') {
          p.weapon = pk.kind;
          p.weaponUses = 10;
          if (this.heroRig) setHeroWeaponVisual(this.heroRig, pk.kind);
          this.audio.playPickup();
          this.showCallout(pk.kind === 'bat' ? 'BAT EQUIPPED!' : 'STEEL PIPE EQUIPPED!');
          this.emitBurst(pk.x, 0.8, pk.z, 0xf59e0b, 12);
        }
        this.dynamicGroup.remove(pk.mesh);
        this.pickups.splice(i, 1);
        this.pushHud(true);
      } else if (pk.life <= 0) {
        this.dynamicGroup.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number, solidObstacles: ObstacleBox[]): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, pr.y, pr.z);
      pr.mesh.rotation.y += pr.spin * dt;
      pr.mesh.rotation.x += pr.spin * 0.6 * dt;

      let remove = pr.life <= 0;

      // Obstacle check
      for (const box of solidObstacles) {
        if (
          Math.abs(pr.x - box.x) < box.halfW + pr.radius * 0.5 &&
          Math.abs(pr.z - box.z) < box.halfD + pr.radius * 0.5
        ) {
          this.emitBurst(pr.x, pr.y, pr.z, 0xfbbf24, 8);
          remove = true;
          break;
        }
      }

      if (!remove && pr.fromPlayer) {
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - pr.x, e.z - pr.z) < e.radius + pr.radius) {
            const len = Math.max(0.01, Math.hypot(pr.vx, pr.vz));
            this.damageEnemy(e, pr.damage, 5.2, pr.vx / len, pr.vz / len);
            this.audio.playPunch(3, true);
            this.hitstopTimer = 0.04;
            remove = true;
            break;
          }
        }
      } else if (!remove && !pr.fromPlayer) {
        if (Math.hypot(p.x - pr.x, p.z - pr.z) < p.radius + pr.radius) {
          this.damagePlayer(pr.damage, pr.x, pr.z);
          remove = true;
        }
      }

      if (remove) {
        this.dynamicGroup.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  // ===================== VEHICLE CHASE MODE =====================

  private spawnChaseOpeningLine(): void {
    for (let i = 0; i < 6; i++) {
      this.spawnChaseCoin(0, -18 - i * 4.5);
    }
    this.spawnChaseObstacle(-3.4, -42, 'barrier');
    this.spawnChaseObstacle(3.4, -64, 'sedan');
  }

  private spawnChaseCoin(x: number, z: number): void {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        metalness: 0.85,
        roughness: 0.2,
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
      })
    );
    coin.rotation.x = Math.PI / 2;
    coin.position.set(x, 0.75, z);
    this.dynamicGroup.add(coin);
    this.chase.entities.push({
      kind: 'coin',
      mesh: coin,
      x,
      z,
      halfW: 0.65,
      halfD: 0.65,
      collected: false,
    });
  }

  private spawnChaseObstacle(x: number, z: number, kind: 'barrier' | 'cone' | 'sedan'): void {
    const g = new THREE.Group();
    let halfW = 1.1;
    let halfD = 0.6;

    if (kind === 'barrier') {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.9, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 })
      );
      board.position.y = 0.65;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(2.54, 0.24, 0.48),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
      );
      stripe.position.y = 0.72;
      g.add(board, stripe);
      halfW = 1.25;
      halfD = 0.45;
    } else if (kind === 'cone') {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.95, 10),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 })
      );
      cone.position.y = 0.48;
      g.add(cone);
      halfW = 0.5;
      halfD = 0.5;
    } else {
      // Traffic car obstacle
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.65, 3.8),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.45 })
      );
      body.position.y = 0.55;
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 0.5, 2.0),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2, metalness: 0.3 })
      );
      top.position.y = 1.08;
      g.add(body, top);
      halfW = 1.0;
      halfD = 1.85;
    }

    g.position.set(x, 0, z);
    this.dynamicGroup.add(g);
    this.chase.entities.push({ kind, mesh: g, x, z, halfW, halfD, collected: false });
  }

  private updateChase(dt: number): void {
    this.runTimeSec += dt;
    const move = this.getMoveInput();
    const p = this.player;
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    this.chase.boostTimer = Math.max(0, this.chase.boostTimer - dt);
    this.chase.boostCooldown = Math.max(0, this.chase.boostCooldown - dt);

    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.calloutText = '';
    }
    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this.dismissDialogue();
    }

    const isFinishLocked = this.finishPendingTimer > 0;
    const step = stepChasePhysics({
      x: this.chase.x,
      steerInput: isFinishLocked ? 0 : move.x,
      speed: this.chase.speed,
      boosting: this.chase.boostTimer > 0,
      distance: this.chase.distance,
      targetDistance: this.chase.targetDistance,
      dt,
      roadHalfWidth: this.currentLevel.arenaHalfW,
    });

    this.chase.x = step.x;
    this.chase.speed = step.speed;
    this.chase.distance = step.distance;

    // Scroll road texture & roadside palm/building segments
    if (this.world) {
      this.world.floorTexture.offset.y -= step.speed * dt * 0.065;
      if (this.world.chaseRoadSegments) {
        for (const seg of this.world.chaseRoadSegments) {
          seg.position.z += step.speed * dt;
          if (seg.position.z > 32) {
            seg.position.z -= 6 * 28;
          }
        }
      }
      if (this.world.heroCar) {
        this.world.heroCar.position.x = this.chase.x;
        this.world.heroCar.rotation.z = THREE.MathUtils.damp(
          this.world.heroCar.rotation.z,
          -move.x * 0.14,
          10,
          dt
        );
        this.world.heroCar.rotation.y = Math.PI - move.x * 0.18;
      }
      if (this.world.pursuitCars) {
        for (const pc of this.world.pursuitCars) {
          const targetX = THREE.MathUtils.clamp(
            this.chase.x + (pc.baseX > 0 ? 2.4 : -2.4) + Math.sin(this.elapsedTime * 1.8 + pc.phase) * 1.1,
            -5.2,
            5.2
          );
          pc.group.position.x = THREE.MathUtils.damp(pc.group.position.x, targetX, 3.2, dt);
          const targetZ = this.chase.boostTimer > 0 ? 10.8 : 7.8 + Math.sin(this.elapsedTime * 2.2 + pc.phase) * 0.9;
          pc.group.position.z = THREE.MathUtils.damp(pc.group.position.z, targetZ, 3.0, dt);

          // Flash red/blue siren bars
          const flash = Math.floor(this.elapsedTime * 10 + pc.phase) % 2 === 0;
          (pc.lightLeft.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 2.4 : 0.2;
          (pc.lightRight.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.2 : 2.4;
        }
      }
    }

    // Spawn upcoming road coins & obstacles
    if (!isFinishLocked && step.progress < 0.94) {
      this.chase.spawnTimer -= dt;
      if (this.chase.spawnTimer <= 0) {
        this.chase.spawnTimer = this.chase.boostTimer > 0 ? 0.58 : 0.82;
        const lanes = [-3.8, 0, 3.8];
        const obsLane = lanes[Math.floor(Math.random() * lanes.length)];
        const coinLane = lanes[(lanes.indexOf(obsLane) + 1 + Math.floor(Math.random() * 2)) % 3];
        const kind = Math.random() < 0.45 ? 'barrier' : Math.random() < 0.78 ? 'sedan' : 'cone';
        this.spawnChaseObstacle(obsLane, -85, kind);
        for (let c = 0; c < 3; c++) {
          this.spawnChaseCoin(coinLane, -82 - c * 4.2);
        }
      }
    }

    // Spawn checkered Finish Line gantry near the end!
    if (!this.chase.finishBanner && step.progress >= 0.88) {
      const banner = new THREE.Group();
      const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6.5, 8), postMat);
      leftPost.position.set(-6.5, 3.25, 0);
      const rightPost = leftPost.clone();
      rightPost.position.x = 6.5;
      const arch = new THREE.Mesh(
        new THREE.BoxGeometry(13.8, 1.4, 0.6),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.5 })
      );
      arch.position.set(0, 6.0, 0);
      banner.add(leftPost, rightPost, arch);
      banner.position.set(0, 0, -90);
      this.dynamicGroup.add(banner);
      this.chase.finishBanner = banner;
      this.showCallout('FINISH LINE AHEAD!');
    }
    if (this.chase.finishBanner) {
      this.chase.finishBanner.position.z += step.speed * dt;
    }

    // Advance & collide chase entities
    for (let i = this.chase.entities.length - 1; i >= 0; i--) {
      const ent = this.chase.entities[i];
      ent.z += (ent.kind === 'sedan' ? step.speed * 0.72 : step.speed) * dt;
      ent.mesh.position.z = ent.z;
      if (ent.kind === 'coin') {
        ent.mesh.rotation.y += dt * 4.5;
      }

      // Hero car is at (chase.x, z = 2), halfW = 1.0, halfD = 2.0
      if (
        !ent.collected &&
        Math.abs(ent.x - this.chase.x) < ent.halfW + 0.95 &&
        Math.abs(ent.z - 2.0) < ent.halfD + 1.85
      ) {
        ent.collected = true;
        if (ent.kind === 'coin') {
          this.runCoins += 15;
          p.comboCount++;
          p.maxCombo = Math.max(p.maxCombo, p.comboCount);
          this.audio.playCoin();
          this.emitBurst(ent.x, 1.0, ent.z, 0xfbbf24, 8);
          this.dynamicGroup.remove(ent.mesh);
          this.chase.entities.splice(i, 1);
          this.pushHud(true);
          continue;
        } else if (p.invulnTimer <= 0 && !isFinishLocked) {
          const hitDmg = ent.kind === 'cone' ? 12 : 24;
          p.hp = Math.max(0, p.hp - hitDmg);
          p.damageTaken += hitDmg;
          p.invulnTimer = 0.85;
          p.comboCount = 0;
          this.chase.speed = Math.max(18, this.chase.speed * 0.65);
          this.trauma = Math.min(1, this.trauma + 0.55);
          this.audio.playHurt();
          this.showCallout('WATCH THE PAINT!');
          this.emitBurst(ent.x, 1.0, ent.z, 0xf97316, 18);
          this.dynamicGroup.remove(ent.mesh);
          this.chase.entities.splice(i, 1);
          this.pushHud(true);
          if (p.hp <= 0) {
            this.triggerRunFinish(false);
          }
          continue;
        }
      }

      if (ent.z > 22) {
        this.dynamicGroup.remove(ent.mesh);
        this.chase.entities.splice(i, 1);
      }
    }

    // Dynamic chase camera with subtle FOV kick during Turbo Boost
    const desiredFov = this.chase.boostTimer > 0 ? 50 : 42;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 6, dt);
    this.camera.updateProjectionMatrix();

    const shake = this.trauma * this.trauma * 0.5;
    _camTargetPos.set(this.chase.x * 0.55 + (Math.random() - 0.5) * shake, 7.8 + (Math.random() - 0.5) * shake, 17.5);
    _camLookAt.set(this.chase.x * 0.35, 1.2, -10);
    const k = 1 - Math.exp(-7 * dt);
    this.camera.position.lerp(_camTargetPos, k);
    _camCurrentLook.lerp(_camLookAt, k);
    this.camera.lookAt(_camCurrentLook);

    if (!isFinishLocked && step.finished) {
      this.showCallout('FINISH LINE CROSSED!');
      this.triggerRunFinish(true);
    }
  }

  private updateVisualFX(dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.9);

    // Update pooled cartoon particles
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const s = this.particles[i];
      if (!s.active) continue;
      anyDirty = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      s.vy -= 14 * dt;
      s.x += s.vx * dt;
      s.y = Math.max(0.08, s.y + s.vy * dt);
      s.z += s.vz * dt;
      const ratio = s.life / s.maxLife;
      const sc = s.size * ratio;
      _pos.set(s.x, s.y, s.z);
      _scale.set(sc, sc, sc);
      _mat4.compose(_pos, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, s.color);
    }
    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Update expanding shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.dynamicGroup.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      } else {
        const prog = 1 - sw.life / sw.maxLife;
        sw.mesh.scale.setScalar(0.5 + prog * sw.maxScale);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.9;
      }
    }
  }

  private triggerRunFinish(won: boolean): void {
    if (this.finishPendingTimer > 0) return;
    if (won) {
      this.audio.playVictory();
    } else {
      this.audio.playDefeat();
    }

    const level = this.currentLevel;
    const boss = this.enemies.find((e) => e.archetype === 'boss');
    const bossHpPercentRemaining = boss && !boss.dead ? Math.round((boss.hp / boss.maxHp) * 100) : won ? 0 : 100;
    const stars = won
      ? calculateStars({
          hpRemainingRatio: this.player.hp / Math.max(1, this.player.maxHp),
          clearTimeSec: Math.round(this.runTimeSec),
          targetTimeSec: level.targetClearTimeSec,
          maxCombo: this.player.maxCombo,
        })
      : 0;

    const bonusCoins = won ? level.rewardCoins + level.bossBonusCoins + stars * 25 : 0;
    const totalCoinsEarned = this.runCoins + bonusCoins;

    let nextLevelId: DistrictId | null = null;
    if (won) {
      const idx = CAMPAIGN_ORDER.indexOf(level.id);
      if (idx === 0) {
        // After District 1, suggest Rooftop Run (or player can also pick Coastal Chase anytime)
        nextLevelId = CAMPAIGN_ORDER[1];
      } else if (idx > 0 && idx + 1 < CAMPAIGN_ORDER.length) {
        nextLevelId = CAMPAIGN_ORDER[idx + 1];
      } else if (level.id === 'black-hq') {
        nextLevelId = 'coastal-chase';
      } else if (level.id === 'coastal-chase') {
        nextLevelId = 'old-quarter';
      }
    }

    this.pendingResult = {
      won,
      levelId: level.id,
      levelName: level.name,
      stars,
      coinsEarned: totalCoinsEarned,
      enemiesDefeated: this.enemiesDefeated,
      maxCombo: this.player.maxCombo,
      clearTimeSec: Math.round(this.runTimeSec),
      damageTaken: this.player.damageTaken,
      bossHpPercentRemaining,
      quip: won
        ? level.victoryQuip
        : 'Rough neighborhood! Spend your coins on upgrades and come back swinging.',
      nextLevelId,
    };
    this.finishPendingTimer = won ? 0.85 : 0.65;
  }

  private pushHud(force: boolean): void {
    if (!force && this.phase === 'title') return;
    const stats = computePlayerStats(this.save.upgrades);
    const boss = this.enemies.find((e) => e.archetype === 'boss' && !e.dead);
    const aliveThugs = this.enemies.filter((e) => !e.dead).length;

    let objectiveText = '';
    if (this.currentLevel.mode === 'chase') {
      const remainingM = Math.max(0, Math.round(this.chase.targetDistance - this.chase.distance));
      objectiveText = `${remainingM}m TO FINISH`;
    } else if (boss) {
      objectiveText = `DEFEAT ${boss.name}`;
    } else {
      objectiveText = `WAVE ${this.waveIndex + 1} / ${this.currentLevel.waves.length} · ${aliveThugs} REMAINING`;
    }

    const nearbyThrowable =
      this.currentLevel.mode === 'brawler' &&
      this.player.weapon === 'none' &&
      this.findNearbyDestructible(2.2) !== null;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.currentLevel.mode,
      levelId: this.currentLevel.id,
      levelName: this.currentLevel.name,
      hp: Math.round(this.player.hp),
      maxHp: Math.round(this.player.maxHp),
      energy: Math.round(this.player.energy),
      maxEnergy: stats.maxEnergy,
      specialReady: this.player.energy >= stats.specialCost,
      coins: this.save.coins + this.runCoins,
      runCoins: this.runCoins,
      combo: this.player.comboCount,
      maxCombo: this.player.maxCombo,
      weapon: this.player.weapon,
      weaponUses: this.player.weaponUses,
      counterWindow: this.player.counterWindowTimer > 0,
      objectiveText,
      waveIndex: this.waveIndex + 1,
      totalWaves: Math.max(1, this.currentLevel.waves.length),
      bossActive: Boolean(boss),
      bossName: boss ? boss.name : this.currentLevel.bossName,
      bossTitle: this.currentLevel.bossTitle,
      bossHp: boss ? Math.round(boss.hp) : 0,
      bossMaxHp: boss ? Math.round(boss.maxHp) : 100,
      bossPhase: boss ? boss.bossPhase : 1,
      calloutText: this.calloutText,
      calloutId: this.calloutId,
      dialogue: this.activeDialogue,
      chaseProgress: this.chase.distance / Math.max(1, this.chase.targetDistance),
      chaseSpeedKmh: Math.round(this.chase.speed * 3.6),
      chaseBoostReady: this.chase.boostCooldown <= 0 && this.chase.boostTimer <= 0,
      nearbyThrowable,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.clearDynamicWorld();
    this.shadowTex.dispose();
    this.telegraphTex.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
