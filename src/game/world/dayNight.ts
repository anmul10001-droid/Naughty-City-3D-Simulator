import * as THREE from 'three';
import { WeatherType } from '../../types/game';

export interface DayNightRig {
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  fog: THREE.FogExp2;
  rainLines: THREE.LineSegments;
  nightFactor: number;
  update: (
    dt: number,
    timeMinutes: number,
    weather: WeatherType,
    playerPos: THREE.Vector3,
    buildingFacadeMat: THREE.MeshStandardMaterial,
    lampGlowMat: THREE.MeshStandardMaterial,
    lampLights: THREE.PointLight[],
    vehicleLights: { headlightMat: THREE.MeshStandardMaterial; taillightMat: THREE.MeshStandardMaterial }[],
    asphaltMat: THREE.MeshStandardMaterial,
    inApartment: boolean
  ) => void;
}

const _skyDay = new THREE.Color('#7db2df');
const _skySunset = new THREE.Color('#db7e55');
const _skyNight = new THREE.Color('#0b1220');
const _skyOvercast = new THREE.Color('#64748b');
const _skyRain = new THREE.Color('#3b485b');
const _skyCurrent = new THREE.Color();

const _sunDay = new THREE.Color('#fff5e0');
const _sunSunset = new THREE.Color('#ff9d66');
const _moonNight = new THREE.Color('#8baae8');

const _hemiSkyDay = new THREE.Color('#a4d4ff');
const _hemiSkyNight = new THREE.Color('#1f2f52');
const _hemiGroundDay = new THREE.Color('#544c42');
const _hemiGroundNight = new THREE.Color('#141720');

const RAIN_COUNT = 180;

