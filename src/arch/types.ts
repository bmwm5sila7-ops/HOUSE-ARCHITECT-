export type WallMaterialId = 'stucco' | 'brick' | 'wood' | 'stone' | 'concrete';
export type FloorMaterialId = 'parquet' | 'tile' | 'marble' | 'concrete';
export type RoofMaterialId = 'terracotta' | 'metal' | 'slate' | 'membrane';
export type RoofType = 'gable' | 'hip' | 'shed' | 'flat';
export type RoomType = 'living' | 'kitchen' | 'bedroom' | 'bathroom' | 'hall' | 'office';
export type ViewMode = '3d' | '2d' | 'split';
export type EditorTool =
  | 'select'
  | 'add-room'
  | 'draw-wall'
  | 'add-door'
  | 'add-window'
  | 'add-stair'
  | 'add-balcony'
  | 'add-column';

export type CameraPreset = 'iso' | 'front' | 'side' | 'top';

export interface Room {
  id: string;
  name: string;
  roomType: RoomType;
  floor: 1 | 2;
  x: number; // min X in meters
  z: number; // min Z in meters
  width: number; // X span in meters
  depth: number; // Z span in meters
  floorMaterial: FloorMaterialId;
}

export interface Wall {
  id: string;
  floor: 1 | 2;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  thickness: number;
  height: number;
  isExterior: boolean;
}

export interface Opening {
  id: string;
  wallId: string;
  type: 'door' | 'window';
  offset: number; // distance from (x1, z1) to center of opening in meters
  width: number;
  height: number;
  sillHeight: number;
  swingDirection: 'left' | 'right';
}

export interface ArchElement {
  id: string;
  type: 'staircase' | 'balcony' | 'column';
  floor: 1 | 2;
  x: number; // min X for balcony/staircase, center X for column
  z: number; // min Z for balcony/staircase, center Z for column
  width: number;
  depth: number;
  rotation: 0 | 90 | 180 | 270;
  steps?: number;
  railingStyle?: 'glass' | 'metal';
}

export interface RoofConfig {
  type: RoofType;
  pitchHeight: number;
  overhang: number;
  material: RoofMaterialId;
}

export interface HouseProject {
  id: string;
  name: string;
  updatedAt: string;
  floorsCount: 1 | 2;
  lotWidth: number;
  lotDepth: number;
  floor1Height: number;
  floor2Height: number;
  exteriorWallMaterial: WallMaterialId;
  defaultFloorMaterial: FloorMaterialId;
  roof: RoofConfig;
  rooms: Room[];
  walls: Wall[];
  openings: Opening[];
  elements: ArchElement[];
}

export type SelectedObject =
  | { kind: 'room'; id: string }
  | { kind: 'wall'; id: string }
  | { kind: 'opening'; id: string }
  | { kind: 'element'; id: string }
  | null;

export interface MaterialOption<T extends string> {
  id: T;
  label: string;
  swatch: string;
  roughness: number;
  metalness: number;
}

export const WALL_MATERIALS: MaterialOption<WallMaterialId>[] = [
  { id: 'stucco', label: 'Oq suvoq', swatch: '#F3F1EC', roughness: 0.85, metalness: 0.0 },
  { id: 'brick', label: 'Qizil g‘isht', swatch: '#A64B37', roughness: 0.88, metalness: 0.02 },
  { id: 'wood', label: 'Yog‘och qoplama', swatch: '#9E6E46', roughness: 0.72, metalness: 0.0 },
  { id: 'stone', label: 'Tabiiy tosh', swatch: '#8D8B84', roughness: 0.9, metalness: 0.04 },
  { id: 'concrete', label: 'Me’moriy beton', swatch: '#9EA5AE', roughness: 0.82, metalness: 0.05 },
];

export const FLOOR_MATERIALS: MaterialOption<FloorMaterialId>[] = [
  { id: 'parquet', label: 'Eman parket', swatch: '#B68452', roughness: 0.52, metalness: 0.0 },
  { id: 'tile', label: 'Keramik plitka', swatch: '#D6D3CD', roughness: 0.38, metalness: 0.04 },
  { id: 'marble', label: 'Oq marmar', swatch: '#ECEAE6', roughness: 0.22, metalness: 0.06 },
  { id: 'concrete', label: 'Silliq beton', swatch: '#7E858E', roughness: 0.65, metalness: 0.05 },
];

export const ROOF_MATERIALS: MaterialOption<RoofMaterialId>[] = [
  { id: 'terracotta', label: 'Sopol cherepitsa', swatch: '#B34D34', roughness: 0.72, metalness: 0.05 },
  { id: 'metal', label: 'Metall profil', swatch: '#334155', roughness: 0.35, metalness: 0.68 },
  { id: 'slate', label: 'To‘q shifer', swatch: '#475569', roughness: 0.82, metalness: 0.08 },
  { id: 'membrane', label: 'Tekis membrana', swatch: '#64748B', roughness: 0.88, metalness: 0.04 },
];

export const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  living: 'Mehmonxona',
  kitchen: 'Oshxona',
  bedroom: 'Yotoqxona',
  bathroom: 'Hammom',
  hall: 'Dahliz',
  office: 'Kabinet',
};

export const ROOM_TYPE_COLORS: Record<RoomType, string> = {
  living: '#DBEAFE',
  kitchen: '#FEF3C7',
  bedroom: '#E0E7FF',
  bathroom: '#CCFBF1',
  hall: '#F1F5F9',
  office: '#EDE9FE',
};

export const ROOF_TYPE_LABELS: Record<RoofType, string> = {
  gable: 'Ikki nishabli',
  hip: 'To‘rt nishabli',
  shed: 'Bir nishabli',
  flat: 'Tekis zamonaviy',
};
