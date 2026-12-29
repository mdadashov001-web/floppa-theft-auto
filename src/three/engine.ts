import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  computeEnemySteering,
  resolveEntityCollisions,
  stepVehicleKinematics,
} from '../game/physics';
import {
  applyChoiceEffects,
  applyIncomingDamage,
  calculateAttackDamage,
  clampWanted,
  clearSaveFromStorage,
  createInitialSave,
  getActiveMission,
  loadSaveFromStorage,
  persistSaveToStorage,
} from '../game/state';
import { DIALOGUE_NODES, MISSIONS, NPC_MAP, NPCS } from '../game/storyData';
import type {
  ActiveDialogueView,
  DialogueChoice,
  EndOutcome,
  EnemyArchetype,
  EnemyWaveSpec,
  GamePhase,
  HudSnapshot,
  MinimapBlip,
  NpcDef,
  SaveData,
  TimeOfDay,
  WeatherMode,
} from '../game/types';
import {
  COLLECTIBLES,
  getDistrictAt,
  getGroundHeightAt,
  PLAYER_SPAWN,
  VEHICLE_SPAWNS,
  WORLD_COLLIDERS,
  WORLD_HALF,
} from '../game/worldLayout';
import { FloppaAudio } from './audio';
import {
  buildCityEnvironment,
  buildCollectibleModel,
  buildFloppaModel,
  buildVehicleModel,
  type CharacterRig,
  type CityBuildResult,
  type CollectibleRig,
  type VehicleRig,
} from './models';
import { createProceduralTextures, type ProceduralTextures } from './textures';

interface VehicleEntity {
  id: string;
  name: string;
  kind: 'coupe' | 'sedan' | 'van' | 'police';
  x: number;
  z: number;
  rotY: number;
  speed: number;
  maxSpeed: number;
  accel: number;
  rig: VehicleRig;
}

interface NpcEntity {
  def: NpcDef;
  rig: CharacterRig;
  baseY: number;
  talkRing: THREE.Mesh;
}

interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  hp: number;
  maxHp: number;
  radius: number;
  seed: number;
  state: 'chase' | 'windup' | 'recover' | 'ko';
  stateTimer: number;
  hitFlash: number;
  koTimer: number;
  rig: CharacterRig;
  telegraphRing: THREE.Mesh;
  hasToken: boolean;
}

interface ProjectileEntity {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  fromEnemy: boolean;
  mesh: THREE.Mesh;
}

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

const MAX_PARTICLES = 180;
const RAIN_COUNT = 650;
const MAX_ATTACK_TOKENS = 3;

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _colorTmp = new THREE.Color();