export function createDayNightRig(scene: THREE.Scene, isSoftwareGl: boolean): DayNightRig {
  // Multi-bounce ambient / sky-ground GI approximation (mobile-friendly)
  const hemiLight = new THREE.HemisphereLight(0xa4d4ff, 0x544c42, 0.78);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  // Key directional sun/moon light with soft shadows
  const sunLight = new THREE.DirectionalLight(0xfff5e0, 1.65);
  sunLight.position.set(35, 55, 25);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 140;
  const d = 40;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.022;
  sunLight.shadow.radius = 2.5;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Unshadowed cool rim/bounce fill light for realistic 3D character & vehicle separation
  const rimLight = new THREE.DirectionalLight(0x9ac4ff, 0.48);
  rimLight.position.set(-30, 22, -32);
  scene.add(rimLight);
  scene.add(rimLight.target);

  const fog = new THREE.FogExp2(0x7db2df, 0.0064);
  scene.fog = fog;
  scene.background = _skyDay.clone();

  // Pre-allocated pooled 3D rain streaks (zero GC in render loop)
  const rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
  const rainOffsets = new Float32Array(RAIN_COUNT * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const ox = (Math.random() - 0.5) * 34;
    const oy = Math.random() * 18;
    const oz = (Math.random() - 0.5) * 34;
    rainOffsets[i * 3] = ox;
    rainOffsets[i * 3 + 1] = oy;
    rainOffsets[i * 3 + 2] = oz;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbe0ff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);

  const rig: DayNightRig = {
    sunLight,
    rimLight,
    hemiLight,
    fog,
    rainLines,
    nightFactor: 0,
    update: (
      dt,
      timeMinutes,
      weather,
      playerPos,
      buildingFacadeMat,
      lampGlowMat,
      lampLights,
      vehicleLights,
      asphaltMat,
      inApartment
    ) => {
      const hour = (timeMinutes % 1440) / 60;
      const sunAngle = ((hour - 6) / 24) * Math.PI * 2;
      const sunSin = Math.sin(sunAngle);

      const nightFactor = THREE.MathUtils.clamp(1 - (sunSin + 0.12) / 0.45, 0, 1);
      rig.nightFactor = nightFactor;

      const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(sunSin) / 0.28, 0, 1);
      const isRain = weather === 'rain' && !inApartment;
      const isOvercast = weather === 'overcast' && !inApartment;

      if (inApartment) {
        _skyCurrent.set('#0a0e17');
      } else {
        _skyCurrent.copy(_skyDay).lerp(_skyNight, nightFactor);
        if (sunsetFactor > 0.05 && weather === 'clear') {
          _skyCurrent.lerp(_skySunset, sunsetFactor * 0.65);
        }
        if (isOvercast) {
          _skyCurrent.lerp(_skyOvercast, 0.55 * (1 - nightFactor * 0.65));
        } else if (isRain) {
          _skyCurrent.lerp(_skyRain, 0.72 * (1 - nightFactor * 0.5));
        }
      }

      if (scene.background instanceof THREE.Color) {
        scene.background.copy(_skyCurrent);
      }
      fog.color.copy(_skyCurrent);
      const weatherFog = isRain ? 0.0052 : isOvercast ? 0.0025 : 0;
      fog.density = inApartment ? 0.003 : 0.0058 + nightFactor * 0.003 + weatherFog;

      const orbitDist = 55;
      const lx = Math.cos(sunAngle) * orbitDist;
      const ly = Math.max(14, Math.abs(sunSin) * 58 + 14);
      const lz = 26;
      sunLight.position.set(playerPos.x + lx, ly, playerPos.z + lz);
      sunLight.target.position.set(playerPos.x, 0, playerPos.z);

      rimLight.position.set(playerPos.x - lx * 0.6, 20, playerPos.z - lz);
      rimLight.target.position.set(playerPos.x, 1, playerPos.z);
      rimLight.intensity = THREE.MathUtils.lerp(0.52, 0.34, nightFactor);

      const weatherDim = isRain ? 0.55 : isOvercast ? 0.75 : 1.0;
      if (nightFactor > 0.65) {
        sunLight.color.copy(_moonNight);
        sunLight.intensity = 0.62 * weatherDim;
      } else {
        sunLight.color.copy(_sunDay).lerp(_sunSunset, sunsetFactor * 0.72);
        sunLight.intensity = THREE.MathUtils.lerp(1.7, 0.78, nightFactor) * weatherDim;
      }

      hemiLight.color.copy(_hemiSkyDay).lerp(_hemiSkyNight, nightFactor);
      hemiLight.groundColor.copy(_hemiGroundDay).lerp(_hemiGroundNight, nightFactor);
      hemiLight.intensity = THREE.MathUtils.lerp(0.8, 0.42, nightFactor);

      const emissiveStrength = THREE.MathUtils.clamp(
        THREE.MathUtils.smoothstep(nightFactor, 0.25, 0.85) + (isRain ? 0.35 : 0),
        0,
        1
      );
      buildingFacadeMat.emissiveIntensity = 0.14 + emissiveStrength * 1.15;
      lampGlowMat.emissiveIntensity = 0.25 + emissiveStrength * 2.2;

      for (let i = 0; i < lampLights.length; i++) {
        lampLights[i].intensity = emissiveStrength * 4.4;
      }

      for (let i = 0; i < vehicleLights.length; i++) {
        vehicleLights[i].headlightMat.emissiveIntensity = 0.4 + emissiveStrength * 1.8;
        vehicleLights[i].taillightMat.emissiveIntensity = 0.5 + emissiveStrength * 1.2;
      }

      // Wet asphalt sheen during rain
      const targetRoughness = weather === 'rain' ? 0.36 : 0.92;
      asphaltMat.roughness = THREE.MathUtils.damp(asphaltMat.roughness, targetRoughness, 3, dt);

      // Rain particle update
      rainLines.visible = isRain;
      if (isRain) {
        const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const fallSpeed = 22;
        for (let i = 0; i < RAIN_COUNT; i++) {
          let oy = rainOffsets[i * 3 + 1] - fallSpeed * dt;
          if (oy < 0.1) {
            oy += 18;
            rainOffsets[i * 3] = (Math.random() - 0.5) * 34;
            rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 34;
          }
          rainOffsets[i * 3 + 1] = oy;

          const px = playerPos.x + rainOffsets[i * 3];
          const py = oy;
          const pz = playerPos.z + rainOffsets[i * 3 + 2];

          const base = i * 6;
          arr[base] = px;
          arr[base + 1] = py;
          arr[base + 2] = pz;
          arr[base + 3] = px - 0.08;
          arr[base + 4] = py - 0.55;
          arr[base + 5] = pz - 0.04;
        }
        posAttr.needsUpdate = true;
      }
    },
  };

  return rig;
}
