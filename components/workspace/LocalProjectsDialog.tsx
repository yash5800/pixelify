'use client';

import { useEffect, useRef, useState } from 'react';
import { FolderOpen, Save, Trash2, X } from 'lucide-react';
import {
  deleteLocalProject,
  listLocalProjects,
  type LocalProjectSummary,
} from '@/lib/localProjects';

interface Props {
  open: boolean;
  canSave: boolean;
  busy?: boolean;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
  onOpen: (id: string) => Promise<void>;
}

export default function LocalProjectsDialog({ open, canSave, busy = false, onClose, onSave, onOpen }: Props) {
  const [projects, setProjects] = useState<LocalProjectSummary[]>([]);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState('');
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(false);
  onCloseRef.current = onClose;
  busyRef.current = saving || Boolean(opening);

  async function refresh() {
    setProjects(await listLocalProjects('cutout'));
  }

  useEffect(() => {
    if (!open) return;
    setError('');
    void listLocalProjects('cutout').then(setProjects);
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busyRef.current) onCloseRef.current(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [open]);

  if (!open) return null;

  async function save() {
    const title = name.trim();
    if (!title || !canSave || busy || saving) return;
    setSaving(true);
    setError('');
    try {
      await onSave(title);
      setName('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this project on this device.');
    } finally {
      setSaving(false);
    }
  }

  async function openProject(id: string) {
    setOpening(id);
    setError('');
    try {
      await onOpen(id);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not open this project.');
    } finally {
      setOpening(null);
    }
  }

  async function removeProject(id: string) {
    await deleteLocalProject(id);
    await refresh();
  }

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving && !opening) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="local-projects-title" className="flex max-h-[min(84vh,760px)] w-full max-w-[560px] flex-col overflow-hidden rounded-[22px] border border-white/10 bg-[#111114] shadow-[0_24px_80px_rgba(0,0,0,.65)]">
        <header className="flex items-center justify-between border-b border-white/[.08] px-5 py-4">
          <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white/[.06] text-[#8ecbff]"><FolderOpen size={17} /></span><div><h2 id="local-projects-title" className="text-sm font-semibold">Local projects</h2><p className="mt-0.5 text-[11px] text-white/40">Saved in this browser on this device</p></div></div>
          <button type="button" onClick={onClose} aria-label="Close projects" className="grid h-8 w-8 place-items-center rounded-full text-white/50 hover:bg-white/[.08] hover:text-white"><X size={16} /></button>
        </header>

        <div className="border-b border-white/[.08] p-5">
          <label htmlFor="local-project-name" className="mb-2 block text-[11px] font-medium text-white/60">Save the current design</label>
          <div className="flex gap-2">
            <input id="local-project-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Give your project a name" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-white/25 focus:border-[#0099ff]/60" />
            <button type="button" disabled={!name.trim() || !canSave || busy || saving} onClick={() => void save()} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-black hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-35"><Save size={14} />{saving ? 'Saving…' : 'Save'}</button>
          </div>
          {!canSave && <p className="mt-2 text-[11px] text-white/35">Open an image in Cutout Studio to save an editable project.</p>}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[.14em] text-white/35">Saved on this device</div>
          {projects.length === 0 ? <p className="px-2 py-6 text-center text-xs text-white/35">No local projects yet.</p> : <ul className="space-y-1.5">{projects.map((project) => (
            <li key={project.id} className="group flex items-center gap-3 rounded-xl border border-transparent p-2.5 hover:border-white/[.08] hover:bg-white/[.035]">
              <button type="button" disabled={Boolean(opening) || busy} onClick={() => void openProject(project.id)} className="min-w-0 flex-1 text-left disabled:opacity-50">
                <span className="block truncate text-sm font-medium text-white">{project.name}</span>
                <span className="mt-1 block truncate text-[11px] text-white/40">{project.sourceName} · {project.hasResult ? 'Cutout saved' : 'Source image'} · {new Date(project.updatedAt).toLocaleDateString()}</span>
              </button>
              <button type="button" disabled={Boolean(opening) || busy} onClick={() => void openProject(project.id)} className="rounded-lg bg-white/[.07] px-3 py-2 text-[11px] font-medium text-white/75 hover:bg-white/[.12] disabled:opacity-40">{opening === project.id ? 'Opening…' : 'Open'}</button>
              <button type="button" disabled={Boolean(opening) || busy} onClick={() => void removeProject(project.id)} aria-label={`Delete ${project.name}`} title="Delete project" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/30 opacity-100 hover:bg-[#ff5577]/10 hover:text-[#ff5577] sm:opacity-0 sm:group-hover:opacity-100"><Trash2 size={14} /></button>
            </li>
          ))}</ul>}
          {error && <p role="alert" className="mx-2 mt-3 rounded-lg border border-[#ff5577]/20 bg-[#ff5577]/[.06] px-3 py-2 text-xs text-[#ff9aae]">{error}</p>}
        </div>
        <footer className="border-t border-white/[.08] px-5 py-3 text-[10px] text-white/35">Project images and editable layers remain in this browser. Clearing site data removes them.</footer>
      </section>
    </div>
  );
}
