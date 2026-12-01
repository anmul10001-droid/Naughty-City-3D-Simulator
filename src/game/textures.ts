import * as THREE from 'three';

export interface CityTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltNormalMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkNormalMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  facadeDayMap: THREE.CanvasTexture;
  facadeNormalMap: THREE.CanvasTexture;
  facadeRoughnessMap: THREE.CanvasTexture;
  facadeNightEmissiveMap: THREE.CanvasTexture;
  brickFacadeMap: THREE.CanvasTexture;
  brickNormalMap: THREE.CanvasTexture;
  woodFloorMap: THREE.CanvasTexture;
  hairStrandMap: THREE.CanvasTexture;
  hairBumpMap: THREE.CanvasTexture;
  fabricWeaveMap: THREE.CanvasTexture;
  fabricNormalMap: THREE.CanvasTexture;
  skinDetailMap: THREE.CanvasTexture;
  skinNormalMap: THREE.CanvasTexture;
  leafClusterMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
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

function generateHeightToNormalCanvas(
  heightData: Float32Array,
  size: number,
  strength: number
): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dx = (heightData[y * size + xp] - heightData[y * size + xm]) * strength;
      const dy = (heightData[yp * size + x] - heightData[ym * size + x]) * strength;
      const dz = 1.0;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      d[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function createCityTextures(maxAnisotropy: number): CityTextureSet {
  const aniso = Math.min(maxAnisotropy || 4, 8);

  // 1. Asphalt Road + Normal Map
  const aSize = 512;
  const [asphaltCanvas, aCtx] = makeCanvas(aSize, aSize);
  const aImg = aCtx.createImageData(aSize, aSize);
  const aHeight = new Float32Array(aSize * aSize);

  for (let y = 0; y < aSize; y++) {
    const laneWear = Math.sin((y / aSize) * Math.PI * 4) * 3.5;
    for (let x = 0; x < aSize; x++) {
      const n1 = Math.sin(x * 0.27 + y * 0.19) * Math.cos(x * 0.13 - y * 0.31);
      const grain = (Math.random() - 0.5) * 16 + n1 * 4 + laneWear;
      const base = Math.max(22, Math.min(64, 36 + grain));
      const idx = (y * aSize + x) * 4;
      aImg.data[idx] = base;
      aImg.data[idx + 1] = base + 1;
      aImg.data[idx + 2] = base + 4;
      aImg.data[idx + 3] = 255;
      aHeight[y * aSize + x] = base / 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const asphaltMap = configureTexture(asphaltCanvas, 28, 28, aniso, true);
  const asphaltNormalMap = configureTexture(
    generateHeightToNormalCanvas(aHeight, aSize, 2.6),
    28,
    28,
    aniso,
    false
  );

  // 2. Concrete Paver Sidewalk + Normal Map
  const sSize = 512;
  const [swCanvas, swCtx] = makeCanvas(sSize, sSize);
  const swImg = swCtx.createImageData(sSize, sSize);
  const swHeight = new Float32Array(sSize * sSize);
  for (let y = 0; y < sSize; y++) {
    for (let x = 0; x < sSize; x++) {
      const seam = x % 128 < 3 || y % 128 < 3;
      const bevel = !seam && (x % 128 < 6 || y % 128 < 6);
      const noise = (Math.random() - 0.5) * 13;
      const base = seam ? 86 : bevel ? 148 : 164 + noise;
      const idx = (y * sSize + x) * 4;
      swImg.data[idx] = base;
      swImg.data[idx + 1] = base - 1;
      swImg.data[idx + 2] = base - 3;
      swImg.data[idx + 3] = 255;
      swHeight[y * sSize + x] = seam ? 0.1 : bevel ? 0.65 : 0.8 + noise / 255;
    }
  }
  swCtx.putImageData(swImg, 0, 0);
  const sidewalkMap = configureTexture(swCanvas, 22, 22, aniso, true);
  const sidewalkNormalMap = configureTexture(
    generateHeightToNormalCanvas(swHeight, sSize, 3.0),
    22,
    22,
    aniso,
    false
  );

  // 3. Natural Park Grass
  const [grassCanvas, gCtx] = makeCanvas(512, 512);
  const gImg = gCtx.createImageData(512, 512);
  for (let i = 0; i < 512 * 512; i++) {
    const shade = (Math.random() - 0.5) * 26;
    gImg.data[i * 4] = Math.max(24, Math.min(78, 42 + shade * 0.6));
    gImg.data[i * 4 + 1] = Math.max(54, Math.min(126, 84 + shade));
    gImg.data[i * 4 + 2] = Math.max(24, Math.min(70, 40 + shade * 0.5));
    gImg.data[i * 4 + 3] = 255;
  }
  gCtx.putImageData(gImg, 0, 0);
  const grassMap = configureTexture(grassCanvas, 10, 10, aniso, true);

  // 4. High-Detail Architectural Glass Curtain-Wall + Roughness + Normal + Night Emissive
  const fSize = 512;
  const [facCanvas, fCtx] = makeCanvas(fSize, fSize);
  const [roughCanvas, rCtx] = makeCanvas(fSize, fSize);
  const [emCanvas, eCtx] = makeCanvas(fSize, fSize);
  const facHeight = new Float32Array(fSize * fSize);

  fCtx.fillStyle = '#333b46';
  fCtx.fillRect(0, 0, fSize, fSize);
  rCtx.fillStyle = '#b5b5b5'; // concrete/metal spandrel roughness ~0.7
  rCtx.fillRect(0, 0, fSize, fSize);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, fSize, fSize);
  facHeight.fill(0.85);

  const cols = 8;
  const rows = 10;
  const cellW = fSize / cols;
  const cellH = fSize / rows;

  for (let r = 0; r < rows; r++) {
    const spGrad = fCtx.createLinearGradient(0, r * cellH, 0, r * cellH + 8);
    spGrad.addColorStop(0, '#5a6575');
    spGrad.addColorStop(1, '#29303b');
    fCtx.fillStyle = spGrad;
    fCtx.fillRect(0, r * cellH, fSize, 8);

    for (let c = 0; c < cols; c++) {
      const wx = Math.floor(c * cellW + 5);
      const wy = Math.floor(r * cellH + 10);
      const ww = Math.floor(cellW - 10);
      const wh = Math.floor(cellH - 13);

      // Frame recess
      fCtx.fillStyle = '#181c24';
      fCtx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      // Reflective sky glass gradient
      const gGrad = fCtx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      gGrad.addColorStop(0, '#789bc0');
      gGrad.addColorStop(0.5, '#3e5773');
      gGrad.addColorStop(1, '#202e3f');
      fCtx.fillStyle = gGrad;
      fCtx.fillRect(wx, wy, ww, wh);

      // Glass has low roughness (~0.12) in roughnessMap
      rCtx.fillStyle = '#202020';
      rCtx.fillRect(wx, wy, ww, wh);

      // Window recess depth in heightmap for normal map
      for (let py = wy; py < wy + wh; py++) {
        for (let px = wx; px < wx + ww; px++) {
          facHeight[py * fSize + px] = 0.25;
        }
      }

      const hash = ((r * 19 + c * 31) % 17) / 17;
      if (hash > 0.6) {
        fCtx.fillStyle = 'rgba(255, 224, 178, 0.2)';
        fCtx.fillRect(wx, wy, ww, wh * 0.55);
      }

      // Mullion divider
      fCtx.fillStyle = 'rgba(22, 26, 34, 0.65)';
      fCtx.fillRect(wx + Math.floor(ww * 0.5) - 1, wy, 2, wh);
      rCtx.fillStyle = '#999999';
      rCtx.fillRect(wx + Math.floor(ww * 0.5) - 1, wy, 2, wh);

      if (hash > 0.35) {
        const wGrad = eCtx.createLinearGradient(wx, wy, wx, wy + wh);
        wGrad.addColorStop(0, hash > 0.7 ? '#ffd699' : '#ffe8c2');
        wGrad.addColorStop(1, hash > 0.7 ? '#c98842' : '#695b49');
        eCtx.fillStyle = wGrad;
        eCtx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      }
    }
  }
  const facadeDayMap = configureTexture(facCanvas, 1, 2, aniso, true);
  const facadeRoughnessMap = configureTexture(roughCanvas, 1, 2, aniso, false);
  const facadeNormalMap = configureTexture(
    generateHeightToNormalCanvas(facHeight, fSize, 3.0),
    1,
    2,
    aniso,
    false
  );
  const facadeNightEmissiveMap = configureTexture(emCanvas, 1, 2, aniso, true);

  // 5. Realistic Masonry Brick + Normal Map
  const bSize = 512;
  const [brickCanvas, bCtx] = makeCanvas(bSize, bSize);
  const bHeight = new Float32Array(bSize * bSize);
  bHeight.fill(0.2);

  bCtx.fillStyle = '#4e3b34';
  bCtx.fillRect(0, 0, bSize, bSize);
  for (let y = 0; y < bSize; y += 16) {
    const off = (y / 16) % 2 === 0 ? 0 : 16;
    for (let x = -16; x < bSize; x += 32) {
      const s = 0.8 + Math.random() * 0.3;
      bCtx.fillStyle = `rgb(${Math.floor(116 * s)},${Math.floor(73 * s)},${Math.floor(57 * s)})`;
      bCtx.fillRect(x + off + 1, y + 1, 30, 14);
      for (let py = y + 2; py < y + 14 && py < bSize; py++) {
        for (let px = Math.max(0, x + off + 2); px < Math.min(bSize, x + off + 30); px++) {
          bHeight[py * bSize + px] = 0.75 + (s - 0.8) * 0.3;
        }
      }
    }
  }
  // Recessed townhouse windows
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const wx = c * 128 + 34;
      const wy = r * 128 + 28;
      bCtx.fillStyle = '#20242c';
      bCtx.fillRect(wx - 4, wy - 4, 60, 76);
      bCtx.fillStyle = '#49637d';
      bCtx.fillRect(wx, wy, 52, 68);
      for (let py = wy; py < wy + 68; py++) {
        for (let px = wx; px < wx + 52; px++) {
          bHeight[py * bSize + px] = 0.15;
        }
      }
    }
  }
  const brickFacadeMap = configureTexture(brickCanvas, 1, 2, aniso, true);
  const brickNormalMap = configureTexture(
    generateHeightToNormalCanvas(bHeight, bSize, 2.5),
    1,
    2,
    aniso,
    false
  );

  // 6. Hardwood Floor
  const [woodCanvas, wCtx] = makeCanvas(512, 512);
  wCtx.fillStyle = '#6e4b30';
  wCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    const tone = 0.85 + Math.random() * 0.28;
    wCtx.fillStyle = `rgb(${Math.floor(112 * tone)},${Math.floor(76 * tone)},${Math.floor(48 * tone)})`;
    wCtx.fillRect(0, y + 1, 512, 30);
    wCtx.fillStyle = 'rgba(28,16,8,0.4)';
    wCtx.fillRect(0, y, 512, 2);
  }
  const woodFloorMap = configureTexture(woodCanvas, 3, 3, aniso, true);

  // 7. Anisotropic Hair Strand Texture + Bump
  const [hairCanvas, hCtx] = makeCanvas(256, 256);
  const [hairBumpCanvas, hbCtx] = makeCanvas(256, 256);
  hCtx.fillStyle = '#d8d8d8';
  hCtx.fillRect(0, 0, 256, 256);
  hbCtx.fillStyle = '#808080';
  hbCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 2) {
    const v = 175 + Math.floor(Math.random() * 75);
    hCtx.fillStyle = `rgb(${v},${v},${v})`;
    hCtx.fillRect(x, 0, 1, 256);
    const bv = 90 + Math.floor(Math.random() * 140);
    hbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    hbCtx.fillRect(x, 0, 1, 256);
  }
  const hSpec = hCtx.createLinearGradient(0, 0, 0, 256);
  hSpec.addColorStop(0, 'rgba(0,0,0,0.18)');
  hSpec.addColorStop(0.35, 'rgba(255,255,255,0.22)');
  hSpec.addColorStop(0.75, 'rgba(255,255,255,0.05)');
  hSpec.addColorStop(1, 'rgba(0,0,0,0.2)');
  hCtx.fillStyle = hSpec;
  hCtx.fillRect(0, 0, 256, 256);
  const hairStrandMap = configureTexture(hairCanvas, 3, 1, aniso, true);
  const hairBumpMap = configureTexture(hairBumpCanvas, 3, 1, aniso, false);

  // 8. Fine Fabric Weave + Normal Map
  const fabSize = 256;
  const [fabCanvas, fabCtx] = makeCanvas(fabSize, fabSize);
  const fabHeight = new Float32Array(fabSize * fabSize);
  fabCtx.fillStyle = '#e8e8e8';
  fabCtx.fillRect(0, 0, fabSize, fabSize);
  for (let y = 0; y < fabSize; y++) {
    for (let x = 0; x < fabSize; x++) {
      const weave = ((x % 4 < 2) !== (y % 4 < 2) ? 0.72 : 0.45) + (Math.random() - 0.5) * 0.08;
      fabHeight[y * fabSize + x] = weave;
    }
  }
  for (let y = 0; y < fabSize; y += 3) {
    fabCtx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
    fabCtx.fillRect(0, y, fabSize, 1);
  }
  for (let x = 0; x < fabSize; x += 3) {
    fabCtx.fillStyle = x % 6 === 0 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)';
    fabCtx.fillRect(x, 0, 1, fabSize);
  }
  const fabricWeaveMap = configureTexture(fabCanvas, 6, 6, aniso, true);
  const fabricNormalMap = configureTexture(
    generateHeightToNormalCanvas(fabHeight, fabSize, 1.4),
    6,
    6,
    aniso,
    false
  );

  // 9. Realistic Skin Micro-Pore Detail + Normal Map
  const skSize = 256;
  const [skinCanvas, skCtx] = makeCanvas(skSize, skSize);
  const skHeight = new Float32Array(skSize * skSize);
  skCtx.fillStyle = '#ffffff';
  skCtx.fillRect(0, 0, skSize, skSize);
  const skGrad = skCtx.createRadialGradient(128, 118, 20, 128, 128, 128);
  skGrad.addColorStop(0, 'rgba(255, 224, 212, 0.25)');
  skGrad.addColorStop(0.65, 'rgba(255, 240, 234, 0.08)');
  skGrad.addColorStop(1, 'rgba(210, 165, 145, 0.22)');
  skCtx.fillStyle = skGrad;
  skCtx.fillRect(0, 0, skSize, skSize);
  for (let i = 0; i < skSize * skSize; i++) {
    skHeight[i] = 0.5 + (Math.random() - 0.5) * 0.14;
  }
  const skinDetailMap = configureTexture(skinCanvas, 1, 1, aniso, true);
  const skinNormalMap = configureTexture(
    generateHeightToNormalCanvas(skHeight, skSize, 0.65),
    4,
    4,
    aniso,
    false
  );

  // 10. Leaf Cluster Alpha Texture
  const [leafCanvas, lCtx] = makeCanvas(256, 256);
  lCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 95; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.random() * 92;
    const lx = 128 + Math.cos(ang) * rad;
    const ly = 128 + Math.sin(ang) * rad;
    const shade = 0.72 + Math.random() * 0.45;
    lCtx.save();
    lCtx.translate(lx, ly);
    lCtx.rotate(Math.random() * Math.PI);
    lCtx.fillStyle = `rgb(${Math.floor(48 * shade)}, ${Math.floor(112 * shade)}, ${Math.floor(42 * shade)})`;
    lCtx.beginPath();
    lCtx.ellipse(0, 0, 18 + Math.random() * 12, 9 + Math.random() * 6, 0, 0, Math.PI * 2);
    lCtx.fill();
    lCtx.restore();
  }
  const leafClusterMap = new THREE.CanvasTexture(lCtx.canvas);
  leafClusterMap.colorSpace = THREE.SRGBColorSpace;
  leafClusterMap.anisotropy = aniso;

  // 11. Tree Bark
  const [barkCanvas, bkCtx] = makeCanvas(256, 256);
  bkCtx.fillStyle = '#4a382b';
  bkCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 4) {
    const shade = 0.75 + Math.random() * 0.4;
    bkCtx.fillStyle = `rgb(${Math.floor(74 * shade)},${Math.floor(56 * shade)},${Math.floor(43 * shade)})`;
    bkCtx.fillRect(x, 0, 3, 256);
  }
  const barkMap = configureTexture(barkCanvas, 2, 3, aniso, true);

  // 12. Radial Contact Shadow
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  csGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  csGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  return {
    asphaltMap,
    asphaltNormalMap,
    sidewalkMap,
    sidewalkNormalMap,
    grassMap,
    facadeDayMap,
    facadeNormalMap,
    facadeRoughnessMap,
    facadeNightEmissiveMap,
    brickFacadeMap,
    brickNormalMap,
    woodFloorMap,
    hairStrandMap,
    hairBumpMap,
    fabricWeaveMap,
    fabricNormalMap,
    skinDetailMap,
    skinNormalMap,
    leafClusterMap,
    barkMap,
    contactShadowMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltNormalMap.dispose();
      sidewalkMap.dispose();
      sidewalkNormalMap.dispose();
      grassMap.dispose();
      facadeDayMap.dispose();
      facadeNormalMap.dispose();
      facadeRoughnessMap.dispose();
      facadeNightEmissiveMap.dispose();
      brickFacadeMap.dispose();
      brickNormalMap.dispose();
      woodFloorMap.dispose();
      hairStrandMap.dispose();
      hairBumpMap.dispose();
      fabricWeaveMap.dispose();
      fabricNormalMap.dispose();
      skinDetailMap.dispose();
      skinNormalMap.dispose();
      leafClusterMap.dispose();
      barkMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
