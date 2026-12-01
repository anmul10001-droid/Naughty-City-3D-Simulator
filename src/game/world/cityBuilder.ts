import * as THREE from 'three';
import { WorldLocation } from '../../types/game';
import { LoadedCityAssets } from '../assets/assetManager';
import { CityTextureSet } from '../textures';
import { createSportsCoupe, VehicleRig } from '../models/vehicles';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TrafficCar {
  rig: VehicleRig;
  axis: 'x' | 'z';
  lanePos: number;
  dir: 1 | -1;
  speed: number;
  limit: number;
}

export interface PoliceCar {
  rig: VehicleRig;
  redBarMat: THREE.MeshStandardMaterial;
  blueBarMat: THREE.MeshStandardMaterial;
  patrolIndex: number;
  speed: number;
}

export interface CityWorld {
  colliders: ColliderBox[];
  locations: WorldLocation[];
  buildingFacadeMat: THREE.MeshStandardMaterial;
  asphaltMat: THREE.MeshStandardMaterial;
  lampGlowMat: THREE.MeshStandardMaterial;
  lampLights: THREE.PointLight[];
  trafficCars: TrafficCar[];
  policeCar: PoliceCar;
  apartmentCenter: THREE.Vector3;
  apartmentEntryReturnPos: THREE.Vector3;
  apartmentExitTrigger: THREE.Vector3;
}

function createTextSign(label: string, bgHex: string, fgHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fgHex;
  ctx.font = 'bold 46px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function groundObjectFlush(obj: THREE.Object3D, groundY: number) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (Number.isFinite(box.min.y)) {
    obj.position.y += groundY - box.min.y;
  }
}

