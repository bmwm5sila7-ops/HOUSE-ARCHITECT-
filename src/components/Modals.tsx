import { useState } from 'react';
import { X, FolderOpen, Trash2, FilePlus2, Download, Upload, AlertCircle } from 'lucide-react';
import { calculateProjectEstimate } from '../arch/estimator';
import { HOUSE_TEMPLATES } from '../arch/templates';
import type { HouseProject } from '../arch/types';

interface NewProjectModalProps {
  savedProjects: HouseProject[];
  onClose: () => void;
  onSelectTemplate: (project: HouseProject) => void;
  onCreateBlank: (name: string, floors: 1 | 2, lotW: number, lotD: number) => void;
  onLoadSaved: (project: HouseProject) => void;
  onDeleteSaved: (id: string) => void;
  onImportJson: (file: File) => void;
}

export function NewProjectModal({
  savedProjects,
  onClose,
  onSelectTemplate,
  onCreateBlank,
  onLoadSaved,
  onDeleteSaved,
  onImportJson,
}: NewProjectModalProps) {
  const [name, setName] = useState('Mening yangi uyim');
  const [floors, setFloors] = useState<1 | 2>(1);
  const [lotW, setLotW] = useState(24);
  const [lotD, setLotD] = useState(20);
  const [formError, setFormError] = useState<string | null>(null);

  const handleBlankSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Loyiha nomini kiriting.');
      return;
    }
    if (lotW < 8 || lotW > 60 || lotD < 8 || lotD > 60) {
      setFormError('Uchastka o‘lchamlari 8 m dan 60 m gacha bo‘lishi kerak.');
      return;
    }
    setFormError(null);
    onCreateBlank(name.trim(), floors, lotW, lotD);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-3xl max-h-[90vh] bg-white rounded-lg border border-slate-200 shadow-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Yangi loyiha va shablonlar</h2>
            <p className="text-xs text-slate-500">Tayyor uy shablonini tanlang, noldan boshlang yoki saqlangan loyihani oching</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Yopish"
            className="p-2 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-6">
          {/* Templates */}
          <div>
            <h3 className="text-sm font-semibold text-slate-800 mb-3">Tayyor arxitektura shablonlari</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {HOUSE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => onSelectTemplate(tpl.build())}
                  className="text-left p-3.5 rounded-md border border-slate-200 hover:border-blue-600 hover:bg-blue-50/40 transition-colors"
                >
                  <div className="text-xs font-medium text-blue-700 mb-1">
                    {tpl.floors === 1 ? 'Bir qavatli shablon' : 'Ikki qavatli shablon'}
                  </div>
                  <div className="font-semibold text-slate-900 text-sm">{tpl.title}</div>
                  <div className="text-xs text-slate-500 mt-1">{tpl.subtitle}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Create Blank */}
          <form onSubmit={handleBlankSubmit} className="border-t border-slate-200 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-800">Noldan yangi loyiha yaratish</h3>
            {formError && (
              <div className="flex items-center gap-2 p-2.5 rounded bg-red-50 border border-red-200 text-red-700 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <label className="sm:col-span-2 block">
                <span className="text-xs text-slate-600">Loyiha nomi</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded border border-slate-300 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Qavatlar soni</span>
                <select
                  value={floors}
                  onChange={(e) => setFloors(Number(e.target.value) as 1 | 2)}
                  className="mt-1 w-full px-3 py-2 rounded border border-slate-300 bg-white text-sm"
                >
                  <option value={1}>1 qavat</option>
                  <option value={2}>2 qavat</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs text-slate-600">Yer eni (m)</span>
                  <input
                    type="number"
                    value={lotW}
                    onChange={(e) => setLotW(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-2 rounded border border-slate-300 font-mono-tabular text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-600">Yer bo‘yi (m)</span>
                  <input
                    type="number"
                    value={lotD}
                    onChange={(e) => setLotD(Number(e.target.value))}
                    className="mt-1 w-full px-2 py-2 rounded border border-slate-300 font-mono-tabular text-sm"
                  />
                </label>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              >
                <FilePlus2 className="w-4 h-4" />
                Bo‘sh loyiha yaratish
              </button>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer">
                <Upload className="w-4 h-4" />
                JSON fayldan yuklash
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportJson(f);
                  }}
                />
              </label>
            </div>
          </form>

          {/* Saved Projects Library */}
          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-800 mb-3">
              Brauzerda saqlangan loyihalar ({savedProjects.length})
            </h3>
            {savedProjects.length === 0 ? (
              <p className="text-xs text-slate-500">Hali saqlangan loyihalar mavjud emas.</p>
            ) : (
              <div className="space-y-2">
                {savedProjects.map((sp) => (
                  <div
                    key={sp.id}
                    className="flex items-center justify-between gap-3 p-3 rounded border border-slate-200 bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 text-sm truncate">{sp.name}</div>
                      <div className="text-xs text-slate-500 font-mono-tabular">
                        {sp.floorsCount} qavat · {sp.rooms.length} xona · {new Date(sp.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => onLoadSaved(sp)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-slate-300 hover:border-blue-600 text-xs font-medium text-slate-800"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Ochish
                      </button>
                      <button
                        onClick={() => onDeleteSaved(sp.id)}
                        aria-label="Saqlangan loyihani o‘chirish"
                        className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface EstimateModalProps {
  project: HouseProject;
  onClose: () => void;
  onExportJson: () => void;
}

export function EstimateModal({ project, onClose, onExportJson }: EstimateModalProps) {
  const est = calculateProjectEstimate(project);

  const rows = [
    { item: 'Tashqi devorlar yuzasi (sof)', value: `${est.exteriorWallArea.toFixed(1)} m²`, note: est.exteriorMaterialLabel },
    { item: 'Ichki devorlar yuzasi (sof)', value: `${est.interiorWallArea.toFixed(1)} m²`, note: 'Ichki pardevorlar' },
    { item: 'Taxminiy standart g‘isht sarfi', value: `${est.bricksCount.toLocaleString()} dona`, note: '+5% zaxira bilan' },
    { item: 'Yoki gazoblok (600×300×200 mm)', value: `${est.gasBlocksCount.toLocaleString()} dona`, note: '+5% zaxira bilan' },
    { item: 'Suvoq va pardozlash yuzasi', value: `${est.plasterArea.toFixed(1)} m²`, note: 'Ikki tomonlama' },
    { item: 'Bo‘yoq sarfi (2 qavat)', value: `${est.paintLiters} litr`, note: 'Taxminiy me’yor' },
    { item: 'Pol qoplamasi', value: `${est.floorCoveringArea.toFixed(1)} m²`, note: `${est.floorMaterialLabel} (+5%)` },
    { item: 'Tom qoplamasi yuzasi', value: `${est.roofSurfaceArea.toFixed(1)} m²`, note: `${est.roofTypeLabel} · ${est.roofMaterialLabel}` },
    { item: 'Poydevor va yopma beton', value: `${est.concreteM3.toFixed(1)} m³`, note: 'Konseptual baho' },
    { item: 'Eshiklar / Derazalar', value: `${est.doorsCount} / ${est.windowsCount} dona`, note: 'O‘rnatilgan o‘yiqlar' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] bg-white rounded-lg border border-slate-200 shadow-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Maydon va taxminiy materiallar ro‘yxati</h2>
            <p className="text-xs text-slate-500">{project.name}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Yopish"
            className="p-2 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded border border-slate-200 bg-slate-50">
              <div className="text-xs text-slate-500">Jami xonalar maydoni</div>
              <div className="font-mono-tabular text-lg font-semibold text-slate-900 mt-0.5">
                {est.totalRoomArea.toFixed(1)} m²
              </div>
            </div>
            <div className="p-3 rounded border border-slate-200 bg-slate-50">
              <div className="text-xs text-slate-500">Balkon / Terrasa</div>
              <div className="font-mono-tabular text-lg font-semibold text-slate-900 mt-0.5">
                {est.balconyArea.toFixed(1)} m²
              </div>
            </div>
            <div className="p-3 rounded border border-slate-200 bg-slate-50">
              <div className="text-xs text-slate-500">Jami devor uzunligi</div>
              <div className="font-mono-tabular text-lg font-semibold text-slate-900 mt-0.5">
                {est.totalWallLength.toFixed(1)} m
              </div>
            </div>
            <div className="p-3 rounded border border-slate-200 bg-slate-50">
              <div className="text-xs text-slate-500">Taxminiy hajm</div>
              <div className="font-mono-tabular text-lg font-semibold text-slate-900 mt-0.5">
                {est.volumeM3.toFixed(0)} m³
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded overflow-hidden">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-3 font-medium">Material / Ish turi</th>
                  <th className="py-2.5 px-3 font-medium">Taxminiy miqdor</th>
                  <th className="py-2.5 px-3 font-medium hidden sm:table-cell">Izoh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.item}>
                    <td className="py-2.5 px-3 text-slate-800">{r.item}</td>
                    <td className="py-2.5 px-3 font-mono-tabular font-semibold text-slate-900">{r.value}</td>
                    <td className="py-2.5 px-3 text-slate-500 hidden sm:table-cell">{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-3 rounded bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            Eslatma: ushbu dastur konseptual loyihalash uchun mo‘ljallangan; professional qurilish chizmalari va xavfsizlik hisob-kitoblarining o‘rnini bosmasin.
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50">
          <button
            onClick={onExportJson}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800"
          >
            <Download className="w-4 h-4" />
            Loyihani JSON yuklab olish
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
          >
            Yopish
          </button>
        </div>
      </div>
    </div>
  );
}
