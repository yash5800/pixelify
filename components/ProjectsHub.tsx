'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowUpDown,
  Check,
  ChevronRight,
  CircleHelp,
  Copy,
  Download,
  ExternalLink,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Info,
  LayoutTemplate,
  Link2,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { CREATE_NAV_ITEMS, type CreateNavItem } from '@/lib/createDashboard';
import {
  createFolder,
  deleteFolder,
  listFolders,
  listLocalProjects,
  moveProjectToFolder,
  purgeExpiredTrash,
  purgeProject,
  readLocalProject,
  renameFolder,
  restoreProject,
  saveAsUserTemplate,
  saveLocalProject,
  setProjectStarred,
  trashProject,
  type LocalProjectSummary,
  type StudioFolder,
  type UserTemplateSourceState,
} from '@/lib/localProjects';
import { findMatchingStudioFormat } from '@/lib/studioFormats';
import { getSavedDisplayName, VISITOR_PROFILE_UPDATED_EVENT } from '@/lib/visitor-profile';
import { DEFAULT_GREETING_NAME, normalizeGreetingName } from '@/lib/greeting';
import BrandPlatformIcon from './BrandPlatformIcon';

type ViewTab = 'all' | 'recent' | 'folders' | 'starred' | 'trash';
type SortMode = 'updated-desc' | 'updated-asc' | 'name-asc' | 'name-desc';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090909]';

const SORT_LABELS: Record<SortMode, string> = {
  'updated-desc': 'Last edited (newest)',
  'updated-asc': 'Last edited (oldest)',
  'name-asc': 'Name (A–Z)',
  'name-desc': 'Name (Z–A)',
};

