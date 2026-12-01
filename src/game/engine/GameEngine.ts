import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ActiveDateState,
  GameScreen,
  GameSettings,
  HudSnapshot,
  NpcProfile,
  PlayerAppearance,
  WeatherType,
  WorldLocation,
} from '../../types/game';
import { soundFX } from '../audio';
import { getNpcScheduledSlot, NPC_PROFILES } from '../data/npcs';
import {
  animateHumanRig,
  createFemaleNpcRig,
  createMaleCharacterRig,
  createPedestrianRig,
  HumanAnimPose,
  HumanRig,
  updateMaleRigAppearance,
} from '../models/humanRig';
import {
  createSportsCoupe,
  createStreetMotorcycle,
  VehicleRig,
} from '../models/vehicles';
import { LoadedCityAssets, loadCityAssets } from '../assets/assetManager';
import { CityTextureSet, createCityTextures } from '../textures';
import { buildCityWorld, CityWorld, ColliderBox } from '../world/cityBuilder';
import { createDayNightRig, DayNightRig } from '../world/dayNight';

// Pre-allocated math helpers (zero GC in render loop)
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();

interface NpcEntity {
  id: string;
  name: string;
  profile: NpcProfile;
  rig: HumanRig;
  x: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  waitTimer: number;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  pose: HumanAnimPose;
}

interface PedestrianEntity {
  rig: HumanRig;
  waypoints: [number, number][];
  wpIndex: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: CityTextureSet;
  private assets: LoadedCityAssets | null = null;
  private assetsReady = false;
  private world: CityWorld | null = null;
  private dayNight: DayNightRig | null = null;
  private playerRig: HumanRig | null = null;
  private npcs: NpcEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private driveableVehicles: VehicleRig[] = [];

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Game & camera state
  private screenMode: GameScreen = 'menu';
  private settings: GameSettings;
  private appearance: PlayerAppearance;

  private playerPos = new THREE.Vector3(-12, 0.16, -8);
  private playerYaw = 0.4;
  private playerSpeed = 0;
  private inApartment = false;
  private activeVehicle: VehicleRig | null = null;
  private activeDate: ActiveDateState | null = null;
  private companionNpcId: string | null = null;

  private camYaw = 0.4;
  private camPitch = 0.28;
  private customPreviewAngle = 0.35;
  private menuOrbitAngle = 0;

  // Input state
  private joyX = 0;
  private joyY = 0;
  private heldKeys = new Set<string>();
  private sprintHeld = false;
  private sprintToggle = false;

  // Sim economy, weather, police heat & clock
  private cash = 280;
  private energy = 100;
  private day = 1;
  private timeMinutes = 10 * 60 + 30; // 10:30 AM start
  private weather: WeatherType = 'clear';
  private weatherTimer = 95;
  private heatPoints = 0;
  private wantedLevel = 0;

  // Romantic & interaction animation sequence state
  private kissTimer = 0;
  private hugTimer = 0;
  private kissNpcId: string | null = null;
  private hugNpcId: string | null = null;
  private holdingHandsNpcId: string | null = null;
  private talkNpcId: string | null = null;
  private interactTimer = 0;
  private enterExitTimer = 0;
  private stopTimer = 0;
  private prevPlayerYaw = 0.4;
  private turnAngularVel = 0;
  private wasMoving = false;
  private driveCompanionAccum = 0;

  // Pooled heart / sparkle particle burst for romantic scenes (zero runtime allocations)
  private static readonly MAX_SPARKLES = 16;
  private heartGroup: THREE.Group;
  private sparkleGeo: THREE.OctahedronGeometry;
  private heartParticles: {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    active: boolean;
  }[] = [];

  private onHudUpdate: (hud: HudSnapshot) => void;
  private hudEmitAccum = 0;

  constructor(
    container: HTMLElement,
    initialAppearance: PlayerAppearance,
    initialSettings: GameSettings,
    onHudUpdate: (hud: HudSnapshot) => void,
    onLoadProgress?: (progress: number, ready: boolean) => void
  ) {
    this.container = container;
    this.appearance = { ...initialAppearance };
    this.settings = { ...initialSettings };
    this.onHudUpdate = onHudUpdate;

    // 1. Software-WebGL probe
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initialSettings.quality !== 'android_battery',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.applyQualitySettings(initialSettings);

    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.15, 280);

    // 2. Mandatory studio environment reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3. Shared shadow & utility textures
    this.textures = createCityTextures(this.renderer.capabilities.getMaxAnisotropy());

