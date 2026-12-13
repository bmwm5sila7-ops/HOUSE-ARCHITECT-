import { useState, useEffect } from 'react';
import { Trash2, PlusSquare, AlertCircle } from 'lucide-react';
import {
  getWallLength,
  round2,
  validateElement,
  validateOpening,
  validateRoom,
  validateWall,
} from '../arch/geometryHelpers';
import { calculateProjectEstimate } from '../arch/estimator';
import {
  FLOOR_MATERIALS,
  ROOF_MATERIALS,
  ROOF_TYPE_LABELS,
  ROOM_TYPE_LABELS,
  WALL_MATERIALS,
  type ArchElement,
  type FloorMaterialId,
  type HouseProject,
  type Opening,
  type RoofMaterialId,
  type RoofType,
  type Room,
  type RoomType,
  type SelectedObject,
  type Wall,
  type WallMaterialId,
} from '../arch/types';

interface InspectorPanelProps {
  project: HouseProject;
  selected: SelectedObject;
  onUpdateProject: (patch: Partial<HouseProject>) => void;
  onUpdateRoom: (room: Room) => void;
  onGenerateRoomWalls: (room: Room) => void;
  onDeleteRoom: (id: string) => void;
  onUpdateWall: (wall: Wall) => void;
  onDeleteWall: (id: string) => void;
  onUpdateOpening: (op: Opening) => void;
  onDeleteOpening: (id: string) => void;
  onUpdateElement: (el: ArchElement) => void;
  onDeleteElement: (id: string) => void;
  onClearSelection: () => void;
}

