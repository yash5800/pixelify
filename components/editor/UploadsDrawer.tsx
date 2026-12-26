'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Download,
  Folder,
  FolderMinus,
  FolderPlus,
  Image as ImageIcon,
  MoreHorizontal,
  Palette,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { RAIL_THEMES } from '@/lib/studioRailTheme';
import type { StudioUploadSummary } from '@/lib/studioTypes';
import type { UploadFolder } from '@/lib/uploadOrganization';

const UPLOADS_THEME = RAIL_THEMES.uploads;

interface UploadsDrawerProps {
  uploads: StudioUploadSummary[];
  folders: UploadFolder[];
  onTriggerUpload: () => void;
  onInsertUpload: (upload: StudioUploadSummary) => void;
  onDeleteUpload: (id: string) => void;
  onBulkDeleteUploads: (ids: string[]) => void;
  onToggleFavorite: (id: string) => void;
  onCreateFolder: (name: string) => UploadFolder;
  onDeleteFolder: (folderId: string) => void;
  onMoveUploadsToFolder: (ids: string[], folderId: string | null) => void;
  onCopyToBrandKit: (upload: StudioUploadSummary) => void;
  onDownloadUpload: (upload: StudioUploadSummary) => void;
}

export default function UploadsDrawer({
  uploads,
  folders,
  onTriggerUpload,
  onInsertUpload,
  onDeleteUpload,
  onBulkDeleteUploads,
  onToggleFavorite,
  onCreateFolder,
  onDeleteFolder,
  onMoveUploadsToFolder,
  onCopyToBrandKit,
  onDownloadUpload,
}: UploadsDrawerProps) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'favorites' | 'folders'>('all');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [menuUploadId, setMenuUploadId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 180, left: 260 });
  const [moveMenuOpen, setMoveMenuOpen] = useState<string | 'bulk' | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuUploadId && !moveMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
        setMenuUploadId(null);
        setMoveMenuOpen(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuUploadId(null);
        setMoveMenuOpen(null);
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuUploadId, moveMenuOpen]);

  const filteredUploads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return uploads.filter((u) => {
      if (q && !u.name.toLowerCase().includes(q)) return false;
      if (tab === 'favorites') return Boolean(u.starred);
      if (tab === 'folders' && activeFolderId) return u.folderId === activeFolderId;
      return true;
    });
  }, [activeFolderId, query, tab, uploads]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreateAndMove = (targetIds: string[]) => {
    const clean = newFolderName.trim();
    if (!clean) return;
    const folder = onCreateFolder(clean);
    setNewFolderName('');
    setCreatingFolder(false);
    if (targetIds.length > 0) {
      onMoveUploadsToFolder(targetIds, folder.id);
      setSelectedIds([]);
      setMoveMenuOpen(null);
      setMenuUploadId(null);
    }
  };

  const activeFolder = folders.find((f) => f.id === activeFolderId) || null;
  const menuUpload = uploads.find((u) => u.id === menuUploadId) || null;

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="space-y-3 border-b border-[#262626] p-3.5">
        <label className="flex h-9 items-center gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-2.5 transition-colors focus-within:border-[#22c55e]">
          <Search size={14} className="shrink-0 text-[#888888]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search uploaded images"
            className="studio-no-focus-ring min-w-0 flex-1 border-0 bg-transparent text-[12.5px] text-white outline-none placeholder:text-[#666666]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear upload search"
              className="cursor-pointer text-[#888888] hover:text-white"
            >
              <X size={13} />
            </button>
          )}
        </label>

        <button
          type="button"
          onClick={onTriggerUpload}
          className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[12.5px] font-semibold text-black shadow-sm transition hover:brightness-110 active:scale-[0.98]"
          style={{ backgroundColor: UPLOADS_THEME.color }}
        >
          <Upload size={14} />
          <span>Upload files</span>
        </button>

        {/* Tabs: All | Favorites | Folders */}
        <div className="grid grid-cols-3 gap-1">
          {([
            { id: 'all' as const, label: 'Images' },
            { id: 'favorites' as const, label: 'Favorites' },
            { id: 'folders' as const, label: 'Folders' },
          ]).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  if (t.id !== 'folders') setActiveFolderId(null);
                }}
                className={`relative cursor-pointer rounded-full py-1.5 text-[11.5px] font-medium transition-colors ${
                  active ? 'text-white' : 'text-[#888888] hover:text-white'
                }`}
                style={
                  active
                    ? { backgroundColor: UPLOADS_THEME.softBg, border: `1px solid ${UPLOADS_THEME.border}` }
                    : { border: '1px solid transparent' }
                }
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="studio-hover-scroll min-h-0 flex-1 overflow-y-auto p-3.5">
        {tab === 'folders' && !activeFolderId ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-[#b4b4bc]">
                Folders ({folders.length})
              </span>
              <button
                type="button"
                onClick={() => setCreatingFolder((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 text-[11.5px] font-medium hover:underline"
                style={{ color: UPLOADS_THEME.color }}
              >
                <FolderPlus size={13} />
                <span>New folder</span>
              </button>
            </div>

            {creatingFolder && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCreateAndMove([]);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Folder name"
                  className="studio-no-focus-ring h-8 min-w-0 flex-1 rounded-[9px] border border-[#303036] bg-[#090909] px-2.5 text-[12px] text-white outline-none focus:border-[#22c55e]"
                />
                <button
                  type="submit"
                  className="h-8 cursor-pointer rounded-[9px] px-3 text-[11.5px] font-semibold text-black"
                  style={{ backgroundColor: UPLOADS_THEME.color }}
                >
                  Add
                </button>
              </form>
            )}

            {folders.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[#262626] bg-[#090909] p-6 text-center">
                <Folder size={22} className="mx-auto mb-2 text-[#555555]" />
                <p className="text-[12px] font-medium text-white">No folders yet</p>
                <p className="mt-1 text-[11px] text-[#777777]">
                  Create a folder to organize your uploaded images.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {folders.map((folder) => {
                  const count = uploads.filter((u) => u.folderId === folder.id).length;
                  return (
                    <div
                      key={folder.id}
                      className="group relative flex items-center justify-between rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 transition hover:border-[#22c55e]/60"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveFolderId(folder.id)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                      >
                        <Folder size={16} style={{ color: UPLOADS_THEME.color }} />
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] font-semibold text-white">
                            {folder.name}
                          </span>
                          <span className="block text-[10px] text-[#888888]">
                            {count} {count === 1 ? 'file' : 'files'}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFolder(folder.id)}
                        title="Delete folder"
                        aria-label={`Delete folder ${folder.name}`}
                        className="hidden h-6 w-6 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#ff5577]/20 hover:text-[#ff5577] group-hover:grid"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {tab === 'folders' && activeFolder && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveFolderId(null)}
                  className="cursor-pointer text-[11.5px] font-medium hover:underline"
                  style={{ color: UPLOADS_THEME.color }}
                >
                  ← {activeFolder.name}
                </button>
                <span className="text-[10.5px] text-[#777777]">{filteredUploads.length} items</span>
              </div>
            )}

            {filteredUploads.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[#262626] bg-[#090909] p-6 text-center">
                <ImageIcon size={24} className="mx-auto mb-2 text-[#555555]" />
                <p className="text-[12px] font-medium text-white">
                  {tab === 'favorites'
                    ? 'No favorite images yet'
                    : query
                      ? 'No matching uploads'
                      : 'No uploaded images yet'}
                </p>
                <p className="mt-1 text-[11px] text-[#777777]">
                  Uploaded images stay private on this device.
                </p>
              </div>
            ) : (
              /* Plain frameless images grid — hover reveals checkbox & 3-dot menu */
              <div className="grid grid-cols-2 gap-2">
                {filteredUploads.map((upload) => {
                  const isSelected = selectedIds.includes(upload.id);
                  const menuOpen = menuUploadId === upload.id;
                  return (
                    <div
                      key={upload.id}
                      className={`group relative aspect-square overflow-hidden rounded-[11px] bg-[#0e0e11] transition ${
                        isSelected ? 'ring-2 ring-[#22c55e]' : ''
                      }`}
                    >
                      <button
                        type="button"
                        draggable={Boolean(upload.url)}
                        onDragStart={(e) => {
                          if (!upload.url) return;
                          e.dataTransfer.effectAllowed = 'copy';
                          e.dataTransfer.setData('application/x-pixelify-image', upload.url);
                        }}
                        onClick={() =>
                          selectedIds.length > 0
                            ? toggleSelect(upload.id)
                            : onInsertUpload(upload)
                        }
                        title={upload.name}
                        className="block h-full w-full cursor-pointer"
                      >
                        {upload.url && (
                          <img
                            src={upload.url}
                            alt={upload.name}
                            className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-105"
                          />
                        )}
                      </button>

                      {/* Hover Checkbox (top-left) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelect(upload.id);
                        }}
                        aria-label={isSelected ? `Deselect ${upload.name}` : `Select ${upload.name}`}
                        className={`absolute left-1.5 top-1.5 grid h-6 w-6 cursor-pointer place-items-center rounded-[7px] border transition ${
                          isSelected
                            ? 'border-[#22c55e] bg-[#22c55e] text-black opacity-100'
                            : 'border-white/50 bg-black/60 text-transparent opacity-0 hover:border-white group-hover:opacity-100'
                        } ${selectedIds.length > 0 ? 'opacity-100' : ''}`}
                      >
                        <Check size={13} strokeWidth={3} />
                      </button>

                      {/* Hover 3-dots menu button (top-right) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          const vw = window.innerWidth;
                          const vh = window.innerHeight;
                          const menuWidth = 240;
                          const menuHeight = 320;
                          const left = Math.min(Math.max(12, rect.right + 8), vw - menuWidth - 12);
                          const preferredTop = rect.top;
                          const maxTop = Math.max(12, vh - menuHeight - 16);
                          const top = Math.min(Math.max(60, preferredTop), maxTop);
                          setMenuPos({ top, left });
                          setMoveMenuOpen(null);
                          setMenuUploadId((cur) => (cur === upload.id ? null : upload.id));
                        }}
                        aria-label={`More actions for ${upload.name}`}
                        className={`absolute right-1.5 top-1.5 grid h-6 w-6 cursor-pointer place-items-center rounded-[7px] bg-black/70 text-white backdrop-blur-sm transition hover:bg-black ${
                          menuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        <MoreHorizontal size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating 3-Dot Action Popover portaled above canvas footer & rail */}
      {menuUpload &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="pointer-events-none fixed inset-0 z-[1200]">
            <div
              ref={menuRef}
              style={{
                top: menuPos.top,
                left: menuPos.left,
                maxHeight: 'calc(100dvh - 24px)',
              }}
              className="studio-popover studio-hover-scroll pointer-events-auto fixed w-60 overflow-y-auto rounded-[14px] border border-[#303036] bg-[#16161a] p-1.5 text-white shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
            >
            <div className="border-b border-[#262626] px-2.5 py-2">
              <p className="truncate text-[12.5px] font-semibold text-white">{menuUpload.name}</p>
              <p className="text-[10px] text-[#888888]">
                {menuUpload.width} × {menuUpload.height} px ·{' '}
                {new Date(menuUpload.createdAt).toLocaleDateString()}
              </p>
            </div>

            <div className="mt-1 space-y-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => {
                  onToggleFavorite(menuUpload.id);
                  setMenuUploadId(null);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 py-2 hover:bg-[#1c1c1c]"
              >
                <Star
                  size={14}
                  className={menuUpload.starred ? 'fill-[#facc15] text-[#facc15]' : 'text-[#a1a1aa]'}
                />
                <span>{menuUpload.starred ? 'Remove from favorites' : 'Add to favorites'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDownloadUpload(menuUpload);
                  setMenuUploadId(null);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 py-2 hover:bg-[#1c1c1c]"
              >
                <Download size={14} className="text-[#a1a1aa]" />
                <span>Download</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setMoveMenuOpen((cur) => (cur === menuUpload.id ? null : menuUpload.id))
                }
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 py-2 hover:bg-[#1c1c1c]"
              >
                <Folder size={14} className="text-[#22c55e]" />
                <span>Move to folder</span>
              </button>

              {moveMenuOpen === menuUpload.id && (
                <div className="mx-1 space-y-1 rounded-[10px] border border-[#262626] bg-[#090909] p-1.5">
                  {folders.map((folder) => (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => {
                        onMoveUploadsToFolder([menuUpload.id], folder.id);
                        setMoveMenuOpen(null);
                        setMenuUploadId(null);
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-[7px] px-2 py-1 text-left text-[11.5px] text-[#d4d4dc] hover:bg-[#1c1c1c] hover:text-white"
                    >
                      <Folder size={12} className="text-[#22c55e]" />
                      <span className="truncate">{folder.name}</span>
                    </button>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleCreateAndMove([menuUpload.id]);
                    }}
                    className="flex items-center gap-1 pt-0.5"
                  >
                    <input
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="+ New folder"
                      className="studio-no-focus-ring h-7 min-w-0 flex-1 rounded-[7px] border border-[#303036] bg-[#141414] px-2 text-[11px] text-white outline-none focus:border-[#22c55e]"
                    />
                    <button
                      type="submit"
                      className="h-7 cursor-pointer rounded-[7px] px-2 text-[10.5px] font-semibold text-black"
                      style={{ backgroundColor: UPLOADS_THEME.color }}
                    >
                      Move
                    </button>
                  </form>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onCopyToBrandKit(menuUpload);
                  setMenuUploadId(null);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 py-2 hover:bg-[#1c1c1c]"
              >
                <Palette size={14} style={{ color: RAIL_THEMES.brand.color }} />
                <span>Copy to Brand Kit</span>
              </button>

              {menuUpload.folderId && (
                <button
                  type="button"
                  onClick={() => {
                    onMoveUploadsToFolder([menuUpload.id], null);
                    setMenuUploadId(null);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 py-2 hover:bg-[#1c1c1c]"
                >
                  <FolderMinus size={14} className="text-[#a1a1aa]" />
                  <span>Remove from folder</span>
                </button>
              )}

              <div className="my-1 h-px bg-[#262626]" />

              <button
                type="button"
                onClick={() => {
                  onDeleteUpload(menuUpload.id);
                  setMenuUploadId(null);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-[#ff7a96] hover:bg-[#ff5577]/15"
              >
                <Trash2 size={14} />
                <span>Delete</span>
              </button>
            </div>
          </div>
          </div>,
          document.body
        )}

      {/* Bulk Selection Sticky Action Bar */}
      {selectedIds.length > 0 && (
        <div className="relative border-t border-[#262626] bg-[#141414] p-2.5">
          {moveMenuOpen === 'bulk' && (
            <div
              ref={menuRef}
              className="studio-popover-up absolute bottom-[calc(100%+6px)] left-2.5 right-2.5 z-40 space-y-1 rounded-[12px] border border-[#303036] bg-[#16161a] p-2 shadow-2xl"
            >
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => {
                    onMoveUploadsToFolder(selectedIds, folder.id);
                    setSelectedIds([]);
                    setMoveMenuOpen(null);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[12px] text-white hover:bg-[#1c1c1c]"
                >
                  <Folder size={13} className="text-[#22c55e]" />
                  <span className="truncate">{folder.name}</span>
                </button>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCreateAndMove(selectedIds);
                }}
                className="flex items-center gap-1.5 pt-1"
              >
                <input
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="New folder name"
                  className="studio-no-focus-ring h-8 min-w-0 flex-1 rounded-[8px] border border-[#303036] bg-[#090909] px-2.5 text-[11.5px] text-white outline-none focus:border-[#22c55e]"
                />
                <button
                  type="submit"
                  className="h-8 cursor-pointer rounded-[8px] px-3 text-[11.5px] font-semibold text-black"
                  style={{ backgroundColor: UPLOADS_THEME.color }}
                >
                  Create
                </button>
              </form>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold text-white">
              {selectedIds.length} selected
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMoveMenuOpen((cur) => (cur === 'bulk' ? null : 'bulk'))}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#323238] bg-[#1c1c1c] px-2.5 text-[11px] font-medium text-white hover:border-[#22c55e]"
              >
                <Folder size={12} className="text-[#22c55e]" />
                <span>Move</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkDeleteUploads(selectedIds);
                  setSelectedIds([]);
                }}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#ff5577]/40 bg-[#ff5577]/12 px-2.5 text-[11px] font-medium text-[#ff8aa3] hover:bg-[#ff5577]/22"
              >
                <Trash2 size={12} />
                <span>Delete</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setMoveMenuOpen(null);
                }}
                aria-label="Clear selection"
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[#888888] hover:bg-[#1c1c1c] hover:text-white"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
