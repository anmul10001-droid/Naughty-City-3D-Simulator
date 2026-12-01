import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { FemaleHairstyleId, PlayerAppearance } from '../../types/game';
import { LoadedCityAssets } from '../assets/assetManager';
import { MALE_OUTFITS } from '../data/customization';

export type HumanAnimPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'stop'
  | 'talk'
  | 'flirt'
  | 'hold_hands'
  | 'hug'
  | 'kiss'
  | 'sit'
  | 'interact'
  | 'enter_exit';

interface RigVariant {
  group: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: {
    idle: THREE.AnimationAction;
    walk: THREE.AnimationAction;
    run: THREE.AnimationAction;
    talk: THREE.AnimationAction;
  };
  currentAction: 'idle' | 'walk' | 'run' | 'talk';
  bones: {
    hips: THREE.Object3D | null;
    spine: THREE.Object3D | null;
    spine1: THREE.Object3D | null;
    neck: THREE.Object3D | null;
    head: THREE.Object3D | null;
    leftArm: THREE.Object3D | null;
    leftForearm: THREE.Object3D | null;
    rightArm: THREE.Object3D | null;
    rightForearm: THREE.Object3D | null;
    leftUpLeg: THREE.Object3D | null;
    leftLeg: THREE.Object3D | null;
    rightUpLeg: THREE.Object3D | null;
    rightLeg: THREE.Object3D | null;
  };
  materials: {
    skin: THREE.MeshStandardMaterial[];
    hair: THREE.MeshStandardMaterial[];
    top: THREE.MeshStandardMaterial[];
    bottom: THREE.MeshStandardMaterial[];
    shoes: THREE.MeshStandardMaterial[];
  };
}

export interface HumanRig {
  root: THREE.Group;
  variants: RigVariant[];
  activeIndex: number;
  overlayWeights: {
    kiss: number;
    hug: number;
    holdHands: number;
    sit: number;
    interact: number;
    turn: number;
    flirt: number;
  };
  blinkTimer: number;
  phase: number;
}

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _white = new THREE.Color(0xffffff);
const _targetColor = new THREE.Color();

function createContactShadowDisc(shadowMap: THREE.Texture): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(0.95, 0.95);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.56,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  return mesh;
}

function buildVariantFromGltf(
  sourceScene: THREE.Object3D,
  clips: {
    idle: THREE.AnimationClip;
    walk: THREE.AnimationClip;
    run: THREE.AnimationClip;
    talk: THREE.AnimationClip;
  }
): RigVariant {
  const cloned = cloneSkeleton(sourceScene);

  // Align feet cleanly to y = 0
  const box = new THREE.Box3().setFromObject(cloned);
  if (Number.isFinite(box.min.y)) {
    cloned.position.y -= box.min.y;
  }

  const skin: THREE.MeshStandardMaterial[] = [];
  const hair: THREE.MeshStandardMaterial[] = [];
  const top: THREE.MeshStandardMaterial[] = [];
  const bottom: THREE.MeshStandardMaterial[] = [];
  const shoes: THREE.MeshStandardMaterial[] = [];

  cloned.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const cloneMat = (m: THREE.Material) => {
        const clonedMat = m.clone() as THREE.MeshStandardMaterial;
        const name = (clonedMat.name || mesh.name || '').toLowerCase();
        if (name.includes('skin') || name.includes('body') || name.includes('head')) {
          skin.push(clonedMat);
        } else if (name.includes('hair') || name.includes('beard')) {
          clonedMat.roughness = Math.max(clonedMat.roughness ?? 0.55, 0.45);
          hair.push(clonedMat);
        } else if (name.includes('top')) {
          top.push(clonedMat);
        } else if (name.includes('bottom')) {
          bottom.push(clonedMat);
        } else if (name.includes('footwear') || name.includes('shoe')) {
          shoes.push(clonedMat);
        }
        return clonedMat;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(cloneMat);
      } else if (mesh.material) {
        mesh.material = cloneMat(mesh.material);
      }
    }
  });

  const mixer = new THREE.AnimationMixer(cloned);
  const actions = {
    idle: mixer.clipAction(clips.idle),
    walk: mixer.clipAction(clips.walk),
    run: mixer.clipAction(clips.run),
    talk: mixer.clipAction(clips.talk),
  };
  actions.idle.play();

  const findBone = (name: string) =>
    cloned.getObjectByName(name) || cloned.getObjectByName(`mixamorig:${name}`) || null;

  return {
    group: cloned,
    mixer,
    actions,
    currentAction: 'idle',
    bones: {
      hips: findBone('Hips'),
      spine: findBone('Spine'),
      spine1: findBone('Spine1'),
      neck: findBone('Neck'),
      head: findBone('Head'),
      leftArm: findBone('LeftArm'),
      leftForearm: findBone('LeftForeArm'),
      rightArm: findBone('RightArm'),
      rightForearm: findBone('RightForeArm'),
      leftUpLeg: findBone('LeftUpLeg'),
      leftLeg: findBone('LeftLeg'),
      rightUpLeg: findBone('RightUpLeg'),
      rightLeg: findBone('RightLeg'),
    },
    materials: { skin, hair, top, bottom, shoes },
  };
}

