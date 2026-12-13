import * as THREE from 'three';
import type { FloorMaterialId, RoofMaterialId, WallMaterialId } from './types';

function createCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeatX = 2,
  repeatY = 2,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralMaterialLibrary {
  walls: Record<WallMaterialId, THREE.MeshStandardMaterial>;
  floors: Record<FloorMaterialId, THREE.MeshStandardMaterial>;
  roofs: Record<RoofMaterialId, THREE.MeshStandardMaterial>;
  interiorWall: THREE.MeshStandardMaterial;
  plinth: THREE.MeshStandardMaterial;
  lawn: THREE.MeshStandardMaterial;
  frameDark: THREE.MeshStandardMaterial;
  frameWood: THREE.MeshStandardMaterial;
  doorLeaf: THREE.MeshStandardMaterial;
  metalTrim: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): ProceduralMaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const regTex = (t: THREE.Texture) => {
    textures.push(t);
    return t;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // --- WALL TEXTURES ---
  const stuccoTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#F3F1EC';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 4500; i++) {
          const x = Math.random() * s;
          const y = Math.random() * s;
          const v = 225 + Math.floor(Math.random() * 25);
          ctx.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
          ctx.fillRect(x, y, 2, 2);
        }
      },
      1,
      1,
      maxAnisotropy
    )
  );

  const brickTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#CFC9BF'; // mortar
        ctx.fillRect(0, 0, s, s);
        const rows = 16;
        const cols = 8;
        const rh = s / rows;
        const cw = s / cols;
        for (let r = 0; r < rows; r++) {
          const offset = (r % 2) * (cw / 2);
          for (let c = -1; c <= cols; c++) {
            const x = c * cw + offset + 2;
            const y = r * rh + 2;
            const shade = Math.floor(Math.random() * 24) - 12;
            ctx.fillStyle = `rgb(${168 + shade}, ${76 + Math.floor(shade * 0.5)}, ${55 + Math.floor(shade * 0.4)})`;
            ctx.fillRect(x, y, cw - 4, rh - 4);
          }
        }
      },
      0.55,
      0.55,
      maxAnisotropy
    )
  );

  const woodWallTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#9E6E46';
        ctx.fillRect(0, 0, s, s);
        const planks = 12;
        const ph = s / planks;
        for (let i = 0; i < planks; i++) {
          const y = i * ph;
          const tone = Math.floor(Math.random() * 18) - 9;
          ctx.fillStyle = `rgb(${158 + tone}, ${110 + tone}, ${70 + Math.floor(tone * 0.7)})`;
          ctx.fillRect(0, y, s, ph - 2);
          ctx.fillStyle = 'rgba(60, 34, 15, 0.35)';
          ctx.fillRect(0, y + ph - 2, s, 2);
          // wood grain lines
          ctx.fillStyle = 'rgba(85, 50, 22, 0.14)';
          for (let g = 0; g < 6; g++) {
            ctx.fillRect(0, y + 4 + g * (ph / 7), s, 1);
          }
        }
      },
      0.6,
      0.6,
      maxAnisotropy
    )
  );

  const stoneTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#73716A';
        ctx.fillRect(0, 0, s, s);
        const rows = 10;
        const rh = s / rows;
        for (let r = 0; r < rows; r++) {
          let x = -(r % 2) * 32;
          while (x < s) {
            const w = 64 + ((r * 37 + x * 13) % 48);
            const v = 128 + (((r * 19 + x * 7) % 32) - 16);
            ctx.fillStyle = `rgb(${v}, ${v - 2}, ${v - 8})`;
            ctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
            x += w;
          }
        }
      },
      0.5,
      0.5,
      maxAnisotropy
    )
  );

  const concreteTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#A1A8B0';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = 'rgba(65, 72, 82, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, s - 2, s / 2 - 2);
        ctx.strokeRect(1, s / 2 + 1, s - 2, s / 2 - 2);
        for (let i = 0; i < 3000; i++) {
          const v = 148 + Math.floor(Math.random() * 24);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
        }
      },
      0.45,
      0.45,
      maxAnisotropy
    )
  );

  // --- FLOOR TEXTURES ---
  const parquetTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#B68452';
        ctx.fillRect(0, 0, s, s);
        const rows = 16;
        const cols = 4;
        const rh = s / rows;
        const cw = s / cols;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (cw / 2);
          for (let c = -1; c <= cols; c++) {
            const tone = Math.floor(Math.random() * 20) - 10;
            ctx.fillStyle = `rgb(${182 + tone}, ${132 + Math.floor(tone * 0.8)}, ${82 + Math.floor(tone * 0.6)})`;
            ctx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
          }
        }
      },
      0.7,
      0.7,
      maxAnisotropy
    )
  );

  const tileTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#BEB9AF';
        ctx.fillRect(0, 0, s, s);
        const grid = 4;
        const cell = s / grid;
        for (let r = 0; r < grid; r++) {
          for (let c = 0; c < grid; c++) {
            const v = 216 + ((r + c) % 2) * 5;
            ctx.fillStyle = `rgb(${v}, ${v - 3}, ${v - 8})`;
            ctx.fillRect(c * cell + 2, r * cell + 2, cell - 4, cell - 4);
          }
        }
      },
      0.65,
      0.65,
      maxAnisotropy
    )
  );

  const marbleTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#EFECE7';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = 'rgba(140, 136, 130, 0.22)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 14; i++) {
          ctx.beginPath();
          let x = Math.random() * s;
          let y = 0;
          ctx.moveTo(x, y);
          while (y < s) {
            y += 32;
            x += (Math.random() - 0.5) * 45;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(180, 175, 168, 0.45)';
        ctx.strokeRect(1, 1, s - 2, s - 2);
      },
      0.5,
      0.5,
      maxAnisotropy
    )
  );

  // --- ROOF TEXTURES ---
  const terracottaTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#9D412A';
        ctx.fillRect(0, 0, s, s);
        const rows = 12;
        const cols = 10;
        const rh = s / rows;
        const cw = s / cols;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const tone = Math.floor(Math.random() * 18) - 9;
            ctx.fillStyle = `rgb(${178 + tone}, ${77 + Math.floor(tone * 0.5)}, ${52 + Math.floor(tone * 0.4)})`;
            ctx.fillRect(c * cw + 1, r * rh + 1, cw - 2, rh - 3);
            ctx.fillStyle = 'rgba(40, 12, 6, 0.28)';
            ctx.fillRect(c * cw, (r + 1) * rh - 3, cw, 3);
          }
        }
      },
      2,
      2,
      maxAnisotropy
    )
  );

  const metalRoofTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, 0, s, s);
        const ribs = 16;
        const rw = s / ribs;
        for (let i = 0; i < ribs; i++) {
          ctx.fillStyle = '#475569';
          ctx.fillRect(i * rw, 0, 4, s);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(i * rw + 4, 0, 3, s);
        }
      },
      2,
      2,
      maxAnisotropy
    )
  );

  const slateTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#3B4654';
        ctx.fillRect(0, 0, s, s);
        const rows = 14;
        const cols = 8;
        const rh = s / rows;
        const cw = s / cols;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (cw / 2);
          for (let c = -1; c <= cols; c++) {
            const v = 64 + Math.floor(Math.random() * 16);
            ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 18})`;
            ctx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
          }
        }
      },
      2,
      2,
      maxAnisotropy
    )
  );

  const grassTex = regTex(
    createCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#DCE4D3';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 4000; i++) {
          const g = 212 + Math.floor(Math.random() * 18);
          ctx.fillStyle = `rgb(${g - 16}, ${g}, ${g - 24})`;
          ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
        }
      },
      8,
      8,
      maxAnisotropy
    )
  );

  return {
    walls: {
      stucco: regMat(new THREE.MeshStandardMaterial({ map: stuccoTex, roughness: 0.85, metalness: 0.0 })),
      brick: regMat(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.02 })),
      wood: regMat(new THREE.MeshStandardMaterial({ map: woodWallTex, roughness: 0.72, metalness: 0.0 })),
      stone: regMat(new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, metalness: 0.04 })),
      concrete: regMat(new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.82, metalness: 0.05 })),
    },
    floors: {
      parquet: regMat(new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.52, metalness: 0.0 })),
      tile: regMat(new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.36, metalness: 0.04 })),
      marble: regMat(new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.22, metalness: 0.06 })),
      concrete: regMat(new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.65, metalness: 0.05 })),
    },
    roofs: {
      terracotta: regMat(new THREE.MeshStandardMaterial({ map: terracottaTex, roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide })),
      metal: regMat(new THREE.MeshStandardMaterial({ map: metalRoofTex, roughness: 0.36, metalness: 0.65, side: THREE.DoubleSide })),
      slate: regMat(new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.82, metalness: 0.08, side: THREE.DoubleSide })),
      membrane: regMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide })),
    },
    interiorWall: regMat(new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.86, metalness: 0.0 })),
    plinth: regMat(new THREE.MeshStandardMaterial({ color: 0x646b75, roughness: 0.88, metalness: 0.04 })),
    lawn: regMat(new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95, metalness: 0.0 })),
    frameDark: regMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.55 })),
    frameWood: regMat(new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.55, metalness: 0.02 })),
    doorLeaf: regMat(new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.48, metalness: 0.04 })),
    metalTrim: regMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 })),
    glass: regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        roughness: 0.08,
        metalness: 0.05,
        transmission: isSoftwareGl ? 0 : 0.72,
        transparent: true,
        opacity: isSoftwareGl ? 0.42 : 0.92,
        ior: 1.5,
        thickness: 0.08,
        depthWrite: false,
      })
    ),
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
