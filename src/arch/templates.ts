import { uid } from './geometryHelpers';
import type { HouseProject } from './types';

export interface TemplateMetadata {
  id: string;
  title: string;
  subtitle: string;
  floors: 1 | 2;
  build: () => HouseProject;
}

export function createOneStoryVilla(): HouseProject {
  const now = new Date().toISOString();
  const h = 3.0;
  // Footprint: 12m x 9m centered at (0,0) => X: [-6, 6], Z: [-4.5, 4.5]
  const walls = [
    // Exterior walls
    { id: 'w1_n', floor: 1 as const, x1: -6, z1: -4.5, x2: 6, z2: -4.5, thickness: 0.25, height: h, isExterior: true },
    { id: 'w1_e', floor: 1 as const, x1: 6, z1: -4.5, x2: 6, z2: 4.5, thickness: 0.25, height: h, isExterior: true },
    { id: 'w1_s', floor: 1 as const, x1: 6, z1: 4.5, x2: -6, z2: 4.5, thickness: 0.25, height: h, isExterior: true },
    { id: 'w1_w', floor: 1 as const, x1: -6, z1: 4.5, x2: -6, z2: -4.5, thickness: 0.25, height: h, isExterior: true },
    // Interior partitions
    { id: 'w1_v1', floor: 1 as const, x1: 0, z1: -4.5, x2: 0, z2: 4.5, thickness: 0.16, height: h, isExterior: false },
    { id: 'w1_h1', floor: 1 as const, x1: 0, z1: 0, x2: 6, z2: 0, thickness: 0.16, height: h, isExterior: false },
    { id: 'w1_h2', floor: 1 as const, x1: -6, z1: 0.5, x2: 0, z2: 0.5, thickness: 0.16, height: h, isExterior: false },
    { id: 'w1_v2', floor: 1 as const, x1: -2.5, z1: 0.5, x2: -2.5, z2: 4.5, thickness: 0.16, height: h, isExterior: false },
  ];

  const openings = [
    // Main entrance door (South wall, Hall)
    { id: 'op1', wallId: 'w1_s', type: 'door' as const, offset: 7.25, width: 1.1, height: 2.2, sillHeight: 0, swingDirection: 'left' as const },
    // Terrace sliding/double door (South wall, Living room)
    { id: 'op2', wallId: 'w1_s', type: 'door' as const, offset: 3.0, width: 1.8, height: 2.2, sillHeight: 0, swingDirection: 'right' as const },
    // Interior doors
    { id: 'op3', wallId: 'w1_v1', type: 'door' as const, offset: 7.0, width: 0.95, height: 2.1, sillHeight: 0, swingDirection: 'left' as const },
    { id: 'op4', wallId: 'w1_v1', type: 'door' as const, offset: 2.5, width: 0.9, height: 2.1, sillHeight: 0, swingDirection: 'right' as const },
    { id: 'op5', wallId: 'w1_h1', type: 'door' as const, offset: 2.0, width: 0.9, height: 2.1, sillHeight: 0, swingDirection: 'left' as const },
    { id: 'op6', wallId: 'w1_h2', type: 'door' as const, offset: 2.2, width: 0.85, height: 2.1, sillHeight: 0, swingDirection: 'right' as const },
    // Windows
    { id: 'op7', wallId: 'w1_n', type: 'window' as const, offset: 3.0, width: 2.0, height: 1.5, sillHeight: 0.85, swingDirection: 'left' as const },
    { id: 'op8', wallId: 'w1_n', type: 'window' as const, offset: 9.0, width: 1.8, height: 1.5, sillHeight: 0.85, swingDirection: 'left' as const },
    { id: 'op9', wallId: 'w1_e', type: 'window' as const, offset: 2.25, width: 1.6, height: 1.4, sillHeight: 0.9, swingDirection: 'left' as const },
    { id: 'op10', wallId: 'w1_e', type: 'window' as const, offset: 6.75, width: 1.8, height: 1.5, sillHeight: 0.85, swingDirection: 'left' as const },
    { id: 'op11', wallId: 'w1_w', type: 'window' as const, offset: 6.5, width: 2.0, height: 1.5, sillHeight: 0.85, swingDirection: 'left' as const },
    { id: 'op12', wallId: 'w1_w', type: 'window' as const, offset: 2.0, width: 0.9, height: 1.0, sillHeight: 1.2, swingDirection: 'left' as const },
  ];

  return {
    id: uid('proj'),
    name: 'Zamonaviy bir qavatli villa',
    updatedAt: now,
    floorsCount: 1,
    lotWidth: 24,
    lotDepth: 20,
    floor1Height: h,
    floor2Height: 2.8,
    exteriorWallMaterial: 'stucco',
    defaultFloorMaterial: 'parquet',
    roof: {
      type: 'hip',
      pitchHeight: 2.1,
      overhang: 0.6,
      material: 'terracotta',
    },
    rooms: [
      { id: 'r1', name: 'Mehmonxona', roomType: 'living', floor: 1, x: -6, z: -4.5, width: 6, depth: 5, floorMaterial: 'parquet' },
      { id: 'r2', name: 'Oshxona', roomType: 'kitchen', floor: 1, x: 0, z: -4.5, width: 6, depth: 4.5, floorMaterial: 'tile' },
      { id: 'r3', name: 'Yotoqxona', roomType: 'bedroom', floor: 1, x: 0, z: 0, width: 6, depth: 4.5, floorMaterial: 'parquet' },
      { id: 'r4', name: 'Dahliz', roomType: 'hall', floor: 1, x: -2.5, z: 0.5, width: 2.5, depth: 4, floorMaterial: 'marble' },
      { id: 'r5', name: 'Hammom', roomType: 'bathroom', floor: 1, x: -6, z: 0.5, width: 3.5, depth: 4, floorMaterial: 'tile' },
    ],
    walls,
    openings,
    elements: [
      { id: 'el1', type: 'balcony', floor: 1, x: -1.5, z: 4.5, width: 7.5, depth: 2.5, rotation: 0, railingStyle: 'glass' },
    ],
  };
}