function applyMaterialTint(
  mats: THREE.MeshStandardMaterial[],
  hex: string,
  blendStrength: number,
  roughness?: number,
  metalness?: number
) {
  _targetColor.set(hex);
  for (const m of mats) {
    m.color.copy(_white).lerp(_targetColor, blendStrength);
    if (roughness !== undefined) m.roughness = roughness;
    if (metalness !== undefined) m.metalness = metalness;
  }
}

export function createMaleCharacterRig(
  appearance: PlayerAppearance,
  assets: LoadedCityAssets,
  contactShadowMap: THREE.Texture
): HumanRig {
  const root = new THREE.Group();
  root.add(createContactShadowDisc(contactShadowMap));

  const mClips = {
    idle: assets.animations.mIdle,
    walk: assets.animations.mWalk,
    run: assets.animations.mRun,
    talk: assets.animations.mTalk,
  };

  const casualVariant = buildVariantFromGltf(assets.characters.malePlayer.scene, mClips);
  const jacketVariant = buildVariantFromGltf(assets.characters.maleAlt.scene, mClips);
  root.add(casualVariant.group);
  root.add(jacketVariant.group);

  const rig: HumanRig = {
    root,
    variants: [casualVariant, jacketVariant],
    activeIndex: 0,
    overlayWeights: { kiss: 0, hug: 0, holdHands: 0, sit: 0, interact: 0, turn: 0, flirt: 0 },
    blinkTimer: 2 + Math.random() * 3,
    phase: 0,
  };

  updateMaleRigAppearance(rig, appearance);
  return rig;
}

export function createPedestrianRig(
  opts: {
    variant: 'male' | 'male_jacket' | 'female_a' | 'female_b';
    topColor: string;
    bottomColor: string;
    hairColor: string;
    skinTone: string;
  },
  assets: LoadedCityAssets,
  contactShadowMap: THREE.Texture
): HumanRig {
  const root = new THREE.Group();
  root.add(createContactShadowDisc(contactShadowMap));

  const isMale = opts.variant === 'male' || opts.variant === 'male_jacket';
  const clips = isMale
    ? {
        idle: assets.animations.mIdle,
        walk: assets.animations.mWalk,
        run: assets.animations.mRun,
        talk: assets.animations.mTalk,
      }
    : {
        idle: assets.animations.fIdle,
        walk: assets.animations.fWalk,
        run: assets.animations.fRun,
        talk: assets.animations.fTalk,
      };

  const sourceScene =
    opts.variant === 'male'
      ? assets.characters.malePlayer.scene
      : opts.variant === 'male_jacket'
        ? assets.characters.maleAlt.scene
        : opts.variant === 'female_a'
          ? assets.characters.femaleElena.scene
          : assets.characters.femaleMaya.scene;

  const variant = buildVariantFromGltf(sourceScene, clips);
  applyMaterialTint(variant.materials.skin, opts.skinTone, 0.35);
  applyMaterialTint(variant.materials.hair, opts.hairColor, 0.8, 0.5);
  applyMaterialTint(variant.materials.top, opts.topColor, 0.72);
  applyMaterialTint(variant.materials.bottom, opts.bottomColor, 0.65);
  root.add(variant.group);

  return {
    root,
    variants: [variant],
    activeIndex: 0,
    overlayWeights: { kiss: 0, hug: 0, holdHands: 0, sit: 0, interact: 0, turn: 0, flirt: 0 },
    blinkTimer: 2 + Math.random() * 3,
    phase: Math.random() * Math.PI * 2,
  };
}

