import * as THREE from 'three';
import { LoadedCityAssets } from '../assets/assetManager';

export interface VehicleRig {
  id: string;
  name: string;
  type: 'car' | 'motorcycle';
  root: THREE.Group;
  wheels: THREE.Object3D[];
  wheelRollDir: 1 | -1;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  speed: number;
  yaw: number;
  maxSpeed: number;
  turnRate: number;
}

export function createSportsCoupe(
  id: string,
  name: string,
  paintColor: string,
  assets: LoadedCityAssets,
  isSoftwareGl: boolean
): VehicleRig {
  const root = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: 0.78,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    metalness: 0.2,
    roughness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.65,
    transparent: true,
    opacity: isSoftwareGl ? 0.45 : 0.88,
    clearcoat: 1.0,
    envMapIntensity: 1.4,
  });

  const detailMat = new THREE.MeshStandardMaterial({
    color: 0xdce0e8,
    metalness: 0.95,
    roughness: 0.16,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e8,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.45,
    roughness: 0.12,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xd11818,
    emissive: 0xff2222,
    emissiveIntensity: 0.55,
    roughness: 0.18,
  });

  // Ferrari 458 baked ambient occlusion shadow plane
  const aoShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4),
    new THREE.MeshBasicMaterial({
      map: assets.vehicles.ferrariAo,
      blending: THREE.MultiplyBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  aoShadow.rotation.x = -Math.PI / 2;
  aoShadow.position.y = 0.015;
  root.add(aoShadow);

  const carModel = assets.vehicles.ferrari.scene.clone(true);

  // Align ferrari (-Z forward in source GLB) to +Z forward for our driving physics
  const modelPivot = new THREE.Group();
  modelPivot.rotation.y = Math.PI;
  modelPivot.add(carModel);
  root.add(modelPivot);

  const wheels: THREE.Object3D[] = [];
  const wheelNames = new Set(['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']);

  carModel.traverse((obj) => {
    if (wheelNames.has(obj.name)) {
      wheels.push(obj);
    }

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const swapMat = (m: THREE.Material): THREE.Material => {
        const mName = m.name || '';
        if (mName === 'Body_Color' || mName === '_0098_DodgerBlue') return paintMat;
        if (mName === 'Glass_Gray') return glassMat;
        if (mName === 'metal_chrome' || mName === 'metal_gray') return detailMat;
        if (
          mName === 'Projector_Glass' ||
          mName === 'Turn_Signal_LED' ||
          mesh.name === 'lights' ||
          mesh.name === 'leds'
        ) {
          return headlightMat;
        }
        if (
          mName === 'Taillight_Glass' ||
          mesh.name === 'lights_red' ||
          mesh.name === 'steering_red_lights'
        ) {
          return taillightMat;
        }
        return m;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(swapMat);
      } else if (mesh.material) {
        mesh.material = swapMat(mesh.material);
      }
    }
  });

  return {
    id,
    name,
    type: 'car',
    root,
    wheels,
    wheelRollDir: -1,
    headlightMat,
    taillightMat,
    speed: 0,
    yaw: 0,
    maxSpeed: 24,
    turnRate: 2.3,
  };
}

export function createStreetMotorcycle(
  id: string,
  name: string,
  paintColor: string,
  contactShadowMap: THREE.Texture
): VehicleRig {
  const root = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: 0.82,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e6ee,
    metalness: 0.96,
    roughness: 0.12,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c20,
    roughness: 0.55,
    metalness: 0.5,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x151517,
    roughness: 0.78,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x141518,
    roughness: 0.85,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffebb8,
    emissiveIntensity: 0.45,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xb51b1b,
    emissive: 0xff2222,
    emissiveIntensity: 0.5,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 2.6),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  // Sculpted motorcycle frame & engine block
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.58), chromeMat);
  engine.position.set(0, 0.46, 0.02);
  engine.castShadow = true;
  root.add(engine);

  const tankShape = new THREE.Shape();
  tankShape.moveTo(-0.32, 0);
  tankShape.quadraticCurveTo(-0.12, 0.24, 0.18, 0.22);
  tankShape.quadraticCurveTo(0.36, 0.18, 0.38, 0.02);
  tankShape.lineTo(-0.32, 0);
  const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  tankGeo.center();
  tankGeo.rotateY(Math.PI / 2);
  const fuelTank = new THREE.Mesh(tankGeo, paintMat);
  fuelTank.position.set(0, 0.82, 0.2);
  fuelTank.castShadow = true;
  root.add(fuelTank);

  const fairing = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 16), paintMat);
  fairing.rotation.x = Math.PI * 0.44;
  fairing.scale.set(0.9, 1, 0.72);
  fairing.position.set(0, 0.84, 0.64);
  root.add(fairing);

  const windscreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI, 0, Math.PI * 0.5),
    new THREE.MeshPhysicalMaterial({
      color: 0x101824,
      roughness: 0.05,
      clearcoat: 1,
      transparent: true,
      opacity: 0.7,
    })
  );
  windscreen.position.set(0, 0.96, 0.62);
  windscreen.rotation.x = -0.6;
  root.add(windscreen);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.68), seatMat);
  seat.position.set(0, 0.76, -0.34);
  seat.rotation.x = 0.08;
  root.add(seat);

  [-0.08, 0.08].forEach((fx) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.78, 12), chromeMat);
    fork.position.set(fx, 0.66, 0.66);
    fork.rotation.x = -0.34;
    root.add(fork);
  });

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 10), frameMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.02, 0.52);
  root.add(handlebar);

  [-0.31, 0.31].forEach((mx) => {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.04), frameMat);
    mir.position.set(mx, 1.08, 0.54);
    root.add(mir);
  });

  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), headlightMat);
  headlight.position.set(0, 0.88, 0.79);
  root.add(headlight);

  const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.06), taillightMat);
  taillight.position.set(0, 0.78, -0.78);
  root.add(taillight);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 0.76, 12), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.22, 0.34, -0.35);
  root.add(exhaust);

  const wheels: THREE.Object3D[] = [];
  [0.78, -0.74].forEach((z) => {
    const wg = new THREE.Group();
    wg.position.set(0, 0.34, z);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.078, 12, 26), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 16), chromeMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);
    root.add(wg);
    wheels.push(wg);
  });

  return {
    id,
    name,
    type: 'motorcycle',
    root,
    wheels,
    wheelRollDir: 1,
    headlightMat,
    taillightMat,
    speed: 0,
    yaw: 0,
    maxSpeed: 26,
    turnRate: 2.8,
  };
}
