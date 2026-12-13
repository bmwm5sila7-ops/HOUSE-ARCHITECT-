import { type ComponentType, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Camera,
  Columns2,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FolderPlus,
  Layers,
  Maximize2,
  Minus,
  MousePointer,
  PanelRight,
  PenLine,
  Plus,
  Redo2,
  Save,
  SlidersHorizontal,
  Square,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { calculateProjectEstimate } from './arch/estimator';
import {
  buildPerimeterWallsForRoom,
  getFloorHeight,
  getWallLength,
  round2,
  uid,
  validateImportedProject,
  validateOpening,
} from './arch/geometryHelpers';
import { createEmptyProject, createTwoStoryCottage } from './arch/templates';
import type {
  ArchElement,
  CameraPreset,
  EditorTool,
  HouseProject,
  Opening,
  Room,
  SelectedObject,
  ViewMode,
  Wall,
} from './arch/types';
import { InspectorPanel } from './components/InspectorPanel';
import { EstimateModal, NewProjectModal } from './components/Modals';
import { Viewport2D, type Viewport2DHandle } from './components/Viewport2D';
import { Viewport3D, type Viewport3DHandle } from './components/Viewport3D';

const STORAGE_CURRENT_KEY = 'house_architect_current_v1';
const STORAGE_LIBRARY_KEY = 'house_architect_library_v1';

function StairIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M4 20h4v-4h4v-4h4V8h4" />
      <path d="M4 20v-4" />
    </svg>
  );
}

const TOOL_HINTS: Record<EditorTool, string> = {
  select: 'Obyektni tanlash va sichqoncha bilan ko‘chirish (fonni sudrash — siljitish)',
  'add-room': '2D rejada sudrab yangi xona chizing (devorlar avtomatik qo‘shiladi)',
  'draw-wall': '2D rejada boshlang‘ich va tugash nuqtalarini bosing',
  'add-door': 'Eshik joylashtirish uchun kerakli devor ustiga bosing',
  'add-window': 'Deraza joylashtirish uchun kerakli devor ustiga bosing',
  'add-stair': 'Zinapoyani joylashtirish uchun 2D rejaga bosing',
  'add-balcony': 'Balkon/terrasa joylashtirish uchun 2D rejaga bosing',
  'add-column': 'Ustun qo‘yish uchun 2D rejaga bosing',
};

function loadInitialProject(): HouseProject {
  try {
    const raw = localStorage.getItem(STORAGE_CURRENT_KEY);
    if (raw) {
      const parsed = validateImportedProject(JSON.parse(raw));
      if (parsed.ok) return parsed.project;
    }
  } catch {
    // fallback to default template
  }
  return createTwoStoryCottage();
}

function loadSavedLibrary(): HouseProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_LIBRARY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((p) => validateImportedProject(p).ok);
  } catch {
    return [];
  }
}