export function createTwoStoryCottage(): HouseProject {
  const now = new Date().toISOString();
  const h1 = 3.0;
  const h2 = 2.8;
  // Footprint: 10m x 8m => X: [-5, 5], Z: [-4, 4]
  const walls = [
    // Floor 1 Exterior
    { id: 'f1_n', floor: 1 as const, x1: -5, z1: -4, x2: 5, z2: -4, thickness: 0.25, height: h1, isExterior: true },
    { id: 'f1_e', floor: 1 as const, x1: 5, z1: -4, x2: 5, z2: 4, thickness: 0.25, height: h1, isExterior: true },
    { id: 'f1_s', floor: 1 as const, x1: 5, z1: 4, x2: -5, z2: 4, thickness: 0.25, height: h1, isExterior: true },
    { id: 'f1_w', floor: 1 as const, x1: -5, z1: 4, x2: -5, z2: -4, thickness: 0.25, height: h1, isExterior: true },
    // Floor 1 Interior
    { id: 'f1_v1', floor: 1 as const, x1: 0, z1: -4, x2: 0, z2: 4, thickness: 0.16, height: h1, isExterior: false },
    { id: 'f1_h1', floor: 1 as const, x1: 0, z1: 0.5, x2: 5, z2: 0.5, thickness: 0.16, height: h1, isExterior: false },

    // Floor 2 Exterior
    { id: 'f2_n', floor: 2 as const, x1: -5, z1: -4, x2: 5, z2: -4, thickness: 0.25, height: h2, isExterior: true },
    { id: 'f2_e', floor: 2 as const, x1: 5, z1: -4, x2: 5, z2: 4, thickness: 0.25, height: h2, isExterior: true },
    { id: 'f2_s', floor: 2 as const, x1: 5, z1: 4, x2: -5, z2: 4, thickness: 0.25, height: h2, isExterior: true },
    { id: 'f2_w', floor: 2 as const, x1: -5, z1: 4, x2: -5, z2: -4, thickness: 0.25, height: h2, isExterior: true },
    // Floor 2 Interior
    { id: 'f2_v1', floor: 2 as const, x1: 0, z1: -4, x2: 0, z2: 4, thickness: 0.16, height: h2, isExterior: false },
    { id: 'f2_h1', floor: 2 as const, x1: -5, z1: 0, x2: 0, z2: 0, thickness: 0.16, height: h2, isExterior: false },
  ];

  const openings = [
    // Floor 1 Doors
    { id: 'op1', wallId: 'f1_s', type: 'door' as const, offset: 2.5, width: 1.1, height: 2.2, sillHeight: 0, swingDirection: 'left' as const },
    { id: 'op2', wallId: 'f1_v1', type: 'door' as const, offset: 2.5, width: 1.0, height: 2.1, sillHeight: 0, swingDirection: 'left' as const },
    { id: 'op3', wallId: 'f1_h1', type: 'door' as const, offset: 2.0, width: 0.85, height: 2.1, sillHeight: 0, swingDirection: 'right' as const },
    // Floor 1 Windows
    { id: 'op4', wallId: 'f1_s', type: 'window' as const, offset: 7.5, width: 2.0, height: 1.5, sillHeight: 0.85, swingDirection: 'left' as const },
    { id: 'op5', wallId: 'f1_w', type: 'window' as const, offset: 4.0, width: 2.0, height: 1.5, sillHeight: 0.85, swingDirection: 'left' as const },
    { id: 'op6', wallId: 'f1_n', type: 'window' as const, offset: 2.5, width: 1.8, height: 1.4, sillHeight: 0.9, swingDirection: 'left' as const },
    { id: 'op7', wallId: 'f1_n', type: 'window' as const, offset: 7.5, width: 1.8, height: 1.4, sillHeight: 0.9, swingDirection: 'left' as const },
    { id: 'op8', wallId: 'f1_e', type: 'window' as const, offset: 2.2, width: 1.5, height: 1.3, sillHeight: 0.95, swingDirection: 'left' as const },
    // Floor 2 Doors (including balcony door on South)
    { id: 'op9', wallId: 'f2_s', type: 'door' as const, offset: 7.5, width: 1.4, height: 2.15, sillHeight: 0, swingDirection: 'right' as const },
    { id: 'op10', wallId: 'f2_v1', type: 'door' as const, offset: 2.0, width: 0.9, height: 2.1, sillHeight: 0, swingDirection: 'left' as const },
    { id: 'op11', wallId: 'f2_v1', type: 'door' as const, offset: 6.0, width: 0.9, height: 2.1, sillHeight: 0, swingDirection: 'right' as const },
    // Floor 2 Windows
    { id: 'op12', wallId: 'f2_s', type: 'window' as const, offset: 2.5, width: 1.8, height: 1.4, sillHeight: 0.9, swingDirection: 'left' as const },
    { id: 'op13', wallId: 'f2_n', type: 'window' as const, offset: 2.5, width: 1.8, height: 1.4, sillHeight: 0.9, swingDirection: 'left' as const },
    { id: 'op14', wallId: 'f2_n', type: 'window' as const, offset: 7.5, width: 1.8, height: 1.4, sillHeight: 0.9, swingDirection: 'left' as const },
    { id: 'op15', wallId: 'f2_e', type: 'window' as const, offset: 4.0, width: 1.8, height: 1.4, sillHeight: 0.9, swingDirection: 'left' as const },
    { id: 'op16', wallId: 'f2_w', type: 'window' as const, offset: 2.0, width: 1.6, height: 1.4, sillHeight: 0.9, swingDirection: 'left' as const },
  ];

  return {
    id: uid('proj'),
    name: 'Ikki qavatli oilaviy kottej',
    updatedAt: now,
    floorsCount: 2,
    lotWidth: 24,
    lotDepth: 20,
    floor1Height: h1,
    floor2Height: h2,
    exteriorWallMaterial: 'brick',
    defaultFloorMaterial: 'parquet',
    roof: {
      type: 'gable',
      pitchHeight: 2.3,
      overhang: 0.55,
      material: 'metal',
    },
    rooms: [
      // Floor 1
      { id: 'r1_1', name: 'Mehmonxona', roomType: 'living', floor: 1, x: -5, z: -4, width: 5, depth: 8, floorMaterial: 'parquet' },
      { id: 'r1_2', name: 'Oshxona', roomType: 'kitchen', floor: 1, x: 0, z: -4, width: 5, depth: 4.5, floorMaterial: 'tile' },
      { id: 'r1_3', name: 'Dahliz va Hammom', roomType: 'hall', floor: 1, x: 0, z: 0.5, width: 5, depth: 3.5, floorMaterial: 'marble' },
      // Floor 2
      { id: 'r2_1', name: 'Katta yotoqxona', roomType: 'bedroom', floor: 2, x: -5, z: 0, width: 5, depth: 4, floorMaterial: 'parquet' },
      { id: 'r2_2', name: 'Bolalar xonasi', roomType: 'bedroom', floor: 2, x: -5, z: -4, width: 5, depth: 4, floorMaterial: 'parquet' },
      { id: 'r2_3', name: 'Kabinet va Xoll', roomType: 'office', floor: 2, x: 0, z: -4, width: 5, depth: 8, floorMaterial: 'parquet' },
    ],
    walls,
    openings,
    elements: [
      { id: 'el_stair', type: 'staircase', floor: 1, x: 0.6, z: -0.2, width: 1.2, depth: 3.6, rotation: 0, steps: 15 },
      { id: 'el_balc', type: 'balcony', floor: 2, x: -5, z: 4, width: 5.0, depth: 2.0, rotation: 0, railingStyle: 'glass' },
      { id: 'el_col1', type: 'column', floor: 1, x: -4.8, z: 5.8, width: 0.3, depth: 0.3, rotation: 0 },
      { id: 'el_col2', type: 'column', floor: 1, x: -0.2, z: 5.8, width: 0.3, depth: 0.3, rotation: 0 },
    ],
  };
}