export function updateMaleRigAppearance(rig: HumanRig, appearance: PlayerAppearance) {
  const outfitCfg = MALE_OUTFITS.find((o) => o.id === appearance.outfit) ?? MALE_OUTFITS[0];
  const useJacket =
    appearance.outfit === 'leather_denim' ||
    appearance.outfit === 'charcoal_trench' ||
    appearance.hairstyle === 'swept_back';

  rig.activeIndex = useJacket ? 1 : 0;
  rig.variants.forEach((v, i) => {
    v.group.visible = i === rig.activeIndex;
    applyMaterialTint(v.materials.skin, appearance.skinTone, 0.42);
    applyMaterialTint(v.materials.hair, appearance.hairColor, 0.85, 0.52);
    applyMaterialTint(
      v.materials.top,
      outfitCfg.jacketColor,
      0.72,
      appearance.outfit === 'leather_denim' ? 0.38 : 0.72,
      appearance.outfit === 'leather_denim' ? 0.16 : 0.04
    );
    applyMaterialTint(v.materials.bottom, outfitCfg.pantsColor, 0.65, 0.78);
    applyMaterialTint(v.materials.shoes, outfitCfg.shoeColor, 0.65, 0.4);
  });
}

export function createFemaleNpcRig(
  opts: {
    npcId: string;
    skinTone: string;
    hairstyle: FemaleHairstyleId;
    hairColor: string;
    topColor: string;
    bottomColor: string;
    shoeColor: string;
    accentColor: string;
  },
  assets: LoadedCityAssets,
  contactShadowMap: THREE.Texture
): HumanRig {
  const root = new THREE.Group();
  root.add(createContactShadowDisc(contactShadowMap));

  const fClips = {
    idle: assets.animations.fIdle,
    walk: assets.animations.fWalk,
    run: assets.animations.fRun,
    talk: assets.animations.fTalk,
  };

  const sourceScene =
    opts.npcId === 'sophia'
      ? assets.characters.femaleSophia.scene
      : opts.npcId === 'maya'
        ? assets.characters.femaleMaya.scene
        : assets.characters.femaleElena.scene;

  const variant = buildVariantFromGltf(sourceScene, fClips);

  // Customize distinct hair/outfit palette while preserving real baked normals & fabric weaves
  applyMaterialTint(variant.materials.skin, opts.skinTone, 0.32);
  applyMaterialTint(variant.materials.hair, opts.hairColor, 0.78, 0.48);
  applyMaterialTint(variant.materials.top, opts.topColor, opts.npcId === 'maya' ? 0.25 : 0.68);
  applyMaterialTint(variant.materials.bottom, opts.bottomColor, 0.5);
  applyMaterialTint(variant.materials.shoes, opts.shoeColor, 0.5);

  root.add(variant.group);

  return {
    root,
    variants: [variant],
    activeIndex: 0,
    overlayWeights: { kiss: 0, hug: 0, holdHands: 0, sit: 0, interact: 0, turn: 0, flirt: 0 },
    blinkTimer: 2 + Math.random() * 3,
    phase: Math.random() * Math.PI * 2,
  };
}

function applyBoneOffset(
  bone: THREE.Object3D | null,
  rx: number,
  ry: number,
  rz: number,
  weight: number
) {
  if (!bone || weight <= 0.005) return;
  _euler.set(rx * weight, ry * weight, rz * weight, 'XYZ');
  _quat.setFromEuler(_euler);
  bone.quaternion.multiply(_quat);
}

