import * as THREE from 'three';

export interface ProceduralTextureSet {
  counter: THREE.CanvasTexture;
  tile: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  garden: THREE.CanvasTexture;
  underground: THREE.CanvasTexture;
  brushedMetal: THREE.CanvasTexture;
  cereal: THREE.CanvasTexture;
  crate: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  aniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(
  maxAniso: number
): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAniso));

  // 1. Kitchen Granite / Terrazzo Countertop
  const [c1, ctx1] = makeCanvas(512, 512);
  ctx1.fillStyle = '#dde3ea';
  ctx1.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 3.8;
    const shades = ['#c4cdd6', '#9aa6b5', '#eef2f6', '#7b8794', '#cbd5e1'];
    ctx1.fillStyle = shades[i % shades.length];
    ctx1.beginPath();
    ctx1.arc(x, y, r, 0, Math.PI * 2);
    ctx1.fill();
  }
  // Subtle slab seam
  ctx1.strokeStyle = 'rgba(100,116,139,0.22)';
  ctx1.lineWidth = 3;
  ctx1.strokeRect(1.5, 1.5, 509, 509);
  const counter = finalizeColorTexture(c1, 8, 8, aniso);

  // 2. Kitchen Ceramic Backsplash Tiles
  const [c2, ctx2] = makeCanvas(512, 512);
  ctx2.fillStyle = '#cfd8e3';
  ctx2.fillRect(0, 0, 512, 512);
  const cols = 4;
  const rows = 8;
  const tw = 512 / cols;
  const th = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const offset = (r % 2) * (tw * 0.5);
      const x = (c * tw + offset) % 512;
      const y = r * th;
      const shade = 232 + ((r * 7 + c * 11) % 16);
      ctx2.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 8})`;
      ctx2.fillRect(x + 3, y + 3, tw - 6, th - 6);
      if (x + tw > 512) {
        ctx2.fillRect(x - 512 + 3, y + 3, tw - 6, th - 6);
      }
    }
  }
  const tile = finalizeColorTexture(c2, 6, 3, aniso);

  // 3. Garage Woodgrain Workbench
  const [c3, ctx3] = makeCanvas(512, 512);
  ctx3.fillStyle = '#8d5b34';
  ctx3.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 4; p++) {
    const py = p * 128;
    ctx3.fillStyle = p % 2 === 0 ? '#966239' : '#85542f';
    ctx3.fillRect(0, py, 512, 126);
    ctx3.fillStyle = '#4a2c16';
    ctx3.fillRect(0, py + 125, 512, 3);
    for (let g = 0; g < 35; g++) {
      ctx3.strokeStyle = 'rgba(58, 32, 14, 0.25)';
      ctx3.lineWidth = 1 + Math.random() * 2;
      ctx3.beginPath();
      const gy = py + Math.random() * 124;
      ctx3.moveTo(0, gy);
      ctx3.bezierCurveTo(
        170,
        gy + (Math.random() - 0.5) * 14,
        340,
        gy + (Math.random() - 0.5) * 14,
        512,
        gy
      );
      ctx3.stroke();
    }
  }
  const wood = finalizeColorTexture(c3, 6, 6, aniso);

  // 4. Garden Patio Stone & Mossy Soil
  const [c4, ctx4] = makeCanvas(512, 512);
  ctx4.fillStyle = '#4d6b3c';
  ctx4.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    ctx4.fillStyle =
      i % 3 === 0 ? '#5a7d44' : i % 3 === 1 ? '#3e5930' : '#65884b';
    ctx4.fillRect(Math.random() * 512, Math.random() * 512, 6, 6);
  }
  // Stone patio pavers grid
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if ((r + c) % 2 === 0 || r === 1 || r === 2) {
        ctx4.fillStyle = '#8c8a7e';
        ctx4.fillRect(c * 128 + 6, r * 128 + 6, 116, 116);
        ctx4.fillStyle = '#9b998d';
        ctx4.fillRect(c * 128 + 10, r * 128 + 10, 108, 108);
      }
    }
  }
  const garden = finalizeColorTexture(c4, 6, 6, aniso);

  // 5. Underground Brick & Industrial Grate
  const [c5, ctx5] = makeCanvas(512, 512);
  ctx5.fillStyle = '#1f2937';
  ctx5.fillRect(0, 0, 512, 512);
  ctx5.strokeStyle = '#374151';
  ctx5.lineWidth = 4;
  for (let y = 0; y < 512; y += 64) {
    ctx5.beginPath();
    ctx5.moveTo(0, y);
    ctx5.lineTo(512, y);
    ctx5.stroke();
  }
  for (let x = 0; x < 512; x += 64) {
    ctx5.beginPath();
    ctx5.moveTo(x, 0);
    ctx5.lineTo(x, 512);
    ctx5.stroke();
  }
  ctx5.fillStyle = '#111827';
  for (let y = 12; y < 512; y += 64) {
    for (let x = 12; x < 512; x += 64) {
      ctx5.fillRect(x, y, 40, 40);
    }
  }
  const underground = finalizeColorTexture(c5, 6, 6, aniso);

  // 6. Brushed Stainless Metal
  const [c6, ctx6] = makeCanvas(256, 256);
  ctx6.fillStyle = '#b8c2cc';
  ctx6.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const lum = 175 + Math.floor(Math.random() * 28);
    ctx6.fillStyle = `rgb(${lum}, ${lum + 3}, ${lum + 7})`;
    ctx6.fillRect(0, y, 256, 1.5);
  }
  const brushedMetal = finalizeColorTexture(c6, 2, 2, aniso);

  // 7. Giant Cereal Box Texture
  const [c7, ctx7] = makeCanvas(512, 512);
  ctx7.fillStyle = '#e11d48';
  ctx7.fillRect(0, 0, 512, 512);
  ctx7.fillStyle = '#fbbf24';
  ctx7.fillRect(28, 32, 456, 150);
  ctx7.fillStyle = '#0f172a';
  ctx7.font = 'bold 54px sans-serif';
  ctx7.textAlign = 'center';
  ctx7.fillText('CYBER', 256, 100);
  ctx7.fillText('CRUNCH', 256, 156);
  ctx7.fillStyle = '#fef3c7';
  ctx7.beginPath();
  ctx7.arc(256, 330, 110, 0, Math.PI * 2);
  ctx7.fill();
  ctx7.fillStyle = '#38bdf8';
  ctx7.beginPath();
  ctx7.arc(256, 330, 68, 0, Math.PI * 2);
  ctx7.fill();
  const cereal = finalizeColorTexture(c7, 1, 1, aniso);

  // 8. Supply Crate Texture
  const [c8, ctx8] = makeCanvas(256, 256);
  ctx8.fillStyle = '#b45309';
  ctx8.fillRect(0, 0, 256, 256);
  ctx8.strokeStyle = '#451a03';
  ctx8.lineWidth = 18;
  ctx8.strokeRect(9, 9, 238, 238);
  ctx8.beginPath();
  ctx8.moveTo(16, 16);
  ctx8.lineTo(240, 240);
  ctx8.moveTo(240, 16);
  ctx8.lineTo(16, 240);
  ctx8.stroke();
  const crate = finalizeColorTexture(c8, 1, 1, aniso);

  // 9. Soft Contact Shadow Radial Disc
  const [c9, ctx9] = makeCanvas(128, 128);
  const grad = ctx9.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx9.fillStyle = grad;
  ctx9.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(c9);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  return {
    counter,
    tile,
    wood,
    garden,
    underground,
    brushedMetal,
    cereal,
    crate,
    contactShadow,
    dispose: () => {
      counter.dispose();
      tile.dispose();
      wood.dispose();
      garden.dispose();
      underground.dispose();
      brushedMetal.dispose();
      cereal.dispose();
      crate.dispose();
      contactShadow.dispose();
    },
  };
}