export function createCompactStudio(): HouseProject {
  const now = new Date().toISOString();
  const h = 2.9;
  const walls = [
    { id: 's_n', floor: 1 as const, x1: -4, z1: -3, x2: 4, z2: -3, thickness: 0.22, height: h, isExterior: true },
    { id: 's_e', floor: 1 as const, x1: 4, z1: -3, x2: 4, z2: 3, thickness: 0.22, height: h, isExterior: true },
    { id: 's_s', floor: 1 as const, x1: 4, z1: 3, x2: -4, z2: 3, thickness: 0.22, height: h, isExterior: true },
    { id: 's_w', floor: 1 as const, x1: -4, z1: 3, x2: -4, z2: -3, thickness: 0.22, height: h, isExterior: true },
    { id: 's_i1', floor: 1 as const, x1: 1, z1: -3, x2: 1, z2: 0, thickness: 0.14, height: h, isExterior: false },
    { id: 's_i2', floor: 1 as const, x1: 1, z1: 0, x2: 4, z2: 0, thickness: 0.14, height: h, isExterior: false },
  ];
  const openings = [
    { id: 'so1', wallId: 's_s', type: 'door' as const, offset: 4.0, width: 1.0, height: 2.15, sillHeight: 0, swingDirection: 'left' as const },
    { id: 'so2', wallId: 's_i2', type: 'door' as const, offset: 1.5, width: 0.85, height: 2.1, sillHeight: 0, swingDirection: 'right' as const },
    { id: 'so3', wallId: 's_s', type: 'window' as const, offset: 1.8, width: 1.6, height: 1.5, sillHeight: 0.8, swingDirection: 'left' as const },
    { id: 'so4', wallId: 's_s', type: 'window' as const, offset: 6.2, width: 1.6, height: 1.5, sillHeight: 0.8, swingDirection: 'left' as const },
    { id: 'so5', wallId: 's_w', type: 'window' as const, offset: 3.0, width: 2.0, height: 1.5, sillHeight: 0.8, swingDirection: 'left' as const },
    { id: 'so6', wallId: 's_n', type: 'window' as const, offset: 2.5, width: 1.8, height: 1.4, sillHeight: 0.85, swingDirection: 'left' as const },
  ];
  return {
    id: uid('proj'),
    name: 'Ixcham studiya uy',
    updatedAt: now,
    floorsCount: 1,
    lotWidth: 20,
    lotDepth: 16,
    floor1Height: h,
    floor2Height: 2.8,
    exteriorWallMaterial: 'wood',
    defaultFloorMaterial: 'parquet',
    roof: {
      type: 'shed',
      pitchHeight: 1.4,
      overhang: 0.5,
      material: 'metal',
    },
    rooms: [
      { id: 'sr1', name: 'Studiya xonasi', roomType: 'living', floor: 1, x: -4, z: -3, width: 5, depth: 6, floorMaterial: 'parquet' },
      { id: 'sr2', name: 'Hammom', roomType: 'bathroom', floor: 1, x: 1, z: -3, width: 3, depth: 3, floorMaterial: 'tile' },
      { id: 'sr3', name: 'Oshxona burchagi', roomType: 'kitchen', floor: 1, x: 1, z: 0, width: 3, depth: 3, floorMaterial: 'tile' },
    ],
    walls,
    openings,
    elements: [],
  };
}