function detectSoftwareGl(): boolean {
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

export class FloppaGameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private textures: ProceduralTextures;
  private audio = new FloppaAudio();
  private city: CityBuildResult;
  private isSoftwareGl: boolean;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  // Entities
  private playerRig: CharacterRig;
  private vehicles: VehicleEntity[] = [];
  private npcs: NpcEntity[] = [];
  private collectibles: CollectibleRig[] = [];
  private enemies: EnemyEntity[] = [];
  private enemyIdCounter = 1;
  private projectiles: ProjectileEntity[] = [];

  // Particle InstancedMesh pool
  private particlePool: ParticleSlot[] = [];
  private particleMesh: THREE.InstancedMesh;

  // Rain streaks
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;

  // Quest Beacon
  private questBeacon: THREE.Group;

  // Loop & State
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudTimer = 0;

  private phase: GamePhase = 'title';
  private outcome: EndOutcome = 'none';

  private save: SaveData;
  private player = {
    x: PLAYER_SPAWN.x,
    y: 0,
    z: PLAYER_SPAWN.z,
    vy: 0,
    rotY: PLAYER_SPAWN.rotY,
    grounded: true,
    coyoteTimer: 0,
    jumpBuffer: 0,
    walkCycle: 0,
    stepTimer: 0,
    squashY: 1,
    health: 100,
    maxHealth: 100,
    armor: 40,
    maxArmor: 100,
    stamina: 100,
    hitFlash: 0,
    strikeCooldown: 0,
    strikeAnim: 0,
    comboStep: 0,
    radius: 0.58,
  };
  private wanted = 0;
  private wantedCooldown = 0;
  private activeVehicle: VehicleEntity | null = null;
  private cameraYaw = Math.PI;
  private cameraPitch = 0.28;
  private cameraShake = 0;
  private hitstop = 0;
  private camPos = new THREE.Vector3(0, 6, -16);
  private camLook = new THREE.Vector3(0, 1.5, -8);

  // Dialogue
  private activeDialogueNodeId: string | null = null;
  private activeDialogueNpcId: string | null = null;
  private toastText: string | null = null;
  private toastTimer = 0;
  private pendingAmbushMissionId: string | null = null;
  private lastPoliceSpawnTimer = 0;
  private mobileControlsEnabled = false;

  // Input
  private keys = new Set<string>();
  private pointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchMove = { x: 0, y: 0 };
  private touchSprint = false;
  private touchBrake = false;
  private raycaster = new THREE.Raycaster();

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareGl();

    const loaded = loadSaveFromStorage();
    this.save = loaded ?? createInitialSave();

    // Detect touch / small viewport default
    this.mobileControlsEnabled =
      window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 860;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene + Fog + RoomEnvironment PMREM
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x10192b, 0.0095);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x10192b);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.2, 260);

    // Lighting rig (warm amber key + deep twilight cool hemi fill + rim)
    this.hemiLight = new THREE.HemisphereLight(0x5273a6, 0x1a1514, 0.48);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffb866, 1.45);
    this.sunLight.position.set(34, 42, -18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    this.sunLight.shadow.camera.left = -46;
    this.sunLight.shadow.camera.right = 46;
    this.sunLight.shadow.camera.top = 46;
    this.sunLight.shadow.camera.bottom = -46;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight, this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x5a96f2, 0.72);
    this.rimLight.position.set(-40, 26, -34);
    this.scene.add(this.rimLight);

    // Procedural Textures + City
    this.textures = createProceduralTextures(this.renderer);
    this.city = buildCityEnvironment(this.textures, this.isSoftwareGl);
    this.scene.add(this.city.group);

    // Player (Big Floppa protagonist!)
    this.playerRig = buildFloppaModel(
      {
        furColor: 0xd49b5d,
        jacketColor: 0x202733,
        accentColor: 0xf2a93b,
        earStyle: 'tufted',
        accessory: 'shades',
        scale: 1.05,
        isProtagonist: true,
      },
      this.textures
    );
    this.playerRig.root.position.set(this.player.x, 0, this.player.z);
    this.scene.add(this.playerRig.root);

    // Vehicles
    for (const vDef of VEHICLE_SPAWNS) {
      const rig = buildVehicleModel(vDef.kind, vDef.color, this.textures);
      rig.root.position.set(vDef.x, 0, vDef.z);
      rig.root.rotation.y = vDef.rotY;
      this.scene.add(rig.root);
      this.vehicles.push({
        id: vDef.id,
        name: vDef.name,
        kind: vDef.kind,
        x: vDef.x,
        z: vDef.z,
        rotY: vDef.rotY,
        speed: 0,
        maxSpeed: vDef.maxSpeed,
        accel: vDef.accel,
        rig,
      });
    }

    // 18 Distinct NPCs
    const ringGeo = new THREE.RingGeometry(0.95, 1.15, 24);
    for (const nDef of NPCS) {
      const rig = buildFloppaModel(
        {
          furColor: nDef.furColor,
          jacketColor: nDef.jacketColor,
          accentColor: nDef.accentColor,
          earStyle: nDef.earStyle,
          accessory: nDef.accessory,
          scale: nDef.id === 'bruno' || nDef.id === 'bingus_don' ? 1.14 : 1.0,
        },
        this.textures
      );
      const gy = getGroundHeightAt(nDef.x, nDef.z);
      rig.root.position.set(nDef.x, gy, nDef.z);
      rig.root.rotation.y = nDef.rotY;
      this.scene.add(rig.root);

      const talkRing = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: nDef.accentColor,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      talkRing.rotation.x = -Math.PI / 2;
      talkRing.position.set(nDef.x, gy + 0.05, nDef.z);
      this.scene.add(talkRing);

      this.npcs.push({ def: nDef, rig, baseY: gy, talkRing });
    }

    // Collectibles
    for (const cDef of COLLECTIBLES) {
      const rig = buildCollectibleModel(cDef);
      rig.group.visible = !this.save.collectedIds.includes(cDef.id);
      this.scene.add(rig.group);
      this.collectibles.push(rig);
    }

    // Quest Beacon Beam (tall translucent golden shaft over current mission NPC)
    this.questBeacon = new THREE.Group();
    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.3, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffc857,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    beamMesh.position.y = 9;
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffd27d,
        emissive: 0xffb338,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      })
    );
    diamond.position.y = 3.2;
    const groundRing = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 1.65, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffc857,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.06;
    this.questBeacon.add(beamMesh, diamond, groundRing);
    this.scene.add(this.questBeacon);

    // Pooled Projectiles
    const projGeo = new THREE.SphereGeometry(0.22, 8, 8);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(
        projGeo,
        new THREE.MeshBasicMaterial({ color: 0xff5fa2 })
      );
      m.visible = false;
      this.scene.add(m);
      this.projectiles.push({
        active: false,
        x: 0,
        y: 1.2,
        z: 0,
        vx: 0,
        vz: 0,
        life: 0,
        fromEnemy: true,
        mesh: m,
      });
    }

    // Pooled InstancedMesh Particles (zero GC)
    const pGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particlePool.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color(1, 1, 1),
      });
      _mat4.makeTranslation(0, -100, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _colorTmp.setHex(0xffc857));
    }
    this.scene.add(this.particleMesh);

    // Rain Streak Lines
    this.rainPositions = new Float32Array(RAIN_COUNT * 6);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 90;
      this.rainPositions[i * 6 + 0] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.15;
      this.rainPositions[i * 6 + 4] = ry - 0.9;
      this.rainPositions[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xaad4ff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // Post-Processing Composer (GPU only for software WebGL stability!)
    if (!this.isSoftwareGl) {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.45, 0.9);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyAtmosphere(this.save.timeOfDay, this.save.weather);
    this.bindEvents();
    this.updateBodyState();
    this.emitSnapshot();

    // Check ?autostart=1
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      this.startGame(false);
    }

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.resolution.set(w, h);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.pointerDragging = false;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchSprint = false;
    this.touchBrake = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame(false);
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.activeDialogueNodeId) {
        this.closeDialogue();
      } else if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.activeDialogueNodeId) {
      if (code === 'Space' || code === 'Enter' || code === 'KeyE') {
        this.advanceDialogue();
      }
      return;
    }

    if (!this.keys.has(code)) {
      if (code === 'KeyE') this.handleInteract();
      if (code === 'KeyF') this.triggerStrike();
      if (code === 'KeyH' && this.activeVehicle) this.audio.playHorn();
      if (code === 'Space' && !this.activeVehicle) {
        this.player.jumpBuffer = 0.14;
      }
      if (code === 'KeyT') this.cycleTimeOfDay();
      if (code === 'KeyQ') this.cycleWeather();
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'Space' && !this.activeVehicle && this.player.vy > 2.5) {
      this.player.vy *= 0.45;
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.activeDialogueNodeId) return;
    if (e.button === 0 && !this.activeVehicle) {
      this.triggerStrike();
    }
    this.pointerDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.pointerDragging || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.cameraYaw -= dx * 0.0055;
    this.cameraPitch = Math.max(0.14, Math.min(0.68, this.cameraPitch + dy * 0.004));
  };

  private handlePointerUp = (): void => {
    this.pointerDragging = false;
  };

  // === Public API for React UI ===

  public startGame(loadExisting: boolean): void {
    this.audio.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.keys.clear();
    this.activeDialogueNodeId = null;
    this.activeDialogueNpcId = null;
    this.activeVehicle = null;
    this.clearEnemies();

    if (loadExisting) {
      const s = loadSaveFromStorage();
      if (s) {
        this.save = s;
        this.player.x = s.playerX;
        this.player.z = s.playerZ;
      }
    } else {
      this.save = createInitialSave();
      clearSaveFromStorage();
      this.player.x = PLAYER_SPAWN.x;
      this.player.z = PLAYER_SPAWN.z;
    }

    this.player.y = getGroundHeightAt(this.player.x, this.player.z);
    this.player.vy = 0;
    this.player.rotY = PLAYER_SPAWN.rotY;
    this.player.health = this.player.maxHealth;
    this.player.armor = 40;
    this.player.stamina = 100;
    this.wanted = 0;
    this.outcome = 'none';
    this.cameraYaw = 0;
    this.cameraPitch = 0.14;
    this.playerRig.root.position.set(this.player.x, this.player.y, this.player.z);
    this.playerRig.root.rotation.y = this.player.rotY;
    this.camPos.set(this.player.x - Math.sin(this.cameraYaw) * 8.6, this.player.y + 3.4, this.player.z - Math.cos(this.cameraYaw) * 8.6);
    this.camLook.set(this.player.x, this.player.y + 1.6, this.player.z + 3.5);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Reset collectibles visibility
    for (const c of this.collectibles) {
      c.group.visible = !this.save.collectedIds.includes(c.id);
    }

    // Reset vehicles
    this.vehicles.forEach((v, i) => {
      const def = VEHICLE_SPAWNS[i];
      v.x = def.x;
      v.z = def.z;
      v.rotY = def.rotY;
      v.speed = 0;
      v.rig.root.position.set(v.x, 0, v.z);
      v.rig.root.rotation.y = v.rotY;
    });

    this.playerRig.root.visible = true;
    this.applyAtmosphere(this.save.timeOfDay, this.save.weather);
    this.setPhase('playing');
    this.showToast(
      loadExisting ? 'Welcome back to Caracal City' : 'Meet Uncle Sogga ahead in Caracal Plaza'
    );
  }

  public jumpToMission(missionIndex: number): void {
    const m = getActiveMission(missionIndex);
    if (!m) return;
    this.audio.unlock();
    this.activeDialogueNodeId = null;
    this.activeVehicle = null;
    this.clearEnemies();
    this.save.missionIndex = missionIndex;
    this.player.x = m.targetPos.x + 2.6;
    this.player.z = m.targetPos.z + 2.6;
    const colEnt = { x: this.player.x, z: this.player.z, radius: this.player.radius };
    resolveEntityCollisions(colEnt, WORLD_COLLIDERS, WORLD_HALF);
    this.player.x = colEnt.x;
    this.player.z = colEnt.z;
    this.player.y = getGroundHeightAt(this.player.x, this.player.z);
    this.playerRig.root.position.set(this.player.x, this.player.y, this.player.z);
    this.playerRig.root.visible = true;
    this.player.health = this.player.maxHealth;
    this.camPos.set(this.player.x - Math.sin(this.cameraYaw) * 8.6, this.player.y + 3.4, this.player.z - Math.cos(this.cameraYaw) * 8.6);
    this.camLook.set(this.player.x, this.player.y + 1.6, this.player.z + 3.5);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.setPhase('playing');
    this.showToast(`Chapter Jump: ${m.title}`);
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    this.keys.clear();
    if (next !== 'playing') {
      this.audio.updateEngine(false, 0);
    }
    this.updateBodyState();
    this.emitSnapshot();
  }

  public returnToTitle(): void {
    this.activeDialogueNodeId = null;
    this.activeVehicle = null;
    this.playerRig.root.visible = true;
    this.outcome = 'none';
    this.setPhase('title');
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitSnapshot();
  }

  public setMobileControlsEnabled(v: boolean): void {
    this.mobileControlsEnabled = v;
    this.emitSnapshot();
  }

  public saveGameNow(): void {
    this.save.playerX = this.player.x;
    this.save.playerZ = this.player.z;
    this.save.bestCash = Math.max(this.save.bestCash, this.save.cash);
    persistSaveToStorage(this.save);
    this.showToast('Game saved to Caracal Cloud (local)');
  }

  public cycleTimeOfDay(): void {
    const order: TimeOfDay[] = ['twilight', 'night', 'golden'];
    const idx = (order.indexOf(this.save.timeOfDay) + 1) % order.length;
    this.save.timeOfDay = order[idx];
    this.applyAtmosphere(this.save.timeOfDay, this.save.weather);
    this.showToast(`Time: ${this.save.timeOfDay.toUpperCase()}`);
    this.emitSnapshot();
  }

  public cycleWeather(): void {
    const order: WeatherMode[] = ['rain', 'mist', 'clear'];
    const idx = (order.indexOf(this.save.weather) + 1) % order.length;
    this.save.weather = order[idx];
    this.applyAtmosphere(this.save.timeOfDay, this.save.weather);
    this.showToast(`Weather: ${this.save.weather.toUpperCase()}`);
    this.emitSnapshot();
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMove.x = Math.max(-1, Math.min(1, x));
    this.touchMove.y = Math.max(-1, Math.min(1, y));
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  public setTouchBrake(active: boolean): void {
    this.touchBrake = active;
  }

  public touchInteract(): void {
    this.audio.unlock();
    if (this.activeDialogueNodeId) this.advanceDialogue();
    else this.handleInteract();
  }

  public touchJump(): void {
    this.audio.unlock();
    if (this.activeVehicle) this.audio.playHorn();
    else this.player.jumpBuffer = 0.14;
  }

  public touchStrike(): void {
    this.audio.unlock();
    if (!this.activeVehicle) this.triggerStrike();
    else this.audio.playHorn();
  }

  public advanceDialogue(): void {
    if (!this.activeDialogueNodeId) return;
    const node = DIALOGUE_NODES[this.activeDialogueNodeId];
    if (!node) {
      this.closeDialogue();
      return;
    }
    if (node.choices && node.choices.length > 0) return; // wait for player choice
    if (node.nextNodeId && DIALOGUE_NODES[node.nextNodeId]) {
      this.activeDialogueNodeId = node.nextNodeId;
      this.save.dialoguesRead += 1;
      const nextSpeaker = NPC_MAP.get(DIALOGUE_NODES[node.nextNodeId].speakerId);
      this.audio.playDialogueBlip(nextSpeaker?.voicePitch ?? 220);
      this.emitSnapshot();
    } else {
      this.closeDialogue();
    }
  }

  public selectDialogueChoice(choice: DialogueChoice): void {
    const res = applyChoiceEffects(
      {
        cash: this.save.cash,
        respect: this.save.respect,
        karma: this.save.karma,
        wanted: this.wanted,
        health: this.player.health,
        maxHealth: this.player.maxHealth,
        items: this.save.items,
        decisionsMade: this.save.decisionsMade,
      },
      choice
    );
    this.save.cash = res.cash;
    this.save.respect = res.respect;
    this.save.karma = res.karma;
    this.wanted = res.wanted;
    this.player.health = res.health;
    this.save.items = res.items;
    this.save.decisionsMade = res.decisionsMade;
    this.save.bestCash = Math.max(this.save.bestCash, this.save.cash);

    if (choice.triggerHostiles) {
      this.spawnWave(choice.triggerHostiles);
      if (choice.triggerHostiles.wantedIncrease) {
        this.wanted = clampWanted(this.wanted + choice.triggerHostiles.wantedIncrease);
      }
    }

    if (choice.completeMissionId) {
      this.completeMission(choice.completeMissionId);
    }

    if (choice.nextNodeId && DIALOGUE_NODES[choice.nextNodeId]) {
      this.activeDialogueNodeId = choice.nextNodeId;
      this.save.dialoguesRead += 1;
      const sp = NPC_MAP.get(DIALOGUE_NODES[choice.nextNodeId].speakerId);
      this.audio.playDialogueBlip(sp?.voicePitch ?? 220);
    } else {
      this.closeDialogue();
    }
    this.emitSnapshot();
  }

  public closeDialogue(): void {
    this.activeDialogueNodeId = null;
    this.activeDialogueNpcId = null;
    this.emitSnapshot();
  }

  // === Atmosphere ===

  private applyAtmosphere(time: TimeOfDay, weather: WeatherMode): void {
    const palettes: Record<TimeOfDay, { sky: number; sun: number; sunI: number; hemiSky: number; hemiGnd: number; fogD: number; lampI: number; exp: number }> = {
      twilight: { sky: 0x0f182a, sun: 0xffb866, sunI: 1.4, hemiSky: 0x5273a6, hemiGnd: 0x1a1514, fogD: 0.0098, lampI: 36, exp: 1.12 },
      night: { sky: 0x070c17, sun: 0x7ea8e8, sunI: 0.72, hemiSky: 0x334d75, hemiGnd: 0x0f1116, fogD: 0.012, lampI: 48, exp: 1.16 },
      golden: { sky: 0xcf8c59, sun: 0xffd699, sunI: 2.35, hemiSky: 0x8db2de, hemiGnd: 0x453220, fogD: 0.0065, lampI: 6, exp: 1.04 },
    };
    const p = palettes[time];
    const densityBoost = weather === 'mist' ? 0.008 : weather === 'rain' ? 0.002 : -0.0015;
    this.scene.background = new THREE.Color(p.sky);
    this.fog.color.setHex(p.sky);
    this.fog.density = Math.max(0.004, p.fogD + densityBoost);
    this.sunLight.color.setHex(p.sun);
    this.sunLight.intensity = p.sunI;
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGnd);
    this.renderer.toneMappingExposure = p.exp;

    for (const pl of this.city.lampLights) pl.intensity = p.lampI;
    for (const bm of this.city.lampBulbs) bm.emissiveIntensity = time === 'golden' ? 0.6 : 2.3;

    this.rainLines.visible = weather === 'rain';
    this.audio.setWeatherRain(weather === 'rain');
  }

  // === Gameplay Actions ===

  private getNearestInteractable(): { type: 'vehicle'; entity: VehicleEntity; dist: number } | { type: 'npc'; entity: NpcEntity; dist: number } | null {
    let bestNpc: NpcEntity | null = null;
    let bestNpcDist = 3.8;
    for (const n of this.npcs) {
      const d = Math.hypot(n.def.x - this.player.x, n.def.z - this.player.z);
      if (d < bestNpcDist) {
        bestNpcDist = d;
        bestNpc = n;
      }
    }

    let bestVeh: VehicleEntity | null = null;
    let bestVehDist = 4.2;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.player.x, v.z - this.player.z);
      if (d < bestVehDist) {
        bestVehDist = d;
        bestVeh = v;
      }
    }

    if (bestNpc && (!bestVeh || bestNpcDist <= bestVehDist)) {
      return { type: 'npc', entity: bestNpc, dist: bestNpcDist };
    }
    if (bestVeh) return { type: 'vehicle', entity: bestVeh, dist: bestVehDist };
    return null;
  }

  private handleInteract(): void {
    if (this.activeVehicle) {
      // Exit vehicle to left side
      const exitX = this.activeVehicle.x - Math.cos(this.activeVehicle.rotY) * 2.2;
      const exitZ = this.activeVehicle.z + Math.sin(this.activeVehicle.rotY) * 2.2;
      const ent = { x: exitX, z: exitZ, radius: this.player.radius };
      resolveEntityCollisions(ent, WORLD_COLLIDERS, WORLD_HALF);
      this.player.x = ent.x;
      this.player.z = ent.z;
      this.activeVehicle.speed *= 0.25;
      this.activeVehicle = null;
      this.playerRig.root.visible = true;
      this.audio.updateEngine(false, 0);
      this.showToast('On foot');
      this.emitSnapshot();
      return;
    }

    const nearest = this.getNearestInteractable();
    if (!nearest) return;

    if (nearest.type === 'vehicle') {
      this.activeVehicle = nearest.entity;
      this.playerRig.root.visible = false;
      this.audio.playHorn();
      this.showToast(`Driving ${nearest.entity.name}`);
      this.emitSnapshot();
      return;
    }

    // Talk to NPC
    const npc = nearest.entity.def;
    const activeMission = getActiveMission(this.save.missionIndex);
    this.activeDialogueNpcId = npc.id;
    this.audio.playDialogueBlip(npc.voicePitch);

    if (activeMission && activeMission.targetNpcId === npc.id) {
      if (activeMission.objectiveType === 'defeat' && this.getLivingEnemiesCount() > 0) {
        this.showToast(`Defeat ${this.getLivingEnemiesCount()} remaining hostiles first!`);
        this.activeDialogueNpcId = null;
        return;
      }
      this.activeDialogueNodeId = activeMission.dialogueStartNodeId;
      this.save.dialoguesRead += 1;
    } else {
      // Dynamic ambient chatter node
      const line = npc.idleLines[Math.floor(Math.random() * npc.idleLines.length)];
      DIALOGUE_NODES[`ambient_${npc.id}`] = {
        id: `ambient_${npc.id}`,
        speakerId: npc.id,
        mood: 'neutral',
        text: line,
        choices: [{ label: 'Later.', nextNodeId: null }],
      };
      this.activeDialogueNodeId = `ambient_${npc.id}`;
      this.save.dialoguesRead += 1;
    }
    this.emitSnapshot();
  }

  private triggerStrike(): void {
    if (this.player.strikeCooldown > 0) return;
    const isHeavy = this.player.comboStep === 2;
    this.player.comboStep = (this.player.comboStep + 1) % 3;
    this.player.strikeCooldown = isHeavy ? 0.44 : 0.24;
    this.player.strikeAnim = 0.22;
    this.audio.playStrike(isHeavy);

    const calc = calculateAttackDamage(28, isHeavy, this.save.karma);
    const fx = Math.sin(this.player.rotY);
    const fz = Math.cos(this.player.rotY);
    const hitX = this.player.x + fx * 1.4;
    const hitZ = this.player.z + fz * 1.4;
    let landed = false;

    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const d = Math.hypot(e.x - hitX, e.z - hitZ);
      if (d <= 2.45) {
        e.hp -= calc.damage;
        e.hitFlash = 0.08;
        const kx = (e.x - this.player.x) / Math.max(0.2, Math.hypot(e.x - this.player.x, e.z - this.player.z));
        const kz = (e.z - this.player.z) / Math.max(0.2, Math.hypot(e.x - this.player.x, e.z - this.player.z));
        e.vx += kx * (isHeavy ? 11 : 6.5);
        e.vz += kz * (isHeavy ? 11 : 6.5);
        this.spawnBurst(e.x, 1.2, e.z, isHeavy ? 0xffd27d : 0xff70b8, isHeavy ? 18 : 10);
        landed = true;

        if (e.hp <= 0) {
          e.state = 'ko';
          e.koTimer = 0.45;
          this.save.enemiesDefeated += 1;
          this.save.cash += 75;
          this.save.respect += 20;
          this.save.bestCash = Math.max(this.save.bestCash, this.save.cash);
          this.audio.playPickup();
        }
      }
    }

    if (landed) {
      this.hitstop = Math.max(this.hitstop, calc.hitstop);
      this.cameraShake = Math.min(1, this.cameraShake + calc.shake);
    } else {
      this.spawnBurst(hitX, 1.1, hitZ, 0xf4ede1, 4);
    }
  }

  private completeMission(missionId: string): void {
    const active = getActiveMission(this.save.missionIndex);
    if (!active || active.id !== missionId) return;
    if (!this.save.completedMissionIds.includes(missionId)) {
      this.save.completedMissionIds.push(missionId);
      this.save.cash += active.rewardCash;
      this.save.respect += active.rewardRespect;
      this.save.bestCash = Math.max(this.save.bestCash, this.save.cash);
      this.audio.playMissionComplete();
      this.spawnBurst(this.player.x, 1.6, this.player.z, 0xffd27d, 22);
    }

    if (active.nextMissionId) {
      this.save.missionIndex += 1;
      const next = getActiveMission(this.save.missionIndex);
      if (next) {
        this.showToast(`Mission Clear! +$${active.rewardCash} · Next: ${next.title}`);
      }
    } else {
      // Story Finale Victory!
      this.save.missionIndex = MISSIONS.length;
      this.outcome = 'victory';
      this.saveGameNow();
      this.setPhase('gameover');
      return;
    }
    this.saveGameNow();
  }

  private spawnWave(spec: EnemyWaveSpec): void {
    spec.archetypes.forEach((arch, idx) => {
      const ang = (idx / Math.max(1, spec.archetypes.length)) * Math.PI * 2;
      const ex = spec.centerX + Math.cos(ang) * 4.5;
      const ez = spec.centerZ + Math.sin(ang) * 4.5;
      const ent = { x: ex, z: ez, radius: 0.6 };
      resolveEntityCollisions(ent, WORLD_COLLIDERS, WORLD_HALF);
      this.spawnEnemy(arch, ent.x, ent.z);
    });
    if (spec.label) {
      this.showToast(`⚠ ${spec.label}`);
    }
  }

  private spawnEnemy(archetype: EnemyArchetype, x: number, z: number): void {
    const style =
      archetype === 'bruiser'
        ? { fur: 0x705650, jacket: 0x2e101f, accent: 0xff3b5c, scale: 1.24, hp: 115 }
        : archetype === 'kiter'
          ? { fur: 0x99879e, jacket: 0x22263d, accent: 0x5df2d6, scale: 0.96, hp: 58 }
          : { fur: 0xc29e96, jacket: 0x4a1630, accent: 0xff6eb4, scale: 1.0, hp: 65 };

    const rig = buildFloppaModel(
      {
        furColor: style.fur,
        jacketColor: style.jacket,
        accentColor: style.accent,
        earStyle: archetype === 'bruiser' ? 'folded' : 'tall',
        accessory: archetype === 'kiter' ? 'shades' : 'none',
        scale: style.scale,
      },
      this.textures
    );
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    const tRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.28, 22),
      new THREE.MeshBasicMaterial({
        color: style.accent,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    tRing.rotation.x = -Math.PI / 2;
    tRing.position.set(x, 0.06, z);
    this.scene.add(tRing);

    this.enemies.push({
      id: this.enemyIdCounter++,
      archetype,
      x,
      z,
      vx: 0,
      vz: 0,
      rotY: 0,
      hp: style.hp,
      maxHp: style.hp,
      radius: archetype === 'bruiser' ? 0.72 : 0.56,
      seed: this.enemyIdCounter,
      state: 'chase',
      stateTimer: 0.6 + Math.random() * 0.6,
      hitFlash: 0,
      koTimer: 0,
      rig,
      telegraphRing: tRing,
      hasToken: false,
    });
  }

  private clearEnemies(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
      this.scene.remove(e.telegraphRing);
    }
    this.enemies = [];
    for (const p of this.projectiles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  private getLivingEnemiesCount(): number {
    let n = 0;
    for (const e of this.enemies) if (e.state !== 'ko') n++;
    return n;
  }

  private spawnProjectile(x: number, z: number, vx: number, vz: number, colorHex: number): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = 1.25;
    slot.z = z;
    slot.vx = vx;
    slot.vz = vz;
    slot.life = 2.6;
    slot.fromEnemy = true;
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    slot.mesh.position.set(x, 1.25, z);
    slot.mesh.visible = true;
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.particlePool.length && spawned < count; i++) {
      const p = this.particlePool[i];
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const a = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 5.2;
      p.vx = Math.cos(a) * spd;
      p.vy = 2.0 + Math.random() * 4.5;
      p.vz = Math.sin(a) * spd;
      p.life = 0.35 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.size = 0.65 + Math.random() * 0.85;
      p.color.setHex(colorHex);
      spawned++;
    }
  }

  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimer = 3.2;
  }

  private updateBodyState(): void {
    document.body.dataset.state = this.phase;
  }

  // === Main Tick Loop ===

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) * 0.001);
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }

    // Animate ambient city props in every state
    this.updateAmbientWorld(dt);

    if (this.phase === 'title') {
      // Smooth cinematic twilight orbit around Floppa, coupe, fountain & skyline!
      const angle = this.elapsed * 0.14 + 0.45;
      const rad = 22;
      this.camera.position.set(
        Math.sin(angle) * rad,
        7.8 + Math.sin(this.elapsed * 0.35) * 1.1,
        Math.cos(angle) * rad - 4
      );
      this.camera.lookAt(0, 2.2, -3.5);
    } else if (this.phase === 'playing') {
      if (this.hitstop > 0) {
        this.hitstop -= dt;
      } else if (!this.activeDialogueNodeId) {
        this.save.playtimeSec += dt;
        this.stepGameplay(dt);
      } else {
        // Gentle idle bob while talking
        this.animateCharacterIdle(this.playerRig, dt);
      }
      this.updateFollowCamera(dt);
    }

    this.updateParticles(dt);

    // Render frame
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.1) {
      this.hudTimer = 0;
      this.emitSnapshot();
    }

    this.scheduleNextFrame();
  }

  private updateAmbientWorld(dt: number): void {
    // Lighthouse rotating beam
    if (this.city.lighthouseBeam) {
      this.city.lighthouseBeam.rotation.y += dt * 0.55;
    }
    // Fountain expanding ripples
    this.city.fountainRings.forEach((ring, i) => {
      const t = (this.elapsed * 0.55 + i * 0.5) % 1;
      const s = 0.7 + t * 1.25;
      ring.scale.setScalar(s);
      (ring.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.34;
    });
    // Police car lightbar flashing
    for (const v of this.vehicles) {
      if (v.rig.policeRed && v.rig.policeBlue) {
        const flip = Math.floor(this.elapsed * 6) % 2 === 0;
        v.rig.policeRed.emissiveIntensity = flip ? 3.2 : 0.25;
        v.rig.policeBlue.emissiveIntensity = flip ? 0.25 : 3.2;
      }
    }
    // Collectibles spin/bob
    for (const c of this.collectibles) {
      if (!c.group.visible) continue;
      c.group.rotation.y += dt * 2.1;
      c.group.position.y = c.baseY + Math.sin(this.elapsed * 3.0 + c.def.x) * 0.18;
    }
    // NPC gentle idle bob + talk ring pulse
    for (const n of this.npcs) {
      n.rig.tail.rotation.z = Math.sin(this.elapsed * 2.2 + n.def.x) * 0.22;
      n.rig.head.rotation.y = Math.sin(this.elapsed * 0.9 + n.def.z) * 0.18;
    }
    // Quest Beacon positions on active mission NPC flush with ground/plaza height
    const m = getActiveMission(this.save.missionIndex);
    if (m) {
      this.questBeacon.visible = true;
      const by = getGroundHeightAt(m.targetPos.x, m.targetPos.z);
      this.questBeacon.position.set(m.targetPos.x, by, m.targetPos.z);
      const diamond = this.questBeacon.children[1];
      diamond.rotation.y += dt * 2.4;
      diamond.position.y = 3.2 + Math.sin(this.elapsed * 3.5) * 0.28;
    } else {
      this.questBeacon.visible = false;
    }

    // Rain particle drop
    if (this.rainLines.visible) {
      const posAttr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = this.rainPositions;
      const cx = this.player.x;
      const cz = this.player.z;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const bi = i * 6;
        arr[bi + 1] -= 28 * dt;
        arr[bi + 4] -= 28 * dt;
        arr[bi + 0] -= 3.5 * dt;
        arr[bi + 3] -= 3.5 * dt;
        if (arr[bi + 1] < 0) {
          const rx = cx + (Math.random() - 0.5) * 86;
          const ry = 22 + Math.random() * 10;
          const rz = cz + (Math.random() - 0.5) * 86;
          arr[bi + 0] = rx;
          arr[bi + 1] = ry;
          arr[bi + 2] = rz;
          arr[bi + 3] = rx - 0.14;
          arr[bi + 4] = ry - 0.9;
          arr[bi + 5] = rz;
        }
      }
      posAttr.needsUpdate = true;
    }
  }

  private stepGameplay(dt: number): void {
    // Cooldowns & timers
    if (this.player.strikeCooldown > 0) this.player.strikeCooldown -= dt;
    if (this.player.strikeAnim > 0) this.player.strikeAnim -= dt;
    if (this.player.hitFlash > 0) this.player.hitFlash -= dt;
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);

    // Input vectors
    let inputX = this.touchMove.x;
    let inputY = this.touchMove.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputY -= 1;
    inputX = Math.max(-1, Math.min(1, inputX));
    inputY = Math.max(-1, Math.min(1, inputY));

    if (this.activeVehicle) {
      // === DRIVING MODE ===
      const v = this.activeVehicle;
      const brake = this.keys.has('Space') || this.touchBrake;
      const next = stepVehicleKinematics({
        x: v.x,
        z: v.z,
        rotY: v.rotY,
        speed: v.speed,
        throttle: inputY,
        steer: inputX,
        brake,
        maxSpeed: v.maxSpeed,
        accel: v.accel,
        dt,
      });

      const col = { x: next.x, z: next.z, radius: 1.35 };
      const bumped = resolveEntityCollisions(col, WORLD_COLLIDERS, WORLD_HALF);
      v.x = col.x;
      v.z = col.z;
      v.rotY = next.rotY;
      v.speed = bumped ? next.speed * 0.35 : next.speed;

      v.rig.root.position.set(v.x, 0, v.z);
      v.rig.root.rotation.y = v.rotY;
      v.rig.frontSteerPivots.forEach((p) => {
        p.rotation.y = next.steerAngle;
      });
      v.rig.wheels.forEach((w) => {
        w.rotation.x += v.speed * dt * 2.5;
      });
      v.rig.taillightMat.emissiveIntensity = brake || inputY < -0.1 ? 3.8 : 1.35;

      // Sync player pos to car
      this.player.x = v.x;
      this.player.z = v.z;
      this.player.rotY = v.rotY;
      this.cameraYaw = THREE.MathUtils.damp(this.cameraYaw, v.rotY, 3.2, dt);

      // Car hits enemies!
      if (Math.abs(v.speed) > 6) {
        for (const e of this.enemies) {
          if (e.state === 'ko') continue;
          if (Math.hypot(e.x - v.x, e.z - v.z) < 2.2) {
            e.hp = 0;
            e.state = 'ko';
            e.koTimer = 0.5;
            this.save.enemiesDefeated += 1;
            this.save.cash += 75;
            this.spawnBurst(e.x, 1.0, e.z, 0xffd27d, 16);
            this.cameraShake = Math.min(1, this.cameraShake + 0.38);
            this.audio.playStrike(true);
          }
        }
      }

      this.audio.updateEngine(true, v.speed / v.maxSpeed);
    } else {
      // === ON FOOT MODE ===
      this.audio.updateEngine(false, 0);
      const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
      const moveLen = Math.hypot(inputX, inputY);
      const sprinting = sprint && moveLen > 0.1 && this.player.stamina > 2;
      if (sprinting) this.player.stamina = Math.max(0, this.player.stamina - 22 * dt);
      else this.player.stamina = Math.min(100, this.player.stamina + 16 * dt);

      const moveSpeed = sprinting ? 11.4 : 7.4;

      if (moveLen > 0.05) {
        const sinY = Math.sin(this.cameraYaw);
        const cosY = Math.cos(this.cameraYaw);
        // Camera looks along (-sinY, -cosY), so forward is (-sinY, -cosY)?? Wait: let's match camPos!
        // With camPos behind player at (player.x - sin(yaw)*dist, player.z - cos(yaw)*dist), forward is (sin(yaw), cos(yaw))
        const forwardX = sinY;
        const forwardZ = cosY;
        const rightX = -cosY;
        const rightZ = sinY;

        const wx = (forwardX * inputY + rightX * inputX) / Math.max(1, moveLen);
        const wz = (forwardZ * inputY + rightZ * inputX) / Math.max(1, moveLen);

        this.player.x += wx * moveSpeed * dt;
        this.player.z += wz * moveSpeed * dt;
        const targetYaw = Math.atan2(wx, wz);
        let diff = targetYaw - this.player.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.player.rotY += diff * Math.min(1, dt * 12);

        this.player.walkCycle += moveSpeed * dt * 1.45;
        this.player.stepTimer += dt;
        if (this.player.grounded && this.player.stepTimer >= (sprinting ? 0.24 : 0.36)) {
          this.player.stepTimer = 0;
          this.audio.playFootstep();
        }
      }

      // Collision sliding
      const col = { x: this.player.x, z: this.player.z, radius: this.player.radius };
      resolveEntityCollisions(col, WORLD_COLLIDERS, WORLD_HALF);
      this.player.x = col.x;
      this.player.z = col.z;

      // Jump with coyote time & input buffer
      if (this.player.grounded) this.player.coyoteTimer = 0.1;
      else this.player.coyoteTimer = Math.max(0, this.player.coyoteTimer - dt);
      if (this.player.jumpBuffer > 0) this.player.jumpBuffer -= dt;

      if (this.player.jumpBuffer > 0 && this.player.coyoteTimer > 0) {
        this.player.vy = 8.4;
        this.player.grounded = false;
        this.player.coyoteTimer = 0;
        this.player.jumpBuffer = 0;
        this.player.squashY = 1.22;
        this.audio.playJump();
      }

      const groundY = getGroundHeightAt(this.player.x, this.player.z);
      if (this.player.grounded && this.player.y !== groundY) {
        this.player.y = THREE.MathUtils.damp(this.player.y, groundY, 18, dt);
      }

      if (!this.player.grounded) {
        this.player.vy -= 22 * dt;
        this.player.y += this.player.vy * dt;
        if (this.player.y <= groundY) {
          this.player.y = groundY;
          this.player.vy = 0;
          this.player.grounded = true;
          this.player.squashY = 0.78;
          this.spawnBurst(this.player.x, groundY + 0.08, this.player.z, 0xcabfaf, 5);
        }
      }

      this.player.squashY = THREE.MathUtils.damp(this.player.squashY, 1, 10, dt);
      this.playerRig.root.position.set(this.player.x, this.player.y, this.player.z);
      this.playerRig.root.rotation.y = this.player.rotY;
      const sxz = 1 / Math.sqrt(Math.max(0.5, this.player.squashY));
      this.playerRig.body.scale.set(sxz, this.player.squashY, sxz);

      const swing = moveLen > 0.05 ? Math.sin(this.player.walkCycle) * 0.65 : 0;
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.85;
      this.playerRig.rightArm.rotation.x = this.player.strikeAnim > 0 ? -1.45 : swing * 0.85;
      this.playerRig.tail.rotation.z = Math.sin(this.elapsed * 4.2) * 0.25;

      // Hit flash visual feedback
      for (const m of this.playerRig.hitFlashMats) {
        m.emissive.setHex(this.player.hitFlash > 0 ? 0xff4040 : 0x000000);
      }
    }

    // Check collectibles
    for (const c of this.collectibles) {
      if (!c.group.visible) continue;
      if (Math.hypot(c.def.x - this.player.x, c.def.z - this.player.z) < 2.2) {
        c.group.visible = false;
        this.save.collectedIds.push(c.id);
        if (c.def.kind === 'medkit') {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 45);
          this.showToast(`+45 HP · ${c.def.label}`);
        } else {
          this.save.cash += c.def.value;
          this.save.respect += 25;
          this.save.bestCash = Math.max(this.save.bestCash, this.save.cash);
          this.showToast(`+$${c.def.value} · ${c.def.label}`);
        }
        this.spawnBurst(c.def.x, 1.1, c.def.z, 0xffd27d, 14);
        this.audio.playPickup();
        this.saveGameNow();
      }
    }

    // Wanted level slowly escalates patrol spawns or cools down
    if (this.wanted > 0) {
      this.wantedCooldown += dt;
      this.lastPoliceSpawnTimer += dt;
      if (this.lastPoliceSpawnTimer > 16 && this.getLivingEnemiesCount() < 4) {
        this.lastPoliceSpawnTimer = 0;
        const angle = Math.random() * Math.PI * 2;
        this.spawnEnemy('chaser', this.player.x + Math.cos(angle) * 20, this.player.z + Math.sin(angle) * 20);
      }
      if (this.wantedCooldown > 42) {
        this.wantedCooldown = 0;
        this.wanted = Math.max(0, this.wanted - 1);
      }
    }

    this.stepEnemies(dt);
    this.stepProjectiles(dt);
  }

  private animateCharacterIdle(rig: CharacterRig, _dt: number): void {
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = 0;
    rig.tail.rotation.z = Math.sin(this.elapsed * 2.5) * 0.2;
  }

  private stepEnemies(dt: number): void {
    let activeTokens = 0;
    for (const e of this.enemies) if (e.hasToken && e.state !== 'ko') activeTokens++;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.state === 'ko') {
        e.koTimer -= dt;
        e.rig.root.rotation.x = Math.min(Math.PI / 2, (0.45 - e.koTimer) * 4.5);
        e.rig.root.scale.setScalar(Math.max(0.05, e.koTimer * 2.2));
        (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
        if (e.koTimer <= 0) {
          this.scene.remove(e.rig.root);
          this.scene.remove(e.telegraphRing);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash -= dt;
      for (const m of e.rig.hitFlashMats) {
        m.emissive.setHex(e.hitFlash > 0 ? 0xffffff : 0x000000);
        m.emissiveIntensity = e.hitFlash > 0 ? 1.5 : 0;
      }

      const steer = computeEnemySteering(
        e.archetype,
        e.x,
        e.z,
        this.player.x,
        this.player.z,
        this.elapsed,
        e.seed
      );
      const baseSpeed = 4.2 * steer.speedMultiplier;

      if (e.state === 'chase') {
        e.vx = THREE.MathUtils.damp(e.vx, steer.moveX * baseSpeed, 6, dt);
        e.vz = THREE.MathUtils.damp(e.vz, steer.moveZ * baseSpeed, 6, dt);
        e.stateTimer -= dt;
        (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;

        if (steer.wantsAttack && e.stateTimer <= 0 && activeTokens < MAX_ATTACK_TOKENS) {
          e.state = 'windup';
          e.stateTimer = e.archetype === 'bruiser' ? 0.65 : 0.45;
          e.hasToken = true;
          activeTokens++;
          this.audio.playTelegraph();
        }
      } else if (e.state === 'windup') {
        // Slow down and show glowing telegraph ring before attack lands!
        e.vx *= 0.85;
        e.vz *= 0.85;
        e.stateTimer -= dt;
        (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0.72;
        e.telegraphRing.scale.setScalar(1.0 + Math.sin(this.elapsed * 22) * 0.12);
        if (e.stateTimer <= 0) {
          const dist = Math.hypot(this.player.x - e.x, this.player.z - e.z);
          if (e.archetype === 'kiter') {
            const dx = (this.player.x - e.x) / Math.max(0.1, dist);
            const dz = (this.player.z - e.z) / Math.max(0.1, dist);
            this.spawnProjectile(e.x, e.z, dx * 14, dz * 14, 0x5df2d6);
          } else if (dist <= (e.archetype === 'bruiser' ? 3.2 : 2.5)) {
            this.hurtPlayer(e.archetype === 'bruiser' ? 22 : 12);
          }
          e.state = 'recover';
          e.stateTimer = 0.75;
          e.hasToken = false;
        }
      } else if (e.state === 'recover') {
        e.vx *= 0.8;
        e.vz *= 0.8;
        (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'chase';
          e.stateTimer = 0.65;
        }
      }

      e.x += e.vx * dt;
      e.z += e.vz * dt;
      const col = { x: e.x, z: e.z, radius: e.radius };
      resolveEntityCollisions(col, WORLD_COLLIDERS, WORLD_HALF);
      e.x = col.x;
      e.z = col.z;

      e.rotY = Math.atan2(this.player.x - e.x, this.player.z - e.z);
      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.rotY;
      e.telegraphRing.position.set(e.x, 0.06, e.z);
      const spd = Math.hypot(e.vx, e.vz);
      const sw = spd > 0.4 ? Math.sin(this.elapsed * 9 + e.seed) * 0.5 : 0;
      e.rig.leftLeg.rotation.x = sw;
      e.rig.rightLeg.rotation.x = -sw;
    }

    if (this.pendingAmbushMissionId && this.getLivingEnemiesCount() === 0) {
      this.pendingAmbushMissionId = null;
      this.showToast('Area clear! Return to quest marker');
    }
  }

  private stepProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.fromEnemy && Math.hypot(p.x - this.player.x, p.z - this.player.z) < 0.95) {
        this.hurtPlayer(10);
        this.spawnBurst(p.x, p.y, p.z, 0x5df2d6, 8);
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  private hurtPlayer(amount: number): void {
    if (this.phase !== 'playing') return;
    const res = applyIncomingDamage(this.player.health, this.player.armor, amount);
    this.player.health = res.health;
    this.player.armor = res.armor;
    this.player.hitFlash = 0.16;
    this.cameraShake = Math.min(1, this.cameraShake + 0.42);
    this.hitstop = Math.max(this.hitstop, 0.035);
    this.audio.playHitHurt();
    this.spawnBurst(this.player.x, 1.1, this.player.z, 0xff4040, 12);

    if (res.defeated) {
      this.outcome = this.wanted >= 2 ? 'busted' : 'wasted';
      this.audio.playGameOver();
      this.saveGameNow();
      this.setPhase('gameover');
    }
  }

  private updateFollowCamera(dt: number): void {
    const dist = this.activeVehicle ? 11.2 : 8.2;
    const height = this.activeVehicle ? 4.4 : 3.2;

    const desiredX = this.player.x - Math.sin(this.cameraYaw) * dist * Math.cos(this.cameraPitch);
    const desiredZ = this.player.z - Math.cos(this.cameraYaw) * dist * Math.cos(this.cameraPitch);
    const desiredY = this.player.y + height + Math.sin(this.cameraPitch) * dist * 0.45;

    _vec3A.set(this.player.x, this.player.y + 1.8, this.player.z);
    _vec3B.set(desiredX, desiredY, desiredZ).sub(_vec3A);
    const rayLen = _vec3B.length();
    _vec3B.normalize();

    // Wall pull-in raycast against building meshes so camera never clips inside skyscrapers
    let safeDist = rayLen;
    this.raycaster.set(_vec3A, _vec3B);
    this.raycaster.far = rayLen;
    const hits = this.raycaster.intersectObjects(this.city.collidableMeshes, false);
    if (hits.length > 0) {
      safeDist = Math.max(2.6, hits[0].distance - 0.55);
    }

    const finalX = _vec3A.x + _vec3B.x * safeDist;
    const finalY = Math.max(1.2, _vec3A.y + _vec3B.y * safeDist);
    const finalZ = _vec3A.z + _vec3B.z * safeDist;

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, finalX, 9, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, finalY, 9, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, finalZ, 9, dt);

    const shakeMag = this.cameraShake * this.cameraShake * 0.45;
    this.camera.position.set(
      this.camPos.x + (Math.random() - 0.5) * shakeMag,
      this.camPos.y + (Math.random() - 0.5) * shakeMag,
      this.camPos.z
    );

    this.camLook.x = THREE.MathUtils.damp(this.camLook.x, this.player.x, 12, dt);
    this.camLook.y = THREE.MathUtils.damp(this.camLook.y, this.player.y + 1.5, 12, dt);
    this.camLook.z = THREE.MathUtils.damp(this.camLook.z, this.player.z, 12, dt);
    this.camera.lookAt(this.camLook);

    // Subtle speed FOV kick while driving fast
    const targetFov = this.activeVehicle ? 56 + Math.min(12, Math.abs(this.activeVehicle.speed) * 0.42) : 56;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeTranslation(0, -100, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.35;
      }
      const s = p.size * (p.life / p.maxLife);
      _vec3A.set(p.x, p.y, p.z);
      _scale.setScalar(Math.max(0.01, s));
      _quat.identity();
      _mat4.compose(_vec3A, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private buildDialogueView(): ActiveDialogueView | null {
    if (!this.activeDialogueNodeId) return null;
    const node = DIALOGUE_NODES[this.activeDialogueNodeId];
    if (!node) return null;
    const npc = NPC_MAP.get(node.speakerId);
    if (!npc) return null;
    const activeMission = getActiveMission(this.save.missionIndex);
    return {
      npcId: npc.id,
      speakerName: npc.name,
      speakerTitle: npc.title,
      role: npc.role,
      furColor: npc.furColor,
      jacketColor: npc.jacketColor,
      accentColor: npc.accentColor,
      earStyle: npc.earStyle,
      accessory: npc.accessory,
      mood: node.mood,
      text: node.text,
      nodeId: node.id,
      choices: node.choices ?? [],
      hasNext: Boolean(node.nextNodeId),
      missionTitle: activeMission && activeMission.targetNpcId === this.activeDialogueNpcId ? activeMission.title : undefined,
    };
  }

  private emitSnapshot(): void {
    const active = getActiveMission(this.save.missionIndex);
    const dist = getDistrictAt(this.player.x, this.player.z);
    const missionDist = active
      ? Math.round(Math.hypot(active.targetPos.x - this.player.x, active.targetPos.z - this.player.z))
      : 0;

    let promptText: string | null = null;
    if (this.phase === 'playing' && !this.activeDialogueNodeId) {
      if (this.activeVehicle) {
        promptText = '[E] Exit Vehicle · [H] Horn';
      } else {
        const nearest = this.getNearestInteractable();
        if (nearest?.type === 'npc') {
          promptText = `[E] Talk to ${nearest.entity.def.name}`;
        } else if (nearest?.type === 'vehicle') {
          promptText = `[E] Drive ${nearest.entity.name}`;
        }
      }
    }

    const blips: MinimapBlip[] = [];
    for (const n of this.npcs) {
      blips.push({ x: n.def.x, z: n.def.z, kind: 'npc', label: n.def.name });
    }
    for (const v of this.vehicles) {
      blips.push({ x: v.x, z: v.z, kind: 'vehicle' });
    }
    for (const c of this.collectibles) {
      if (c.group.visible) blips.push({ x: c.def.x, z: c.def.z, kind: 'collectible' });
    }
    for (const e of this.enemies) {
      if (e.state !== 'ko') blips.push({ x: e.x, z: e.z, kind: 'enemy' });
    }
    if (active) {
      blips.push({ x: active.targetPos.x, z: active.targetPos.z, kind: 'mission' });
    }

    this.onSnapshot({
      phase: this.phase,
      outcome: this.outcome,
      health: Math.round(this.player.health),
      maxHealth: this.player.maxHealth,
      armor: Math.round(this.player.armor),
      maxArmor: this.player.maxArmor,
      stamina: Math.round(this.player.stamina),
      cash: Math.round(this.save.cash),
      respect: Math.round(this.save.respect),
      karma: Math.round(this.save.karma),
      wanted: this.wanted,
      speedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.8) : 0,
      inVehicle: Boolean(this.activeVehicle),
      vehicleName: this.activeVehicle?.name ?? '',
      districtName: dist.name,
      timeOfDay: this.save.timeOfDay,
      weather: this.save.weather,
      muted: this.audio.isMuted(),
      playtimeSec: this.save.playtimeSec,
      missionIndex: this.save.missionIndex,
      totalMissions: MISSIONS.length,
      activeMissionTitle: active?.title ?? 'City Secured',
      activeMissionAct: active?.actTitle ?? 'Epilogue',
      activeMissionObjective: active?.objectiveText ?? 'Explore Caracal City freely',
      missionDistanceM: missionDist,
      enemiesRemaining: this.getLivingEnemiesCount(),
      completedCount: this.save.completedMissionIds.length,
      collectiblesFound: this.save.collectedIds.length,
      totalCollectibles: COLLECTIBLES.length,
      items: this.save.items,
      enemiesDefeated: this.save.enemiesDefeated,
      dialoguesRead: this.save.dialoguesRead,
      decisionsMade: this.save.decisionsMade,
      promptText,
      toastText: this.toastText,
      playerX: this.player.x,
      playerZ: this.player.z,
      playerYaw: this.player.rotY,
      cameraYaw: this.cameraYaw,
      blips,
      dialogue: this.buildDialogueView(),
      bestCash: Math.round(this.save.bestCash),
      hasSave: loadSaveFromStorage() !== null,
      hitFlash: this.player.hitFlash > 0,
      mobileControls: this.mobileControlsEnabled,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleBlur);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
