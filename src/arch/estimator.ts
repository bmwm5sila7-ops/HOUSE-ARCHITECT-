import { getFootprintBounds, getWallLength } from './geometryHelpers';
import {
  FLOOR_MATERIALS,
  ROOF_MATERIALS,
  ROOF_TYPE_LABELS,
  WALL_MATERIALS,
  type HouseProject,
} from './types';

export interface ProjectEstimate {
  floor1Area: number;
  floor2Area: number;
  totalRoomArea: number;
  balconyArea: number;
  totalWallLength: number;
  grossWallArea: number;
  openingsArea: number;
  netWallArea: number;
  exteriorWallArea: number;
  interiorWallArea: number;
  roofSurfaceArea: number;
  floorCoveringArea: number;
  bricksCount: number;
  gasBlocksCount: number;
  plasterArea: number;
  paintLiters: number;
  concreteM3: number;
  volumeM3: number;
  doorsCount: number;
  windowsCount: number;
  stairsCount: number;
  balconiesCount: number;
  columnsCount: number;
  exteriorMaterialLabel: string;
  floorMaterialLabel: string;
  roofMaterialLabel: string;
  roofTypeLabel: string;
}

export function calculateProjectEstimate(project: HouseProject): ProjectEstimate {
  let floor1Area = 0;
  let floor2Area = 0;

  for (const r of project.rooms) {
    const a = Math.max(0, r.width * r.depth);
    if (r.floor === 1) floor1Area += a;
    else if (project.floorsCount === 2) floor2Area += a;
  }

  const totalRoomArea = floor1Area + floor2Area;

  let balconyArea = 0;
  let stairsCount = 0;
  let balconiesCount = 0;
  let columnsCount = 0;

  for (const el of project.elements) {
    if (el.floor === 2 && project.floorsCount < 2) continue;
    if (el.type === 'balcony') {
      balconyArea += el.width * el.depth;
      balconiesCount++;
    } else if (el.type === 'staircase') {
      stairsCount++;
    } else if (el.type === 'column') {
      columnsCount++;
    }
  }

  let totalWallLength = 0;
  let exteriorWallArea = 0;
  let interiorWallArea = 0;
  let wallVolumeM3 = 0;

  for (const w of project.walls) {
    if (w.floor === 2 && project.floorsCount < 2) continue;
    const len = getWallLength(w);
    totalWallLength += len;
    const area = len * w.height;
    if (w.isExterior) exteriorWallArea += area;
    else interiorWallArea += area;
    wallVolumeM3 += area * w.thickness;
  }

  let openingsArea = 0;
  let doorsCount = 0;
  let windowsCount = 0;

  for (const op of project.openings) {
    const wall = project.walls.find((w) => w.id === op.wallId);
    if (!wall || (wall.floor === 2 && project.floorsCount < 2)) continue;
    const opArea = op.width * op.height;
    openingsArea += opArea;
    if (wall.isExterior) {
      exteriorWallArea = Math.max(0, exteriorWallArea - opArea);
    } else {
      interiorWallArea = Math.max(0, interiorWallArea - opArea);
    }
    if (op.type === 'door') doorsCount++;
    else windowsCount++;
  }

  const grossWallArea = exteriorWallArea + interiorWallArea + openingsArea;
  const netWallArea = Math.max(0, exteriorWallArea + interiorWallArea);

  // Roof surface area calculation
  const topFloor: 1 | 2 = project.floorsCount === 2 ? 2 : 1;
  const bounds = getFootprintBounds(project, topFloor);
  const fb = bounds.hasGeometry ? bounds : getFootprintBounds(project);
  let roofSurfaceArea = 0;
  if (fb.hasGeometry) {
    const ow = fb.maxX - fb.minX + project.roof.overhang * 2;
    const od = fb.maxZ - fb.minZ + project.roof.overhang * 2;
    const pitch = Math.max(0.1, project.roof.pitchHeight);
    if (project.roof.type === 'flat') {
      roofSurfaceArea = ow * od;
    } else if (project.roof.type === 'shed') {
      const slopeLen = Math.hypot(od, pitch);
      roofSurfaceArea = ow * slopeLen;
    } else {
      // Gable or Hip
      const shortSpan = Math.min(ow, od) / 2;
      const slopeFactor = Math.hypot(shortSpan, pitch) / Math.max(0.1, shortSpan);
      roofSurfaceArea = ow * od * slopeFactor;
    }
  }

  // Materials estimation (conceptual)
  const effectiveWallVol = Math.max(0, wallVolumeM3 - openingsArea * 0.2);
  const bricksCount = Math.ceil(effectiveWallVol * 400 * 1.05); // ~400 bricks/m³ + 5% reserve
  const gasBlocksCount = Math.ceil(netWallArea * 8.4 * 1.05); // 600x300x200mm blocks
  const plasterArea = netWallArea * 2; // both sides
  const paintLiters = Math.ceil(plasterArea * 0.22); // ~0.22 L/m² for 2 coats
  const floorCoveringArea = totalRoomArea * 1.05; // 5% cutting reserve

  // Foundation strip + floor slab concrete estimate
  const footprintArea = fb.hasGeometry ? (fb.maxX - fb.minX) * (fb.maxZ - fb.minZ) : 0;
  const concreteM3 =
    footprintArea * 0.16 +
    (project.floorsCount === 2 ? footprintArea * 0.2 : 0) +
    totalWallLength * 0.22;

  const avgHeight =
    project.floorsCount === 2
      ? project.floor1Height + project.floor2Height
      : project.floor1Height;
  const volumeM3 = totalRoomArea * (avgHeight / (project.floorsCount === 2 ? 2 : 1));

  return {
    floor1Area,
    floor2Area,
    totalRoomArea,
    balconyArea,
    totalWallLength,
    grossWallArea,
    openingsArea,
    netWallArea,
    exteriorWallArea,
    interiorWallArea,
    roofSurfaceArea: roofSurfaceArea * 1.05,
    floorCoveringArea,
    bricksCount,
    gasBlocksCount,
    plasterArea,
    paintLiters,
    concreteM3,
    volumeM3,
    doorsCount,
    windowsCount,
    stairsCount,
    balconiesCount,
    columnsCount,
    exteriorMaterialLabel:
      WALL_MATERIALS.find((m) => m.id === project.exteriorWallMaterial)?.label ?? '',
    floorMaterialLabel:
      FLOOR_MATERIALS.find((m) => m.id === project.defaultFloorMaterial)?.label ?? '',
    roofMaterialLabel:
      ROOF_MATERIALS.find((m) => m.id === project.roof.material)?.label ?? '',
    roofTypeLabel: ROOF_TYPE_LABELS[project.roof.type],
  };
}
