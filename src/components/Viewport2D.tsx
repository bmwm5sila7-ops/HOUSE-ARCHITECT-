import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  getWallAngle,
  getWallLength,
  pointToSegmentDistance,
  round2,
  roundSnap,
} from '../arch/geometryHelpers';
import {
  ROOM_TYPE_COLORS,
  type ArchElement,
  type EditorTool,
  type HouseProject,
  type Opening,
  type Room,
  type SelectedObject,
  type Wall,
} from '../arch/types';

export interface Viewport2DHandle {
  zoomBy: (factor: number) => void;
  resetView: () => void;
  capturePng: () => string | null;
}

interface Viewport2DProps {
  project: HouseProject;
  activeFloor: 1 | 2;
  activeTool: EditorTool;
  selected: SelectedObject;
  onSelect: (sel: SelectedObject) => void;
  onUpdateRoom: (room: Room) => void;
  onUpdateWall: (wall: Wall) => void;
  onUpdateElement: (el: ArchElement) => void;
  onCreateRoom: (x: number, z: number, width: number, depth: number) => void;
  onCreateWall: (x1: number, z1: number, x2: number, z2: number) => void;
  onPlaceOpening: (wallId: string, type: 'door' | 'window', offset: number) => void;
  onPlaceElement: (type: 'staircase' | 'balcony' | 'column', x: number, z: number) => void;
}

