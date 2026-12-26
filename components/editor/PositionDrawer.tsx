'use client';

import { useState } from 'react';
import { resolveMigratedAssetUrl } from '@/lib/studioAssetsCdn';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Eye,
  EyeOff,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Lock,
  LockOpen,
  PenTool,
  Shapes,
  Trash2,
  Type,
  Ungroup,
  Unlock,
  X,
} from 'lucide-react';
import {
  alignLayerToPage,
  alignLayersToSelection,
  distributeLayers,
  resizeLayerDimensions,
  type StudioLayer,
} from '@/lib/studioTypes';
import { IMAGE_MASK_OPTIONS } from '@/lib/studioMasks';

interface PositionDrawerProps {
  layers: StudioLayer[];
  selectedLayer: StudioLayer | null;
  selectedLayers?: StudioLayer[];
  canvasWidth: number;
  canvasHeight: number;
  onSelectLayer: (id: string) => void;
  onSelectLayers?: (ids: string[]) => void;
  onReorderLayer: (id: string, direction: 'forward' | 'backward' | 'front' | 'back') => void;
  onMoveLayer: (id: string, targetIndex: number) => void;
  onUpdateLayer: (id: string, changes: Partial<StudioLayer>) => void;
  onBatchUpdateLayers?: (updates: { id: string; changes: Partial<StudioLayer> }[]) => void;
  onUngroupSelected?: () => void;
  onBeginHistoryStep: () => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onClose: () => void;
}