export default function App() {
  const [project, setProject] = useState<HouseProject>(loadInitialProject);
  const [savedLibrary, setSavedLibrary] = useState<HouseProject[]>(loadSavedLibrary);
  const [history, setHistory] = useState<{ past: HouseProject[]; future: HouseProject[] }>({
    past: [],
    future: [],
  });

  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'split' : '3d'
  );
  const [activeFloor, setActiveFloor] = useState<1 | 2>(1);
  const [floorFilter3D, setFloorFilter3D] = useState<'all' | 1 | 2>('all');
  const [activeTool, setActiveTool] = useState<EditorTool>('select');
  const [selected, setSelected] = useState<SelectedObject>(null);
  const [showRoof, setShowRoof] = useState(true);

  const [showNewModal, setShowNewModal] = useState(false);
  const [showEstimateModal, setShowEstimateModal] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const viewport3DRef = useRef<Viewport3DHandle | null>(null);
  const viewport2DRef = useRef<Viewport2DHandle | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist current working project
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CURRENT_KEY, JSON.stringify(project));
    } catch {
      // ignore storage quota errors
    }
  }, [project]);

  // Keep activeFloor valid when switching to 1-story
  useEffect(() => {
    if (project.floorsCount === 1 && activeFloor === 2) {
      setActiveFloor(1);
      setFloorFilter3D('all');
    }
  }, [project.floorsCount, activeFloor]);

  const commitProject = useCallback((updater: (prev: HouseProject) => HouseProject) => {
    setProject((prev) => {
      const next = { ...updater(prev), updatedAt: new Date().toISOString() };
      setHistory((h) => ({
        past: [...h.past.slice(-24), prev],
        future: [],
      }));
      return next;
    });
  }, []);

  const handleUndo = () => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      setProject(previous);
      setSelected(null);
      return {
        past: h.past.slice(0, -1),
        future: [project, ...h.future],
      };
    });
  };

  const handleRedo = () => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      setProject(next);
      setSelected(null);
      return {
        past: [...h.past, project],
        future: h.future.slice(1),
      };
    });
  };

  const handleSelectTool = (tool: EditorTool) => {
    setActiveTool(tool);
    if (tool !== 'select' && viewMode === '3d') {
      setViewMode(window.innerWidth >= 1024 ? 'split' : '2d');
    }
  };

  const handleSelectObject = (sel: SelectedObject) => {
    setSelected(sel);
    if (sel && window.innerWidth < 1024) {
      setMobileInspectorOpen(true);
    }
  };

  // --- CRUD HANDLERS ---
  const handleUpdateProject = (patch: Partial<HouseProject>) => {
    commitProject((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateRoom = (updated: Room) => {
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      rooms: prev.rooms.map((r) => (r.id === updated.id ? updated : r)),
    }));
  };

  const handleCreateRoom = (x: number, z: number, width: number, depth: number) => {
    const newRoom: Room = {
      id: uid('room'),
      name: `Xona ${project.rooms.length + 1}`,
      roomType: 'living',
      floor: activeFloor,
      x,
      z,
      width,
      depth,
      floorMaterial: project.defaultFloorMaterial,
    };
    const wallH = getFloorHeight(project, activeFloor);
    const autoWalls = buildPerimeterWallsForRoom(newRoom, project.walls, wallH, 0.2);

    commitProject((prev) => ({
      ...prev,
      rooms: [...prev.rooms, newRoom],
      walls: [...prev.walls, ...autoWalls],
    }));
    setSelected({ kind: 'room', id: newRoom.id });
    setActiveTool('select');
    showToast(`"${newRoom.name}" (${(width * depth).toFixed(1)} m²) qo‘shildi.`);
  };

  const handleGenerateRoomWalls = (room: Room) => {
    const wallH = getFloorHeight(project, room.floor);
    const newWalls = buildPerimeterWallsForRoom(room, project.walls, wallH, 0.22);
    if (newWalls.length === 0) {
      showToast('Bu xona atrofida devorlar allaqachon mavjud.');
      return;
    }
    commitProject((prev) => ({
      ...prev,
      walls: [...prev.walls, ...newWalls],
    }));
    showToast(`${newWalls.length} ta devor yaratildi.`);
  };

  const handleDeleteRoom = (id: string) => {
    commitProject((prev) => ({
      ...prev,
      rooms: prev.rooms.filter((r) => r.id !== id),
    }));
    setSelected(null);
    showToast('Xona o‘chirildi.');
  };

  const handleCreateWall = (x1: number, z1: number, x2: number, z2: number) => {
    const newWall: Wall = {
      id: uid('wall'),
      floor: activeFloor,
      x1,
      z1,
      x2,
      z2,
      thickness: 0.22,
      height: getFloorHeight(project, activeFloor),
      isExterior: true,
    };
    commitProject((prev) => ({
      ...prev,
      walls: [...prev.walls, newWall],
    }));
    setSelected({ kind: 'wall', id: newWall.id });
    showToast(`Devor (${getWallLength(newWall).toFixed(2)} m) yaratildi.`);
  };

  const handleUpdateWall = (updated: Wall) => {
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      walls: prev.walls.map((w) => (w.id === updated.id ? updated : w)),
    }));
  };

  const handleDeleteWall = (id: string) => {
    commitProject((prev) => ({
      ...prev,
      walls: prev.walls.filter((w) => w.id !== id),
      openings: prev.openings.filter((o) => o.wallId !== id),
    }));
    setSelected(null);
    showToast('Devor o‘chirildi.');
  };

  const handlePlaceOpening = (wallId: string, type: 'door' | 'window', offset: number) => {
    const wall = project.walls.find((w) => w.id === wallId);
    if (!wall) return;
    const len = getWallLength(wall);
    const width = type === 'door' ? 0.95 : 1.5;
    const height = type === 'door' ? Math.min(2.15, wall.height - 0.2) : Math.min(1.4, wall.height - 1.0);
    const sillHeight = type === 'door' ? 0 : 0.85;
    const clampedOffset = round2(Math.max(width / 2 + 0.1, Math.min(len - width / 2 - 0.1, offset)));

    const candidate: Opening = {
      id: uid('op'),
      wallId,
      type,
      offset: clampedOffset,
      width,
      height,
      sillHeight,
      swingDirection: 'left',
    };

    const err = validateOpening(candidate, wall);
    if (err) {
      showToast(err, true);
      return;
    }

    commitProject((prev) => ({
      ...prev,
      openings: [...prev.openings, candidate],
    }));
    setSelected({ kind: 'opening', id: candidate.id });
    setActiveTool('select');
    showToast(type === 'door' ? 'Eshik joylashtirildi.' : 'Deraza joylashtirildi.');
  };

  const handleUpdateOpening = (updated: Opening) => {
    commitProject((prev) => ({
      ...prev,
      openings: prev.openings.map((o) => (o.id === updated.id ? updated : o)),
    }));
  };

  const handleDeleteOpening = (id: string) => {
    commitProject((prev) => ({
      ...prev,
      openings: prev.openings.filter((o) => o.id !== id),
    }));
    setSelected(null);
    showToast('Eshik/deraza o‘chirildi.');
  };

  const handlePlaceElement = (type: 'staircase' | 'balcony' | 'column', x: number, z: number) => {
    const el: ArchElement =
      type === 'staircase'
        ? { id: uid('el'), type, floor: activeFloor, x, z, width: 1.2, depth: 3.4, rotation: 0, steps: 15 }
        : type === 'balcony'
        ? { id: uid('el'), type, floor: activeFloor, x, z, width: 3.5, depth: 1.8, rotation: 0, railingStyle: 'glass' }
        : { id: uid('el'), type, floor: activeFloor, x, z, width: 0.32, depth: 0.32, rotation: 0 };

    commitProject((prev) => ({
      ...prev,
      elements: [...prev.elements, el],
    }));
    setSelected({ kind: 'element', id: el.id });
    setActiveTool('select');
    showToast(
      type === 'staircase' ? 'Zinapoya qo‘shildi.' : type === 'balcony' ? 'Balkon qo‘shildi.' : 'Ustun qo‘shildi.'
    );
  };

  const handleUpdateElement = (updated: ArchElement) => {
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      elements: prev.elements.map((item) => (item.id === updated.id ? updated : item)),
    }));
  };

  const handleDeleteElement = (id: string) => {
    commitProject((prev) => ({
      ...prev,
      elements: prev.elements.filter((item) => item.id !== id),
    }));
    setSelected(null);
    showToast('Element o‘chirildi.');
  };

  // --- SAVE / EXPORT / IMPORT ---
  const handleSaveToLibrary = () => {
    const stamped = { ...project, updatedAt: new Date().toISOString() };
    const nextLib = [stamped, ...savedLibrary.filter((p) => p.id !== stamped.id)].slice(0, 20);
    setSavedLibrary(nextLib);
    try {
      localStorage.setItem(STORAGE_LIBRARY_KEY, JSON.stringify(nextLib));
      localStorage.setItem(STORAGE_CURRENT_KEY, JSON.stringify(stamped));
      showToast(`"${stamped.name}" muvaffaqiyatli saqlandi.`);
    } catch {
      showToast('Brauzer xotirasiga saqlashda xatolik yuz berdi.', true);
    }
  };

  const handleDeleteSaved = (id: string) => {
    const nextLib = savedLibrary.filter((p) => p.id !== id);
    setSavedLibrary(nextLib);
    localStorage.setItem(STORAGE_LIBRARY_KEY, JSON.stringify(nextLib));
    showToast('Saqlangan loyiha o‘chirildi.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '_') || 'house_project'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Loyiha JSON fayl sifatida yuklab olindi.');
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      const check = validateImportedProject(raw);
      if (!check.ok) {
        showToast(check.error, true);
        return;
      }
      setProject(check.project);
      setHistory({ past: [], future: [] });
      setSelected(null);
      setActiveFloor(1);
      setShowNewModal(false);
      showToast(`"${check.project.name}" loyihasi yuklandi.`);
    } catch {
      showToast('JSON faylni o‘qishda xatolik: fayl formati noto‘g‘ri.', true);
    }
  };

  const handleExportPng = () => {
    const dataUrl =
      viewMode === '2d'
        ? viewport2DRef.current?.capturePng()
        : viewport3DRef.current?.capturePng();
    if (!dataUrl) {
      showToast('Rasm eksport qilish uchun ko‘rinish tayyor emas.', true);
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '_') || 'house_architect'}_${viewMode}.png`;
    a.click();
    showToast('Loyiha ko‘rinishi PNG rasm sifatida saqlandi.');
  };

  const estimate = useMemo(() => calculateProjectEstimate(project), [project]);

  const tools: Array<{ id: EditorTool; label: string; icon: ComponentType<{ className?: string }> }> = [
    { id: 'select', label: 'Tanlash', icon: MousePointer },
    { id: 'add-room', label: 'Xona', icon: Square },
    { id: 'draw-wall', label: 'Devor', icon: PenLine },
    { id: 'add-door', label: 'Eshik', icon: DoorOpen },
    { id: 'add-window', label: 'Deraza', icon: Maximize2 },
    { id: 'add-stair', label: 'Zinapoya', icon: StairIcon },
    { id: 'add-balcony', label: 'Balkon', icon: Layers },
    { id: 'add-column', label: 'Ustun', icon: Columns2 },
  ];

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-100 text-slate-900">
      {/* TOP ARCHITECTURAL HEADER */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-3 lg:px-5 flex items-center justify-between gap-3 z-20">
        {/* Brand + Project Name */}
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-bold tracking-tight text-slate-900 text-sm sm:text-base whitespace-nowrap shrink-0">
            HOUSE ARCHITECT
          </span>
          <span className="hidden md:inline text-slate-300">|</span>
          <input
            type="text"
            value={project.name}
            aria-label="Loyiha nomi"
            onChange={(e) => setProject((p) => ({ ...p, name: e.target.value }))}
            className="hidden md:block text-sm font-medium text-slate-700 bg-transparent border border-transparent hover:border-slate-200 focus:border-blue-600 focus:bg-white rounded px-2 py-1 w-44 lg:w-56 truncate focus:outline-none"
          />
          <span className="hidden xl:inline text-xs text-slate-500 font-mono-tabular whitespace-nowrap shrink-0">
            {estimate.totalRoomArea.toFixed(1)} m² · {project.floorsCount} qavat
          </span>
        </div>

        {/* Center View & Floor Switchers */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200">
            <button
              onClick={() => setViewMode('3d')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                viewMode === '3d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              3D Model
            </button>
            <button
              onClick={() => setViewMode('2d')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                viewMode === '2d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2D Reja
            </button>
            <button
              onClick={() => setViewMode('split')}
              className={`hidden lg:inline-flex px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                viewMode === 'split' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2D + 3D
            </button>
          </div>

          {project.floorsCount === 2 && (
            <div className="hidden sm:flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200">
              <button
                onClick={() => {
                  setActiveFloor(1);
                  setFloorFilter3D(1);
                }}
                className={`px-2 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                  activeFloor === 1 && floorFilter3D !== 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                1-qavat
              </button>
              <button
                onClick={() => {
                  setActiveFloor(2);
                  setFloorFilter3D(2);
                }}
                className={`px-2 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                  activeFloor === 2 && floorFilter3D !== 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2-qavat
              </button>
              <button
                onClick={() => setFloorFilter3D('all')}
                className={`px-2 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                  floorFilter3D === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Hammasi
              </button>
            </div>
          )}
        </div>

        {/* Right Primary Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-4 h-4" />
            <span className="hidden sm:inline">Shablon / Yangi</span>
          </button>

          <button
            onClick={handleSaveToLibrary}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            <span className="hidden md:inline">Saqlash</span>
          </button>

          <button
            onClick={() => setShowEstimateModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <Calculator className="w-4 h-4" />
            <span className="hidden sm:inline">Materiallar</span>
          </button>

          <button
            onClick={handleExportJson}
            title="JSON eksport"
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <FileJson className="w-4 h-4" />
            <span>JSON</span>
          </button>

          <button
            onClick={() => jsonInputRef.current?.click()}
            title="JSON import"
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4" />
            <span>Import</span>
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportJsonFile(f);
              e.target.value = '';
            }}
          />

          <button
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Camera className="w-4 h-4" />
            <span className="hidden sm:inline">Rasm (PNG)</span>
          </button>

          <button
            onClick={() => setMobileInspectorOpen((v) => !v)}
            aria-label="Xususiyatlar paneli"
            className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 text-xs font-medium shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* LEFT TOOL RAIL (Desktop) */}
        <aside className="hidden md:flex flex-col w-20 bg-white border-r border-slate-200 py-2.5 px-1.5 gap-1 overflow-y-auto shrink-0 z-10">
          {tools.map((t) => {
            const Icon = t.icon;
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                onClick={() => handleSelectTool(t.id)}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-full">{t.label}</span>
              </button>
            );
          })}

          <div className="border-t border-slate-200 my-1.5" />

          <button
            onClick={handleUndo}
            disabled={history.past.length === 0}
            className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-35"
          >
            <Undo2 className="w-4 h-4" />
            <span>Orqaga</span>
          </button>
          <button
            onClick={handleRedo}
            disabled={history.future.length === 0}
            className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-35"
          >
            <Redo2 className="w-4 h-4" />
            <span>Oldinga</span>
          </button>
          <button
            onClick={() => setShowRoof((v) => !v)}
            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded text-[11px] font-medium ${
              showRoof ? 'text-slate-700 hover:bg-slate-50' : 'bg-amber-50 text-amber-800'
            }`}
          >
            {showRoof ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{showRoof ? 'Tom bor' : 'Tomsiz'}</span>
          </button>
        </aside>

        {/* CENTER VIEWPORT(S) */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 relative">
          {/* Active Tool Hint / Mobile Floor Switcher Strip */}
          <div className="h-9 shrink-0 bg-slate-50 border-b border-slate-200 px-3 flex items-center justify-between gap-2 text-xs text-slate-600">
            <span className="truncate">{TOOL_HINTS[activeTool]}</span>
            <div className="flex items-center gap-2 shrink-0">
              {project.floorsCount === 2 && (
                <div className="flex sm:hidden items-center gap-1">
                  <button
                    onClick={() => {
                      setActiveFloor(1);
                      setFloorFilter3D(1);
                    }}
                    className={`px-2 py-0.5 rounded border text-[11px] ${
                      activeFloor === 1 ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-slate-300'
                    }`}
                  >
                    1-qavat
                  </button>
                  <button
                    onClick={() => {
                      setActiveFloor(2);
                      setFloorFilter3D(2);
                    }}
                    className={`px-2 py-0.5 rounded border text-[11px] ${
                      activeFloor === 2 ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-slate-300'
                    }`}
                  >
                    2-qavat
                  </button>
                </div>
              )}
              <span className="hidden sm:inline text-slate-400 font-mono-tabular">
                Uchastka: {project.lotWidth}×{project.lotDepth} m
              </span>
            </div>
          </div>

          {/* Viewports Split/Single Container */}
          <div className="flex-1 flex min-h-0 relative">
            {/* 2D Pane */}
            {(viewMode === '2d' || viewMode === 'split') && (
              <div
                className={`relative min-w-0 min-h-0 ${
                  viewMode === 'split' ? 'w-1/2 border-r border-slate-300' : 'w-full'
                } h-full`}
              >
                <Viewport2D
                  ref={viewport2DRef}
                  project={project}
                  activeFloor={activeFloor}
                  activeTool={activeTool}
                  selected={selected}
                  onSelect={handleSelectObject}
                  onUpdateRoom={handleUpdateRoom}
                  onUpdateWall={handleUpdateWall}
                  onUpdateElement={handleUpdateElement}
                  onCreateRoom={handleCreateRoom}
                  onCreateWall={handleCreateWall}
                  onPlaceOpening={handlePlaceOpening}
                  onPlaceElement={handlePlaceElement}
                />
                {/* 2D Zoom controls */}
                <div className="absolute top-3 right-3 flex items-center gap-1 bg-white border border-slate-200 rounded p-0.5 shadow-xs">
                  <button
                    onClick={() => viewport2DRef.current?.zoomBy(1.18)}
                    aria-label="2D yaqinlashtirish"
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => viewport2DRef.current?.zoomBy(0.85)}
                    aria-label="2D uzoqlashtirish"
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* 3D Pane */}
            {(viewMode === '3d' || viewMode === 'split') && (
              <div
                className={`relative min-w-0 min-h-0 ${
                  viewMode === 'split' ? 'w-1/2' : 'w-full'
                } h-full`}
              >
                <Viewport3D
                  ref={viewport3DRef}
                  project={project}
                  selected={selected}
                  showRoof={showRoof}
                  activeFloorFilter={floorFilter3D}
                  onSelect={handleSelectObject}
                />

                {/* Bottom Camera Control Dock (solid surface, zero backdrop-blur over WebGL) */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-white/95 border border-slate-200 rounded-md px-1.5 py-1 shadow-sm max-w-[95%] overflow-x-auto">
                  {(
                    [
                      ['iso', 'Izometrik'],
                      ['front', 'Oldindan'],
                      ['side', 'Yondan'],
                      ['top', 'Yuqoridan'],
                    ] as Array<[CameraPreset, string]>
                  ).map(([preset, lbl]) => (
                    <button
                      key={preset}
                      onClick={() => viewport3DRef.current?.setCameraPreset(preset)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded whitespace-nowrap shrink-0"
                    >
                      {lbl}
                    </button>
                  ))}
                  <span className="w-px h-4 bg-slate-200 mx-0.5" />
                  <button
                    onClick={() => viewport3DRef.current?.zoomBy(0.8)}
                    aria-label="3D yaqinlashtirish"
                    className="p-1.5 text-slate-700 hover:bg-slate-100 rounded shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => viewport3DRef.current?.zoomBy(1.25)}
                    aria-label="3D uzoqlashtirish"
                    className="p-1.5 text-slate-700 hover:bg-slate-100 rounded shrink-0"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-px h-4 bg-slate-200 mx-0.5" />
                  <button
                    onClick={() => setShowRoof((v) => !v)}
                    className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                      showRoof ? 'text-slate-700 hover:bg-slate-100' : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {showRoof ? 'Tom: Yoq' : 'Tom: Yo‘q'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Bottom Tool Dock */}
          <div className="md:hidden shrink-0 bg-white border-t border-slate-200 px-2 py-1.5 flex items-center gap-1 overflow-x-auto z-20">
            {tools.map((t) => {
              const Icon = t.icon;
              const active = activeTool === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => handleSelectTool(t.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium whitespace-nowrap shrink-0 ${
                    active ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-700 border border-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
            <button
              onClick={handleExportJson}
              className="flex items-center gap-1.5 px-3 py-2 rounded text-xs font-medium bg-slate-50 text-slate-700 border border-slate-200 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>JSON</span>
            </button>
          </div>

          {/* Conceptual disclaimer bar */}
          <div className="hidden sm:flex h-6 shrink-0 bg-white border-t border-slate-200 px-3 items-center justify-between text-[11px] text-slate-500">
            <span className="truncate">
              Eslatma: ushbu dastur konseptual loyihalash uchun mo‘ljallangan; professional qurilish chizmalari va xavfsizlik hisob-kitoblarining o‘rnini bosmasin.
            </span>
            <span className="font-mono-tabular shrink-0 ml-4">O‘lchov birligi: metr (m)</span>
          </div>
        </main>

        {/* RIGHT INSPECTOR PANEL (Desktop fixed, Mobile slide-over) */}
        <aside className="hidden lg:flex flex-col w-80 bg-white border-l border-slate-200 shrink-0 z-10">
          <InspectorPanel
            project={project}
            selected={selected}
            onUpdateProject={handleUpdateProject}
            onUpdateRoom={handleUpdateRoom}
            onGenerateRoomWalls={handleGenerateRoomWalls}
            onDeleteRoom={handleDeleteRoom}
            onUpdateWall={handleUpdateWall}
            onDeleteWall={handleDeleteWall}
            onUpdateOpening={handleUpdateOpening}
            onDeleteOpening={handleDeleteOpening}
            onUpdateElement={handleUpdateElement}
            onDeleteElement={handleDeleteElement}
            onClearSelection={() => setSelected(null)}
          />
        </aside>

        {/* Mobile Inspector Drawer */}
        {mobileInspectorOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex justify-end bg-slate-900/40">
            <div className="w-80 max-w-[88vw] h-full bg-white border-l border-slate-200 shadow-xl flex flex-col">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
                <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                  <PanelRight className="w-4 h-4" />
                  <span>Parametrlar</span>
                </div>
                <button
                  onClick={() => setMobileInspectorOpen(false)}
                  aria-label="Yopish"
                  className="p-1.5 rounded hover:bg-slate-100 text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <InspectorPanel
                  project={project}
                  selected={selected}
                  onUpdateProject={handleUpdateProject}
                  onUpdateRoom={handleUpdateRoom}
                  onGenerateRoomWalls={handleGenerateRoomWalls}
                  onDeleteRoom={handleDeleteRoom}
                  onUpdateWall={handleUpdateWall}
                  onDeleteWall={handleDeleteWall}
                  onUpdateOpening={handleUpdateOpening}
                  onDeleteOpening={handleDeleteOpening}
                  onUpdateElement={handleUpdateElement}
                  onDeleteElement={handleDeleteElement}
                  onClearSelection={() => setSelected(null)}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* TOAST FEEDBACK */}
      {toast && (
        <div
          className={`fixed bottom-14 lg:bottom-8 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-md shadow-lg border text-xs font-medium ${
            toast.isError
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* MODALS */}
      {showNewModal && (
        <NewProjectModal
          savedProjects={savedLibrary}
          onClose={() => setShowNewModal(false)}
          onSelectTemplate={(tplProj) => {
            setProject(tplProj);
            setHistory({ past: [], future: [] });
            setSelected(null);
            setActiveFloor(1);
            setFloorFilter3D('all');
            setShowNewModal(false);
            showToast(`"${tplProj.name}" shabloni yuklandi.`);
          }}
          onCreateBlank={(name, floors, lotW, lotD) => {
            const blank = createEmptyProject(name, floors);
            blank.lotWidth = lotW;
            blank.lotDepth = lotD;
            setProject(blank);
            setHistory({ past: [], future: [] });
            setSelected(null);
            setActiveFloor(1);
            setFloorFilter3D('all');
            setShowNewModal(false);
            showToast(`"${name}" yaratildi. Endi 2D rejada xona chizing.`);
            setViewMode(window.innerWidth >= 1024 ? 'split' : '2d');
            setActiveTool('add-room');
          }}
          onLoadSaved={(sp) => {
            setProject(sp);
            setHistory({ past: [], future: [] });
            setSelected(null);
            setActiveFloor(1);
            setFloorFilter3D('all');
            setShowNewModal(false);
            showToast(`"${sp.name}" ochildi.`);
          }}
          onDeleteSaved={handleDeleteSaved}
          onImportJson={handleImportJsonFile}
        />
      )}

      {showEstimateModal && (
        <EstimateModal
          project={project}
          onClose={() => setShowEstimateModal(false)}
          onExportJson={handleExportJson}
        />
      )}

    </div>
  );
}