export function buildCityWorld(
  scene: THREE.Scene,
  textures: CityTextureSet,
  assets: LoadedCityAssets,
  isSoftwareGl: boolean
): CityWorld {
  const colliders: ColliderBox[] = [];
  const lampLights: THREE.PointLight[] = [];
  const trafficCars: TrafficCar[] = [];

  const addCollider = (cx: number, cz: number, w: number, d: number) => {
    colliders.push({
      minX: cx - w / 2 - 0.35,
      maxX: cx + w / 2 + 0.35,
      minZ: cz - d / 2 - 0.35,
      maxZ: cz + d / 2 + 0.35,
    });
  };

  // 1. Photoreal Poly Haven Asphalt Road Network
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420),
    new THREE.MeshStandardMaterial({ color: 0x1a2027, roughness: 0.96 })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  scene.add(outerGround);

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: assets.pbr.asphalt.map,
    normalMap: assets.pbr.asphalt.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: assets.pbr.asphalt.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
  });

  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), asphaltMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.y = 0;
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // Instanced Road Lane Dashes & Crosswalk Stripes
  const dummy = new THREE.Object3D();
  const dashGeo = new THREE.PlaneGeometry(0.18, 2.3);
  dashGeo.rotateX(-Math.PI / 2);
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0xe6be53,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const dashPositions: { x: number; z: number; ry: number }[] = [];
  for (let p = -64; p <= 64; p += 5) {
    if (Math.abs(p) < 8) continue;
    dashPositions.push({ x: 0, z: p, ry: 0 });
    dashPositions.push({ x: p, z: 0, ry: Math.PI / 2 });
  }
  const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashPositions.length);
  dashPositions.forEach((d, idx) => {
    dummy.position.set(d.x, 0.02, d.z);
    dummy.rotation.set(0, d.ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashInst.setMatrixAt(idx, dummy.matrix);
  });
  dashInst.instanceMatrix.needsUpdate = true;
  dashInst.computeBoundingSphere();
  scene.add(dashInst);

  const cwGeo = new THREE.PlaneGeometry(0.52, 2.5);
  cwGeo.rotateX(-Math.PI / 2);
  const cwMat = new THREE.MeshStandardMaterial({
    color: 0xd9dee6,
    roughness: 0.75,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const cwTransforms: { x: number; z: number; ry: number }[] = [];
  for (let s = -4; s <= 4; s += 1.1) {
    [7.2, -7.2].forEach((offset) => {
      cwTransforms.push({ x: s, z: offset, ry: 0 });
      cwTransforms.push({ x: offset, z: s, ry: Math.PI / 2 });
    });
  }
  const cwInst = new THREE.InstancedMesh(cwGeo, cwMat, cwTransforms.length);
  cwTransforms.forEach((c, idx) => {
    dummy.position.set(c.x, 0.02, c.z);
    dummy.rotation.set(0, c.ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cwInst.setMatrixAt(idx, dummy.matrix);
  });
  cwInst.instanceMatrix.needsUpdate = true;
  cwInst.computeBoundingSphere();
  scene.add(cwInst);

  // 2. Photoreal Poly Haven Concrete Pavement Sidewalks + Parking Area
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: assets.pbr.concrete.map,
    normalMap: assets.pbr.concrete.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: assets.pbr.concrete.roughnessMap,
    roughness: 1.0,
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x626770, roughness: 0.78 });

  const blockOffsets = [
    { x: -28, z: -28 },
    { x: 28, z: -28 },
    { x: -28, z: 28 },
    { x: 28, z: 28 },
  ];

  blockOffsets.forEach(({ x, z }) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(42.35, 0.14, 42.35), curbMat);
    curb.position.set(x, 0.07, z);
    curb.receiveShadow = true;
    scene.add(curb);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(42, 0.16, 42), sidewalkMat);
    pad.position.set(x, 0.08, z);
    pad.receiveShadow = true;
    scene.add(pad);
  });

  // Dedicated Parking Area (along SE Avenue beside Vogue & Co.)
  const parkingAsphalt = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.04, 18), asphaltMat);
  parkingAsphalt.position.set(11.4, 0.165, 27);
  parkingAsphalt.receiveShadow = true;
  scene.add(parkingAsphalt);

  const stallLineGeo = new THREE.PlaneGeometry(5.4, 0.14);
  stallLineGeo.rotateX(-Math.PI / 2);
  const stallInst = new THREE.InstancedMesh(stallLineGeo, cwMat, 5);
  const stopGeo = new THREE.BoxGeometry(0.24, 0.14, 1.8);
  const stopInst = new THREE.InstancedMesh(stopGeo, curbMat, 4);

  for (let i = 0; i < 5; i++) {
    const zPos = 19.8 + i * 3.6;
    dummy.position.set(11.4, 0.19, zPos);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    stallInst.setMatrixAt(i, dummy.matrix);

    if (i < 4) {
      dummy.position.set(13.6, 0.25, zPos + 1.8);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      stopInst.setMatrixAt(i, dummy.matrix);
    }
  }
  stallInst.instanceMatrix.needsUpdate = true;
  stopInst.instanceMatrix.needsUpdate = true;
  stallInst.computeBoundingSphere();
  stopInst.computeBoundingSphere();
  scene.add(stallInst, stopInst);

  // Real Ferrari 458 parked sedans in the parking bay
  const parked1 = createSportsCoupe('parked_1', 'Parked Coupe', '#2b3648', assets, isSoftwareGl);
  parked1.root.position.set(11.6, 0.18, 21.6);
  parked1.root.rotation.y = Math.PI / 2;
  scene.add(parked1.root);
  addCollider(11.6, 21.6, 4.4, 2.0);

  const parked2 = createSportsCoupe('parked_2', 'Parked Coupe', '#c2c8d1', assets, isSoftwareGl);
  parked2.root.position.set(11.6, 0.18, 28.8);
  parked2.root.rotation.y = Math.PI / 2;
  scene.add(parked2.root);
  addCollider(11.6, 28.8, 4.4, 2.0);

  // 3. PBR Architectural Building Materials (Poly Haven Brick + Facade Normal/Roughness)
  const buildingFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.facadeDayMap,
    normalMap: textures.facadeNormalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.facadeRoughnessMap,
    roughness: 1.0,
    metalness: 0.35,
    emissive: 0xffd599,
    emissiveMap: textures.facadeNightEmissiveMap,
    emissiveIntensity: 0.16,
  });

  const brickMat = new THREE.MeshStandardMaterial({
    map: assets.pbr.brick.map,
    normalMap: assets.pbr.brick.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: assets.pbr.brick.roughnessMap,
    roughness: 1.0,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1c2028,
    roughness: 0.38,
    metalness: 0.65,
  });

  const lobbyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x26384d,
    emissive: 0xffc67a,
    emissiveIntensity: 0.28,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
  });

  const windowFrameMat = new THREE.MeshStandardMaterial({
    color: 0x191d24,
    roughness: 0.45,
    metalness: 0.55,
  });

  // LOD-enabled Architectural Building Builder with 3D Windows & Structural Columns
  const createBuilding = (opts: {
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    useBrick?: boolean;
    signText?: string;
    signBg?: string;
    signFg?: string;
    signFace?: 'front' | 'back' | 'left' | 'right';
    awningColor?: string;
  }) => {
    const lod = new THREE.LOD();
    lod.position.set(opts.x, 0.16, opts.z);

    const highGrp = new THREE.Group();

    const podiumCore = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w - 0.35, 3.8, opts.d - 0.35),
      lobbyGlassMat
    );
    podiumCore.position.y = 1.9;
    highGrp.add(podiumCore);

    const colPositions = [
      [-opts.w / 2, -opts.d / 2],
      [opts.w / 2, -opts.d / 2],
      [-opts.w / 2, opts.d / 2],
      [opts.w / 2, opts.d / 2],
      [0, opts.d / 2],
      [0, -opts.d / 2],
    ];
    colPositions.forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.9, 0.65), darkTrimMat);
      col.position.set(cx, 1.95, cz);
      col.castShadow = true;
      highGrp.add(col);
    });

    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w + 0.45, 0.52, opts.d + 0.45),
      darkTrimMat
    );
    fascia.position.y = 3.85;
    fascia.castShadow = true;
    highGrp.add(fascia);

    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w, opts.h, opts.d),
      opts.useBrick ? brickMat : buildingFacadeMat
    );
    tower.position.y = 4.1 + opts.h / 2;
    tower.castShadow = true;
    tower.receiveShadow = true;
    highGrp.add(tower);

    // Real 3D framed windows on brick buildings so brick facades have true glass depth
    if (opts.useBrick) {
      const winFloors = Math.min(4, Math.floor(opts.h / 3.4));
      for (let f = 0; f < winFloors; f++) {
        const wy = 6.0 + f * 3.4;
        for (let wx = -opts.w * 0.3; wx <= opts.w * 0.31; wx += opts.w * 0.3) {
          [-1, 1].forEach((side) => {
            const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.95, 0.16), windowFrameMat);
            frame.position.set(wx, wy, side * (opts.d / 2 + 0.05));
            highGrp.add(frame);

            const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.7), lobbyGlassMat);
            pane.position.set(wx, wy, side * (opts.d / 2 + 0.14));
            if (side < 0) pane.rotation.y = Math.PI;
            highGrp.add(pane);
          });
        }
      }
    }

    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w + 0.55, 0.48, opts.d + 0.55),
      darkTrimMat
    );
    cornice.position.y = 4.1 + opts.h + 0.24;
    highGrp.add(cornice);

    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w * 0.42, 1.6, opts.d * 0.42),
      darkTrimMat
    );
    hvac.position.y = 4.1 + opts.h + 1.25;
    highGrp.add(hvac);

    if (opts.signText) {
      const signTex = createTextSign(
        opts.signText,
        opts.signBg || '#14171f',
        opts.signFg || '#f5d287'
      );
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(opts.w * 0.72, 6.2), 1.35),
        new THREE.MeshStandardMaterial({
          map: signTex,
          emissiveMap: signTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.6,
          roughness: 0.25,
        })
      );
      const face = opts.signFace || 'front';
      if (face === 'front') {
        signMesh.position.set(0, 3.85, opts.d / 2 + 0.26);
      } else if (face === 'back') {
        signMesh.position.set(0, 3.85, -opts.d / 2 - 0.26);
        signMesh.rotation.y = Math.PI;
      } else if (face === 'right') {
        signMesh.position.set(opts.w / 2 + 0.26, 3.85, 0);
        signMesh.rotation.y = Math.PI / 2;
      } else {
        signMesh.position.set(-opts.w / 2 - 0.26, 3.85, 0);
        signMesh.rotation.y = -Math.PI / 2;
      }
      highGrp.add(signMesh);
    }

    if (opts.awningColor) {
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(opts.w * 0.62, 0.16, 2.2),
        new THREE.MeshStandardMaterial({ color: opts.awningColor, roughness: 0.68 })
      );
      awning.position.set(0, 2.75, opts.d / 2 + 1.1);
      awning.rotation.x = 0.2;
      awning.castShadow = true;
      highGrp.add(awning);
    }

    lod.addLevel(highGrp, 0);

    const lowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w, opts.h + 4.1, opts.d),
      opts.useBrick ? brickMat : buildingFacadeMat
    );
    lowMesh.position.y = (opts.h + 4.1) / 2;
    lod.addLevel(lowMesh, 68);

    scene.add(lod);
    addCollider(opts.x, opts.z, opts.w + 0.5, opts.d + 0.5);
  };

  // NW Quadrant
  createBuilding({
    x: -22,
    z: -18,
    w: 12,
    d: 10,
    h: 24,
    signText: 'SKYLINE RESIDENCES',
    signBg: '#121824',
    signFg: '#e8c476',
    signFace: 'front',
    awningColor: '#1f293d',
  });
  createBuilding({ x: -38, z: -20, w: 11, d: 12, h: 18, useBrick: true });
  createBuilding({ x: -24, z: -36, w: 14, d: 11, h: 28 });
  createBuilding({ x: -40, z: -38, w: 12, d: 11, h: 21 });

  // NE Quadrant
  createBuilding({
    x: 20,
    z: -18,
    w: 11,
    d: 10,
    h: 16,
    useBrick: true,
    signText: 'BISTRO NOIR',
    signBg: '#1a1114',
    signFg: '#f4c78e',
    signFace: 'front',
    awningColor: '#5c1925',
  });
  createBuilding({
    x: 36,
    z: -19,
    w: 12,
    d: 10,
    h: 22,
    signText: 'GALLERY ROW',
    signBg: '#1b1d24',
    signFg: '#e2e8f0',
    signFace: 'left',
  });
  createBuilding({ x: 24, z: -36, w: 13, d: 11, h: 26 });
  createBuilding({ x: 40, z: -37, w: 11, d: 11, h: 19, useBrick: true });

  // SW Quadrant: Café Solis + Real Poly Haven Cafe Sets & Espresso Cart
  createBuilding({
    x: -18,
    z: 18,
    w: 10,
    d: 9,
    h: 12,
    useBrick: true,
    signText: 'CAFÉ SOLIS',
    signBg: '#2b1d14',
    signFg: '#f7d59c',
    signFace: 'back',
  });

  // Real Poly Haven Espresso Coffee Cart
  const coffeeCart = assets.props.coffeeCart.scene.clone(true);
  coffeeCart.position.set(-14.6, 0.16, 11.4);
  coffeeCart.rotation.y = Math.PI * 0.2;
  groundObjectFlush(coffeeCart, 0.16);
  scene.add(coffeeCart);
  addCollider(-14.6, 11.4, 1.6, 1.0);

  // Real Poly Haven Outdoor Patio Table & Chair Sets
  [
    { x: -11.6, z: 12.8, ry: 0.35 },
    { x: -11.6, z: 16.5, ry: -0.4 },
  ].forEach((pos) => {
    const patioSet = assets.props.cafeSet.scene.clone(true);
    patioSet.position.set(pos.x, 0.16, pos.z);
    patioSet.rotation.y = pos.ry;
    groundObjectFlush(patioSet, 0.16);
    scene.add(patioSet);
  });

  // Central Park Lawn (Poly Haven Leafy Grass), Fountain & Real Poly Haven Wooden Benches
  const parkLawn = new THREE.Mesh(
    new THREE.BoxGeometry(22, 0.06, 22),
    new THREE.MeshStandardMaterial({
      map: assets.pbr.grass.map,
      normalMap: assets.pbr.grass.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: assets.pbr.grass.roughnessMap,
      roughness: 1.0,
    })
  );
  parkLawn.position.set(-34, 0.18, 31);
  parkLawn.receiveShadow = true;
  scene.add(parkLawn);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9da3ab, roughness: 0.72 });
  const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.65, 28), stoneMat);
  fountainBase.position.set(-34, 0.5, 31);
  fountainBase.castShadow = true;
  fountainBase.receiveShadow = true;
  scene.add(fountainBase);

  const waterPool = new THREE.Mesh(
    new THREE.CylinderGeometry(2.85, 2.85, 0.1, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0x2679a3,
      roughness: 0.06,
      metalness: 0.18,
      clearcoat: 1.0,
    })
  );
  waterPool.position.set(-34, 0.82, 31);
  scene.add(waterPool);

  const fountainSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 1.9, 16), stoneMat);
  fountainSpire.position.set(-34, 1.45, 31);
  fountainSpire.castShadow = true;
  scene.add(fountainSpire);
  addCollider(-34, 31, 6.2, 6.2);

  // Real Poly Haven Painted Wooden Park Benches
  [
    { x: -28.2, z: 31, ry: -Math.PI / 2 },
    { x: -39.8, z: 31, ry: Math.PI / 2 },
    { x: -34, z: 25.2, ry: 0 },
  ].forEach((b) => {
    const bench = assets.props.parkBench.scene.clone(true);
    bench.scale.setScalar(1.35);
    bench.position.set(b.x, 0.2, b.z);
    bench.rotation.y = b.ry;
    groundObjectFlush(bench, 0.2);
    scene.add(bench);
  });

  // Real Poly Haven Photogrammetry Shrubs around Central Park & Cafe Solis
  const shrubCoords: [number, number, number][] = [
    [-25.5, 23.5, 1.15],
    [-42.5, 23.5, 1.2],
    [-42.5, 38.5, 1.1],
    [-25.5, 38.5, 1.2],
    [-14.2, 22.8, 0.95],
    [-19.5, 12.2, 0.9],
    [15.2, -13.5, 0.9],
    [24.5, -13.5, 0.95],
  ];
  shrubCoords.forEach(([sx, sz, sc], idx) => {
    const shrub = assets.props.shrub.scene.clone(true);
    shrub.scale.setScalar(sc);
    shrub.position.set(sx, 0.16, sz);
    shrub.rotation.y = idx * 1.4;
    groundObjectFlush(shrub, 0.16);
    scene.add(shrub);
  });

  // SE Quadrant
  createBuilding({
    x: 20,
    z: 18,
    w: 11,
    d: 10,
    h: 15,
    signText: 'VOGUE & CO.',
    signBg: '#121216',
    signFg: '#f5e6cc',
    signFace: 'back',
    awningColor: '#262933',
  });
  createBuilding({
    x: 37,
    z: 20,
    w: 12,
    d: 11,
    h: 25,
    signText: 'VELVET LOUNGE',
    signBg: '#1c0b24',
    signFg: '#f472b6',
    signFace: 'left',
  });
  createBuilding({ x: 22, z: 36, w: 12, d: 11, h: 20, useBrick: true });
  createBuilding({ x: 38, z: 37, w: 13, d: 11, h: 30 });

  // Outer Horizon Skyline Silhouettes
  const outerPositions = [
    [-72, -32, 26],
    [-72, 24, 22],
    [72, -28, 30],
    [72, 28, 24],
    [-30, -72, 28],
    [28, -72, 24],
    [-28, 72, 22],
    [32, 72, 28],
  ];
  outerPositions.forEach(([x, z, h]) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(16, h, 16), buildingFacadeMat);
    tower.position.set(x, h / 2, z);
    scene.add(tower);
  });

  // 4. LOD-Wrapped Street Trees using Poly Haven Real Bark PBR Texture
  const treeCoords: [number, number][] = [
    [-43, 21],
    [-43, 30],
    [-43, 40],
    [-34, 41],
    [-25, 40],
    [-25, 22],
    [-10, 26],
    [-10, 38],
    [10, 26],
    [10, -26],
    [-10, -26],
    [29, 10],
    [-29, 10],
    [29, -10],
    [-29, -10],
    [-45, -10],
    [45, 10],
    [45, -10],
    [-10, -42],
    [10, -42],
    [10, 42],
    [-10, 42],
  ];

  const barkMat = new THREE.MeshStandardMaterial({
    map: assets.pbr.bark.map,
    normalMap: assets.pbr.bark.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: assets.pbr.bark.roughnessMap,
    roughness: 1.0,
  });
  const leafCardMat = new THREE.MeshStandardMaterial({
    map: textures.leafClusterMap,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  const lowCanopyMat = new THREE.MeshStandardMaterial({ color: 0x35692e, roughness: 0.9 });

  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.25, 2.5, 10);
  trunkGeo.translate(0, 1.25, 0);
  const branchGeo = new THREE.CylinderGeometry(0.06, 0.11, 1.5, 8);
  branchGeo.translate(0, 0.75, 0);
  const leafPlaneGeo = new THREE.PlaneGeometry(2.1, 2.1);

  treeCoords.forEach(([tx, tz], idx) => {
    const lod = new THREE.LOD();
    const scale = 0.9 + ((idx * 13) % 8) * 0.04;
    lod.position.set(tx, 0.16, tz);
    lod.scale.setScalar(scale);
    lod.rotation.y = idx * 1.1;

    const treeHigh = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    trunk.castShadow = true;
    treeHigh.add(trunk);

    for (let b = 0; b < 3; b++) {
      const bYaw = (b / 3) * Math.PI * 2;
      const branch = new THREE.Mesh(branchGeo, barkMat);
      branch.position.set(0, 1.9, 0);
      branch.rotation.z = 0.52;
      branch.rotation.y = bYaw;
      treeHigh.add(branch);

      const cx = Math.cos(bYaw) * 0.72;
      const cz = Math.sin(bYaw) * 0.72;
      const cy = 3.05 + (b % 2) * 0.35;

      for (let p = 0; p < 3; p++) {
        const card = new THREE.Mesh(leafPlaneGeo, leafCardMat);
        card.position.set(cx, cy, cz);
        card.rotation.y = (p / 3) * Math.PI + b * 0.4;
        card.rotation.x = (p - 1) * 0.32;
        card.castShadow = !isSoftwareGl;
        treeHigh.add(card);
      }
    }

    for (let p = 0; p < 3; p++) {
      const topCard = new THREE.Mesh(leafPlaneGeo, leafCardMat);
      topCard.position.set(0, 3.85, 0);
      topCard.rotation.y = (p / 3) * Math.PI;
      topCard.rotation.x = 0.25;
      topCard.castShadow = !isSoftwareGl;
      treeHigh.add(topCard);
    }
    lod.addLevel(treeHigh, 0);

    const treeLow = new THREE.Group();
    treeLow.add(new THREE.Mesh(trunkGeo, barkMat));
    const lowCanopy = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.4, 7), lowCanopyMat);
    lowCanopy.position.y = 3.4;
    treeLow.add(lowCanopy);
    lod.addLevel(treeLow, 48);

    scene.add(lod);
  });

  // 5. Real Poly Haven Cast-Iron Street Lamps (street_lamp_01) with Night Bulb Glow
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffc970,
    emissiveIntensity: 0.35,
    roughness: 0.18,
  });

  const lampPositions: [number, number, boolean][] = [
    [-8.5, -8.5, true],
    [8.5, -8.5, true],
    [-8.5, 8.5, true],
    [8.5, 8.5, true],
    [-8.5, -28, false],
    [8.5, -28, false],
    [-8.5, 28, false],
    [8.5, 28, false],
    [-28, -8.5, false],
    [28, -8.5, false],
    [-28, 8.5, false],
    [28, 8.5, false],
  ];

  lampPositions.forEach(([lx, lz, hasLight]) => {
    const lamp = assets.props.streetLamp.scene.clone(true);
    lamp.scale.setScalar(1.12);
    lamp.position.set(lx, 0.16, lz);
    lamp.rotation.y = lx < 0 ? Math.PI / 2 : -Math.PI / 2;
    lamp.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        const swapped = mats.map((mat) =>
          mat?.name?.includes('bulb') ? lampGlowMat : mat
        );
        m.material = Array.isArray(m.material) ? swapped : swapped[0];
      }
    });
    groundObjectFlush(lamp, 0.16);
    scene.add(lamp);

    if (hasLight) {
      const pl = new THREE.PointLight(0xffcb78, 0, 22, 1.8);
      pl.position.set(lx, 4.1, lz);
      scene.add(pl);
      lampLights.push(pl);
    }
  });

  // 6. Real Ferrari 458 Traffic Cars
  const trafficSpecs: { axis: 'x' | 'z'; lane: number; dir: 1 | -1; color: string; pos: number }[] = [
    { axis: 'z', lane: -3.4, dir: 1, color: '#2b3648', pos: -45 },
    { axis: 'z', lane: 3.4, dir: -1, color: '#691924', pos: 40 },
    { axis: 'x', lane: 3.4, dir: 1, color: '#1d3b32', pos: -35 },
    { axis: 'x', lane: -3.4, dir: -1, color: '#474b54', pos: 48 },
  ];

  trafficSpecs.forEach((spec, idx) => {
    const car = createSportsCoupe(
      `traffic_${idx}`,
      'City Coupe',
      spec.color,
      assets,
      isSoftwareGl
    );
    if (spec.axis === 'z') {
      car.root.position.set(spec.lane, 0, spec.pos);
      car.root.rotation.y = spec.dir === 1 ? 0 : Math.PI;
    } else {
      car.root.position.set(spec.pos, 0, spec.lane);
      car.root.rotation.y = spec.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    }
    scene.add(car.root);
    trafficCars.push({
      rig: car,
      axis: spec.axis,
      lanePos: spec.lane,
      dir: spec.dir,
      speed: 7.5 + idx * 1.1,
      limit: 68,
    });
  });

  // 6b. Metro Police Patrol Cruiser with Red/Blue Roof Lightbar
  const policeRig = createSportsCoupe(
    'police_cruiser',
    'Metro Police Cruiser',
    '#141a24',
    assets,
    isSoftwareGl
  );
  const redBarMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff2222,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const blueBarMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const barGroup = new THREE.Group();
  barGroup.position.set(0, 1.24, -0.05);
  const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.16), redBarMat);
  redPod.position.x = -0.22;
  const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.16), blueBarMat);
  bluePod.position.x = 0.22;
  barGroup.add(redPod, bluePod);
  policeRig.root.add(barGroup);
  policeRig.root.position.set(3.4, 0, -24);
  scene.add(policeRig.root);
  const policeCar: PoliceCar = {
    rig: policeRig,
    redBarMat,
    blueBarMat,
    patrolIndex: 0,
    speed: 9.2,
  };

  // 7. Furnished Player Penthouse Interior Suite (Poly Haven Hardwood + Real Sofa & Table)
  const apartmentCenter = new THREE.Vector3(220, 0, 0);
  const aptGroup = new THREE.Group();
  aptGroup.position.copy(apartmentCenter);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(14, 0.2, 12),
    new THREE.MeshStandardMaterial({
      map: assets.pbr.wood.map,
      normalMap: assets.pbr.wood.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: assets.pbr.wood.roughnessMap,
      roughness: 1.0,
    })
  );
  floor.position.y = 0.05;
  floor.receiveShadow = true;
  aptGroup.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85 });
  const accentWallMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.72 });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 4.2, 0.25), accentWallMat);
  backWall.position.set(0, 2.2, -6);
  aptGroup.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 12), wallMat);
  leftWall.position.set(-7, 2.2, 0);
  aptGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 12), wallMat);
  rightWall.position.set(7, 2.2, 0);
  aptGroup.add(rightWall);

  const windowFrame = new THREE.Mesh(
    new THREE.PlaneGeometry(13.6, 3.8),
    new THREE.MeshStandardMaterial({
      color: 0x89a8c9,
      transparent: true,
      opacity: 0.18,
      roughness: 0.1,
    })
  );
  windowFrame.position.set(0, 2.1, 5.95);
  windowFrame.rotation.y = Math.PI;
  aptGroup.add(windowFrame);

  for (let i = -3; i <= 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(5, 16 + Math.abs(i) * 4, 5), buildingFacadeMat);
    b.position.set(i * 7, 2, 22 + Math.abs(i) * 2);
    aptGroup.add(b);
  }

  // Real Poly Haven Penthouse Sofa & Modern Coffee Table
  const sofa = assets.props.sofa.scene.clone(true);
  sofa.scale.setScalar(1.35);
  sofa.position.set(-2.5, 0.15, -1.7);
  groundObjectFlush(sofa, 0.15);
  aptGroup.add(sofa);

  const coffeeTbl = assets.props.coffeeTable.scene.clone(true);
  coffeeTbl.scale.setScalar(1.25);
  coffeeTbl.position.set(-2.5, 0.15, 0.1);
  coffeeTbl.rotation.y = Math.PI / 2;
  groundObjectFlush(coffeeTbl, 0.15);
  aptGroup.add(coffeeTbl);

  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 3.1), darkTrimMat);
  bedFrame.position.set(3.4, 0.38, -3.5);
  aptGroup.add(bedFrame);

  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.34, 2.9),
    new THREE.MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.9 })
  );
  mattress.position.set(3.4, 0.72, -3.45);
  aptGroup.add(mattress);

  const duvet = new THREE.Mesh(
    new THREE.BoxGeometry(2.44, 0.36, 1.9),
    new THREE.MeshStandardMaterial({ color: 0x5c2734, roughness: 0.86 })
  );
  duvet.position.set(3.4, 0.74, -2.9);
  aptGroup.add(duvet);

  const aptLight = new THREE.PointLight(0xffcf94, 2.8, 22, 1.4);
  aptLight.position.set(0, 3.6, -1);
  aptGroup.add(aptLight);

  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x3e2a1f,
    emissive: 0x3b2a14,
    emissiveIntensity: 0.35,
  });
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 0.2), doorMat);
  exitDoor.position.set(-5.2, 1.45, -5.85);
  aptGroup.add(exitDoor);

  scene.add(aptGroup);

  const locations: WorldLocation[] = [
    {
      id: 'apartment',
      name: 'Skyline Residences (Your Penthouse)',
      category: 'apartment',
      x: -22,
      z: -11.5,
      interactRadius: 3.4,
      description: 'Your luxury downtown penthouse overlooking the skyline.',
      actionLabel: 'Enter Penthouse',
    },
    {
      id: 'cafe_solis',
      name: 'Café Solis',
      category: 'cafe',
      x: -12.5,
      z: 14.5,
      interactRadius: 3.8,
      description: 'Warm espresso patio beside Central Park—ideal for casual coffee dates.',
      actionLabel: 'Order Latte ($12) / Date Spot',
    },
    {
      id: 'bistro_noir',
      name: 'Bistro Noir',
      category: 'restaurant',
      x: 20,
      z: -11.5,
      interactRadius: 3.6,
      description: 'Candlelit modern bistro known for evening dinners and jazz.',
      actionLabel: 'Dine & Unwind ($35)',
    },
    {
      id: 'vogue_shop',
      name: 'Vogue & Co. Boutique',
      category: 'shop',
      x: 20,
      z: 11.5,
      interactRadius: 3.6,
      description: 'Luxury gift boutique selling roses, silk scarves, and fine jewelry.',
      actionLabel: 'Open Gift Boutique',
    },
    {
      id: 'velvet_club',
      name: 'Velvet Lounge Club',
      category: 'club',
      x: 29.8,
      z: 19.5,
      interactRadius: 4.0,
      description: 'Upscale downtown nightclub with live DJ sets, cocktails, and neon ambiance.',
      actionLabel: 'Enter Velvet Lounge ($25)',
    },
    {
      id: 'central_park',
      name: 'Central Park Fountain',
      category: 'park',
      x: -34,
      z: 25,
      interactRadius: 4.5,
      description: 'Quiet stone fountain surrounded by trees and park benches.',
      actionLabel: 'Rest & Recharge Energy',
    },
  ];

  return {
    colliders,
    locations,
    buildingFacadeMat,
    asphaltMat,
    lampGlowMat,
    lampLights,
    trafficCars,
    policeCar,
    apartmentCenter,
    apartmentEntryReturnPos: new THREE.Vector3(-22, 0, -9.8),
    apartmentExitTrigger: new THREE.Vector3(214.8, 0, -5.0),
  };
}