export default function PositionDrawer({
  layers,
  selectedLayer,
  selectedLayers: selectedLayersProp,
  canvasWidth,
  canvasHeight,
  onSelectLayer,
  onSelectLayers,
  onReorderLayer,
  onMoveLayer,
  onUpdateLayer,
  onBatchUpdateLayers,
  onUngroupSelected,
  onBeginHistoryStep,
  onDuplicateLayer,
  onDeleteLayer,
  onClose,
}: PositionDrawerProps) {
  const [subTab, setSubTab] = useState<'arrange' | 'layers'>('arrange');
  const [layerFilter, setLayerFilter] = useState<'all' | 'overlapping'>('all');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const selectedLayers = selectedLayersProp ?? (selectedLayer ? [selectedLayer] : []);

  const selectedIndex = selectedLayer ? layers.findIndex((l) => l.id === selectedLayer.id) : -1;
  const canForward = selectedIndex !== -1 && selectedIndex < layers.length - 1;
  const canBackward = selectedIndex > 0;

  // Visual top-to-bottom stack (topmost layer first, matching Canva Image 1)
  const stackedLayers = [...layers].reverse().filter((layer) => {
    if (layerFilter === 'all' || !selectedLayer || layer.id === selectedLayer.id) return true;
    const ax1 = selectedLayer.x;
    const ay1 = selectedLayer.y;
    const ax2 = selectedLayer.x + selectedLayer.w;
    const ay2 = selectedLayer.y + selectedLayer.h;
    const bx1 = layer.x;
    const by1 = layer.y;
    const bx2 = layer.x + layer.w;
    const by2 = layer.y + layer.h;
    return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
  });

  const widthPx = selectedLayer ? Math.round(selectedLayer.w * canvasWidth) : 0;
  const heightPx = selectedLayer ? Math.round(selectedLayer.h * canvasHeight) : 0;
  const xPx = selectedLayer ? Math.round(selectedLayer.x * canvasWidth) : 0;
  const yPx = selectedLayer ? Math.round(selectedLayer.y * canvasHeight) : 0;
  const rotateDeg = selectedLayer ? Math.round(selectedLayer.rotation || 0) : 0;
  const ratioLocked = selectedLayer?.aspectLocked ?? true;

  const LayerIcon = (layer: StudioLayer) => {
    if (layer.kind === 'text') return Type;
    if (layer.kind === 'image') return ImageIcon;
    if (layer.kind === 'collage') return LayoutGrid;
    if (layer.elementKind === 'stroke') return PenTool;
    return Shapes;
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[#262626] px-4 py-3.5">
        <h2 className="text-[14px] font-semibold tracking-tight text-white">Position</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close position panel"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
        >
          <X size={15} />
        </button>
      </div>

      {/* Sub-tabs: Arrange | Layers (matches Image 1) */}
      <div className="grid grid-cols-2 border-b border-[#262626] px-4">
        {(['arrange', 'layers'] as const).map((tab) => {
          const active = subTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setSubTab(tab)}
              className={`relative cursor-pointer py-2.5 text-center text-[12px] font-medium capitalize transition-colors ${
                active ? 'text-white' : 'text-[#777777] hover:text-[#cccccc]'
              }`}
            >
              {tab}
              {active && (
                <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[#0099ff]" />
              )}
            </button>
          );
        })}
      </div>

      <div className="studio-hover-scroll min-h-0 flex-1 overflow-y-auto p-4">
        {subTab === 'arrange' ? (
          !selectedLayer ? (
            <div className="rounded-[15px] border border-dashed border-[#262626] bg-[#141414] p-5 text-center">
              <Layers size={22} className="mx-auto mb-2 text-[#666666]" />
              <p className="text-[12px] font-medium text-white">No layer selected</p>
              <p className="mt-1 text-[11px] text-[#777777]">
                Select any element, text, or image on the canvas to arrange its position and size.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Order 2x2 grid */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!canForward}
                  onClick={() => onReorderLayer(selectedLayer.id, 'forward')}
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-3 text-[12px] font-medium text-white transition-colors hover:border-[#3a3a3a] hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowUp size={13} className="text-[#0099ff]" />
                  <span>Forward</span>
                </button>
                <button
                  type="button"
                  disabled={!canBackward}
                  onClick={() => onReorderLayer(selectedLayer.id, 'backward')}
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-3 text-[12px] font-medium text-white transition-colors hover:border-[#3a3a3a] hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowDown size={13} className="text-[#0099ff]" />
                  <span>Backward</span>
                </button>
                <button
                  type="button"
                  disabled={!canForward}
                  onClick={() => onReorderLayer(selectedLayer.id, 'front')}
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-3 text-[12px] font-medium text-white transition-colors hover:border-[#3a3a3a] hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowUpToLine size={13} className="text-[#0099ff]" />
                  <span>To front</span>
                </button>
                <button
                  type="button"
                  disabled={!canBackward}
                  onClick={() => onReorderLayer(selectedLayer.id, 'back')}
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-3 text-[12px] font-medium text-white transition-colors hover:border-[#3a3a3a] hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowDownToLine size={13} className="text-[#0099ff]" />
                  <span>To back</span>
                </button>
              </div>

              {/* Multi-Selection Align & Distribute */}
              {selectedLayers.length > 1 && onBatchUpdateLayers && (
                <div>
                  <h3 className="mb-2.5 text-[12px] font-semibold text-white">
                    Align selection ({selectedLayers.length})
                  </h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { edge: 'left' as const, label: 'Left', Icon: AlignStartVertical },
                      { edge: 'center' as const, label: 'Center', Icon: AlignCenterVertical },
                      { edge: 'right' as const, label: 'Right', Icon: AlignEndVertical },
                      { edge: 'top' as const, label: 'Top', Icon: AlignStartHorizontal },
                      { edge: 'middle' as const, label: 'Middle', Icon: AlignCenterHorizontal },
                      { edge: 'bottom' as const, label: 'Bottom', Icon: AlignEndHorizontal },
                    ]).map(({ edge, label, Icon }) => (
                      <button
                        key={edge}
                        type="button"
                        onClick={() => {
                          onBeginHistoryStep();
                          onBatchUpdateLayers(alignLayersToSelection(selectedLayers, edge));
                        }}
                        className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2 text-[11px] font-medium text-white hover:border-[#0099ff]"
                      >
                        <Icon size={13} className="text-[#0099ff]" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                  {selectedLayers.length >= 3 && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onBeginHistoryStep();
                          onBatchUpdateLayers(distributeLayers(selectedLayers, 'horizontal'));
                        }}
                        className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2 text-[11px] font-medium text-white hover:border-[#0099ff]"
                      >
                        <AlignHorizontalSpaceAround size={13} className="text-[#0099ff]" />
                        <span>Distribute H</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onBeginHistoryStep();
                          onBatchUpdateLayers(distributeLayers(selectedLayers, 'vertical'));
                        }}
                        className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2 text-[11px] font-medium text-white hover:border-[#0099ff]"
                      >
                        <AlignVerticalSpaceAround size={13} className="text-[#0099ff]" />
                        <span>Distribute V</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Align to page 2x3 grid */}
              <div>
                <h3 className="mb-2.5 text-[12px] font-semibold text-white">Align to page</h3>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { edge: 'top' as const, label: 'Top', Icon: AlignStartHorizontal },
                    { edge: 'left' as const, label: 'Left', Icon: AlignStartVertical },
                    { edge: 'middle' as const, label: 'Middle', Icon: AlignCenterHorizontal },
                    { edge: 'center' as const, label: 'Center', Icon: AlignCenterVertical },
                    { edge: 'bottom' as const, label: 'Bottom', Icon: AlignEndHorizontal },
                    { edge: 'right' as const, label: 'Right', Icon: AlignEndVertical },
                  ]).map(({ edge, label, Icon }) => (
                    <button
                      key={edge}
                      type="button"
                      disabled={selectedLayer.locked}
                      onClick={() =>
                        onUpdateLayer(selectedLayer.id, alignLayerToPage(selectedLayer, edge))
                      }
                      className="flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-3 text-[12px] font-medium text-white transition-colors hover:border-[#3a3a3a] hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Icon size={14} className="text-[#999999]" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {(selectedLayer.kind === 'text' || selectedLayer.kind === 'rect' || selectedLayer.kind === 'circle' || selectedLayer.kind === 'image') && <div className="space-y-3 rounded-xl border border-[#262626] bg-[#111] p-3">
                <h3 className="text-[12px] font-semibold text-white">Fill & text effects</h3>
                {(selectedLayer.kind === 'text' || selectedLayer.kind === 'rect' || selectedLayer.kind === 'circle') && <label className="block text-[10.5px] font-medium text-[#999]">Linear gradient <span className="text-[#666]">(optional)</span><input type="text" value={selectedLayer.gradientFill || ''} onFocus={onBeginHistoryStep} onChange={(event) => onUpdateLayer(selectedLayer.id, { gradientFill: event.target.value || undefined })} placeholder="linear-gradient(135deg, #ff4d6d, #784bff)" className="mt-1 h-8 w-full rounded-lg border border-[#262626] bg-[#090909] px-2 text-[10px] text-white outline-none focus:border-[#0099ff]" /></label>}
                {selectedLayer.kind === 'text' && <label className="block text-[10.5px] font-medium text-[#999]">Curved text <span className="text-white">{selectedLayer.textCurve || 0}°</span><input type="range" min="-180" max="180" step="5" value={selectedLayer.textCurve || 0} onPointerDown={onBeginHistoryStep} onChange={(event) => onUpdateLayer(selectedLayer.id, { textCurve: Number(event.target.value) || undefined })} className="mt-2 w-full accent-[#0099ff]" /></label>}
                {selectedLayer.kind === 'image' && <label className="block text-[10.5px] font-medium text-[#999]">Image mask<select value={selectedLayer.imageMask || 'none'} onFocus={onBeginHistoryStep} onChange={(event) => onUpdateLayer(selectedLayer.id, { imageMask: event.target.value as StudioLayer['imageMask'] })} className="mt-1 h-8 w-full rounded-lg border border-[#262626] bg-[#090909] px-2 text-[11px] text-white outline-none">{IMAGE_MASK_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}</select></label>}
              </div>}
              {/* Advanced numeric W / H / Ratio / X / Y / Rotate */}
              <div>
                <h3 className="mb-2.5 text-[12px] font-semibold text-white">Advanced</h3>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[10.5px] font-medium text-[#999999]">
                    Width
                    <div className="mt-1 flex h-9 items-center rounded-[10px] border border-[#262626] bg-[#090909] px-2 focus-within:border-[#0099ff]">
                      <input
                        type="number"
                        min={4}
                        disabled={selectedLayer.locked}
                        value={widthPx}
                        onChange={(e) => {
                          const nextW = Number(e.target.value);
                          if (!Number.isFinite(nextW) || nextW < 4) return;
                          onUpdateLayer(
                            selectedLayer.id,
                            resizeLayerDimensions(
                              selectedLayer,
                              nextW,
                              null,
                              canvasWidth,
                              canvasHeight,
                              ratioLocked
                            )
                          );
                        }}
                        className="w-full bg-transparent text-[11.5px] font-medium text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <span className="text-[10px] text-[#666666]">px</span>
                    </div>
                  </label>
                  <label className="text-[10.5px] font-medium text-[#999999]">
                    Height
                    <div className="mt-1 flex h-9 items-center rounded-[10px] border border-[#262626] bg-[#090909] px-2 focus-within:border-[#0099ff]">
                      <input
                        type="number"
                        min={4}
                        disabled={selectedLayer.locked}
                        value={heightPx}
                        onChange={(e) => {
                          const nextH = Number(e.target.value);
                          if (!Number.isFinite(nextH) || nextH < 4) return;
                          onUpdateLayer(
                            selectedLayer.id,
                            resizeLayerDimensions(
                              selectedLayer,
                              null,
                              nextH,
                              canvasWidth,
                              canvasHeight,
                              ratioLocked
                            )
                          );
                        }}
                        className="w-full bg-transparent text-[11.5px] font-medium text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <span className="text-[10px] text-[#666666]">px</span>
                    </div>
                  </label>
                  <div className="text-[10.5px] font-medium text-[#999999]">
                    Ratio
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayer(selectedLayer.id, { aspectLocked: !ratioLocked })
                      }
                      aria-pressed={ratioLocked}
                      title={ratioLocked ? 'Aspect ratio locked' : 'Aspect ratio unlocked'}
                      className={`mt-1 grid h-9 w-full cursor-pointer place-items-center rounded-[10px] border transition-colors ${
                        ratioLocked
                          ? 'border-[#0099ff]/50 bg-[#0099ff]/15 text-[#0099ff]'
                          : 'border-[#262626] bg-[#1c1c1c] text-[#888888] hover:text-white'
                      }`}
                    >
                      {ratioLocked ? <Lock size={14} /> : <Unlock size={14} />}
                    </button>
                  </div>

                  <label className="text-[10.5px] font-medium text-[#999999]">
                    X
                    <div className="mt-1 flex h-9 items-center rounded-[10px] border border-[#262626] bg-[#090909] px-2 focus-within:border-[#0099ff]">
                      <input
                        type="number"
                        disabled={selectedLayer.locked}
                        value={xPx}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (!Number.isFinite(v)) return;
                          onUpdateLayer(selectedLayer.id, { x: v / Math.max(1, canvasWidth) });
                        }}
                        className="w-full bg-transparent text-[11.5px] font-medium text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <span className="text-[10px] text-[#666666]">px</span>
                    </div>
                  </label>
                  <label className="text-[10.5px] font-medium text-[#999999]">
                    Y
                    <div className="mt-1 flex h-9 items-center rounded-[10px] border border-[#262626] bg-[#090909] px-2 focus-within:border-[#0099ff]">
                      <input
                        type="number"
                        disabled={selectedLayer.locked}
                        value={yPx}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (!Number.isFinite(v)) return;
                          onUpdateLayer(selectedLayer.id, { y: v / Math.max(1, canvasHeight) });
                        }}
                        className="w-full bg-transparent text-[11.5px] font-medium text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <span className="text-[10px] text-[#666666]">px</span>
                    </div>
                  </label>
                  <label className="text-[10.5px] font-medium text-[#999999]">
                    Rotate
                    <div className="mt-1 flex h-9 items-center rounded-[10px] border border-[#262626] bg-[#090909] px-2 focus-within:border-[#0099ff]">
                      <input
                        type="number"
                        min={-180}
                        max={360}
                        disabled={selectedLayer.locked}
                        value={rotateDeg}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (!Number.isFinite(v)) return;
                          onUpdateLayer(selectedLayer.id, { rotation: v });
                        }}
                        className="w-full bg-transparent text-[11.5px] font-medium text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <span className="text-[10px] text-[#666666]">°</span>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          )
        ) : (
          <div className="space-y-3">
            {/* All / Overlapping filter */}
            <div className="grid grid-cols-2 gap-1 rounded-full border border-[#262626] bg-[#090909] p-1">
              {(['all', 'overlapping'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setLayerFilter(filter)}
                  className={`cursor-pointer rounded-full py-1 text-[11px] font-medium capitalize transition-colors ${
                    layerFilter === filter
                      ? 'bg-white font-semibold text-black'
                      : 'text-[#888888] hover:text-white'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>

            {stackedLayers.length === 0 ? (
              <p className="rounded-[14px] border border-dashed border-[#262626] p-5 text-center text-[11.5px] text-[#777777]">
                {layerFilter === 'overlapping' && selectedLayer
                  ? 'No layers overlap the selected element.'
                  : 'No layers on this page yet.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {(() => {
                  const renderedGroupHeaders = new Set<string>();
                  return stackedLayers.map((layer) => {
                    const Icon = LayerIcon(layer);
                    const isSelected =
                      selectedLayers.some((s) => s.id === layer.id) ||
                      selectedLayer?.id === layer.id;
                    const hidden = layer.visible === false;
                    const orderIndex = layers.findIndex((candidate) => candidate.id === layer.id);
                    const gId = layer.groupId;
                    const groupPeers = gId ? layers.filter((l) => l.groupId === gId) : [];
                    const showGroupHeader = Boolean(gId && groupPeers.length > 1 && !renderedGroupHeaders.has(gId));
                    if (gId && showGroupHeader) renderedGroupHeaders.add(gId);
                    const isGroupCollapsed = Boolean(gId && collapsedGroups[gId]);

                    return (
                      <div key={layer.id} className="space-y-1">
                        {showGroupHeader && gId && (
                          <div className="flex items-center justify-between rounded-[10px] border border-[#0099ff]/30 bg-[#0099ff]/10 px-2.5 py-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => {
                                setCollapsedGroups((prev) => ({ ...prev, [gId]: !prev[gId] }));
                                onSelectLayers?.(groupPeers.map((p) => p.id));
                              }}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left font-semibold text-[#66c2ff]"
                            >
                              <FolderOpen size={12} />
                              <span className="truncate">Group ({groupPeers.length} layers)</span>
                              <span className="text-[10px] opacity-75">
                                {isGroupCollapsed ? '▸' : '▾'}
                              </span>
                            </button>
                            {onUngroupSelected && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectLayers?.(groupPeers.map((p) => p.id));
                                  onUngroupSelected();
                                }}
                                title="Ungroup layers"
                                className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white"
                              >
                                <Ungroup size={11} />
                                <span>Ungroup</span>
                              </button>
                            )}
                          </div>
                        )}
                        {!isGroupCollapsed && (
                    <div
                      draggable
                      onDragStart={(event) => { setDraggedId(layer.id); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', layer.id); }}
                      onDragEnd={() => setDraggedId(null)}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => { event.preventDefault(); const moving = event.dataTransfer.getData('text/plain') || draggedId; if (moving && moving !== layer.id) onMoveLayer(moving, orderIndex); setDraggedId(null); }}
                      onClick={() => onSelectLayer(layer.id)}
                      className={`group flex cursor-pointer items-center gap-2 rounded-[12px] border px-2.5 py-2 transition-colors ${
                        gId && groupPeers.length > 1 ? 'ml-3' : ''
                      } ${
                        isSelected
                          ? 'border-[#0099ff] bg-[#1c1c1c]'
                          : 'border-[#262626] bg-[#141414] hover:border-[#3a3a3a] hover:bg-[#1c1c1c]'
                      } ${hidden ? 'opacity-50' : ''} ${draggedId === layer.id ? 'opacity-40' : ''}`}
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-[8px] border border-[#262626] bg-[#090909] text-[#0099ff]">
                        {layer.kind === 'image' && layer.src ? (
                          <img src={resolveMigratedAssetUrl(layer.src)} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Icon size={14} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        {renamingId === layer.id ? <input autoFocus value={layer.name} onClick={(event) => event.stopPropagation()} onFocus={onBeginHistoryStep} onChange={(event) => onUpdateLayer(layer.id, { name: event.target.value })} onBlur={() => setRenamingId(null)} onKeyDown={(event) => { if (event.key === 'Enter') setRenamingId(null); }} className="w-full rounded border border-[#3a3a3a] bg-[#090909] px-1 text-[11px] text-white outline-none" aria-label="Rename layer" /> : <button type="button" onClick={(event) => { event.stopPropagation(); onSelectLayer(layer.id); setRenamingId(layer.id); }} title="Click to rename layer" className="block w-full truncate text-left text-[12px] font-medium text-white">{layer.name}</button>}
                        <p className="text-[10px] capitalize text-[#777777]">{layer.kind}</p>
                      </div>
                      <div
                        className="flex items-center gap-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onReorderLayer(layer.id, 'forward')}
                          title="Bring forward"
                          aria-label="Bring forward"
                          className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#262626] hover:text-white"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorderLayer(layer.id, 'backward')}
                          title="Send backward"
                          aria-label="Send backward"
                          className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#262626] hover:text-white"
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLayer(layer.id, { visible: layer.visible === false })
                          }
                          title={hidden ? 'Show layer' : 'Hide layer'}
                          aria-label={hidden ? 'Show layer' : 'Hide layer'}
                          className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#262626] hover:text-white"
                        >
                          {hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateLayer(layer.id, { locked: !layer.locked })}
                          title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                          aria-label={layer.locked ? 'Unlock layer' : 'Lock layer'}
                          className={`grid h-6 w-6 cursor-pointer place-items-center rounded hover:bg-[#262626] ${
                            layer.locked ? 'text-[#0099ff]' : 'text-[#888888] hover:text-white'
                          }`}
                        >
                          {layer.locked ? <Lock size={12} /> : <LockOpen size={12} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateLayer(layer.id)}
                          title="Duplicate layer"
                          aria-label="Duplicate layer"
                          className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#262626] hover:text-white"
                        >
                          <Copy size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLayer(layer.id)}
                          title="Delete layer"
                          aria-label="Delete layer"
                          className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#ff5577]/15 hover:text-[#ff5577]"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