export function InspectorPanel({
  project,
  selected,
  onUpdateProject,
  onUpdateRoom,
  onGenerateRoomWalls,
  onDeleteRoom,
  onUpdateWall,
  onDeleteWall,
  onUpdateOpening,
  onDeleteOpening,
  onUpdateElement,
  onDeleteElement,
  onClearSelection,
}: InspectorPanelProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const estimate = calculateProjectEstimate(project);

  useEffect(() => {
    setErrorMsg(null);
  }, [selected]);

  const parseNum = (val: string, fallback: number) => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  };

  // --- SELECTED ROOM INSPECTOR ---
  if (selected?.kind === 'room') {
    const room = project.rooms.find((r) => r.id === selected.id);
    if (!room) return null;

    const tryRoomUpdate = (next: Room) => {
      const err = validateRoom(next, project);
      if (err) {
        setErrorMsg(err);
        return;
      }
      setErrorMsg(null);
      onUpdateRoom(next);
    };

    return (
      <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4 text-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <div className="text-xs text-slate-500 font-medium">Tanlangan obyekt</div>
            <h2 className="text-base font-semibold text-slate-900">Xona xususiyatlari</h2>
          </div>
          <button
            onClick={onClearSelection}
            className="text-xs text-slate-500 hover:text-slate-900 px-2 py-1 rounded border border-slate-200"
          >
            Yopish
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 p-2.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Xona nomi</span>
            <input
              type="text"
              value={room.name}
              onChange={(e) => {
                const next = { ...room, name: e.target.value };
                const err = validateRoom(next, project);
                setErrorMsg(err);
                onUpdateRoom(next);
              }}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-blue-600"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Turi</span>
              <select
                value={room.roomType}
                onChange={(e) => tryRoomUpdate({ ...room, roomType: e.target.value as RoomType })}
                className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 bg-white text-sm"
              >
                {Object.entries(ROOM_TYPE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">Qavat</span>
              <select
                value={room.floor}
                disabled={project.floorsCount === 1}
                onChange={(e) => tryRoomUpdate({ ...room, floor: Number(e.target.value) as 1 | 2 })}
                className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 bg-white text-sm disabled:bg-slate-100"
              >
                <option value={1}>1-qavat</option>
                {project.floorsCount === 2 && <option value={2}>2-qavat</option>}
              </select>
            </label>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <div className="text-xs font-medium text-slate-600 mb-2">Koordinatalar va o‘lchamlar (m)</div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-xs text-slate-500">X koordinata (m)</span>
                <input
                  type="number"
                  step="0.25"
                  value={room.x}
                  onChange={(e) => tryRoomUpdate({ ...room, x: round2(parseNum(e.target.value, room.x)) })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-500">Z koordinata (m)</span>
                <input
                  type="number"
                  step="0.25"
                  value={room.z}
                  onChange={(e) => tryRoomUpdate({ ...room, z: round2(parseNum(e.target.value, room.z)) })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-500">Kenglik (m)</span>
                <input
                  type="number"
                  step="0.25"
                  value={room.width}
                  onChange={(e) => tryRoomUpdate({ ...room, width: round2(parseNum(e.target.value, room.width)) })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-500">Uzunlik (m)</span>
                <input
                  type="number"
                  step="0.25"
                  value={room.depth}
                  onChange={(e) => tryRoomUpdate({ ...room, depth: round2(parseNum(e.target.value, room.depth)) })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
                />
              </label>
            </div>
            <div className="mt-2.5 flex items-center justify-between bg-slate-50 border border-slate-200 rounded px-3 py-2">
              <span className="text-xs text-slate-600">Xona maydoni</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {(room.width * room.depth).toFixed(2)} m²
              </span>
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-600">Pol materiali</span>
            <select
              value={room.floorMaterial}
              onChange={(e) => tryRoomUpdate({ ...room, floorMaterial: e.target.value as FloorMaterialId })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-sm"
            >
              {FLOOR_MATERIALS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="pt-2 space-y-2 border-t border-slate-200">
          <button
            onClick={() => onGenerateRoomWalls(room)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
          >
            <PlusSquare className="w-4 h-4" />
            Atrofida devorlar yaratish
          </button>
          <button
            onClick={() => onDeleteRoom(room.id)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Xonani o‘chirish
          </button>
        </div>
      </div>
    );
  }

  // --- SELECTED WALL INSPECTOR ---
  if (selected?.kind === 'wall') {
    const wall = project.walls.find((w) => w.id === selected.id);
    if (!wall) return null;
    const wallLen = getWallLength(wall);

    const tryWallUpdate = (next: Wall) => {
      const err = validateWall(next, project);
      if (err) {
        setErrorMsg(err);
        return;
      }
      setErrorMsg(null);
      onUpdateWall(next);
    };

    return (
      <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4 text-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <div className="text-xs text-slate-500 font-medium">Tanlangan obyekt</div>
            <h2 className="text-base font-semibold text-slate-900">Devor xususiyatlari</h2>
          </div>
          <button
            onClick={onClearSelection}
            className="text-xs text-slate-500 hover:text-slate-900 px-2 py-1 rounded border border-slate-200"
          >
            Yopish
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 p-2.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-xs text-slate-500">Boshlanish X₁ (m)</span>
            <input
              type="number"
              step="0.25"
              value={wall.x1}
              onChange={(e) => tryWallUpdate({ ...wall, x1: round2(parseNum(e.target.value, wall.x1)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Boshlanish Z₁ (m)</span>
            <input
              type="number"
              step="0.25"
              value={wall.z1}
              onChange={(e) => tryWallUpdate({ ...wall, z1: round2(parseNum(e.target.value, wall.z1)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Tugash X₂ (m)</span>
            <input
              type="number"
              step="0.25"
              value={wall.x2}
              onChange={(e) => tryWallUpdate({ ...wall, x2: round2(parseNum(e.target.value, wall.x2)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Tugash Z₂ (m)</span>
            <input
              type="number"
              step="0.25"
              value={wall.z2}
              onChange={(e) => tryWallUpdate({ ...wall, z2: round2(parseNum(e.target.value, wall.z2)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Qalinlik (m)</span>
            <input
              type="number"
              step="0.05"
              value={wall.thickness}
              onChange={(e) => tryWallUpdate({ ...wall, thickness: round2(parseNum(e.target.value, wall.thickness)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Balandlik (m)</span>
            <input
              type="number"
              step="0.1"
              value={wall.height}
              onChange={(e) => tryWallUpdate({ ...wall, height: round2(parseNum(e.target.value, wall.height)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
        </div>

        <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded px-3 py-2">
          <span className="text-xs text-slate-600">Devor uzunligi</span>
          <span className="font-mono-tabular font-semibold text-slate-900">{wallLen.toFixed(2)} m</span>
        </div>

        <label className="flex items-center justify-between py-1">
          <span className="text-xs font-medium text-slate-700">Tashqi fasad devori</span>
          <input
            type="checkbox"
            checked={wall.isExterior}
            onChange={(e) => tryWallUpdate({ ...wall, isExterior: e.target.checked })}
            className="w-4 h-4 accent-blue-600"
          />
        </label>

        <div className="pt-2 border-t border-slate-200">
          <button
            onClick={() => onDeleteWall(wall.id)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Devorni o‘chirish
          </button>
        </div>
      </div>
    );
  }

  // --- SELECTED OPENING (DOOR / WINDOW) INSPECTOR ---
  if (selected?.kind === 'opening') {
    const op = project.openings.find((o) => o.id === selected.id);
    const parentWall = op ? project.walls.find((w) => w.id === op.wallId) : undefined;
    if (!op || !parentWall) return null;

    const tryOpUpdate = (next: Opening) => {
      const err = validateOpening(next, parentWall);
      if (err) {
        setErrorMsg(err);
        return;
      }
      setErrorMsg(null);
      onUpdateOpening(next);
    };

    return (
      <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4 text-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <div className="text-xs text-slate-500 font-medium">Tanlangan obyekt</div>
            <h2 className="text-base font-semibold text-slate-900">
              {op.type === 'door' ? 'Eshik xususiyatlari' : 'Deraza xususiyatlari'}
            </h2>
          </div>
          <button
            onClick={onClearSelection}
            className="text-xs text-slate-500 hover:text-slate-900 px-2 py-1 rounded border border-slate-200"
          >
            Yopish
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 p-2.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-xs text-slate-500">Kenglik (m)</span>
            <input
              type="number"
              step="0.1"
              value={op.width}
              onChange={(e) => tryOpUpdate({ ...op, width: round2(parseNum(e.target.value, op.width)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Balandlik (m)</span>
            <input
              type="number"
              step="0.1"
              value={op.height}
              onChange={(e) => tryOpUpdate({ ...op, height: round2(parseNum(e.target.value, op.height)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Devor bo‘ylab masofa (m)</span>
            <input
              type="number"
              step="0.1"
              value={op.offset}
              onChange={(e) => tryOpUpdate({ ...op, offset: round2(parseNum(e.target.value, op.offset)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Poldan balandlik (m)</span>
            <input
              type="number"
              step="0.1"
              value={op.sillHeight}
              onChange={(e) => tryOpUpdate({ ...op, sillHeight: round2(parseNum(e.target.value, op.sillHeight)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
        </div>

        {op.type === 'door' && (
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Ochilish yo‘nalishi</span>
            <select
              value={op.swingDirection}
              onChange={(e) =>
                tryOpUpdate({ ...op, swingDirection: e.target.value as 'left' | 'right' })
              }
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-sm"
            >
              <option value="left">Chapga ochiladi</option>
              <option value="right">O‘ngga ochiladi</option>
            </select>
          </label>
        )}

        <div className="pt-2 border-t border-slate-200">
          <button
            onClick={() => onDeleteOpening(op.id)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            O‘chirish
          </button>
        </div>
      </div>
    );
  }

  // --- SELECTED ELEMENT (STAIRCASE / BALCONY / COLUMN) INSPECTOR ---
  if (selected?.kind === 'element') {
    const el = project.elements.find((item) => item.id === selected.id);
    if (!el) return null;

    const tryElUpdate = (next: ArchElement) => {
      const err = validateElement(next, project);
      if (err) {
        setErrorMsg(err);
        return;
      }
      setErrorMsg(null);
      onUpdateElement(next);
    };

    const elTitle =
      el.type === 'staircase'
        ? 'Zinapoya xususiyatlari'
        : el.type === 'balcony'
        ? 'Balkon / Terrasa'
        : 'Ustun xususiyatlari';

    return (
      <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4 text-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <div className="text-xs text-slate-500 font-medium">Arxitektura elementi</div>
            <h2 className="text-base font-semibold text-slate-900">{elTitle}</h2>
          </div>
          <button
            onClick={onClearSelection}
            className="text-xs text-slate-500 hover:text-slate-900 px-2 py-1 rounded border border-slate-200"
          >
            Yopish
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 p-2.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-xs text-slate-500">X (m)</span>
            <input
              type="number"
              step="0.25"
              value={el.x}
              onChange={(e) => tryElUpdate({ ...el, x: round2(parseNum(e.target.value, el.x)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Z (m)</span>
            <input
              type="number"
              step="0.25"
              value={el.z}
              onChange={(e) => tryElUpdate({ ...el, z: round2(parseNum(e.target.value, el.z)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Kenglik (m)</span>
            <input
              type="number"
              step="0.25"
              value={el.width}
              onChange={(e) => tryElUpdate({ ...el, width: round2(parseNum(e.target.value, el.width)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Uzunlik (m)</span>
            <input
              type="number"
              step="0.25"
              value={el.depth}
              onChange={(e) => tryElUpdate({ ...el, depth: round2(parseNum(e.target.value, el.depth)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-xs text-slate-500">Qavat</span>
            <select
              value={el.floor}
              disabled={project.floorsCount === 1}
              onChange={(e) => tryElUpdate({ ...el, floor: Number(e.target.value) as 1 | 2 })}
              className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 bg-white text-sm disabled:bg-slate-100"
            >
              <option value={1}>1-qavat</option>
              {project.floorsCount === 2 && <option value={2}>2-qavat</option>}
            </select>
          </label>

          <label className="block">
            <span className="text-xs text-slate-500">Burilish</span>
            <select
              value={el.rotation}
              onChange={(e) =>
                tryElUpdate({ ...el, rotation: Number(e.target.value) as 0 | 90 | 180 | 270 })
              }
              className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 bg-white text-sm"
            >
              <option value={0}>0°</option>
              <option value={90}>90°</option>
              <option value={180}>180°</option>
              <option value={270}>270°</option>
            </select>
          </label>
        </div>

        {el.type === 'staircase' && (
          <label className="block">
            <span className="text-xs text-slate-500">Pog‘onalar soni</span>
            <input
              type="number"
              min={6}
              max={28}
              value={el.steps ?? 15}
              onChange={(e) => tryElUpdate({ ...el, steps: Math.round(parseNum(e.target.value, 15)) })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
        )}

        {el.type === 'balcony' && (
          <label className="block">
            <span className="text-xs text-slate-500">To‘siq turi</span>
            <select
              value={el.railingStyle ?? 'glass'}
              onChange={(e) =>
                tryElUpdate({ ...el, railingStyle: e.target.value as 'glass' | 'metal' })
              }
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-sm"
            >
              <option value="glass">Shisha to‘siq</option>
              <option value="metal">Metall panjara</option>
            </select>
          </label>
        )}

        <div className="pt-2 border-t border-slate-200">
          <button
            onClick={() => onDeleteElement(el.id)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Elementni o‘chirish
          </button>
        </div>
      </div>
    );
  }

  // --- DEFAULT GLOBAL PROJECT & MATERIAL INSPECTOR ---
  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-5 text-sm">
      <div>
        <div className="text-xs text-slate-500 font-medium">Loyiha ko‘rsatkichlari</div>
        <h2 className="text-base font-semibold text-slate-900 mt-0.5">Umumiy parametrlar</h2>

        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-slate-500">Umumiy maydon</div>
            <div className="font-mono-tabular text-base font-semibold text-slate-900 mt-0.5">
              {estimate.totalRoomArea.toFixed(1)} m²
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-slate-500">Devor uzunligi</div>
            <div className="font-mono-tabular text-base font-semibold text-slate-900 mt-0.5">
              {estimate.totalWallLength.toFixed(1)} m
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-slate-500">1-qavat / 2-qavat</div>
            <div className="font-mono-tabular text-xs font-semibold text-slate-900 mt-1">
              {estimate.floor1Area.toFixed(0)} / {estimate.floor2Area.toFixed(0)} m²
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-slate-500">Eshik / Deraza</div>
            <div className="font-mono-tabular text-xs font-semibold text-slate-900 mt-1">
              {estimate.doorsCount} ta / {estimate.windowsCount} ta
            </div>
          </div>
        </div>
      </div>

      {/* Building structure */}
      <div className="border-t border-slate-200 pt-4 space-y-3">
        <h3 className="text-xs font-semibold text-slate-700">Bino tuzilishi</h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onUpdateProject({ floorsCount: 1 })}
            className={`px-3 py-2 rounded text-xs font-medium border transition-colors ${
              project.floorsCount === 1
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Bir qavatli
          </button>
          <button
            onClick={() => onUpdateProject({ floorsCount: 2 })}
            className={`px-3 py-2 rounded text-xs font-medium border transition-colors ${
              project.floorsCount === 2
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Ikki qavatli
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-xs text-slate-500">1-qavat balandligi (m)</span>
            <input
              type="number"
              step="0.1"
              min={2.2}
              max={5.0}
              value={project.floor1Height}
              onChange={(e) => {
                const v = Math.max(2.2, Math.min(5.0, parseNum(e.target.value, 3.0)));
                onUpdateProject({ floor1Height: round2(v) });
              }}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          {project.floorsCount === 2 && (
            <label className="block">
              <span className="text-xs text-slate-500">2-qavat balandligi (m)</span>
              <input
                type="number"
                step="0.1"
                min={2.2}
                max={5.0}
                value={project.floor2Height}
                onChange={(e) => {
                  const v = Math.max(2.2, Math.min(5.0, parseNum(e.target.value, 2.8)));
                  onUpdateProject({ floor2Height: round2(v) });
                }}
                className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
              />
            </label>
          )}
        </div>
      </div>

      {/* Roof Settings */}
      <div className="border-t border-slate-200 pt-4 space-y-3">
        <h3 className="text-xs font-semibold text-slate-700">Tom ko‘rinishi va o‘lchamlari</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(ROOF_TYPE_LABELS) as RoofType[]).map((rt) => (
            <button
              key={rt}
              onClick={() => onUpdateProject({ roof: { ...project.roof, type: rt } })}
              className={`px-2.5 py-1.5 rounded text-xs font-medium border text-left transition-colors ${
                project.roof.type === rt
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {ROOF_TYPE_LABELS[rt]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-xs text-slate-500">Tom balandligi (m)</span>
            <input
              type="number"
              step="0.1"
              min={0.2}
              max={6.0}
              value={project.roof.pitchHeight}
              onChange={(e) => {
                const v = Math.max(0.2, Math.min(6.0, parseNum(e.target.value, 2.0)));
                onUpdateProject({ roof: { ...project.roof, pitchHeight: round2(v) } });
              }}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Karniz chiqishi (m)</span>
            <input
              type="number"
              step="0.1"
              min={0.1}
              max={1.5}
              value={project.roof.overhang}
              onChange={(e) => {
                const v = Math.max(0.1, Math.min(1.5, parseNum(e.target.value, 0.5)));
                onUpdateProject({ roof: { ...project.roof, overhang: round2(v) } });
              }}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular text-sm"
            />
          </label>
        </div>
      </div>

      {/* Materials */}
      <div className="border-t border-slate-200 pt-4 space-y-3">
        <h3 className="text-xs font-semibold text-slate-700">Materiallar</h3>

        <div>
          <div className="text-xs text-slate-500 mb-1.5">Tashqi devor materiali</div>
          <div className="grid grid-cols-1 gap-1">
            {WALL_MATERIALS.map((mat) => (
              <button
                key={mat.id}
                onClick={() => onUpdateProject({ exteriorWallMaterial: mat.id as WallMaterialId })}
                className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded border text-xs transition-colors ${
                  project.exteriorWallMaterial === mat.id
                    ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-sm border border-slate-300 shrink-0"
                  style={{ backgroundColor: mat.swatch }}
                />
                <span>{mat.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500 mb-1.5">Tom qoplamasi</div>
          <div className="grid grid-cols-1 gap-1">
            {ROOF_MATERIALS.map((mat) => (
              <button
                key={mat.id}
                onClick={() =>
                  onUpdateProject({ roof: { ...project.roof, material: mat.id as RoofMaterialId } })
                }
                className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded border text-xs transition-colors ${
                  project.roof.material === mat.id
                    ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-sm border border-slate-300 shrink-0"
                  style={{ backgroundColor: mat.swatch }}
                />
                <span>{mat.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500 mb-1.5">Standart pol materiali</div>
          <div className="grid grid-cols-1 gap-1">
            {FLOOR_MATERIALS.map((mat) => (
              <button
                key={mat.id}
                onClick={() => {
                  onUpdateProject({
                    defaultFloorMaterial: mat.id as FloorMaterialId,
                    rooms: project.rooms.map((r) => ({ ...r, floorMaterial: mat.id as FloorMaterialId })),
                  });
                }}
                className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded border text-xs transition-colors ${
                  project.defaultFloorMaterial === mat.id
                    ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-sm border border-slate-300 shrink-0"
                  style={{ backgroundColor: mat.swatch }}
                />
                <span>{mat.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
