import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface PbrTextureSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface LoadedCityAssets {
  pbr: {
    asphalt: PbrTextureSet;
    concrete: PbrTextureSet;
    brick: PbrTextureSet;
    grass: PbrTextureSet;
    wood: PbrTextureSet;
    bark: PbrTextureSet;
  };
  characters: {
    malePlayer: GLTF;
    maleAlt: GLTF;
    femaleElena: GLTF;
    femaleSophia: GLTF;
    femaleMaya: GLTF;
  };
  animations: {
    mIdle: THREE.AnimationClip;
    mWalk: THREE.AnimationClip;
    mRun: THREE.AnimationClip;
    mTalk: THREE.AnimationClip;
    fIdle: THREE.AnimationClip;
    fWalk: THREE.AnimationClip;
    fRun: THREE.AnimationClip;
    fTalk: THREE.AnimationClip;
  };
  vehicles: {
    ferrari: GLTF;
    ferrariAo: THREE.Texture;
  };
  props: {
    streetLamp: GLTF;
    cafeSet: GLTF;
    parkBench: GLTF;
    sofa: GLTF;
    coffeeTable: GLTF;
    coffeeCart: GLTF;
    shrub: GLTF;
  };
}

function sanitizeRpmClip(clip: THREE.AnimationClip, lockHorizontalRoot = true): THREE.AnimationClip {
  const cloned = clip.clone();
  for (const track of cloned.tracks) {
    // Strip scale tracks so character proportions never warp
    if (track.name.endsWith('.scale')) {
      track.values = new Float32Array(track.values.length).fill(1);
    }
    if (lockHorizontalRoot && (track.name === 'Hips.position' || track.name.endsWith(':Hips.position'))) {
      const vals = track.values;
      if (vals.length >= 3) {
        const x0 = vals[0];
        const z0 = vals[2];
        for (let i = 0; i < vals.length; i += 3) {
          vals[i] = x0;
          vals[i + 2] = z0;
        }
      }
    }
  }
  return cloned;
}

function configureLoadedTexture(
  tex: THREE.Texture,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor: boolean
): THREE.Texture {
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export async function loadCityAssets(
  maxAnisotropy: number,
  onProgress?: (fraction: number) => void
): Promise<LoadedCityAssets> {
  const aniso = Math.min(maxAnisotropy || 4, 8);
  const manager = new THREE.LoadingManager();

  if (onProgress) {
    manager.onProgress = (_url, loaded, total) => {
      if (total > 0) onProgress(Math.min(0.99, loaded / total));
    };
  }

  const texLoader = new THREE.TextureLoader(manager);
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  dracoLoader.preload();

  const gltfLoader = new GLTFLoader(manager);
  gltfLoader.setDRACOLoader(dracoLoader);

  const loadTex = (url: string, rx: number, ry: number, isColor: boolean) =>
    new Promise<THREE.Texture>((resolve, reject) => {
      texLoader.load(
        url,
        (t) => resolve(configureLoadedTexture(t, rx, ry, aniso, isColor)),
        undefined,
        reject
      );
    });

  const loadPbr = async (folder: string, rx: number, ry: number): Promise<PbrTextureSet> => {
    const [map, normalMap, roughnessMap] = await Promise.all([
      loadTex(`/textures/pbr/${folder}/diff.jpg`, rx, ry, true),
      loadTex(`/textures/pbr/${folder}/nor.jpg`, rx, ry, false),
      loadTex(`/textures/pbr/${folder}/rough.jpg`, rx, ry, false),
    ]);
    return { map, normalMap, roughnessMap };
  };

  const loadGltf = (url: string) =>
    new Promise<GLTF>((resolve, reject) => {
      gltfLoader.load(
        url,
        (gltf) => {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                const std = m as THREE.MeshStandardMaterial;
                if (std && std.map) std.map.anisotropy = aniso;
              }
            }
          });
          resolve(gltf);
        },
        undefined,
        reject
      );
    });

  const [
    asphalt,
    concrete,
    brick,
    grass,
    wood,
    bark,
    malePlayer,
    maleAlt,
    femaleElena,
    femaleSophia,
    femaleMaya,
    mIdleG,
    mWalkG,
    mRunG,
    mTalkG,
    fIdleG,
    fWalkG,
    fRunG,
    fTalkG,
    ferrari,
    ferrariAo,
    streetLamp,
    cafeSet,
    parkBench,
    sofa,
    coffeeTable,
    coffeeCart,
    shrub,
  ] = await Promise.all([
    loadPbr('asphalt', 22, 22),
    loadPbr('concrete', 10, 10),
    loadPbr('brick', 2, 3),
    loadPbr('grass', 6, 6),
    loadPbr('wood', 4, 4),
    loadPbr('bark', 2, 3),
    loadGltf('/models/characters/male_player.glb'),
    loadGltf('/models/characters/male_alt.glb'),
    loadGltf('/models/characters/female_elena.glb'),
    loadGltf('/models/characters/female_sophia.glb'),
    loadGltf('/models/characters/female_maya.glb'),
    loadGltf('/models/animations/M_Idle.glb'),
    loadGltf('/models/animations/M_Walk.glb'),
    loadGltf('/models/animations/M_Run.glb'),
    loadGltf('/models/animations/M_Talk.glb'),
    loadGltf('/models/animations/F_Idle.glb'),
    loadGltf('/models/animations/F_Walk.glb'),
    loadGltf('/models/animations/F_Run.glb'),
    loadGltf('/models/animations/F_Talk.glb'),
    loadGltf('/models/vehicles/ferrari.glb'),
    new Promise<THREE.Texture>((resolve, reject) => {
      texLoader.load(
        '/models/vehicles/ferrari_ao.png',
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          resolve(t);
        },
        undefined,
        reject
      );
    }),
    loadGltf('/models/props/street_lamp_01/street_lamp_01.gltf'),
    loadGltf('/models/props/outdoor_table_chair_set_01/outdoor_table_chair_set_01.gltf'),
    loadGltf('/models/props/painted_wooden_bench/painted_wooden_bench.gltf'),
    loadGltf('/models/props/sofa_02/sofa_02.gltf'),
    loadGltf('/models/props/modern_coffee_table_01/modern_coffee_table_01.gltf'),
    loadGltf('/models/props/CoffeeCart_01/CoffeeCart_01.gltf'),
    loadGltf('/models/props/shrub_02/shrub_02.gltf'),
  ]);

  dracoLoader.dispose();
  if (onProgress) onProgress(1);

  return {
    pbr: { asphalt, concrete, brick, grass, wood, bark },
    characters: {
      malePlayer,
      maleAlt,
      femaleElena,
      femaleSophia,
      femaleMaya,
    },
    animations: {
      mIdle: sanitizeRpmClip(mIdleG.animations[0], true),
      mWalk: sanitizeRpmClip(mWalkG.animations[0], true),
      mRun: sanitizeRpmClip(mRunG.animations[0], true),
      mTalk: sanitizeRpmClip(mTalkG.animations[0], true),
      fIdle: sanitizeRpmClip(fIdleG.animations[0], true),
      fWalk: sanitizeRpmClip(fWalkG.animations[0], true),
      fRun: sanitizeRpmClip(fRunG.animations[0], true),
      fTalk: sanitizeRpmClip(fTalkG.animations[0], true),
    },
    vehicles: { ferrari, ferrariAo },
    props: {
      streetLamp,
      cafeSet,
      parkBench,
      sofa,
      coffeeTable,
      coffeeCart,
      shrub,
    },
  };
}