    // 4. Pre-allocated pooled romantic particle system (Android GC-free)
    this.heartGroup = new THREE.Group();
    this.scene.add(this.heartGroup);
    this.sparkleGeo = new THREE.OctahedronGeometry(0.055, 0);
    for (let i = 0; i < GameEngine.MAX_SPARKLES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xf472b6 : 0xfbbf24,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(this.sparkleGeo, mat);
      mesh.visible = false;
      this.heartGroup.add(mesh);
      this.heartParticles.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        active: false,
      });
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);

    this.clock.start();
    void this.initWorld(onLoadProgress);
    this.tick();
  }

  private async initWorld(onLoadProgress?: (progress: number, ready: boolean) => void) {
    try {
      const assets = await loadCityAssets(
        this.renderer.capabilities.getMaxAnisotropy(),
        (fraction) => onLoadProgress?.(fraction, false)
      );
      if (this.disposed) return;

      this.assets = assets;
      this.world = buildCityWorld(this.scene, this.textures, assets, this.isSoftwareGl);
      this.dayNight = createDayNightRig(this.scene, this.isSoftwareGl);

      // Male Player Character (real GLB skeleton + mocap clips)
      this.playerRig = createMaleCharacterRig(
        this.appearance,
        assets,
        this.textures.contactShadowMap
      );
      if (this.screenMode === 'menu') {
        this.playerPos.set(-10, 0.16, -9);
        this.playerYaw = 0.55;
      }
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.scene.add(this.playerRig.root);

      // Adult Female NPCs
      for (const profile of NPC_PROFILES) {
        const rig = createFemaleNpcRig(
          { ...profile, npcId: profile.id },
          assets,
          this.textures.contactShadowMap
        );
        const slot = getNpcScheduledSlot(profile, this.timeMinutes);
        rig.root.position.set(slot.x, 0.16, slot.z);
        this.scene.add(rig.root);
        this.npcs.push({
          id: profile.id,
          name: profile.name,
          profile,
          rig,
          x: slot.x,
          z: slot.z,
          yaw: Math.random() * Math.PI * 2,
          targetX: slot.x,
          targetZ: slot.z,
          waitTimer: 1 + Math.random() * 2,
          homeX: slot.x,
          homeZ: slot.z,
          patrolRadius: profile.patrolRadius,
          pose: 'idle',
        });
      }

      // Ambient Sidewalk Adult Pedestrians
      const pedSpecs: {
        variant: 'male' | 'male_jacket' | 'female_a' | 'female_b';
        top: string;
        bottom: string;
        hair: string;
        skin: string;
        wps: [number, number][];
      }[] = [
        {
          variant: 'male',
          top: '#2e4057',
          bottom: '#1f2937',
          hair: '#221a16',
          skin: '#d2a284',
          wps: [[-9, -9], [-9, -42], [-42, -42], [-42, -9]],
        },
        {
          variant: 'female_a',
          top: '#6e3247',
          bottom: '#222630',
          hair: '#3a2219',
          skin: '#e0b89e',
          wps: [[9, -9], [42, -9], [42, -42], [9, -42]],
        },
        {
          variant: 'male_jacket',
          top: '#262930',
          bottom: '#2d3748',
          hair: '#141416',
          skin: '#b88363',
          wps: [[9, 9], [9, 42], [42, 42], [42, 9]],
        },
        {
          variant: 'female_b',
          top: '#274c5e',
          bottom: '#1c2026',
          hair: '#5c3c28',
          skin: '#c79374',
          wps: [[-9, 9], [-42, 9], [-42, 42], [-9, 42]],
        },
      ];
      for (const spec of pedSpecs) {
        const pRig = createPedestrianRig(
          {
            variant: spec.variant,
            topColor: spec.top,
            bottomColor: spec.bottom,
            hairColor: spec.hair,
            skinTone: spec.skin,
          },
          assets,
          this.textures.contactShadowMap
        );
        const [sx, sz] = spec.wps[0];
        pRig.root.position.set(sx, 0.16, sz);
        this.scene.add(pRig.root);
        this.pedestrians.push({
          rig: pRig,
          waypoints: spec.wps,
          wpIndex: 1,
          x: sx,
          z: sz,
          yaw: 0,
          speed: 1.5 + Math.random() * 0.4,
        });
      }

      // Driveable Player Vehicles (Ferrari 458 GLB + Street Motorcycle)
      const coupe = createSportsCoupe(
        'player_coupe',
        'Apex GT Coupe',
        '#9e1b24',
        assets,
        this.isSoftwareGl
      );
      coupe.root.position.set(-7.5, 0, -14);
      coupe.yaw = 0;
      this.scene.add(coupe.root);
      this.driveableVehicles.push(coupe);

      const moto = createStreetMotorcycle(
        'player_moto',
        'Nighthawk 900 Moto',
        '#1e2530',
        this.textures.contactShadowMap
      );
      moto.root.position.set(-7.2, 0, 12);
      moto.yaw = Math.PI;
      this.scene.add(moto.root);
      this.driveableVehicles.push(moto);

      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }

      this.assetsReady = true;
      this.emitHudSnapshot();
      onLoadProgress?.(1, true);
    } catch (err) {
      console.error('Failed to load 3D city assets:', err);
      onLoadProgress?.(1, true);
    }
  }

  private applyQualitySettings(settings: GameSettings) {
    const maxPr =
      settings.quality === 'high' ? 2 : settings.quality === 'balanced' ? 1.5 : 1.0;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxPr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.quality !== 'android_battery';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    soundFX.setConfig(settings.audioEnabled, settings.audioVolume);
  }

  public updateSettings(settings: GameSettings) {
    this.settings = { ...settings };
    this.applyQualitySettings(settings);
  }

  public updateAppearance(appearance: PlayerAppearance) {
    this.appearance = { ...appearance };
    if (this.playerRig) {
      updateMaleRigAppearance(this.playerRig, appearance);
    }
  }

  public setScreenMode(mode: GameScreen) {
    this.screenMode = mode;
    if (mode === 'menu') {
      this.inApartment = false;
      this.activeVehicle = null;
      this.playerPos.set(-10, 0.16, -9);
      this.playerYaw = 0.55;
      if (this.playerRig) {
        this.playerRig.root.visible = true;
        this.playerRig.root.position.copy(this.playerPos);
        this.playerRig.root.rotation.y = this.playerYaw;
      }
    }
  }

  public resetForNewGame(appearance: PlayerAppearance) {
    this.updateAppearance(appearance);
    this.cash = 280;
    this.energy = 100;
    this.day = 1;
    this.timeMinutes = 10 * 60 + 30;
    this.weather = 'clear';
    this.weatherTimer = 95;
    this.heatPoints = 0;
    this.wantedLevel = 0;
    this.inApartment = false;
    this.activeVehicle = null;
    this.activeDate = null;
    this.companionNpcId = null;
    this.holdingHandsNpcId = null;
    this.playerPos.set(-14, 0.16, -9.5);
    this.playerYaw = 0.2;
    this.camYaw = 0.2;
    this.camPitch = 0.26;
    if (this.playerRig) {
      this.playerRig.root.visible = true;
    }
    if (this.assetsReady) {
      this.emitHudSnapshot();
    }
  }

  public loadState(state: {
    appearance: PlayerAppearance;
    cash: number;
    energy: number;
    day: number;
    timeMinutes: number;
    playerPos: { x: number; z: number; yaw: number };
  }) {
    this.updateAppearance(state.appearance);
    this.cash = state.cash;
    this.energy = state.energy;
    this.day = state.day;
    this.timeMinutes = state.timeMinutes;
    this.inApartment = false;
    this.activeVehicle = null;
    this.playerPos.set(state.playerPos.x, this.getGroundY(state.playerPos.x, state.playerPos.z), state.playerPos.z);
    this.playerYaw = state.playerPos.yaw;
    this.camYaw = state.playerPos.yaw;
    if (this.playerRig) {
      this.playerRig.root.visible = true;
    }
    if (this.assetsReady) {
      this.emitHudSnapshot();
    }
  }

  public getSerializableState() {
    return {
      cash: this.cash,
      energy: this.energy,
      day: this.day,
      timeMinutes: Math.round(this.timeMinutes),
      playerPos: {
        x: Number(this.playerPos.x.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
        yaw: Number(this.playerYaw.toFixed(2)),
      },
    };
  }

  public setJoystick(x: number, y: number) {
    this.joyX = x;
    this.joyY = y;
  }

  public setSprintHeld(held: boolean) {
    this.sprintHeld = held;
  }

  public toggleSprint() {
    this.sprintToggle = !this.sprintToggle;
  }

  public rotateCamera(dx: number, dy: number) {
    const sens = 0.0055 * this.settings.cameraSensitivity;
    if (this.screenMode === 'customizing') {
      this.customPreviewAngle -= dx * sens * 1.4;
      return;
    }
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, 0.06, 0.78);
  }

  public setTalkTarget(npcId: string | null) {
    this.talkNpcId = npcId;
  }

  public startDate(dateState: ActiveDateState) {
    this.activeDate = dateState;
    this.companionNpcId = dateState.npcId;
  }

  public clearDate() {
    this.activeDate = null;
    this.companionNpcId = null;
    this.holdingHandsNpcId = null;
  }

  public setCompanionNpc(npcId: string | null) {
    this.companionNpcId = npcId;
    if (!npcId) this.holdingHandsNpcId = null;
    if (this.assetsReady) this.emitHudSnapshot();
  }

  public setHoldingHands(npcId: string | null) {
    this.holdingHandsNpcId = npcId;
    if (npcId) {
      this.companionNpcId = npcId;
      soundFX.playChime('warm');
    }
    if (this.assetsReady) this.emitHudSnapshot();
  }

  public setWeather(w: WeatherType) {
    this.weather = w;
    this.weatherTimer = 110;
    if (this.assetsReady) this.emitHudSnapshot();
  }

  public payPoliceCitation(): boolean {
    if (this.wantedLevel <= 0 || this.cash < 40) return false;
    this.cash -= 40;
    this.heatPoints = 0;
    this.wantedLevel = 0;
    soundFX.playChime('cash');
    this.emitHudSnapshot();
    return true;
  }

  public triggerInteractAnimation() {
    this.interactTimer = 0.65;
  }

  public triggerHugAnimation(npcId: string) {
    this.hugNpcId = npcId;
    this.hugTimer = 2.4;
    const npc = this.npcs.find((n) => n.id === npcId);
    if (npc) {
      const dx = npc.x - this.playerPos.x;
      const dz = npc.z - this.playerPos.z;
      const len = Math.hypot(dx, dz) || 1;
      npc.x = this.playerPos.x + (dx / len) * 0.66;
      npc.z = this.playerPos.z + (dz / len) * 0.66;
      this.playerYaw = Math.atan2(npc.x - this.playerPos.x, npc.z - this.playerPos.z);
      npc.yaw = Math.atan2(this.playerPos.x - npc.x, this.playerPos.z - npc.z);
      this.spawnRomanticSparkles(
        (this.playerPos.x + npc.x) * 0.5,
        this.playerPos.y + 1.45,
        (this.playerPos.z + npc.z) * 0.5
      );
    }
    soundFX.playChime('warm');
  }

  public triggerKissAnimation(npcId: string) {
    this.kissNpcId = npcId;
    this.kissTimer = 2.8;
    const npc = this.npcs.find((n) => n.id === npcId);
    if (npc) {
      const dx = npc.x - this.playerPos.x;
      const dz = npc.z - this.playerPos.z;
      const len = Math.hypot(dx, dz) || 1;
      // Bring gently into close embrace distance
      npc.x = this.playerPos.x + (dx / len) * 0.72;
      npc.z = this.playerPos.z + (dz / len) * 0.72;
      this.playerYaw = Math.atan2(npc.x - this.playerPos.x, npc.z - this.playerPos.z);
      npc.yaw = Math.atan2(this.playerPos.x - npc.x, this.playerPos.z - npc.z);
      this.spawnRomanticSparkles(
        (this.playerPos.x + npc.x) * 0.5,
        this.playerPos.y + 1.55,
        (this.playerPos.z + npc.z) * 0.5
      );
    }
    soundFX.playChime('romance');
  }

  private spawnRomanticSparkles(x: number, y: number, z: number) {
    for (let i = 0; i < this.heartParticles.length; i++) {
      const p = this.heartParticles[i];
      p.active = true;
      p.life = 1.6 + Math.random() * 0.45;
      p.vx = (Math.random() - 0.5) * 0.25;
      p.vy = 0.42 + Math.random() * 0.42;
      p.vz = (Math.random() - 0.5) * 0.25;
      p.mesh.position.set(
        x + (Math.random() - 0.5) * 0.65,
        y + (Math.random() - 0.5) * 0.25,
        z + (Math.random() - 0.5) * 0.65
      );
      p.mat.opacity = 0.92;
      p.mesh.visible = true;
    }
  }

  public enterApartment(withNpcId?: string) {
    if (!this.world || !this.playerRig) return;
    this.inApartment = true;
    this.activeVehicle = null;
    this.playerRig.root.visible = true;
    this.playerPos.set(this.world.apartmentCenter.x - 1.5, 0.16, this.world.apartmentCenter.z + 1.2);
    this.playerYaw = 0.2;
    this.camYaw = 0.2;
    if (withNpcId) {
      const npc = this.npcs.find((n) => n.id === withNpcId);
      if (npc) {
        this.companionNpcId = withNpcId;
        npc.x = this.world.apartmentCenter.x - 0.3;
        npc.z = this.world.apartmentCenter.z + 1.4;
        npc.rig.root.position.set(npc.x, 0.16, npc.z);
      }
    }
    soundFX.playDoorTransition();
    this.emitHudSnapshot();
  }

  public exitApartment() {
    if (!this.world) return;
    this.inApartment = false;
    this.playerPos.copy(this.world.apartmentEntryReturnPos);
    this.playerPos.y = this.getGroundY(this.playerPos.x, this.playerPos.z);
    if (this.companionNpcId) {
      const npc = this.npcs.find((n) => n.id === this.companionNpcId);
      if (npc) {
        npc.x = this.playerPos.x + 1.4;
        npc.z = this.playerPos.z + 0.6;
        npc.rig.root.position.set(npc.x, this.getGroundY(npc.x, npc.z), npc.z);
      }
    }
    soundFX.playDoorTransition();
    this.emitHudSnapshot();
  }

  public adjustStats(cashDelta: number, energyDelta: number, advanceMinutes = 0) {
    this.cash = Math.max(0, this.cash + cashDelta);
    this.energy = Math.max(0, Math.min(100, this.energy + energyDelta));
    if (advanceMinutes > 0) {
      this.timeMinutes += advanceMinutes;
      while (this.timeMinutes >= 1440) {
        this.timeMinutes -= 1440;
        this.day += 1;
      }
    }
    this.emitHudSnapshot();
  }

  public toggleVehicleMount(): boolean {
    if (!this.assetsReady || !this.playerRig || this.inApartment) return false;
    if (this.activeVehicle) {
      const v = this.activeVehicle;
      this.activeVehicle = null;
      v.speed = 0;
      this.playerRig.root.visible = true;
      this.playerPos.set(v.root.position.x + 1.6, 0, v.root.position.z);
      this.playerPos.y = this.getGroundY(this.playerPos.x, this.playerPos.z);
      this.enterExitTimer = 0.55;
      soundFX.playDoorTransition();
      this.emitHudSnapshot();
      return true;
    }

    const nearest = this.findNearestVehicle();
    if (nearest && nearest.dist < 3.4) {
      this.activeVehicle = nearest.vehicle;
      this.playerRig.root.visible = nearest.vehicle.type === 'motorcycle';
      this.enterExitTimer = 0.55;
      soundFX.playDoorTransition();
      this.emitHudSnapshot();
      return true;
    }
    return false;
  }

  public teleportNear(x: number, z: number) {
    if (!this.playerRig) return;
    if (this.inApartment) this.inApartment = false;
    this.activeVehicle = null;
    this.playerRig.root.visible = true;
    this.playerPos.set(x, this.getGroundY(x, z), z);
    if (this.companionNpcId) {
      const npc = this.npcs.find((n) => n.id === this.companionNpcId);
      if (npc) {
        npc.x = x + 1.3;
        npc.z = z + 0.5;
      }
    }
    this.emitHudSnapshot();
  }

  private getGroundY(x: number, z: number): number {
    if (this.inApartment) return 0.16;
    // Check if inside one of the 4 sidewalk blocks (centered at +/-28 with size 42 -> 7..49)
    const ax = Math.abs(x);
    const az = Math.abs(z);
    if (ax >= 7 && ax <= 49 && az >= 7 && az <= 49) {
      return 0.16;
    }
    return 0;
  }

  private resolveCollisions(nx: number, nz: number, radius = 0.45): { x: number; z: number } {
    if (!this.world) return { x: nx, z: nz };
    if (this.inApartment) {
      const cx = this.world.apartmentCenter.x;
      const cz = this.world.apartmentCenter.z;
      return {
        x: THREE.MathUtils.clamp(nx, cx - 6.3, cx + 6.3),
        z: THREE.MathUtils.clamp(nz, cz - 5.3, cz + 5.3),
      };
    }

    let x = THREE.MathUtils.clamp(nx, -58, 58);
    let z = THREE.MathUtils.clamp(nz, -58, 58);

    const boxes: ColliderBox[] = this.world.colliders;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const closestX = THREE.MathUtils.clamp(x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = radius - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      }
    }
    return { x, z };
  }

  private findNearestNpc(): { npc: NpcEntity; dist: number } | null {
    let best: NpcEntity | null = null;
    let bestDist = Infinity;
    for (const npc of this.npcs) {
      const d = Math.hypot(npc.x - this.playerPos.x, npc.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = npc;
      }
    }
    return best ? { npc: best, dist: bestDist } : null;
  }

  private findNearestLocation(): WorldLocation | null {
    if (!this.world) return null;
    if (this.inApartment) {
      const dExit = Math.hypot(
        this.playerPos.x - this.world.apartmentExitTrigger.x,
        this.playerPos.z - this.world.apartmentExitTrigger.z
      );
      if (dExit < 3.5) {
        return {
          id: 'exit_apartment',
          name: 'Penthouse Door',
          category: 'apartment',
          x: this.world.apartmentExitTrigger.x,
          z: this.world.apartmentExitTrigger.z,
          interactRadius: 3.5,
          description: 'Step back down to Downtown Avenue.',
          actionLabel: 'Exit Penthouse',
        };
      }
      return {
        id: 'apartment_bed',
        name: 'Penthouse Lounge',
        category: 'apartment',
        x: this.world.apartmentCenter.x,
        z: this.world.apartmentCenter.z,
        interactRadius: 8,
        description: 'Rest in your apartment to restore full energy.',
        actionLabel: 'Sleep / Rest (+100% Energy)',
      };
    }

    for (const loc of this.world.locations) {
      const d = Math.hypot(this.playerPos.x - loc.x, this.playerPos.z - loc.z);
      if (d <= loc.interactRadius) {
        return loc;
      }
    }
    return null;
  }

  private findNearestVehicle(): { vehicle: VehicleRig; dist: number } | null {
    let best: VehicleRig | null = null;
    let bestDist = Infinity;
    for (const v of this.driveableVehicles) {
      const d = Math.hypot(v.root.position.x - this.playerPos.x, v.root.position.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best ? { vehicle: best, dist: bestDist } : null;
  }

  private getCurrentZoneName(): string {
    if (this.inApartment) return 'Skyline Penthouse';
    const x = this.playerPos.x;
    const z = this.playerPos.z;
    if (x < -18 && z > 18) return 'Central Park';
    if (x < 0 && z < 0) return 'Skyline District';
    if (x >= 0 && z < 0) return 'Gallery Row & Bistro';
    if (x < 0 && z >= 0) return 'Café Solis Quarter';
    return 'Waterfront Plaza';
  }

  private emitHudSnapshot() {
    const nearestNpc = this.findNearestNpc();
    const nearestLoc = this.findNearestLocation();
    const nearestVeh = this.findNearestVehicle();
    const compNpc = this.companionNpcId
      ? this.npcs.find((n) => n.id === this.companionNpcId) ?? null
      : null;

    this.onHudUpdate({
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      speed: this.playerSpeed,
      energy: this.energy,
      cash: this.cash,
      day: this.day,
      timeMinutes: this.timeMinutes,
      weather: this.weather,
      wantedLevel: this.wantedLevel,
      currentZone: this.getCurrentZoneName(),
      inApartment: this.inApartment,
      drivingVehicleName: this.activeVehicle ? this.activeVehicle.name : null,
      companionNpcId: this.companionNpcId,
      companionNpcName: compNpc ? compNpc.name : null,
      holdingHands: Boolean(this.holdingHandsNpcId && !this.activeVehicle),
      nearbyNpcId: nearestNpc && nearestNpc.dist < 3.6 ? nearestNpc.npc.id : null,
      nearbyNpcName: nearestNpc && nearestNpc.dist < 3.6 ? nearestNpc.npc.name : null,
      nearbyNpcDistance: nearestNpc ? nearestNpc.dist : 99,
      nearbyLocation: nearestLoc,
      nearbyVehicle:
        !this.activeVehicle && nearestVeh && nearestVeh.dist < 3.4
          ? {
              id: nearestVeh.vehicle.id,
              name: nearestVeh.vehicle.name,
              type: nearestVeh.vehicle.type,
              x: nearestVeh.vehicle.root.position.x,
              z: nearestVeh.vehicle.root.position.z,
            }
          : null,
      isSprinting: this.sprintHeld || this.sprintToggle,
      npcPositions: this.npcs.map((n) => ({ id: n.id, x: n.x, z: n.z })),
      vehiclePositions: this.driveableVehicles.map((v) => ({
        id: v.id,
        name: v.name,
        type: v.type,
        x: v.root.position.x,
        z: v.root.position.z,
      })),
    });
  }

  private tick = () => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (!this.assetsReady || !this.world || !this.dayNight || !this.playerRig) {
      if (this.isSoftwareGl) {
        this.frameId = window.setTimeout(this.tick, 50);
      } else {
        this.frameId = requestAnimationFrame(this.tick);
      }
      return;
    }

    this.updateTraffic(dt);
    this.updatePolice(dt);
    this.updatePedestrians(dt);
    this.updateRomanticParticles(dt);

    if (this.screenMode === 'playing') {
      this.timeMinutes += dt * 4.2 * this.settings.daySpeedMultiplier;
      if (this.timeMinutes >= 1440) {
        this.timeMinutes -= 1440;
        this.day += 1;
      }

      // Dynamic weather rotation
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        const order: WeatherType[] = ['clear', 'overcast', 'rain'];
        this.weather = order[(order.indexOf(this.weather) + 1) % order.length];
        this.weatherTimer = this.weather === 'rain' ? 65 : 95;
      }

      if (this.kissTimer > 0) {
        this.kissTimer -= dt;
        this.updateKissScene(dt);
      } else if (this.hugTimer > 0) {
        this.hugTimer -= dt;
        this.updateHugScene(dt);
      } else if (this.activeVehicle) {
        this.updateVehicleDriving(dt);
      } else {
        this.updatePlayerOnFoot(dt);
      }
      this.updateNpcs(dt);
      this.updateThirdPersonCamera(dt);

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.1) {
        this.hudEmitAccum = 0;
        this.emitHudSnapshot();
      }
    } else if (this.screenMode === 'menu') {
      this.menuOrbitAngle += dt * 0.14;
      animateHumanRig(this.playerRig, 'idle', dt);
      this.camera.position.set(
        this.playerPos.x + Math.sin(this.menuOrbitAngle) * 2.8 + 1.4,
        1.72,
        this.playerPos.z + Math.cos(this.menuOrbitAngle) * 3.4 + 0.6
      );
      _camTarget.set(this.playerPos.x + 0.65, 1.38, this.playerPos.z);
      this.camera.lookAt(_camTarget);
    } else if (this.screenMode === 'customizing') {
      animateHumanRig(this.playerRig, 'idle', dt);
      this.camera.position.set(
        this.playerPos.x + Math.sin(this.customPreviewAngle) * 2.55,
        1.42,
        this.playerPos.z + Math.cos(this.customPreviewAngle) * 2.55
      );
      _camTarget.set(this.playerPos.x, 1.18, this.playerPos.z);
      this.camera.lookAt(_camTarget);
    } else {
      // Paused: keep idle breathing
      animateHumanRig(this.playerRig, 'idle', dt);
    }

    this.dayNight.update(
      dt,
      this.timeMinutes,
      this.weather,
      this.playerPos,
      this.world.buildingFacadeMat,
      this.world.lampGlowMat,
      this.world.lampLights,
      [
        ...this.driveableVehicles,
        ...this.world.trafficCars.map((t) => t.rig),
        this.world.policeCar.rig,
      ],
      this.world.asphaltMat,
      this.inApartment
    );

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updatePlayerOnFoot(dt: number) {
    if (!this.playerRig) return;
    if (this.interactTimer > 0) this.interactTimer = Math.max(0, this.interactTimer - dt);
    if (this.enterExitTimer > 0) this.enterExitTimer = Math.max(0, this.enterExitTimer - dt);
    if (this.stopTimer > 0) this.stopTimer = Math.max(0, this.stopTimer - dt);

    let inputX = this.joyX;
    let inputY = this.joyY;

    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) inputY -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) inputY += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) inputX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) inputX += 1;

    const mag = Math.hypot(inputX, inputY);
    const sprinting =
      (this.sprintHeld ||
        this.sprintToggle ||
        this.heldKeys.has('ShiftLeft') ||
        this.heldKeys.has('ShiftRight')) &&
      this.energy > 4;

    if (mag > 0.08 && !this.talkNpcId) {
      const normX = inputX / Math.max(1, mag);
      const normY = inputY / Math.max(1, mag);

      // Move relative to camera yaw
      _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      _moveDir
        .set(0, 0, 0)
        .addScaledVector(_forward, -normY)
        .addScaledVector(_right, normX);

      const moveLen = _moveDir.length();
      if (moveLen > 0.001) {
        _moveDir.divideScalar(moveLen);
      }

      const targetSpeed = (sprinting ? 7.6 : 3.9) * Math.min(1, mag);
      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, targetSpeed, 10, dt);

      const nextX = this.playerPos.x + _moveDir.x * this.playerSpeed * dt;
      const nextZ = this.playerPos.z + _moveDir.z * this.playerSpeed * dt;
      const resolved = this.resolveCollisions(nextX, nextZ, 0.42);
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;

      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let deltaYaw = targetYaw - this.playerYaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      this.playerYaw += deltaYaw * Math.min(1, dt * 12);

      if (sprinting) {
        this.energy = Math.max(0, this.energy - dt * 3.2);
      }
      soundFX.playFootstep(sprinting);
    } else {
      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, 0, 14, dt);
      if (this.talkNpcId) {
        const npc = this.npcs.find((n) => n.id === this.talkNpcId);
        if (npc) {
          const targetYaw = Math.atan2(npc.x - this.playerPos.x, npc.z - this.playerPos.z);
          let deltaYaw = targetYaw - this.playerYaw;
          while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
          while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
          this.playerYaw += deltaYaw * Math.min(1, dt * 8);
        }
      }
    }

    let yawStep = this.playerYaw - this.prevPlayerYaw;
    while (yawStep > Math.PI) yawStep -= Math.PI * 2;
    while (yawStep < -Math.PI) yawStep += Math.PI * 2;
    this.prevPlayerYaw = this.playerYaw;
    const rawAngularVel = yawStep / Math.max(dt, 0.001);
    this.turnAngularVel = THREE.MathUtils.damp(this.turnAngularVel, rawAngularVel, 10, dt);

    const isMoving = this.playerSpeed > 0.35;
    if (this.wasMoving && !isMoving) {
      this.stopTimer = 0.36;
    }
    this.wasMoving = isMoving;

    const groundY = this.getGroundY(this.playerPos.x, this.playerPos.z);
    this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, groundY, 16, dt);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;

    let pose: HumanAnimPose = 'idle';
    if (this.enterExitTimer > 0) pose = 'enter_exit';
    else if (this.interactTimer > 0) pose = 'interact';
    else if (this.holdingHandsNpcId && !this.talkNpcId) {
      pose = this.playerSpeed > 5.0 ? 'run' : isMoving ? 'hold_hands' : 'hold_hands';
    } else if (this.playerSpeed > 5.0) pose = 'run';
    else if (isMoving) pose = 'walk';
    else if (this.talkNpcId) pose = 'talk';
    else if (Math.abs(this.turnAngularVel) > 1.35) pose = 'turn';
    else if (this.stopTimer > 0) pose = 'stop';

    const turnLean = THREE.MathUtils.clamp(this.turnAngularVel * 0.28, -1.2, 1.2);
    const holdSide = this.holdingHandsNpcId && !this.talkNpcId ? 'right' : null;
    animateHumanRig(this.playerRig, pose, dt, this.playerSpeed / 4, turnLean, holdSide);
  }

  private updateVehicleDriving(dt: number) {
    const v = this.activeVehicle!;
    let throttle = -this.joyY;
    let steer = -this.joyX;

    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) throttle += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) throttle -= 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) steer += 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) steer -= 1;

    throttle = THREE.MathUtils.clamp(throttle, -1, 1);
    steer = THREE.MathUtils.clamp(steer, -1, 1);

    const accel = throttle >= 0 ? 15 : 18;
    const targetSpd = throttle * v.maxSpeed;
    if (Math.abs(throttle) > 0.08) {
      v.speed = THREE.MathUtils.damp(v.speed, targetSpd, accel * 0.25, dt);
    } else {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 2.5, dt);
    }

    if (Math.abs(v.speed) > 0.4) {
      const turnDir = v.speed >= 0 ? 1 : -1;
      v.yaw += steer * v.turnRate * turnDir * dt;
    }

    const vx = Math.sin(v.yaw) * v.speed;
    const vz = Math.cos(v.yaw) * v.speed;
    const resolved = this.resolveCollisions(
      v.root.position.x + vx * dt,
      v.root.position.z + vz * dt,
      v.type === 'car' ? 1.55 : 0.75
    );

    v.root.position.set(resolved.x, 0, resolved.z);
    v.root.rotation.y = v.yaw;

    for (const w of v.wheels) {
      w.rotation.x += v.speed * dt * 2.2 * v.wheelRollDir;
    }

    this.playerPos.set(resolved.x, 0.25, resolved.z);
    this.playerYaw = v.yaw;
    this.playerSpeed = Math.abs(v.speed);

    if (v.type === 'motorcycle' && this.playerRig) {
      this.playerRig.root.position.set(resolved.x, 0.08, resolved.z);
      this.playerRig.root.rotation.y = v.yaw;
      animateHumanRig(this.playerRig, 'sit', dt);
    }

    // Police speeding detection on avenues -> Wanted/Heat system
    const nearAvenue = Math.abs(resolved.x) < 9 || Math.abs(resolved.z) < 9;
    if (Math.abs(v.speed) > 20 && nearAvenue) {
      this.heatPoints = Math.min(100, this.heatPoints + dt * 22);
    }
    if (this.companionNpcId && Math.abs(v.speed) > 2) {
      this.driveCompanionAccum += dt;
    }
  }

  private updateNpcs(dt: number) {
    for (const npc of this.npcs) {
      if (this.inApartment && npc.id !== this.companionNpcId) {
        npc.rig.root.visible = false;
        continue;
      }

      // Companion riding inside player vehicle
      if (this.activeVehicle && npc.id === this.companionNpcId) {
        npc.rig.root.visible = false;
        npc.x = this.playerPos.x + Math.cos(this.playerYaw) * 0.7;
        npc.z = this.playerPos.z - Math.sin(this.playerYaw) * 0.7;
        continue;
      }
      npc.rig.root.visible = true;

      if (this.kissTimer > 0 && npc.id === this.kissNpcId) {
        npc.pose = 'kiss';
        npc.rig.root.position.set(npc.x, this.getGroundY(npc.x, npc.z), npc.z);
        npc.rig.root.rotation.y = npc.yaw;
        animateHumanRig(npc.rig, 'kiss', dt);
        continue;
      }

      if (this.hugTimer > 0 && npc.id === this.hugNpcId) {
        npc.pose = 'hug';
        npc.rig.root.position.set(npc.x, this.getGroundY(npc.x, npc.z), npc.z);
        npc.rig.root.rotation.y = npc.yaw;
        animateHumanRig(npc.rig, 'hug', dt);
        continue;
      }

      if (this.talkNpcId === npc.id) {
        npc.pose = 'talk';
        const targetYaw = Math.atan2(this.playerPos.x - npc.x, this.playerPos.z - npc.z);
        let deltaYaw = targetYaw - npc.yaw;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
        npc.yaw += deltaYaw * Math.min(1, dt * 8);
        npc.rig.root.position.set(npc.x, this.getGroundY(npc.x, npc.z), npc.z);
        npc.rig.root.rotation.y = npc.yaw;
        animateHumanRig(npc.rig, 'talk', dt);
        continue;
      }

      // Holding hands side-by-side walking
      if (this.holdingHandsNpcId === npc.id && !this.inApartment) {
        const sideX = this.playerPos.x + Math.cos(this.playerYaw) * -0.78;
        const sideZ = this.playerPos.z + Math.sin(this.playerYaw) * 0.78;
        const dx = sideX - npc.x;
        const dz = sideZ - npc.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.14) {
          const spd = Math.min(7.2, dist * 5.2);
          npc.x += (dx / dist) * spd * dt;
          npc.z += (dz / dist) * spd * dt;
        }
        let dy = this.playerYaw - npc.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        npc.yaw += dy * Math.min(1, dt * 10);
        npc.pose = 'hold_hands';
        npc.rig.root.position.set(npc.x, this.getGroundY(npc.x, npc.z), npc.z);
        npc.rig.root.rotation.y = npc.yaw;
        animateHumanRig(
          npc.rig,
          'hold_hands',
          dt,
          THREE.MathUtils.clamp(this.playerSpeed / 4, 0, 1.2),
          0,
          'left'
        );
        continue;
      }

      // If this NPC is accompanying the player on a date, drive, or in apartment
      if (this.companionNpcId === npc.id) {
        const dx = this.playerPos.x - npc.x;
        const dz = this.playerPos.z - npc.z;
        const dist = Math.hypot(dx, dz);
        let turnLean = 0;
        if (dist > 2.0) {
          const spd = Math.min(6.4, dist * 2.1);
          npc.x += (dx / dist) * spd * dt;
          npc.z += (dz / dist) * spd * dt;
          const targetYaw = Math.atan2(dx, dz);
          let dy = targetYaw - npc.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          npc.yaw += dy * Math.min(1, dt * 9);
          turnLean = THREE.MathUtils.clamp(dy * 1.4, -0.8, 0.8);
          npc.pose = spd > 4.6 ? 'run' : 'walk';
        } else {
          const targetYaw = Math.atan2(dx, dz);
          let dy = targetYaw - npc.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          npc.yaw += dy * Math.min(1, dt * 6);
          npc.pose = 'idle';
        }
        npc.rig.root.position.set(npc.x, this.getGroundY(npc.x, npc.z), npc.z);
        npc.rig.root.rotation.y = npc.yaw;
        animateHumanRig(npc.rig, npc.pose, dt, 0.9, turnLean);
        continue;
      }

      // Time-of-day scheduled district hub
      const slot = getNpcScheduledSlot(npc.profile, this.timeMinutes);
      npc.homeX = slot.x;
      npc.homeZ = slot.z;

      const dx = npc.targetX - npc.x;
      const dz = npc.targetZ - npc.z;
      const dist = Math.hypot(dx, dz);
      let patrolTurnLean = 0;
      if (dist > 0.45) {
        const walkSpd = Math.hypot(npc.homeX - npc.x, npc.homeZ - npc.z) > 14 ? 2.4 : 1.65;
        const nx = npc.x + (dx / dist) * walkSpd * dt;
        const nz = npc.z + (dz / dist) * walkSpd * dt;
        const resolved = this.resolveCollisions(nx, nz, 0.4);
        npc.x = resolved.x;
        npc.z = resolved.z;
        const targetYaw = Math.atan2(dx, dz);
        let dy = targetYaw - npc.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        npc.yaw += dy * Math.min(1, dt * 8);
        patrolTurnLean = THREE.MathUtils.clamp(dy * 1.2, -0.6, 0.6);
        npc.pose = 'walk';
      } else {
        npc.pose = 'idle';
        npc.waitTimer -= dt;
        if (npc.waitTimer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const r = 1.8 + Math.random() * Math.min(npc.patrolRadius, 6.5);
          const cand = this.resolveCollisions(
            npc.homeX + Math.cos(ang) * r,
            npc.homeZ + Math.sin(ang) * r,
            0.5
          );
          npc.targetX = cand.x;
          npc.targetZ = cand.z;
          npc.waitTimer = 2.5 + Math.random() * 4;
        }
      }

      npc.rig.root.position.set(npc.x, this.getGroundY(npc.x, npc.z), npc.z);
      npc.rig.root.rotation.y = npc.yaw;
      animateHumanRig(npc.rig, npc.pose, dt, 0.7, patrolTurnLean);
    }
  }

  private updatePedestrians(dt: number) {
    for (const p of this.pedestrians) {
      if (this.inApartment) {
        p.rig.root.visible = false;
        continue;
      }
      p.rig.root.visible = true;
      const [tx, tz] = p.waypoints[p.wpIndex];
      const dx = tx - p.x;
      const dz = tz - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.7) {
        p.wpIndex = (p.wpIndex + 1) % p.waypoints.length;
      } else {
        p.x += (dx / dist) * p.speed * dt;
        p.z += (dz / dist) * p.speed * dt;
        const targetYaw = Math.atan2(dx, dz);
        let dy = targetYaw - p.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        p.yaw += dy * Math.min(1, dt * 6);
      }
      p.rig.root.position.set(p.x, 0.16, p.z);
      p.rig.root.rotation.y = p.yaw;
      animateHumanRig(p.rig, 'walk', dt, 0.7);
    }
  }

  private updatePolice(dt: number) {
    if (!this.world) return;
    const pol = this.world.policeCar;
    const waypoints: [number, number][] = [
      [3.4, -36],
      [3.4, 36],
      [-3.4, 36],
      [-3.4, -36],
    ];
    const [tx, tz] = waypoints[pol.patrolIndex];
    const px = pol.rig.root.position.x;
    const pz = pol.rig.root.position.z;
    const dx = tx - px;
    const dz = tz - pz;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.8) {
      pol.patrolIndex = (pol.patrolIndex + 1) % waypoints.length;
    } else {
      const spd = this.wantedLevel > 0 ? 12.5 : pol.speed;
      pol.rig.root.position.x += (dx / dist) * spd * dt;
      pol.rig.root.position.z += (dz / dist) * spd * dt;
      pol.rig.root.rotation.y = Math.atan2(dx, dz);
      for (const w of pol.rig.wheels) {
        w.rotation.x += spd * dt * 2.0 * pol.rig.wheelRollDir;
      }
    }

    // Cool down heat slowly when driving responsibly or on foot
    if (this.playerSpeed < 17) {
      this.heatPoints = Math.max(0, this.heatPoints - dt * 6.5);
    }
    this.wantedLevel = this.heatPoints > 65 ? 2 : this.heatPoints > 28 ? 1 : 0;

    // Alternating police roof lightbars
    const t = this.clock.elapsedTime;
    if (this.wantedLevel > 0) {
      const flash = Math.sin(t * 15) > 0;
      pol.redBarMat.emissiveIntensity = flash ? 2.8 : 0.2;
      pol.blueBarMat.emissiveIntensity = flash ? 0.2 : 2.8;
    } else {
      pol.redBarMat.emissiveIntensity = 0.4;
      pol.blueBarMat.emissiveIntensity = 0.4;
    }
  }

  private updateTraffic(dt: number) {
    if (!this.world) return;
    for (const car of this.world.trafficCars) {
      if (car.axis === 'z') {
        car.rig.root.position.z += car.dir * car.speed * dt;
        if (car.rig.root.position.z > car.limit) car.rig.root.position.z = -car.limit;
        if (car.rig.root.position.z < -car.limit) car.rig.root.position.z = car.limit;
      } else {
        car.rig.root.position.x += car.dir * car.speed * dt;
        if (car.rig.root.position.x > car.limit) car.rig.root.position.x = -car.limit;
        if (car.rig.root.position.x < -car.limit) car.rig.root.position.x = car.limit;
      }
      for (const w of car.rig.wheels) {
        w.rotation.x += car.speed * dt * 2.0 * car.rig.wheelRollDir;
      }
      if (this.activeVehicle && this.screenMode === 'playing') {
        const d = Math.hypot(
          car.rig.root.position.x - this.playerPos.x,
          car.rig.root.position.z - this.playerPos.z
        );
        if (d < 2.2) {
          this.heatPoints = Math.min(100, this.heatPoints + dt * 45);
        }
      }
    }
  }

  private updateHugScene(dt: number) {
    if (!this.playerRig) return;
    animateHumanRig(this.playerRig, 'hug', dt);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.camYaw += dt * 0.35;
  }

  private updateKissScene(dt: number) {
    if (!this.playerRig) return;
    animateHumanRig(this.playerRig, 'kiss', dt);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.camYaw += dt * 0.45;
  }

  private updateRomanticParticles(dt: number) {
    for (let i = 0; i < this.heartParticles.length; i++) {
      const p = this.heartParticles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.y += dt * 3;
      p.mat.opacity = Math.max(0, Math.min(1, p.life / 1.6));
    }
  }

  private updateThirdPersonCamera(dt: number) {
    const isDriving = Boolean(this.activeVehicle);
    const closeRomantic = this.kissTimer > 0 || this.hugTimer > 0;
    const dist = closeRomantic ? 2.4 : isDriving ? 6.6 : this.inApartment ? 3.8 : 4.6;
    const targetHeight = isDriving ? 1.25 : 1.48;
    const shoulderOffset = isDriving || closeRomantic ? 0 : 0.32;

    const horizDist = Math.cos(this.camPitch) * dist;
    const vertDist = Math.sin(this.camPitch) * dist;

    _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    _camTarget.set(
      this.playerPos.x + _right.x * shoulderOffset,
      this.playerPos.y + targetHeight,
      this.playerPos.z + _right.z * shoulderOffset
    );

    _camDesired.set(
      _camTarget.x + Math.sin(this.camYaw) * horizDist,
      _camTarget.y + vertDist,
      _camTarget.z + Math.cos(this.camYaw) * horizDist
    );

    if (this.inApartment && this.world) {
      const cx = this.world.apartmentCenter.x;
      const cz = this.world.apartmentCenter.z;
      _camDesired.x = THREE.MathUtils.clamp(_camDesired.x, cx - 6.4, cx + 6.4);
      _camDesired.z = THREE.MathUtils.clamp(_camDesired.z, cz - 5.4, cz + 5.4);
      _camDesired.y = THREE.MathUtils.clamp(_camDesired.y, 0.8, 3.8);
    } else if (this.world) {
      // Smooth wall-occlusion pullback against large building colliders so camera never clips indoors
      const boxes = this.world.colliders;
      let safeT = 1.0;
      const steps = 8;
      for (let s = 2; s <= steps; s++) {
        const t = s / steps;
        const sx = THREE.MathUtils.lerp(_camTarget.x, _camDesired.x, t);
        const sz = THREE.MathUtils.lerp(_camTarget.z, _camDesired.z, t);
        let blocked = false;
        for (let i = 0; i < boxes.length; i++) {
          const b = boxes[i];
          if (b.maxX - b.minX < 2.2 || b.maxZ - b.minZ < 2.2) continue;
          if (sx >= b.minX - 0.35 && sx <= b.maxX + 0.35 && sz >= b.minZ - 0.35 && sz <= b.maxZ + 0.35) {
            blocked = true;
            break;
          }
        }
        if (blocked) {
          safeT = Math.max(0.28, (s - 1) / steps);
          break;
        }
      }
      if (safeT < 1.0) {
        _camDesired.lerpVectors(_camTarget, _camDesired, safeT);
      }
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 10, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 10, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 10, dt);

    const targetFov = isDriving || this.playerSpeed > 5.0 ? 64 : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(_camTarget);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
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

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.heldKeys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private handleWindowBlur = () => {
    this.heldKeys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.sprintHeld = false;
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    this.sparkleGeo.dispose();
    for (const p of this.heartParticles) {
      p.mat.dispose();
    }
    if (this.assets) {
      for (const pbr of Object.values(this.assets.pbr)) {
        pbr.map.dispose();
        pbr.normalMap.dispose();
        pbr.roughnessMap.dispose();
      }
      this.assets.vehicles.ferrariAo.dispose();
    }
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          m?.dispose();
        }
      }
    });
    this.scene.environment?.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
