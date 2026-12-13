import type { ArchElement, HouseProject, Opening, Room, Wall } from './types';

export const PLINTH_HEIGHT = 0.16;
export const SLAB_THICKNESS = 0.22;
export const GRID_SNAP = 0.25;

export function roundSnap(val: number, step = GRID_SNAP): number {
  return Math.round(val / step) * step;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getWallLength(w: Pick<Wall, 'x1' | 'z1' | 'x2' | 'z2'>): number {
  return Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
}

export function getWallAngle(w: Pick<Wall, 'x1' | 'z1' | 'x2' | 'z2'>): number {
  return Math.atan2(w.z2 - w.z1, w.x2 - w.x1);
}

export function getFloorElevation(project: HouseProject, floor: 1 | 2): number {
  if (floor === 1) return PLINTH_HEIGHT;
  return PLINTH_HEIGHT + project.floor1Height + SLAB_THICKNESS;
}

export function getFloorHeight(project: HouseProject, floor: 1 | 2): number {
  return floor === 1 ? project.floor1Height : project.floor2Height;
}

/**
 * Computes the bounding box of all walls and rooms on a given floor (or across all floors)
 * for roof generation and camera framing.
 */
export function getFootprintBounds(
  project: HouseProject,
  floorFilter?: 1 | 2
): { minX: number; maxX: number; minZ: number; maxZ: number; hasGeometry: boolean } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const rooms = floorFilter
    ? project.rooms.filter((r) => r.floor === floorFilter)
    : project.rooms;
  const walls = floorFilter
    ? project.walls.filter((w) => w.floor === floorFilter)
    : project.walls;

  for (const r of rooms) {
    minX = Math.min(minX, r.x);
    maxX = Math.max(maxX, r.x + r.width);
    minZ = Math.min(minZ, r.z);
    maxZ = Math.max(maxZ, r.z + r.depth);
  }

  for (const w of walls) {
    const pad = w.thickness / 2;
    minX = Math.min(minX, w.x1 - pad, w.x2 - pad);
    maxX = Math.max(maxX, w.x1 + pad, w.x2 + pad);
    minZ = Math.min(minZ, w.z1 - pad, w.z2 - pad);
    maxZ = Math.max(maxZ, w.z1 + pad, w.z2 + pad);
  }

  if (!Number.isFinite(minX)) {
    return { minX: -4, maxX: 4, minZ: -3, maxZ: 3, hasGeometry: false };
  }

  return { minX, maxX, minZ, maxZ, hasGeometry: true };
}

/**
 * Point-to-segment distance in 2D (XZ plane).
 * Returns distance and parametric t in [0, 1].
 */
export function pointToSegmentDistance(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number
): { distance: number; t: number; closestX: number; closestZ: number } {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-8) {
    return { distance: Math.hypot(px - x1, pz - z1), t: 0, closestX: x1, closestZ: z1 };
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
  const closestX = x1 + t * dx;
  const closestZ = z1 + t * dz;
  return {
    distance: Math.hypot(px - closestX, pz - closestZ),
    t,
    closestX,
    closestZ,
  };
}

/**
 * Generates perimeter walls for a room, avoiding exact duplicates if a matching wall already exists.
 */
export function buildPerimeterWallsForRoom(
  room: Room,
  existingWalls: Wall[],
  wallHeight: number,
  thickness = 0.2
): Wall[] {
  const xMin = round2(room.x);
  const xMax = round2(room.x + room.width);
  const zMin = round2(room.z);
  const zMax = round2(room.z + room.depth);

  const candidates: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
    { x1: xMin, z1: zMin, x2: xMax, z2: zMin }, // Top
    { x1: xMax, z1: zMin, x2: xMax, z2: zMax }, // Right
    { x1: xMax, z1: zMax, x2: xMin, z2: zMax }, // Bottom
    { x1: xMin, z1: zMax, x2: xMin, z2: zMin }, // Left
  ];

  const created: Wall[] = [];
  const tol = 0.12;

  for (const seg of candidates) {
    const duplicate = existingWalls.some((w) => {
      if (w.floor !== room.floor) return false;
      const sameDir =
        Math.hypot(w.x1 - seg.x1, w.z1 - seg.z1) < tol &&
        Math.hypot(w.x2 - seg.x2, w.z2 - seg.z2) < tol;
      const revDir =
        Math.hypot(w.x1 - seg.x2, w.z1 - seg.z2) < tol &&
        Math.hypot(w.x2 - seg.x1, w.z2 - seg.z1) < tol;
      return sameDir || revDir;
    });

    if (!duplicate) {
      created.push({
        id: uid('wall'),
        floor: room.floor,
        x1: seg.x1,
        z1: seg.z1,
        x2: seg.x2,
        z2: seg.z2,
        thickness,
        height: wallHeight,
        isExterior: true,
      });
    }
  }

  return created;
}

/**
 * Validation helpers returning an Uzbek error message string or null if valid.
 */