export function createEmptyProject(name = 'Yangi uy loyihasi', floorsCount: 1 | 2 = 1): HouseProject {
  return {
    id: uid('proj'),
    name,
    updatedAt: new Date().toISOString(),
    floorsCount,
    lotWidth: 24,
    lotDepth: 20,
    floor1Height: 3.0,
    floor2Height: 2.8,
    exteriorWallMaterial: 'stucco',
    defaultFloorMaterial: 'parquet',
    roof: {
      type: 'flat',
      pitchHeight: 0.45,
      overhang: 0.4,
      material: 'membrane',
    },
    rooms: [],
    walls: [],
    openings: [],
    elements: [],
  };
}

export const HOUSE_TEMPLATES: TemplateMetadata[] = [
  {
    id: 'one-story-villa',
    title: 'Bir qavatli zamonaviy villa',
    subtitle: '5 xona · 108 m² · Terrasa va to‘rt nishabli tom',
    floors: 1,
    build: createOneStoryVilla,
  },
  {
    id: 'two-story-cottage',
    title: 'Ikki qavatli oilaviy kottej',
    subtitle: '6 xona · 160 m² · Zinapoya va 2-qavat balkoni',
    floors: 2,
    build: createTwoStoryCottage,
  },
  {
    id: 'compact-studio',
    title: 'Ixcham studiya uy',
    subtitle: '3 xona · 48 m² · Bir nishabli yog‘och fasad',
    floors: 1,
    build: createCompactStudio,
  },
];