export function animateHumanRig(
  rig: HumanRig,
  pose: HumanAnimPose,
  dt: number,
  speedNorm = 0,
  turnLean = 0,
  holdHandsSide: 'left' | 'right' | null = null
) {
  const v = rig.variants[rig.activeIndex];
  if (!v) return;

  rig.phase += dt * 3.0;

  // Map high-level pose to base mocap clip
  const targetClip: 'idle' | 'walk' | 'run' | 'talk' =
    pose === 'run'
      ? 'run'
      : pose === 'walk' || (pose === 'hold_hands' && speedNorm > 0.12)
        ? 'walk'
        : pose === 'talk' || pose === 'flirt'
          ? 'talk'
          : 'idle';

  if (v.currentAction !== targetClip) {
    const prev = v.actions[v.currentAction];
    const next = v.actions[targetClip];
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    prev.crossFadeTo(next, 0.22, true);
    v.currentAction = targetClip;
  }

  // Scale locomotion playback speed to match ground movement speed cleanly
  if (targetClip === 'walk') {
    v.actions.walk.timeScale = THREE.MathUtils.clamp(0.75 + speedNorm * 0.4, 0.75, 1.35);
  } else if (targetClip === 'run') {
    v.actions.run.timeScale = THREE.MathUtils.clamp(0.85 + speedNorm * 0.2, 0.85, 1.3);
  }

  v.mixer.update(dt);

  // Smooth additive skeletal blend weights for interactive states
  const w = rig.overlayWeights;
  w.kiss = THREE.MathUtils.damp(w.kiss, pose === 'kiss' ? 1 : 0, 10, dt);
  w.hug = THREE.MathUtils.damp(w.hug, pose === 'hug' ? 1 : 0, 10, dt);
  w.holdHands = THREE.MathUtils.damp(
    w.holdHands,
    pose === 'hold_hands' || holdHandsSide !== null ? 1 : 0,
    10,
    dt
  );
  w.sit = THREE.MathUtils.damp(w.sit, pose === 'sit' ? 1 : 0, 12, dt);
  w.interact = THREE.MathUtils.damp(
    w.interact,
    pose === 'interact' || pose === 'enter_exit' ? 1 : 0,
    12,
    dt
  );
  w.turn = THREE.MathUtils.damp(
    w.turn,
    pose === 'turn' || Math.abs(turnLean) > 0.08 ? 1 : 0,
    10,
    dt
  );
  w.flirt = THREE.MathUtils.damp(w.flirt, pose === 'flirt' ? 1 : 0, 8, dt);

  // Apply natural additive upper-body/limb adjustments atop mocap skeleton
  if (w.turn > 0.01) {
    applyBoneOffset(v.bones.spine1, 0, 0, -turnLean * 0.12, w.turn);
    applyBoneOffset(v.bones.head, 0, turnLean * 0.24, 0, w.turn);
  }

  if (w.flirt > 0.01) {
    applyBoneOffset(v.bones.head, -0.04, Math.sin(rig.phase * 0.6) * 0.08, 0.12, w.flirt);
  }

  if (w.holdHands > 0.01) {
    const side = holdHandsSide ?? 'right';
    if (side === 'right') {
      applyBoneOffset(v.bones.rightArm, 0.34, -0.1, 0.28, w.holdHands);
      applyBoneOffset(v.bones.rightForearm, 0.18, 0, -0.12, w.holdHands);
    } else {
      applyBoneOffset(v.bones.leftArm, 0.34, 0.1, -0.28, w.holdHands);
      applyBoneOffset(v.bones.leftForearm, 0.18, 0, 0.12, w.holdHands);
    }
  }

  if (w.hug > 0.01) {
    applyBoneOffset(v.bones.spine1, 0.16, 0, 0, w.hug);
    applyBoneOffset(v.bones.head, 0.06, 0.22, 0.14, w.hug);
    applyBoneOffset(v.bones.leftArm, 0.68, 0.2, -0.5, w.hug);
    applyBoneOffset(v.bones.rightArm, 0.68, -0.2, 0.5, w.hug);
    applyBoneOffset(v.bones.leftForearm, 0, 0, 0.62, w.hug);
    applyBoneOffset(v.bones.rightForearm, 0, 0, -0.62, w.hug);
  }

  if (w.kiss > 0.01) {
    applyBoneOffset(v.bones.spine1, 0.14, 0, 0, w.kiss);
    applyBoneOffset(v.bones.head, -0.08, 0, 0.14, w.kiss);
    applyBoneOffset(v.bones.leftArm, 0.55, 0, -0.35, w.kiss);
    applyBoneOffset(v.bones.rightArm, 0.55, 0, 0.35, w.kiss);
    applyBoneOffset(v.bones.leftForearm, 0, 0, 0.45, w.kiss);
    applyBoneOffset(v.bones.rightForearm, 0, 0, -0.45, w.kiss);
  }

  if (w.interact > 0.01) {
    applyBoneOffset(v.bones.spine1, 0.1, 0, 0, w.interact);
    applyBoneOffset(v.bones.rightArm, 0.65, 0.15, 0.2, w.interact);
    applyBoneOffset(v.bones.rightForearm, 0, 0, -0.35, w.interact);
  }

  if (w.sit > 0.01) {
    if (v.bones.hips) {
      v.bones.hips.position.y -= 0.28 * w.sit;
    }
    applyBoneOffset(v.bones.spine1, 0.22, 0, 0, w.sit);
    applyBoneOffset(v.bones.leftArm, 0.72, 0, -0.18, w.sit);
    applyBoneOffset(v.bones.rightArm, 0.72, 0, 0.18, w.sit);
    applyBoneOffset(v.bones.leftUpLeg, -1.05, 0, 0.22, w.sit);
    applyBoneOffset(v.bones.rightUpLeg, -1.05, 0, -0.22, w.sit);
    applyBoneOffset(v.bones.leftLeg, 1.15, 0, 0, w.sit);
    applyBoneOffset(v.bones.rightLeg, 1.15, 0, 0, w.sit);
  }
}