export function validateRoom(room: Room, project: HouseProject): string | null {
  if (!room.name.trim()) return 'Xona nomi bo‘sh bo‘lmasligi kerak.';
  if (!Number.isFinite(room.width) || room.width < 1.0 || room.width > 30) {
    return 'Xona kengligi 1.0 m dan 30.0 m gacha bo‘lishi kerak.';
  }
  if (!Number.isFinite(room.depth) || room.depth < 1.0 || room.depth > 30) {
    return 'Xona uzunligi 1.0 m dan 30.0 m gacha bo‘lishi kerak.';
  }
  const halfW = project.lotWidth / 2;
  const halfD = project.lotDepth / 2;
  if (
    room.x < -halfW ||
    room.z < -halfD ||
    room.x + room.width > halfW ||
    room.z + room.depth > halfD
  ) {
    return `Xona uchastka chegarasidan (${project.lotWidth}×${project.lotDepth} m) chiqib ketmasligi kerak.`;
  }
  return null;
}

export function validateWall(wall: Wall, project: HouseProject): string | null {
  const len = getWallLength(wall);
  if (!Number.isFinite(len) || len < 0.4) {
    return 'Devor uzunligi kamida 0.4 m bo‘lishi kerak.';
  }
  if (len > 35) {
    return 'Devor uzunligi 35.0 m dan oshmasligi kerak.';
  }
  if (!Number.isFinite(wall.thickness) || wall.thickness < 0.08 || wall.thickness > 0.8) {
    return 'Devor qalinligi 0.08 m dan 0.80 m gacha bo‘lishi kerak.';
  }
  if (!Number.isFinite(wall.height) || wall.height < 1.8 || wall.height > 6.0) {
    return 'Devor balandligi 1.8 m dan 6.0 m gacha bo‘lishi kerak.';
  }
  const halfW = project.lotWidth / 2;
  const halfD = project.lotDepth / 2;
  if (
    Math.abs(wall.x1) > halfW ||
    Math.abs(wall.x2) > halfW ||
    Math.abs(wall.z1) > halfD ||
    Math.abs(wall.z2) > halfD
  ) {
    return `Devor koordinatalari uchastka (${project.lotWidth}×${project.lotDepth} m) ichida bo‘lishi kerak.`;
  }
  return null;
}

export function validateOpening(opening: Opening, wall: Wall): string | null {
  const wallLen = getWallLength(wall);
  if (!Number.isFinite(opening.width) || opening.width < 0.4 || opening.width > 6.0) {
    return 'O‘yiq (eshik/deraza) kengligi 0.4 m dan 6.0 m gacha bo‘lishi kerak.';
  }
  if (opening.width >= wallLen - 0.16) {
    return `Kenglik devor uzunligidan (${wallLen.toFixed(2)} m) kichik bo‘lishi shart.`;
  }
  if (!Number.isFinite(opening.height) || opening.height < 0.4 || opening.height > wall.height - 0.15) {
    return `Balandlik 0.4 m dan ${(wall.height - 0.15).toFixed(2)} m gacha bo‘lishi kerak.`;
  }
  if (!Number.isFinite(opening.sillHeight) || opening.sillHeight < 0 || opening.sillHeight + opening.height > wall.height - 0.1) {
    return 'Tokcha balandligi va o‘yiq balandligi yig‘indisi devor balandligidan oshmasligi kerak.';
  }
  const minOffset = opening.width / 2 + 0.08;
  const maxOffset = wallLen - opening.width / 2 - 0.08;
  if (opening.offset < minOffset || opening.offset > maxOffset) {
    return `Joylashuv masofasi ${minOffset.toFixed(2)} m dan ${maxOffset.toFixed(2)} m gacha bo‘lishi kerak.`;
  }
  return null;
}

export function validateElement(el: ArchElement, project: HouseProject): string | null {
  if (!Number.isFinite(el.width) || el.width < 0.2 || el.width > 16) {
    return 'Element kengligi 0.2 m dan 16.0 m gacha bo‘lishi kerak.';
  }
  if (!Number.isFinite(el.depth) || el.depth < 0.2 || el.depth > 16) {
    return 'Element uzunligi 0.2 m dan 16.0 m gacha bo‘lishi kerak.';
  }
  if (el.type === 'staircase' && (el.steps === undefined || el.steps < 6 || el.steps > 28)) {
    return 'Zinapoya pog‘onalari soni 6 dan 28 gacha bo‘lishi kerak.';
  }
  const halfW = project.lotWidth / 2;
  const halfD = project.lotDepth / 2;
  if (Math.abs(el.x) > halfW || Math.abs(el.z) > halfD) {
    return 'Element uchastka chegarasi ichida joylashishi kerak.';
  }
  return null;
}

export function validateImportedProject(raw: unknown): { ok: true; project: HouseProject } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'JSON fayl tuzilmasi noto‘g‘ri.' };
  }
  const p = raw as Partial<HouseProject>;
  if (
    typeof p.name !== 'string' ||
    (p.floorsCount !== 1 && p.floorsCount !== 2) ||
    !Array.isArray(p.rooms) ||
    !Array.isArray(p.walls) ||
    !Array.isArray(p.openings) ||
    !Array.isArray(p.elements) ||
    !p.roof
  ) {
    return { ok: false, error: 'Loyiha faylida majburiy maydonlar (xonalar, devorlar, tom) yetishmayapti.' };
  }
  return { ok: true, project: p as HouseProject };
}