function formatRelativeTime(timestamp: number): string {
  const diffMs = Math.max(0, Date.now() - timestamp);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Edited just now';
  if (mins < 60) return `Edited ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Edited ${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `Edited ${days} ${days === 1 ? 'day' : 'days'} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `Edited ${months} ${months === 1 ? 'month' : 'months'} ago`;
  return `Edited ${new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

function ProjectThumb({ project }: { project: LocalProjectSummary }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    void (async () => {
      try {
        const payload = await readLocalProject(project.id);
        const blob = payload?.result || payload?.source;
        if (!blob || blob.size === 0 || cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) setUrl(objectUrl);
      } catch {
        // Keep surface fallback.
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [project.id, project.updatedAt]);

  return (
    <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[12px] border border-[#262626] bg-[#17171b]">
      {url ? (
        <img
          src={url}
          alt=""
          draggable={false}
          className="h-full w-full object-contain bg-[#111114]"
        />
      ) : (
        <div className="grid h-full w-full place-items-center text-[#52525b]">
          <LayoutTemplate size={24} strokeWidth={1.6} />
        </div>
      )}
      {project.pageCount && project.pageCount > 1 ? (
        <span className="pointer-events-none absolute bottom-2 right-2 rounded-[6px] bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
          1 of {project.pageCount}
        </span>
      ) : null}
    </div>
  );
}

export default function ProjectsHub() {
  const pathname = usePathname() || '/projects/';
  const router = useRouter();
  const locale = pathname.split('/').filter(Boolean)[0];
  const prefix = locale && /^[a-z]{2}$/.test(locale) && locale !== 'projects' ? `/${locale}` : '';

  const routeHref = (href: string) => {
    if (href === '/') return `${prefix}/`;
    const queryAt = href.indexOf('?');
    return queryAt >= 0 ? `${prefix}${href.slice(0, queryAt)}/${href.slice(queryAt)}` : `${prefix}${href}/`;
  };

  const [projects, setProjects] = useState<LocalProjectSummary[] | null>(null);
  const [folders, setFolders] = useState<StudioFolder[]>([]);
  const [activeTab, setActiveTab] = useState<ViewTab>('all');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('updated-desc');
  const [sortOpen, setSortOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [ownerName, setOwnerName] = useState(DEFAULT_GREETING_NAME);

  // Menu & dialog state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuAlign, setMenuAlign] = useState<'right' | 'left'>('right');
  const [moveSubmenuId, setMoveSubmenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [detailsProject, setDetailsProject] = useState<{ summary: LocalProjectSummary; byteSize: number } | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [folderRenameDraft, setFolderRenameDraft] = useState('');
  const [bulkMoveOpen, setBulkMoveOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const sortMenuRef = useRef<HTMLDivElement>(null);
  const activeMenuRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [allItems, allFolders] = await Promise.all([
        listLocalProjects('studio', { includeTrashed: true }),
        listFolders(),
      ]);
      setProjects(allItems);
      setFolders(allFolders);
    } catch {
      setProjects([]);
      setFolders([]);
    }
  }, []);

  useEffect(() => {
    void purgeExpiredTrash().finally(() => refreshData());
    const syncName = () => setOwnerName(normalizeGreetingName(getSavedDisplayName()));
    syncName();
    window.addEventListener(VISITOR_PROFILE_UPDATED_EVENT, syncName);
    return () => {
      window.removeEventListener(VISITOR_PROFILE_UPDATED_EVENT, syncName);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [refreshData]);

  useEffect(() => {
    if (!openMenuId && !sortOpen && !bulkMoveOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (sortOpen && !sortMenuRef.current?.contains(target)) setSortOpen(false);
      if (openMenuId && !activeMenuRef.current?.contains(target) && !(target as HTMLElement).closest?.('[data-project-menu-trigger]')) {
        setOpenMenuId(null);
        setMoveSubmenuId(null);
        setRenamingId(null);
      }
      if (bulkMoveOpen && !(target as HTMLElement).closest?.('[data-bulk-move]')) {
        setBulkMoveOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
        setMoveSubmenuId(null);
        setRenamingId(null);
        setSortOpen(false);
        setBulkMoveOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [bulkMoveOpen, openMenuId, sortOpen]);

  const folderCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of projects || []) {
      if (p.trashedAt != null || !p.folderId) continue;
      map.set(p.folderId, (map.get(p.folderId) || 0) + 1);
    }
    return map;
  }, [projects]);

  const activeFolder = activeFolderId ? folders.find((f) => f.id === activeFolderId) || null : null;

  const visibleProjects = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const list = (projects || []).filter((p) => {
      if (activeTab === 'trash') {
        if (p.trashedAt == null) return false;
      } else {
        if (p.trashedAt != null) return false;
      }
      if (activeTab === 'starred' && !p.starred) return false;
      if (activeFolderId !== null && (p.folderId ?? null) !== activeFolderId) return false;
      if (needle && !p.name.toLocaleLowerCase().includes(needle)) return false;
      return true;
    });
    const sorted = [...list].sort((a, b) => {
      switch (sortMode) {
        case 'updated-asc':
          return a.updatedAt - b.updatedAt;
        case 'name-asc':
          return a.name.localeCompare(b.name);
        case 'name-desc':
          return b.name.localeCompare(a.name);
        case 'updated-desc':
        default:
          return b.updatedAt - a.updatedAt;
      }
    });
    return activeTab === 'recent' ? sorted.slice(0, 18) : sorted;
  }, [activeFolderId, activeTab, projects, query, sortMode]);

  const trashCount = useMemo(
    () => (projects || []).filter((p) => p.trashedAt != null).length,
    [projects]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openMoreMenu = (id: string, buttonEl: HTMLButtonElement) => {
    if (openMenuId === id) {
      setOpenMenuId(null);
      setMoveSubmenuId(null);
      setRenamingId(null);
      return;
    }
    const rect = buttonEl.getBoundingClientRect();
    setMenuAlign(rect.right + 250 > window.innerWidth ? 'right' : 'left');
    setOpenMenuId(id);
    setMoveSubmenuId(null);
    setRenamingId(null);
  };

  const commitRename = async (project: LocalProjectSummary) => {
    const trimmed = renameDraft.trim();
    if (!trimmed || trimmed === project.name) {
      setRenamingId(null);
      return;
    }
    const payload = await readLocalProject(project.id);
    if (!payload) return;
    await saveLocalProject({ ...payload, name: trimmed, updatedAt: Date.now() });
    setRenamingId(null);
    await refreshData();
    showToast(`Renamed to “${trimmed}”`);
  };

  const handleDuplicate = async (project: LocalProjectSummary) => {
    const payload = await readLocalProject(project.id);
    if (!payload) return;
    const newId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `copy-${Date.now()}`;
    await saveLocalProject({
      ...payload,
      id: newId,
      name: `${project.name} (Copy)`,
      updatedAt: Date.now(),
      starred: false,
      trashedAt: null,
    });
    setOpenMenuId(null);
    await refreshData();
    showToast('Created a copy');
  };

  const handleSaveAsTemplate = async (project: LocalProjectSummary) => {
    const payload = await readLocalProject<UserTemplateSourceState>(project.id);
    if (!payload?.state || !Array.isArray(payload.state.pages)) {
      showToast('Open this design in the editor to save as a template');
      setOpenMenuId(null);
      return;
    }
    await saveAsUserTemplate(project.name, payload.state);
    setOpenMenuId(null);
    showToast(`Saved “${project.name}” to My templates`);
  };

  const handleDownload = async (project: LocalProjectSummary) => {
    const payload = await readLocalProject(project.id);
    const blob = payload?.result || payload?.source;
    setOpenMenuId(null);
    if (!blob || blob.size === 0) {
      router.push(`${prefix}/editor/?project=${encodeURIComponent(project.id)}`);
      return;
    }
    const ext = blob.type.includes('webp') ? 'webp' : blob.type.includes('jpeg') ? 'jpg' : 'png';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/[\\/:*?"<>|]+/g, '_')}.${ext}`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Download started');
  };

  const handleCopyLink = async (project: LocalProjectSummary) => {
    const link = `${window.location.origin}${prefix}/editor/?project=${encodeURIComponent(project.id)}`;
    setOpenMenuId(null);
    try {
      await navigator.clipboard.writeText(link);
      showToast('Link copied');
    } catch {
      showToast('Could not copy link');
    }
  };

  const handleShare = async (project: LocalProjectSummary) => {
    const link = `${window.location.origin}${prefix}/editor/?project=${encodeURIComponent(project.id)}`;
    setOpenMenuId(null);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: project.name, url: link });
        return;
      } catch {
        // User canceled or unsupported — fall back to clipboard.
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      showToast('Share link copied');
    } catch {
      showToast('Could not share link');
    }
  };

  const handleOpenDetails = async (project: LocalProjectSummary) => {
    setOpenMenuId(null);
    const payload = await readLocalProject(project.id);
    const byteSize = (payload?.source?.size || 0) + (payload?.result?.size || 0);
    setDetailsProject({ summary: project, byteSize });
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    await createFolder(trimmed);
    setNewFolderName('');
    setNewFolderOpen(false);
    await refreshData();
    showToast(`Created folder “${trimmed}”`);
  };

  const handleBulkStar = async (starred: boolean) => {
    await Promise.all([...selectedIds].map((id) => setProjectStarred(id, starred)));
    setSelectedIds(new Set());
    await refreshData();
    showToast(starred ? 'Starred selected designs' : 'Removed stars');
  };

  const handleBulkMove = async (folderId: string | null) => {
    await Promise.all([...selectedIds].map((id) => moveProjectToFolder(id, folderId)));
    setBulkMoveOpen(false);
    setSelectedIds(new Set());
    await refreshData();
    showToast(folderId ? 'Moved to folder' : 'Moved to Unfiled');
  };

  const handleBulkTrash = async () => {
    await Promise.all([...selectedIds].map((id) => trashProject(id)));
    setSelectedIds(new Set());
    await refreshData();
    showToast('Moved selected designs to Trash');
  };

  const handleBulkRestore = async () => {
    await Promise.all([...selectedIds].map((id) => restoreProject(id)));
    setSelectedIds(new Set());
    await refreshData();
    showToast('Restored selected designs');
  };

  const handleBulkPurge = async () => {
    await Promise.all([...selectedIds].map((id) => purgeProject(id)));
    setSelectedIds(new Set());
    await refreshData();
    showToast('Permanently deleted selected designs');
  };

  const NavLink = ({ item }: { item: CreateNavItem }) => {
    const active = item.id === 'projects';
    return (
      <Link
        href={routeHref(item.href)}
        aria-current={active ? 'page' : undefined}
        className={`flex min-h-[44px] select-none items-center gap-3 rounded-[12px] px-3 text-left text-[13px] transition-colors duration-150 active:scale-[0.97] ${FOCUS_RING} ${
          active ? 'bg-[#1c1c1c] font-medium text-white' : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
        }`}
      >
        <span className="flex-1">{item.label}</span>
        {active ? <Check size={14} className="text-[#0099ff]" /> : null}
      </Link>
    );
  };

  return (
    <div className="ai-studio min-h-screen bg-[#090909] text-white">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 select-none flex-col border-r border-[#262626] bg-[#141414] px-4 py-5 lg:flex xl:w-[264px]" aria-label="Pixelify dashboard">
          <Link
            href={routeHref('/')}
            className={`mb-6 flex min-h-[44px] items-center gap-2 rounded-[12px] px-2 text-[19px] font-semibold tracking-[-.03em] text-white ${FOCUS_RING}`}
            aria-label="Pixelify home"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-[13px] font-extrabold text-black">P</span>
            <span>Pixelify</span>
            <span className="ml-0.5 inline-flex h-[18px] items-center rounded-full border border-[#38bdf8]/35 bg-[#38bdf8]/10 px-1.5 text-[9px] font-semibold uppercase tracking-[0.09em] text-[#7dd3fc]">
              Beta
            </span>
          </Link>
          <nav className="space-y-1" aria-label="Dashboard">
            {CREATE_NAV_ITEMS.map((item) => <NavLink key={item.id} item={item} />)}
          </nav>
          <div className="mt-auto space-y-2.5 border-t border-[#262626] px-3 pt-4">
            <a
              href={`${routeHref('/contact')}?topic=studio-beta`}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-2 rounded-[8px] py-1 text-[11.5px] font-medium text-[#7dd3fc] transition hover:text-[#bae6fd] ${FOCUS_RING}`}
            >
              <MessageSquare size={13} className="shrink-0" />
              <span>Send feedback / Report issue</span>
            </a>
            <div className="flex items-center gap-2 text-[11px] text-[#71717a]">
              <CircleHelp size={13} className="shrink-0" /> Stored locally on this device
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-[56px] select-none items-center gap-3 border-b border-[#262626] bg-[#141414]/95 px-4 backdrop-blur lg:hidden">
            <Link href={routeHref('/')} className={`flex min-h-[44px] items-center gap-2 rounded-[10px] text-[16px] font-semibold tracking-[-.02em] text-white ${FOCUS_RING}`} aria-label="Pixelify home">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-white text-[11px] font-extrabold text-black">P</span>
              <span>Pixelify</span>
              <span className="inline-flex h-[17px] items-center rounded-full border border-[#38bdf8]/35 bg-[#38bdf8]/10 px-1.5 text-[8.5px] font-semibold uppercase tracking-[0.09em] text-[#7dd3fc]">
                Beta
              </span>
            </Link>
            <span className="flex-1" />
            <Link
              href={routeHref('/create')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-semibold text-black ${FOCUS_RING}`}
            >
              <Plus size={14} /> Create
            </Link>
          </header>

          <main className="mx-auto w-full max-w-[1320px] min-w-0 px-4 pb-20 pt-6 sm:px-6 lg:px-10 lg:pt-9">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-[28px] font-semibold tracking-[-.035em] text-white sm:text-[32px]">
                    {activeFolder ? (
                      <span className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveFolderId(null)}
                          className="text-[#999999] transition hover:text-white"
                        >
                          Projects
                        </button>
                        <ChevronRight size={20} className="text-[#52525b]" />
                        <span>{activeFolder.name}</span>
                      </span>
                    ) : (
                      'Your projects'
                    )}
                  </h1>
                </div>
                <p className="mt-1 text-[13px] text-[#999999]">
                  Designs, folders, and starred work saved privately in your browser.
                </p>
              </div>
              <div className="flex select-none items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNewFolderOpen(true)}
                  className={`inline-flex h-10 items-center gap-2 rounded-full border border-[#262626] bg-[#141414] px-4 text-[13px] font-medium text-white transition hover:border-[#3a3a3a] hover:bg-[#1c1c1c] active:scale-[0.97] ${FOCUS_RING}`}
                >
                  <FolderPlus size={15} className="text-[#999999]" /> New folder
                </button>
                <Link
                  href={routeHref('/create')}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-5 text-[13px] font-semibold text-black transition hover:bg-white/90 active:scale-[0.97] ${FOCUS_RING}`}
                >
                  <Plus size={15} /> Create a design
                </Link>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-[#262626] bg-[#141414] px-4 transition-colors focus-within:border-[#0099ff]">
                <Search size={16} className="shrink-0 text-[#999999]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your designs…"
                  className="studio-no-focus-ring min-w-0 flex-1 bg-transparent text-[13.5px] text-white outline-none placeholder:text-[#666666]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="studio-no-focus-ring grid h-7 w-7 shrink-0 place-items-center rounded-full text-[#999999] hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </label>

              <div ref={sortMenuRef} className="relative shrink-0 select-none">
                <button
                  type="button"
                  onClick={() => setSortOpen((v) => !v)}
                  className={`inline-flex h-11 items-center gap-2 rounded-full border border-[#262626] bg-[#141414] px-4 text-[12.5px] font-medium text-[#d4d4d8] transition hover:border-[#3a3a3a] hover:bg-[#1c1c1c] hover:text-white ${FOCUS_RING}`}
                >
                  <ArrowUpDown size={14} className="text-[#999999]" />
                  {SORT_LABELS[sortMode]}
                </button>
                {sortOpen && (
                  <div className="studio-popover absolute right-0 top-[calc(100%+6px)] z-40 w-[220px] rounded-[12px] border border-[#303036] bg-[#16161a] p-1.5">
                    {(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setSortMode(mode);
                          setSortOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-[12.5px] text-[#e4e4e7] transition hover:bg-[#23232a]"
                      >
                        <span>{SORT_LABELS[mode]}</span>
                        {sortMode === mode ? <Check size={14} className="text-[#0099ff]" /> : null}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex select-none flex-wrap items-center gap-1.5" role="tablist" aria-label="Project views">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'recent', label: 'Recent' },
                  { id: 'folders', label: `Folders${folders.length ? ` (${folders.length})` : ''}` },
                  { id: 'starred', label: 'Starred' },
                  { id: 'trash', label: `Trash${trashCount ? ` (${trashCount})` : ''}` },
                ] as { id: ViewTab; label: string }[]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id !== 'all' && tab.id !== 'folders') setActiveFolderId(null);
                      setSelectedIds(new Set());
                    }}
                    className={`h-9 rounded-full px-4 text-[12.5px] transition active:scale-[0.97] ${
                      active ? 'bg-white font-semibold text-black' : 'bg-[#1c1c1c] text-[#a1a1aa] hover:text-white'
                    } ${FOCUS_RING}`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {selectedIds.size > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[14px] border border-[#303036] bg-[#16161a] px-4 py-2.5 select-none">
                <span className="mr-2 text-[12.5px] font-medium text-white">{selectedIds.size} selected</span>
                {activeTab === 'trash' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleBulkRestore()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#23232a] px-3 text-[12px] text-white hover:bg-[#2e2e38]"
                    >
                      <RotateCcw size={13} /> Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBulkPurge()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#3b151e] px-3 text-[12px] text-[#fda4af] hover:bg-[#4c1a26]"
                    >
                      <Trash2 size={13} /> Delete permanently
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleBulkStar(true)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#23232a] px-3 text-[12px] text-white hover:bg-[#2e2e38]"
                    >
                      <Star size={13} /> Star
                    </button>
                    <div className="relative" data-bulk-move>
                      <button
                        type="button"
                        onClick={() => setBulkMoveOpen((v) => !v)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#23232a] px-3 text-[12px] text-white hover:bg-[#2e2e38]"
                      >
                        <FolderInput size={13} /> Move
                      </button>
                      {bulkMoveOpen && (
                        <div className="studio-popover absolute left-0 top-[calc(100%+6px)] z-40 w-[200px] rounded-[12px] border border-[#303036] bg-[#16161a] p-1.5">
                          <button
                            type="button"
                            onClick={() => void handleBulkMove(null)}
                            className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[12px] text-[#e4e4e7] hover:bg-[#23232a]"
                          >
                            <FolderOpen size={13} className="text-[#999999]" /> Unfiled
                          </button>
                          {folders.map((folder) => (
                            <button
                              key={folder.id}
                              type="button"
                              onClick={() => void handleBulkMove(folder.id)}
                              className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[12px] text-[#e4e4e7] hover:bg-[#23232a]"
                            >
                              <Folder size={13} className="text-[#0099ff]" />
                              <span className="truncate">{folder.name}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleBulkTrash()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2a191e] px-3 text-[12px] text-[#fda4af] hover:bg-[#3a1f27]"
                    >
                      <Trash2 size={13} /> Move to Trash
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="ml-auto text-[12px] text-[#999999] hover:text-white"
                >
                  Clear
                </button>
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'folders') && !activeFolder && folders.length > 0 && (
              <section className="mt-7 select-none" aria-label="Folders">
                <h2 className="mb-3 text-[16px] font-semibold tracking-[-.02em] text-white">Folders</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {folders.map((folder) => {
                    const count = folderCounts.get(folder.id) || 0;
                    return (
                      <div
                        key={folder.id}
                        className="group flex items-center gap-3 rounded-[14px] border border-[#262626] bg-[#141414] p-3.5 transition hover:border-[#3a3a3a] hover:bg-[#1a1a1f]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveFolderId(folder.id);
                            setActiveTab('all');
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#1f2937] text-[#38bdf8]">
                            <Folder size={18} />
                          </span>
                          <span className="min-w-0 flex-1">
                            {renamingFolderId === folder.id ? (
                              <input
                                autoFocus
                                value={folderRenameDraft}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => setFolderRenameDraft(e.target.value)}
                                onBlur={async () => {
                                  const next = folderRenameDraft.trim();
                                  if (next && next !== folder.name) {
                                    await renameFolder(folder.id, next);
                                    await refreshData();
                                  }
                                  setRenamingFolderId(null);
                                }}
                                onKeyDown={async (e) => {
                                  if (e.key === 'Enter') {
                                    const next = folderRenameDraft.trim();
                                    if (next && next !== folder.name) {
                                      await renameFolder(folder.id, next);
                                      await refreshData();
                                    }
                                    setRenamingFolderId(null);
                                  } else if (e.key === 'Escape') {
                                    setRenamingFolderId(null);
                                  }
                                }}
                                className="studio-no-focus-ring w-full rounded bg-[#090909] px-1.5 py-0.5 text-[13px] text-white outline-none"
                              />
                            ) : (
                              <span className="block truncate text-[13.5px] font-medium text-white">{folder.name}</span>
                            )}
                            <span className="block text-[11px] text-[#999999]">
                              {count} {count === 1 ? 'design' : 'designs'}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingFolderId(folder.id);
                            setFolderRenameDraft(folder.name);
                          }}
                          title="Rename folder"
                          aria-label={`Rename folder ${folder.name}`}
                          className="grid h-7 w-7 place-items-center rounded-md text-[#71717a] opacity-0 transition hover:bg-[#27272a] hover:text-white group-hover:opacity-100"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteFolder(folder.id);
                            if (activeFolderId === folder.id) setActiveFolderId(null);
                            await refreshData();
                            showToast(`Deleted folder “${folder.name}” (designs kept)`);
                          }}
                          title="Delete folder"
                          aria-label={`Delete folder ${folder.name}`}
                          className="grid h-7 w-7 place-items-center rounded-md text-[#71717a] opacity-0 transition hover:bg-[#2f171e] hover:text-[#fda4af] group-hover:opacity-100"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {activeTab === 'folders' && !activeFolder && folders.length === 0 ? (
              <div className="mt-10 rounded-[16px] border border-dashed border-[#262626] bg-[#141414] px-6 py-12 text-center">
                <Folder size={26} className="mx-auto text-[#71717a]" />
                <p className="mt-3 text-[14px] font-medium text-white">No folders yet</p>
                <p className="mt-1 text-[12px] text-[#999999]">Create folders to keep client work, campaigns, or personal drafts organized.</p>
                <button
                  type="button"
                  onClick={() => setNewFolderOpen(true)}
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-[12.5px] font-semibold text-black hover:bg-white/90"
                >
                  <FolderPlus size={14} /> New folder
                </button>
              </div>
            ) : (
              <section className="mt-8" aria-label="Designs">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-[16px] font-semibold tracking-[-.02em] text-white">
                    {activeTab === 'trash'
                      ? 'Trash'
                      : activeTab === 'starred'
                        ? 'Starred designs'
                        : activeTab === 'recent'
                          ? 'Recent designs'
                          : 'Designs'}
                  </h2>
                  <span className="text-[12px] text-[#999999]">
                    {projects === null ? '' : `${visibleProjects.length} ${visibleProjects.length === 1 ? 'design' : 'designs'}`}
                  </span>
                </div>

                {projects === null ? (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <div key={i} className="space-y-2">
                        <div className="aspect-[16/11] animate-pulse rounded-[12px] border border-[#262626] bg-[#141414]" />
                        <div className="h-3.5 w-3/4 animate-pulse rounded bg-[#1c1c1c]" />
                        <div className="h-3 w-1/2 animate-pulse rounded bg-[#161616]" />
                      </div>
                    ))}
                  </div>
                ) : visibleProjects.length === 0 ? (
                  <div className="rounded-[16px] border border-dashed border-[#262626] bg-[#141414] px-6 py-12 text-center">
                    <FolderOpen size={26} className="mx-auto text-[#71717a]" />
                    <p className="mt-3 text-[14px] font-medium text-white">
                      {query
                        ? 'No designs match your search'
                        : activeTab === 'trash'
                          ? 'Trash is empty'
                          : activeTab === 'starred'
                            ? 'No starred designs yet'
                            : 'No designs saved yet'}
                    </p>
                    <p className="mt-1 text-[12px] text-[#999999]">
                      {query
                        ? 'Try clearing your search filter.'
                        : activeTab === 'trash'
                          ? 'Items moved to Trash stay for 30 days before auto-deletion.'
                          : 'Designs you save inside Pixelify Studio appear here automatically.'}
                    </p>
                    {!query && activeTab !== 'trash' ? (
                      <Link
                        href={routeHref('/create')}
                        className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-5 text-[12.5px] font-semibold text-black hover:bg-white/90"
                      >
                        <Plus size={14} /> Create a design
                      </Link>
                    ) : null}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {visibleProjects.map((project) => {
                      const selected = selectedIds.has(project.id);
                      const menuOpen = openMenuId === project.id;
                      const matchedFmt =
                        project.width && project.height
                          ? findMatchingStudioFormat(project.width, project.height)
                          : null;

                      return (
                        <div key={project.id} className="group relative min-w-0 select-none">
                          <div className="relative">
                            <Link
                              href={`${prefix}/editor/?project=${encodeURIComponent(project.id)}`}
                              className={`block rounded-[12px] ${FOCUS_RING}`}
                              aria-label={`Open ${project.name}`}
                            >
                              <ProjectThumb project={project} />
                            </Link>

                            {/* Top-left selection checkbox */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelect(project.id);
                              }}
                              aria-label={selected ? `Deselect ${project.name}` : `Select ${project.name}`}
                              className={`absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-[8px] border transition ${
                                selected
                                  ? 'border-[#0099ff] bg-[#0099ff] text-white opacity-100'
                                  : 'border-[#3a3a42] bg-[#16161a]/90 text-transparent opacity-0 hover:border-white group-hover:opacity-100'
                              }`}
                            >
                              <Check size={14} strokeWidth={2.6} />
                            </button>

                            {/* Top-right Star + 3-dots actions */}
                            <div
                              className={`absolute right-2 top-2 flex items-center gap-1 transition-opacity ${
                                menuOpen || project.starred || selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              {activeTab !== 'trash' ? (
                                <button
                                  type="button"
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    await setProjectStarred(project.id, !project.starred);
                                    await refreshData();
                                  }}
                                  aria-label={project.starred ? `Unstar ${project.name}` : `Star ${project.name}`}
                                  title={project.starred ? 'Unstar' : 'Star'}
                                  className="grid h-7 w-7 place-items-center rounded-[8px] border border-[#303036] bg-[#16161a]/95 text-[#d4d4d8] transition hover:bg-[#24242c] hover:text-white"
                                >
                                  <Star
                                    size={14}
                                    className={project.starred ? 'fill-[#facc15] text-[#facc15]' : ''}
                                  />
                                </button>
                              ) : null}
                              <button
                                type="button"
                                data-project-menu-trigger
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openMoreMenu(project.id, e.currentTarget);
                                }}
                                aria-label={`More options for ${project.name}`}
                                aria-expanded={menuOpen}
                                className="grid h-7 w-7 place-items-center rounded-[8px] border border-[#303036] bg-[#16161a]/95 text-[#d4d4d8] transition hover:bg-[#24242c] hover:text-white"
                              >
                                <MoreHorizontal size={15} />
                              </button>
                            </div>

                            {/* Canva-style popout 3-dots menu */}
                            {menuOpen && (
                              <div
                                ref={activeMenuRef}
                                role="menu"
                                className={`studio-popover absolute top-[calc(100%-6px)] z-50 w-[264px] rounded-[14px] border border-[#303036] bg-[#16161a] py-2 text-[13px] text-[#e4e4e7] ${
                                  menuAlign === 'right' ? 'right-0' : 'left-0'
                                }`}
                              >
                                {/* Header with inline rename pencil */}
                                <div className="border-b border-[#27272f] px-3.5 pb-2.5 pt-1">
                                  {renamingId === project.id ? (
                                    <form
                                      onSubmit={(e) => {
                                        e.preventDefault();
                                        void commitRename(project);
                                      }}
                                      className="flex items-center gap-1.5"
                                    >
                                      <input
                                        autoFocus
                                        value={renameDraft}
                                        onChange={(e) => setRenameDraft(e.target.value)}
                                        className="studio-no-focus-ring h-8 min-w-0 flex-1 rounded-md border border-[#3a3a42] bg-[#0c0c10] px-2 text-[13px] font-medium text-white outline-none focus:border-[#0099ff]"
                                      />
                                      <button
                                        type="submit"
                                        aria-label="Save name"
                                        className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[#0099ff] text-white"
                                      >
                                        <Check size={14} />
                                      </button>
                                    </form>
                                  ) : (
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="truncate font-semibold text-white">{project.name}</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRenamingId(project.id);
                                          setRenameDraft(project.name);
                                        }}
                                        aria-label="Rename design"
                                        title="Rename"
                                        className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[#a1a1aa] hover:bg-[#23232a] hover:text-white"
                                      >
                                        <Pencil size={13} />
                                      </button>
                                    </div>
                                  )}
                                  <p className="mt-0.5 truncate text-[11px] text-[#8e8e98]">
                                    By {ownerName}
                                    {project.width && project.height ? ` · ${project.width}×${project.height}` : ''}
                                    {project.pageCount ? ` · ${project.pageCount} ${project.pageCount === 1 ? 'page' : 'pages'}` : ''}
                                  </p>
                                </div>

                                {activeTab === 'trash' ? (
                                  <div className="px-1.5 pt-1.5">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await restoreProject(project.id);
                                        setOpenMenuId(null);
                                        await refreshData();
                                        showToast('Design restored');
                                      }}
                                      className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#23232a]"
                                    >
                                      <RotateCcw size={15} className="text-[#a1a1aa]" /> Restore
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await purgeProject(project.id);
                                        setOpenMenuId(null);
                                        await refreshData();
                                        showToast('Deleted permanently');
                                      }}
                                      className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[#fda4af] hover:bg-[#2f171e]"
                                    >
                                      <Trash2 size={15} /> Delete permanently
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <div className="px-1.5 pt-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          window.open(`${prefix}/editor/?project=${encodeURIComponent(project.id)}`, '_blank', 'noopener,noreferrer');
                                          setOpenMenuId(null);
                                        }}
                                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#23232a]"
                                      >
                                        <ExternalLink size={15} className="text-[#a1a1aa]" /> Open in a new tab
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleOpenDetails(project)}
                                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#23232a]"
                                      >
                                        <Info size={15} className="text-[#a1a1aa]" /> Details
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleSaveAsTemplate(project)}
                                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#23232a]"
                                      >
                                        <LayoutTemplate size={15} className="text-[#a1a1aa]" /> Save as template
                                      </button>
                                    </div>

                                    <div className="my-1.5 border-t border-[#27272f]" />

                                    <div className="px-1.5">
                                      <button
                                        type="button"
                                        onClick={() => void handleDuplicate(project)}
                                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#23232a]"
                                      >
                                        <Copy size={15} className="text-[#a1a1aa]" /> Make a copy
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleDownload(project)}
                                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#23232a]"
                                      >
                                        <Download size={15} className="text-[#a1a1aa]" /> Download
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setMoveSubmenuId(moveSubmenuId === project.id ? null : project.id)}
                                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#23232a]"
                                      >
                                        <FolderInput size={15} className="text-[#a1a1aa]" />
                                        <span className="flex-1">Move to folder</span>
                                        <ChevronRight size={14} className={`text-[#71717a] transition-transform ${moveSubmenuId === project.id ? 'rotate-90' : ''}`} />
                                      </button>
                                      {moveSubmenuId === project.id && (
                                        <div className="my-1 ml-6 space-y-0.5 rounded-[8px] border border-[#27272f] bg-[#111115] p-1">
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              await moveProjectToFolder(project.id, null);
                                              setOpenMenuId(null);
                                              setMoveSubmenuId(null);
                                              await refreshData();
                                              showToast('Moved to Unfiled');
                                            }}
                                            className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-left text-[12px] text-[#d4d4d8] hover:bg-[#23232a]"
                                          >
                                            <span>Unfiled</span>
                                            {!project.folderId ? <Check size={12} className="text-[#0099ff]" /> : null}
                                          </button>
                                          {folders.map((folder) => (
                                            <button
                                              key={folder.id}
                                              type="button"
                                              onClick={async () => {
                                                await moveProjectToFolder(project.id, folder.id);
                                                setOpenMenuId(null);
                                                setMoveSubmenuId(null);
                                                await refreshData();
                                                showToast(`Moved to “${folder.name}”`);
                                              }}
                                              className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-left text-[12px] text-[#d4d4d8] hover:bg-[#23232a]"
                                            >
                                              <span className="truncate">{folder.name}</span>
                                              {project.folderId === folder.id ? <Check size={12} className="text-[#0099ff]" /> : null}
                                            </button>
                                          ))}
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenMenuId(null);
                                              setMoveSubmenuId(null);
                                              setNewFolderOpen(true);
                                            }}
                                            className="flex w-full items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-left text-[12px] text-[#0099ff] hover:bg-[#23232a]"
                                          >
                                            <Plus size={12} /> New folder
                                          </button>
                                        </div>
                                      )}
                                    </div>

                                    <div className="my-1.5 border-t border-[#27272f]" />

                                    <div className="px-1.5">
                                      <button
                                        type="button"
                                        onClick={() => void handleShare(project)}
                                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#23232a]"
                                      >
                                        <Share2 size={15} className="text-[#a1a1aa]" /> Share
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleCopyLink(project)}
                                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#23232a]"
                                      >
                                        <Link2 size={15} className="text-[#a1a1aa]" /> Copy link
                                      </button>
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await setProjectStarred(project.id, !project.starred);
                                          setOpenMenuId(null);
                                          await refreshData();
                                          showToast(project.starred ? 'Removed from Starred' : 'Added to Starred');
                                        }}
                                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#23232a]"
                                      >
                                        <Star size={15} className={project.starred ? 'fill-[#facc15] text-[#facc15]' : 'text-[#a1a1aa]'} />
                                        {project.starred ? 'Remove star' : 'Star design'}
                                      </button>
                                    </div>

                                    <div className="my-1.5 border-t border-[#27272f]" />

                                    <div className="px-1.5">
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await trashProject(project.id);
                                          setOpenMenuId(null);
                                          await refreshData();
                                          showToast('Moved to Trash');
                                        }}
                                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[#fda4af] hover:bg-[#2f171e]"
                                      >
                                        <Trash2 size={15} /> Move to Trash
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </div>

                          <Link
                            href={`${prefix}/editor/?project=${encodeURIComponent(project.id)}`}
                            className="mt-2 block truncate text-[13px] font-medium text-white hover:text-[#38bdf8]"
                          >
                            {project.name}
                          </Link>
                          <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-[#999999]">
                            {matchedFmt ? (
                              <BrandPlatformIcon platform={matchedFmt.platform} size={13} />
                            ) : (
                              <BrandPlatformIcon platform="photo" size={13} />
                            )}
                            <span className="truncate">{formatRelativeTime(project.updatedAt)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </main>
        </div>
      </div>

      {/* New folder modal */}
      {newFolderOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setNewFolderOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void handleCreateFolder(e)}
            className="studio-popover w-full max-w-[380px] rounded-[18px] border border-[#303036] bg-[#16161a] p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-white">Create folder</h2>
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                aria-label="Close"
                className="grid h-8 w-8 place-items-center rounded-full text-[#999999] hover:bg-[#23232a] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <label className="block text-[11.5px] font-medium text-[#a1a1aa]">
              Folder name
              <input
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="e.g. Client campaigns"
                className="studio-no-focus-ring mt-1.5 h-10 w-full rounded-[10px] border border-[#2c2c34] bg-[#0c0c10] px-3 text-[13.5px] text-white outline-none focus:border-[#0099ff]"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="h-9 rounded-full border border-[#303036] px-4 text-[12.5px] text-[#d4d4d8] hover:bg-[#23232a]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newFolderName.trim()}
                className="h-9 rounded-full bg-white px-5 text-[12.5px] font-semibold text-black hover:bg-white/90 disabled:opacity-40"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Details modal */}
      {detailsProject && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailsProject(null);
          }}
        >
          <div className="studio-popover w-full max-w-[400px] rounded-[18px] border border-[#303036] bg-[#16161a] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="truncate text-[16px] font-semibold text-white">{detailsProject.summary.name}</h2>
              <button
                type="button"
                onClick={() => setDetailsProject(null)}
                aria-label="Close details"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#999999] hover:bg-[#23232a] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-4">
                <dt className="text-[#8e8e98]">Owner</dt>
                <dd className="text-white">{ownerName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#8e8e98]">Dimensions</dt>
                <dd className="text-white">
                  {detailsProject.summary.width && detailsProject.summary.height
                    ? `${detailsProject.summary.width} × ${detailsProject.summary.height} px`
                    : 'Auto / Custom'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#8e8e98]">Pages / Layers</dt>
                <dd className="text-white">
                  {detailsProject.summary.pageCount || 1} page(s) · {detailsProject.summary.layerCount || 0} layers
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#8e8e98]">Folder</dt>
                <dd className="text-white">
                  {detailsProject.summary.folderId
                    ? folders.find((f) => f.id === detailsProject.summary.folderId)?.name || 'Unfiled'
                    : 'Unfiled'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#8e8e98]">Last edited</dt>
                <dd className="text-white">{new Date(detailsProject.summary.updatedAt).toLocaleString()}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#8e8e98]">Stored size</dt>
                <dd className="text-white">
                  {detailsProject.byteSize >= 1024 * 1024
                    ? `${(detailsProject.byteSize / (1024 * 1024)).toFixed(2)} MB`
                    : `${Math.max(1, Math.round(detailsProject.byteSize / 1024))} KB`}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailsProject(null)}
                className="h-9 rounded-full bg-white px-5 text-[12.5px] font-semibold text-black hover:bg-white/90"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="studio-popover-up fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full border border-[#303036] bg-[#16161a] px-4 py-2 text-[12.5px] font-medium text-white"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