type DragState =
  | { mode: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
  | { mode: 'room'; id: string; startWX: number; startWZ: number; origX: number; origZ: number }
  | { mode: 'element'; id: string; startWX: number; startWZ: number; origX: number; origZ: number }
  | { mode: 'wall-whole'; id: string; startWX: number; startWZ: number; orig: Wall }
  | { mode: 'wall-p1'; id: string }
  | { mode: 'wall-p2'; id: string }
  | { mode: 'draw-room'; startWX: number; startWZ: number; curWX: number; curWZ: number }
  | null;

export const Viewport2D = forwardRef<Viewport2DHandle, Viewport2DProps>(function Viewport2D(
  {
    project,
    activeFloor,
    activeTool,
    selected,
    onSelect,
    onUpdateRoom,
    onUpdateWall,
    onUpdateElement,
    onCreateRoom,
    onCreateWall,
    onPlaceOpening,
    onPlaceElement,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [scale, setScale] = useState(36); // px per meter
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [wallStart, setWallStart] = useState<{ x: number; z: number } | null>(null);
  const [cursorWorld, setCursorWorld] = useState<{ x: number; z: number } | null>(null);
  const dragRef = useRef<DragState>(null);
  const [dragPreview, setDragPreview] = useState<DragState>(null);

  useImperativeHandle(ref, () => ({
    zoomBy: (factor: number) => {
      setScale((s) => Math.max(14, Math.min(110, s * factor)));
    },
    resetView: () => {
      setScale(36);
      setPan({ x: 0, y: 0 });
    },
    capturePng: () => {
      const c = canvasRef.current;
      return c ? c.toDataURL('image/png') : null;
    },
  }));

  // Reset wall drawing point when switching tool or floor
  useEffect(() => {
    setWallStart(null);
    dragRef.current = null;
    setDragPreview(null);
  }, [activeTool, activeFloor]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, z: 0 };
      const rect = canvas.getBoundingClientRect();
      const cx = rect.width / 2 + pan.x;
      const cy = rect.height / 2 + pan.y;
      return {
        x: (clientX - rect.left - cx) / scale,
        z: (clientY - rect.top - cy) / scale,
      };
    },
    [pan, scale]
  );

  const snapPoint = useCallback(
    (wx: number, wz: number) => {
      // Snap to existing wall endpoints first within 0.35m
      for (const w of project.walls) {
        if (w.floor !== activeFloor) continue;
        if (Math.hypot(wx - w.x1, wz - w.z1) < 0.35) return { x: w.x1, z: w.z1 };
        if (Math.hypot(wx - w.x2, wz - w.z2) < 0.35) return { x: w.x2, z: w.z2 };
      }
      return { x: roundSnap(wx), z: roundSnap(wz) };
    },
    [project.walls, activeFloor]
  );

  // Draw 2D blueprint
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background drafting paper
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2 + pan.x;
    const cy = h / 2 + pan.y;

    const toSX = (wx: number) => cx + wx * scale;
    const toSY = (wz: number) => cy + wz * scale;

    // Lot rectangle
    const lotX = toSX(-project.lotWidth / 2);
    const lotY = toSY(-project.lotDepth / 2);
    const lotW = project.lotWidth * scale;
    const lotH = project.lotDepth * scale;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(lotX, lotY, lotW, lotH);

    // Minor 0.5m grid inside lot
    ctx.strokeStyle = '#F1F5F9';
    ctx.lineWidth = 1;
    for (let x = -project.lotWidth / 2; x <= project.lotWidth / 2; x += 0.5) {
      const sx = toSX(x);
      ctx.beginPath();
      ctx.moveTo(sx, lotY);
      ctx.lineTo(sx, lotY + lotH);
      ctx.stroke();
    }
    for (let z = -project.lotDepth / 2; z <= project.lotDepth / 2; z += 0.5) {
      const sy = toSY(z);
      ctx.beginPath();
      ctx.moveTo(lotX, sy);
      ctx.lineTo(lotX + lotW, sy);
      ctx.stroke();
    }

    // Major 1m grid inside lot
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    for (let x = -project.lotWidth / 2; x <= project.lotWidth / 2; x += 1) {
      const sx = toSX(x);
      ctx.beginPath();
      ctx.moveTo(sx, lotY);
      ctx.lineTo(sx, lotY + lotH);
      ctx.stroke();
    }
    for (let z = -project.lotDepth / 2; z <= project.lotDepth / 2; z += 1) {
      const sy = toSY(z);
      ctx.beginPath();
      ctx.moveTo(lotX, sy);
      ctx.lineTo(lotX + lotW, sy);
      ctx.stroke();
    }

    // Lot border
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(lotX, lotY, lotW, lotH);

    // Origin crosshair
    ctx.strokeStyle = '#CBD5E1';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toSX(0), lotY);
    ctx.lineTo(toSX(0), lotY + lotH);
    ctx.moveTo(lotX, toSY(0));
    ctx.lineTo(lotX + lotW, toSY(0));
    ctx.stroke();
    ctx.setLineDash([]);

    // Floor 1 reference ghost when editing Floor 2
    if (activeFloor === 2) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      for (const wall of project.walls.filter((wl) => wl.floor === 1)) {
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = Math.max(2, wall.thickness * scale);
        ctx.beginPath();
        ctx.moveTo(toSX(wall.x1), toSY(wall.z1));
        ctx.lineTo(toSX(wall.x2), toSY(wall.z2));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Rooms on active floor
    const floorRooms = project.rooms.filter((r) => r.floor === activeFloor);
    for (const room of floorRooms) {
      const rx = toSX(room.x);
      const ry = toSY(room.z);
      const rw = room.width * scale;
      const rd = room.depth * scale;
      const isSel = selected?.kind === 'room' && selected.id === room.id;

      ctx.fillStyle = ROOM_TYPE_COLORS[room.roomType] || '#F1F5F9';
      ctx.fillRect(rx, ry, rw, rd);

      if (isSel) {
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, ry, rw, rd);
      }

      // Room label & area
      if (rw > 40 && rd > 28) {
        ctx.fillStyle = '#0F172A';
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(room.name, rx + rw / 2, ry + rd / 2 - 8, rw - 8);

        const area = (room.width * room.depth).toFixed(1);
        ctx.fillStyle = '#475569';
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.fillText(
          `${area} m² · ${room.width.toFixed(1)}×${room.depth.toFixed(1)}`,
          rx + rw / 2,
          ry + rd / 2 + 9,
          rw - 8
        );
      }
    }

    // Architectural elements (balconies, staircases, columns)
    const floorElements = project.elements.filter((el) => el.floor === activeFloor);
    for (const el of floorElements) {
      const isSel = selected?.kind === 'element' && selected.id === el.id;
      if (el.type === 'balcony') {
        const bx = toSX(el.x);
        const by = toSY(el.z);
        const bw = el.width * scale;
        const bd = el.depth * scale;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.75)';
        ctx.fillRect(bx, by, bw, bd);
        ctx.strokeStyle = isSel ? '#2563EB' : '#64748B';
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.strokeRect(bx, by, bw, bd);

        ctx.fillStyle = '#334155';
        ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`Balkon (${(el.width * el.depth).toFixed(1)} m²)`, bx + bw / 2, by + bd / 2);
      } else if (el.type === 'staircase') {
        const sx = toSX(el.x);
        const sy = toSY(el.z);
        const sw = el.width * scale;
        const sd = el.depth * scale;
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(sx, sy, sw, sd);
        ctx.strokeStyle = isSel ? '#2563EB' : '#92400E';
        ctx.lineWidth = isSel ? 2.5 : 1.4;
        ctx.strokeRect(sx, sy, sw, sd);

        const steps = el.steps || 14;
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 1;
        for (let i = 1; i < steps; i++) {
          const ty = sy + (i / steps) * sd;
          ctx.beginPath();
          ctx.moveTo(sx, ty);
          ctx.lineTo(sx + sw, ty);
          ctx.stroke();
        }
        // Up arrow
        ctx.beginPath();
        ctx.moveTo(sx + sw / 2, sy + 6);
        ctx.lineTo(sx + sw / 2, sy + sd - 6);
        ctx.lineTo(sx + sw / 2 - 5, sy + sd - 13);
        ctx.moveTo(sx + sw / 2, sy + sd - 6);
        ctx.lineTo(sx + sw / 2 + 5, sy + sd - 13);
        ctx.stroke();
      } else if (el.type === 'column') {
        const ex = toSX(el.x);
        const ey = toSY(el.z);
        const ew = Math.max(8, el.width * scale);
        const ed = Math.max(8, el.depth * scale);
        ctx.fillStyle = isSel ? '#2563EB' : '#334155';
        ctx.fillRect(ex - ew / 2, ey - ed / 2, ew, ed);
      }
    }

    // Walls on active floor
    const floorWalls = project.walls.filter((wl) => wl.floor === activeFloor);
    for (const wall of floorWalls) {
      const x1 = toSX(wall.x1);
      const y1 = toSY(wall.z1);
      const x2 = toSX(wall.x2);
      const y2 = toSY(wall.z2);
      const thickPx = Math.max(3, wall.thickness * scale);
      const isSel = selected?.kind === 'wall' && selected.id === wall.id;

      ctx.save();
      ctx.lineCap = 'square';
      ctx.strokeStyle = isSel ? '#2563EB' : wall.isExterior ? '#0F172A' : '#475569';
      ctx.lineWidth = thickPx;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Inner architectural fill for exterior walls
      if (!isSel && wall.isExterior && thickPx > 5) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = thickPx - 2.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // Length label on selected wall
      if (isSel) {
        const len = getWallLength(wall);
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        ctx.fillStyle = '#1E40AF';
        ctx.fillRect(mx - 26, my - 20, 52, 16);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${len.toFixed(2)} m`, mx, my - 12);

        // Endpoint handles
        for (const pt of [
          [x1, y1],
          [x2, y2],
        ]) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#2563EB';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt[0], pt[1], 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();

      // Openings on this wall
      const wallOpenings = project.openings.filter((o) => o.wallId === wall.id);
      const wallLen = getWallLength(wall);
      const angle = getWallAngle(wall);
      const ux = (wall.x2 - wall.x1) / (wallLen || 1);
      const uz = (wall.z2 - wall.z1) / (wallLen || 1);

      for (const op of wallOpenings) {
        const ox = toSX(wall.x1 + ux * op.offset);
        const oy = toSY(wall.z1 + uz * op.offset);
        const ow = op.width * scale;
        const isOpSel = selected?.kind === 'opening' && selected.id === op.id;

        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(angle);

        // Clear wall gap
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-ow / 2, -thickPx / 2 - 1, ow, thickPx + 2);

        if (op.type === 'window') {
          ctx.strokeStyle = isOpSel ? '#2563EB' : '#0284C7';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-ow / 2, -thickPx / 2, ow, thickPx);
          ctx.beginPath();
          ctx.moveTo(-ow / 2, 0);
          ctx.lineTo(ow / 2, 0);
          ctx.stroke();
        } else {
          // Door leaf + swing arc
          ctx.strokeStyle = isOpSel ? '#2563EB' : '#B45309';
          ctx.lineWidth = 1.8;
          const dir = op.swingDirection === 'left' ? -1 : 1;
          const hingeX = -ow / 2;
          ctx.beginPath();
          ctx.moveTo(hingeX, 0);
          ctx.lineTo(hingeX, dir * ow);
          ctx.stroke();

          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          if (dir > 0) {
            ctx.arc(hingeX, 0, ow, 0, Math.PI / 2, false);
          } else {
            ctx.arc(hingeX, 0, ow, -Math.PI / 2, 0, false);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }
    }

    // Active wall drawing preview
    if (activeTool === 'draw-wall' && wallStart && cursorWorld) {
      const sx1 = toSX(wallStart.x);
      const sy1 = toSY(wallStart.z);
      const sx2 = toSX(cursorWorld.x);
      const sy2 = toSY(cursorWorld.z);
      const len = Math.hypot(cursorWorld.x - wallStart.x, cursorWorld.z - wallStart.z);

      ctx.save();
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = Math.max(4, 0.25 * scale);
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#1E40AF';
      ctx.fillRect((sx1 + sx2) / 2 - 28, (sy1 + sy2) / 2 - 24, 56, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${len.toFixed(2)} m`, (sx1 + sx2) / 2, (sy1 + sy2) / 2 - 15);
      ctx.restore();
    }

    // Active room drag-create preview
    if (dragPreview && dragPreview.mode === 'draw-room') {
      const rx = Math.min(dragPreview.startWX, dragPreview.curWX);
      const rz = Math.min(dragPreview.startWZ, dragPreview.curWZ);
      const rw = Math.abs(dragPreview.curWX - dragPreview.startWX);
      const rd = Math.abs(dragPreview.curWZ - dragPreview.startWZ);
      const sx = toSX(rx);
      const sy = toSY(rz);
      const sw = rw * scale;
      const sd = rd * scale;

      ctx.save();
      ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
      ctx.fillRect(sx, sy, sw, sd);
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(sx, sy, sw, sd);
      ctx.setLineDash([]);

      if (sw > 30) {
        ctx.fillStyle = '#1E40AF';
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${rw.toFixed(2)} × ${rd.toFixed(2)} m`, sx + sw / 2, sy - 8);
      }
      ctx.restore();
    }

    // Snap cursor indicator when placing tools
    if (activeTool !== 'select' && cursorWorld) {
      const sx = toSX(cursorWorld.x);
      const sy = toSY(cursorWorld.z);
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }, [project, activeFloor, activeTool, selected, pan, scale, wallStart, cursorWorld, dragPreview]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const obs = new ResizeObserver(() => draw());
    obs.observe(container);
    return () => obs.disconnect();
  }, [draw]);

  // Hit-testing helper in world meters
  const hitTest = useCallback(
    (wx: number, wz: number): { kind: NonNullable<SelectedObject>['kind']; id: string; handle?: 'p1' | 'p2' } | null => {
      const floorWalls = project.walls.filter((w) => w.floor === activeFloor);

      // 1. Selected wall endpoints first
      if (selected?.kind === 'wall') {
        const sw = floorWalls.find((w) => w.id === selected.id);
        if (sw) {
          if (Math.hypot(wx - sw.x1, wz - sw.z1) < 0.45) return { kind: 'wall', id: sw.id, handle: 'p1' };
          if (Math.hypot(wx - sw.x2, wz - sw.z2) < 0.45) return { kind: 'wall', id: sw.id, handle: 'p2' };
        }
      }

      // 2. Openings along walls
      for (const wall of floorWalls) {
        const len = getWallLength(wall);
        if (len < 0.1) continue;
        const ux = (wall.x2 - wall.x1) / len;
        const uz = (wall.z2 - wall.z1) / len;
        for (const op of project.openings) {
          if (op.wallId !== wall.id) continue;
          const ox = wall.x1 + ux * op.offset;
          const oz = wall.z1 + uz * op.offset;
          if (Math.hypot(wx - ox, wz - oz) <= Math.max(0.45, op.width / 2)) {
            return { kind: 'opening', id: op.id };
          }
        }
      }

      // 3. Elements
      for (const el of project.elements) {
        if (el.floor !== activeFloor) continue;
        if (el.type === 'column') {
          if (Math.hypot(wx - el.x, wz - el.z) <= Math.max(0.4, el.width)) {
            return { kind: 'element', id: el.id };
          }
        } else if (wx >= el.x && wx <= el.x + el.width && wz >= el.z && wz <= el.z + el.depth) {
          return { kind: 'element', id: el.id };
        }
      }

      // 4. Walls
      for (const wall of floorWalls) {
        const hit = pointToSegmentDistance(wx, wz, wall.x1, wall.z1, wall.x2, wall.z2);
        if (hit.distance <= Math.max(0.28, wall.thickness / 2 + 0.12)) {
          return { kind: 'wall', id: wall.id };
        }
      }

      // 5. Rooms
      for (const room of project.rooms) {
        if (room.floor !== activeFloor) continue;
        if (wx >= room.x && wx <= room.x + room.width && wz >= room.z && wz <= room.z + room.depth) {
          return { kind: 'room', id: room.id };
        }
      }

      return null;
    },
    [project, activeFloor, selected]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    // Middle mouse or Shift+Left drag pans
    if (e.button === 1 || e.button === 2 || e.shiftKey) {
      dragRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }

    const raw = screenToWorld(e.clientX, e.clientY);
    const snapped = snapPoint(raw.x, raw.z);

    if (activeTool === 'draw-wall') {
      if (!wallStart) {
        setWallStart(snapped);
      } else {
        if (Math.hypot(snapped.x - wallStart.x, snapped.z - wallStart.z) >= 0.4) {
          onCreateWall(wallStart.x, wallStart.z, snapped.x, snapped.z);
        }
        setWallStart(null);
      }
      return;
    }

    if (activeTool === 'add-room') {
      const dState: DragState = {
        mode: 'draw-room',
        startWX: snapped.x,
        startWZ: snapped.z,
        curWX: snapped.x,
        curWZ: snapped.z,
      };
      dragRef.current = dState;
      setDragPreview(dState);
      return;
    }

    if (activeTool === 'add-door' || activeTool === 'add-window') {
      const floorWalls = project.walls.filter((w) => w.floor === activeFloor);
      let bestWall: Wall | null = null;
      let bestDist = 0.65;
      let bestT = 0.5;
      for (const wall of floorWalls) {
        const res = pointToSegmentDistance(raw.x, raw.z, wall.x1, wall.z1, wall.x2, wall.z2);
        if (res.distance < bestDist) {
          bestDist = res.distance;
          bestWall = wall;
          bestT = res.t;
        }
      }
      if (bestWall) {
        const offset = round2(bestT * getWallLength(bestWall));
        onPlaceOpening(bestWall.id, activeTool === 'add-door' ? 'door' : 'window', offset);
      }
      return;
    }

    if (activeTool === 'add-stair') {
      onPlaceElement('staircase', snapped.x, snapped.z);
      return;
    }
    if (activeTool === 'add-balcony') {
      onPlaceElement('balcony', snapped.x, snapped.z);
      return;
    }
    if (activeTool === 'add-column') {
      onPlaceElement('column', snapped.x, snapped.z);
      return;
    }

    // Select & drag
    const hit = hitTest(raw.x, raw.z);
    if (!hit) {
      onSelect(null);
      dragRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }

    onSelect({ kind: hit.kind, id: hit.id });

    if (hit.kind === 'room') {
      const room = project.rooms.find((r) => r.id === hit.id);
      if (room) {
        dragRef.current = {
          mode: 'room',
          id: room.id,
          startWX: raw.x,
          startWZ: raw.z,
          origX: room.x,
          origZ: room.z,
        };
      }
    } else if (hit.kind === 'element') {
      const el = project.elements.find((item) => item.id === hit.id);
      if (el) {
        dragRef.current = {
          mode: 'element',
          id: el.id,
          startWX: raw.x,
          startWZ: raw.z,
          origX: el.x,
          origZ: el.z,
        };
      }
    } else if (hit.kind === 'wall') {
      const wall = project.walls.find((w) => w.id === hit.id);
      if (wall) {
        if (hit.handle === 'p1') {
          dragRef.current = { mode: 'wall-p1', id: wall.id };
        } else if (hit.handle === 'p2') {
          dragRef.current = { mode: 'wall-p2', id: wall.id };
        } else {
          dragRef.current = {
            mode: 'wall-whole',
            id: wall.id,
            startWX: raw.x,
            startWZ: raw.z,
            orig: { ...wall },
          };
        }
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const raw = screenToWorld(e.clientX, e.clientY);
    const snapped = snapPoint(raw.x, raw.z);
    setCursorWorld(snapped);

    const drag = dragRef.current;
    if (!drag) return;

    if (drag.mode === 'pan') {
      setPan({
        x: drag.origPanX + (e.clientX - drag.startX),
        y: drag.origPanY + (e.clientY - drag.startY),
      });
      return;
    }

    if (drag.mode === 'draw-room') {
      const next: DragState = { ...drag, curWX: snapped.x, curWZ: snapped.z };
      dragRef.current = next;
      setDragPreview(next);
      return;
    }

    if (drag.mode === 'room') {
      const room = project.rooms.find((r) => r.id === drag.id);
      if (!room) return;
      const dx = roundSnap(raw.x - drag.startWX);
      const dz = roundSnap(raw.z - drag.startWZ);
      const nx = round2(drag.origX + dx);
      const nz = round2(drag.origZ + dz);
      if (nx !== room.x || nz !== room.z) {
        onUpdateRoom({ ...room, x: nx, z: nz });
      }
      return;
    }

    if (drag.mode === 'element') {
      const el = project.elements.find((item) => item.id === drag.id);
      if (!el) return;
      const dx = roundSnap(raw.x - drag.startWX);
      const dz = roundSnap(raw.z - drag.startWZ);
      const nx = round2(drag.origX + dx);
      const nz = round2(drag.origZ + dz);
      if (nx !== el.x || nz !== el.z) {
        onUpdateElement({ ...el, x: nx, z: nz });
      }
      return;
    }

    if (drag.mode === 'wall-p1' || drag.mode === 'wall-p2') {
      const wall = project.walls.find((w) => w.id === drag.id);
      if (!wall) return;
      if (drag.mode === 'wall-p1') {
        if (snapped.x !== wall.x1 || snapped.z !== wall.z1) {
          onUpdateWall({ ...wall, x1: snapped.x, z1: snapped.z });
        }
      } else {
        if (snapped.x !== wall.x2 || snapped.z !== wall.z2) {
          onUpdateWall({ ...wall, x2: snapped.x, z2: snapped.z });
        }
      }
      return;
    }

    if (drag.mode === 'wall-whole') {
      const wall = project.walls.find((w) => w.id === drag.id);
      if (!wall) return;
      const dx = roundSnap(raw.x - drag.startWX);
      const dz = roundSnap(raw.z - drag.startWZ);
      const nx1 = round2(drag.orig.x1 + dx);
      const nz1 = round2(drag.orig.z1 + dz);
      const nx2 = round2(drag.orig.x2 + dx);
      const nz2 = round2(drag.orig.z2 + dz);
      if (nx1 !== wall.x1 || nz1 !== wall.z1 || nx2 !== wall.x2 || nz2 !== wall.z2) {
        onUpdateWall({ ...wall, x1: nx1, z1: nz1, x2: nx2, z2: nz2 });
      }
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (drag?.mode === 'draw-room') {
      const rx = round2(Math.min(drag.startWX, drag.curWX));
      const rz = round2(Math.min(drag.startWZ, drag.curWZ));
      const rw = round2(Math.abs(drag.curWX - drag.startWX));
      const rd = round2(Math.abs(drag.curWZ - drag.startWZ));
      if (rw >= 1.0 && rd >= 1.0) {
        onCreateRoom(rx, rz, rw, rd);
      }
    }
    dragRef.current = null;
    setDragPreview(null);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setScale((s) => Math.max(14, Math.min(110, s * factor)));
  };

  const cursorClass =
    activeTool === 'select' ? 'cursor-default' : 'cursor-crosshair';

  return (
    <div ref={containerRef} className="relative w-full h-full bg-slate-50 overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        className={`w-full h-full touch-none ${cursorClass}`}
      />
      {/* Live coordinate readout in bottom-left of 2D canvas */}
      <div className="pointer-events-none absolute bottom-3 left-3 bg-white/95 border border-slate-200 px-2.5 py-1 rounded text-xs text-slate-600 font-mono-tabular">
        {cursorWorld
          ? `X: ${cursorWorld.x.toFixed(2)} m · Z: ${cursorWorld.z.toFixed(2)} m`
          : '2D Reja (1 katak = 1.0 m)'}
      </div>
    </div>
  );
});
