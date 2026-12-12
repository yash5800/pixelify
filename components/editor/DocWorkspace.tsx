'use client';

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TextStyleKit } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { TableKit } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  ChevronDown,
  Eye,
  EyeOff,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Minus,
  Plus,
  Quote,
  Strikethrough,
  Table2,
  Type,
  Underline,
  X,
} from 'lucide-react';
import type { FontPreset } from '@/components/bgremove/DesignAssets';
import { FontSizeControl, ModernFontPicker } from '@/components/bgremove/ModernDesignControls';
import { countDocWordsAndChars, extractDocOutline } from '@/lib/docExporter';
import type { EditorMode, StudioDocContent } from '@/lib/studioTypes';

export interface DocWorkspaceHandle {
  insertImage: (src: string, alt?: string) => void;
  insertTextBlock: (text: string, level?: 1 | 2 | 3) => void;
  insertTable: (rows?: number, cols?: number) => void;
}

interface DocWorkspaceProps {
  docContent: StudioDocContent;
  templateKey: string;
  zoom: number;
  mode: EditorMode;
  fonts: FontPreset[];
  outlineOpen: boolean;
  onCloseOutline: () => void;
  onChange: (next: StudioDocContent) => void;
  onRequestImageUpload: () => void;
  onUploadFontClick: () => void;
  onDeleteCustomFont: (fontId: string) => void;
}

interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  Icon: typeof Type;
  action: () => void;
}

const DocWorkspace = forwardRef<DocWorkspaceHandle, DocWorkspaceProps>(function DocWorkspace(
  {
    docContent,
    templateKey,
    zoom,
    mode,
    fonts,
    outlineOpen,
    onCloseOutline,
    onChange,
    onRequestImageUpload,
    onUploadFontClick,
    onDeleteCustomFont,
  },
  ref
) {
  const [headingMenuOpen, setHeadingMenuOpen] = useState(false);
  const [colorMenuOpen, setColorMenuOpen] = useState<'text' | 'highlight' | null>(null);
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashPos, setSlashPos] = useState<{ top: number; left: number }>({ top: 140, left: 48 });
  const [activeBlockTop, setActiveBlockTop] = useState<number>(88);
  const [, setSelectionTick] = useState(0);

  const sheetRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const latestDocRef = useRef(docContent);
  latestDocRef.current = docContent;

  const editor = useEditor({
    immediatelyRender: false,
    editable: mode === 'editing',
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      TextStyleKit,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({
        placeholder: 'Start typing or hit / for commands',
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({
        table: { resizable: false },
      }),
      Image.configure({ inline: false, allowBase64: true }),
    ],
    content: docContent.bodyJson || docContent.bodyHtml || '',
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      const json = ed.getJSON() as Record<string, unknown>;
      onChange({
        ...latestDocRef.current,
        bodyHtml: html,
        bodyJson: json,
      });

      // Detect `/` at start of empty paragraph or after space to open slash menu
      const { from } = ed.state.selection;
      const $pos = ed.state.doc.resolve(from);
      const textBefore = $pos.parent.textContent.slice(0, $pos.parentOffset);
      if (textBefore === '/' || /\s\/$/.test(textBefore)) {
        try {
          const coords = ed.view.coordsAtPos(from);
          const sheetRect = sheetRef.current?.getBoundingClientRect();
          if (sheetRect) {
            setSlashPos({
              top: Math.max(80, coords.bottom - sheetRect.top + 8),
              left: Math.max(36, Math.min(sheetRect.width - 260, coords.left - sheetRect.left)),
            });
          }
        } catch {
          // ignore coordinate lookup error
        }
        setSlashIndex(0);
        setSlashOpen(true);
      } else if (slashOpen) {
        setSlashOpen(false);
      }
    },
    onSelectionUpdate: ({ editor: ed }) => {
      setSelectionTick((t) => t + 1);
      try {
        const { from } = ed.state.selection;
        const coords = ed.view.coordsAtPos(from);
        const sheetRect = sheetRef.current?.getBoundingClientRect();
        if (sheetRect) {
          setActiveBlockTop(Math.max(56, coords.top - sheetRect.top));
        }
      } catch {
        // ignore
      }
    },
  });

  // Keep editable synced with Editing / Viewing / Commenting mode
  useEffect(() => {
    if (editor) editor.setEditable(mode === 'editing');
  }, [editor, mode]);

  // Reload editor when template or opened project changes
  useEffect(() => {
    if (!editor) return;
    const next = docContent.bodyJson || docContent.bodyHtml || '';
    const currentHtml = editor.getHTML();
    if (!docContent.bodyJson && docContent.bodyHtml === currentHtml) return;
    editor.commands.setContent(next, { emitUpdate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateKey]);

  // Close popovers on outside click
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!toolbarRef.current?.contains(e.target as Node)) {
        setHeadingMenuOpen(false);
        setColorMenuOpen(null);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      insertImage: (src: string, alt?: string) => {
        if (!editor) return;
        editor.chain().focus().setImage({ src, alt: alt || 'Inserted image' }).run();
      },
      insertTextBlock: (text: string, level?: 1 | 2 | 3) => {
        if (!editor) return;
        if (level) {
          editor.chain().focus().insertContent(`<h${level}>${text}</h${level}>`).run();
        } else {
          editor.chain().focus().insertContent(`<p>${text}</p>`).run();
        }
      },
      insertTable: (rows = 3, cols = 3) => {
        if (!editor) return;
        editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
      },
    }),
    [editor]
  );

  const removeTrailingSlash = () => {
    if (!editor) return;
    const { from } = editor.state.selection;
    const $pos = editor.state.doc.resolve(from);
    const before = $pos.parent.textContent.slice(0, $pos.parentOffset);
    if (before.endsWith('/')) {
      editor.chain().focus().deleteRange({ from: from - 1, to: from }).run();
    }
  };

  const slashCommands: SlashCommandItem[] = useMemo(
    () => [
      {
        id: 'h1',
        label: 'Heading 1',
        description: 'Large document title',
        Icon: Heading1,
        action: () => {
          removeTrailingSlash();
          editor?.chain().focus().setHeading({ level: 1 }).run();
        },
      },
      {
        id: 'h2',
        label: 'Heading 2',
        description: 'Section heading',
        Icon: Heading2,
        action: () => {
          removeTrailingSlash();
          editor?.chain().focus().setHeading({ level: 2 }).run();
        },
      },
      {
        id: 'h3',
        label: 'Heading 3',
        description: 'Sub-section heading',
        Icon: Heading3,
        action: () => {
          removeTrailingSlash();
          editor?.chain().focus().setHeading({ level: 3 }).run();
        },
      },
      {
        id: 'paragraph',
        label: 'Body text',
        description: 'Plain paragraph block',
        Icon: Type,
        action: () => {
          removeTrailingSlash();
          editor?.chain().focus().setParagraph().run();
        },
      },
      {
        id: 'bullet',
        label: 'Bullet list',
        description: 'Unordered list items',
        Icon: List,
        action: () => {
          removeTrailingSlash();
          editor?.chain().focus().toggleBulletList().run();
        },
      },
      {
        id: 'ordered',
        label: 'Numbered list',
        description: 'Ordered step list',
        Icon: ListOrdered,
        action: () => {
          removeTrailingSlash();
          editor?.chain().focus().toggleOrderedList().run();
        },
      },
      {
        id: 'checklist',
        label: 'Checklist',
        description: 'Interactive to-do list',
        Icon: CheckSquare,
        action: () => {
          removeTrailingSlash();
          editor?.chain().focus().toggleTaskList().run();
        },
      },
      {
        id: 'callout',
        label: 'Callout / Quote',
        description: 'Highlighted quote block',
        Icon: Quote,
        action: () => {
          removeTrailingSlash();
          editor?.chain().focus().toggleBlockquote().run();
        },
      },
      {
        id: 'table',
        label: 'Table (3 × 3)',
        description: 'Structured table with header row',
        Icon: Table2,
        action: () => {
          removeTrailingSlash();
          editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
        },
      },
      {
        id: 'divider',
        label: 'Divider line',
        description: 'Horizontal section rule',
        Icon: Minus,
        action: () => {
          removeTrailingSlash();
          editor?.chain().focus().setHorizontalRule().run();
        },
      },
      {
        id: 'image',
        label: 'Insert Image',
        description: 'Upload or embed a photo',
        Icon: ImageIcon,
        action: () => {
          removeTrailingSlash();
          onRequestImageUpload();
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editor]
  );

  // Keyboard navigation when slash menu is open
  useEffect(() => {
    if (!slashOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % slashCommands.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + slashCommands.length) % slashCommands.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = slashCommands[slashIndex];
        setSlashOpen(false);
        item?.action();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setSlashOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [slashIndex, slashCommands, slashOpen]);

  const outlineHeadings = useMemo(() => extractDocOutline(docContent), [docContent]);
  const stats = useMemo(() => countDocWordsAndChars(docContent), [docContent]);

  const activeHeadingLabel = editor?.isActive('heading', { level: 1 })
    ? 'H1'
    : editor?.isActive('heading', { level: 2 })
      ? 'H2'
      : editor?.isActive('heading', { level: 3 })
        ? 'H3'
        : 'Body';

  const currentFontFamily =
    (editor?.getAttributes('textStyle')?.fontFamily as string | undefined) || 'Inter';
  const currentFontSizeRaw = editor?.getAttributes('textStyle')?.fontSize as string | undefined;
  const currentFontSize = currentFontSizeRaw
    ? Math.round(parseFloat(currentFontSizeRaw))
    : editor?.isActive('heading', { level: 1 })
      ? 36
      : editor?.isActive('heading', { level: 2 })
        ? 24
        : editor?.isActive('heading', { level: 3 })
          ? 18
          : 15;
  const currentColor =
    (editor?.getAttributes('textStyle')?.color as string | undefined) || '#0f172a';

  const scrollToHeadingIndex = (idx: number) => {
    const headings = sheetRef.current?.querySelectorAll('.ProseMirror h1, .ProseMirror h2, .ProseMirror h3');
    const el = headings?.[idx] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const btnCls = (active = false) =>
    `inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-[8px] px-1.5 text-[11px] transition-[transform,background-color,color] duration-150 active:scale-[0.97] ${
      active ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white'
    }`;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#090909]">
      {/* TOP FLOATING DOC FORMATTING TOOLBAR */}
      {mode === 'editing' && editor && (
        <div
          ref={toolbarRef}
          className="pointer-events-none absolute left-1/2 top-1.5 z-40 flex w-full max-w-[calc(100%-16px)] -translate-x-1/2 justify-center px-2"
        >
          <div className="pointer-events-auto relative flex max-w-full flex-nowrap items-center gap-0.5 rounded-[12px] border border-[#262626] bg-[#141414]/95 px-1.5 py-0.5 text-[11px] text-white shadow-[0_12px_34px_rgba(0,0,0,0.72)] backdrop-blur-xl">
            {/* Heading / Body Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setHeadingMenuOpen((v) => !v)}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[8px] border border-[#262626] bg-[#1c1c1c] px-2 text-[11px] font-semibold text-white hover:border-[#3a3a3a] active:scale-[0.97]"
              >
                <span>{activeHeadingLabel}</span>
                <ChevronDown size={11} className="text-[#999999]" />
              </button>
              {headingMenuOpen && (
                <div className="studio-popover origin-top-left absolute left-0 top-[calc(100%+8px)] z-50 w-44 space-y-0.5 rounded-[13px] border border-[#262626] bg-[#141414] p-1.5 shadow-2xl">
                  {[
                    { label: 'Title (H1)', level: 1 as const, cls: 'text-[16px] font-bold' },
                    { label: 'Heading 2', level: 2 as const, cls: 'text-[14px] font-semibold' },
                    { label: 'Heading 3', level: 3 as const, cls: 'text-[12.5px] font-semibold' },
                    { label: 'Body paragraph', level: null, cls: 'text-[12px] font-normal' },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        if (opt.level) editor.chain().focus().setHeading({ level: opt.level }).run();
                        else editor.chain().focus().setParagraph().run();
                        setHeadingMenuOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c] ${opt.cls}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="w-[122px] shrink-0">
              <ModernFontPicker
                compact
                selectedFontId={currentFontFamily}
                fonts={fonts}
                onSelectFont={(fontId) => editor.chain().focus().setFontFamily(fontId).run()}
                onUploadClick={onUploadFontClick}
                onDeleteFont={onDeleteCustomFont}
              />
            </div>

            <FontSizeControl
              compact
              value={currentFontSize}
              onChange={(sz) => editor.chain().focus().setFontSize(`${sz}px`).run()}
            />

            {/* Text Color & Highlight */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setColorMenuOpen((c) => (c === 'text' ? null : 'text'))}
                title="Text color"
                className={btnCls(colorMenuOpen === 'text')}
              >
                <span className="border-b-2 px-0.5 text-[12px] font-bold" style={{ borderColor: currentColor }}>
                  A
                </span>
              </button>
              {colorMenuOpen === 'text' && (
                <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 flex w-48 -translate-x-1/2 flex-wrap gap-1.5 rounded-[13px] border border-[#262626] bg-[#141414] p-2.5 shadow-2xl">
                  {['#0f172a', '#334155', '#64748b', '#0099ff', '#22c55e', '#f59e0b', '#ef4444', '#a855f7'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        editor.chain().focus().setColor(hex).run();
                        setColorMenuOpen(null);
                      }}
                      className="h-6 w-6 cursor-pointer rounded-md border border-white/15 active:scale-95"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setColorMenuOpen((c) => (c === 'highlight' ? null : 'highlight'))}
                title="Highlight color"
                className={btnCls(editor.isActive('highlight'))}
              >
                <Highlighter size={13} />
              </button>
              {colorMenuOpen === 'highlight' && (
                <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 flex w-48 -translate-x-1/2 flex-wrap gap-1.5 rounded-[13px] border border-[#262626] bg-[#141414] p-2.5 shadow-2xl">
                  {['#fef08a', '#bbf7d0', '#bae6fd', '#fbcfe8', '#fed7aa', '#e9d5ff'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        editor.chain().focus().toggleHighlight({ color: hex }).run();
                        setColorMenuOpen(null);
                      }}
                      className="h-6 w-6 cursor-pointer rounded-md border border-black/15 active:scale-95"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      editor.chain().focus().unsetHighlight().run();
                      setColorMenuOpen(null);
                    }}
                    className="mt-1 w-full rounded-md bg-[#1c1c1c] py-1 text-[10px] text-[#cccccc] hover:text-white"
                  >
                    Clear highlight
                  </button>
                </div>
              )}
            </div>

            <span className="mx-0.5 h-4 w-px shrink-0 bg-[#262626]" />

            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBold().run()}
              className={btnCls(editor.isActive('bold'))}
              title="Bold"
            >
              <Bold size={13} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleItalic().run()}
              className={btnCls(editor.isActive('italic'))}
              title="Italic"
            >
              <Italic size={13} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              className={btnCls(editor.isActive('underline'))}
              title="Underline"
            >
              <Underline size={13} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleStrike().run()}
              className={btnCls(editor.isActive('strike'))}
              title="Strikethrough"
            >
              <Strikethrough size={13} />
            </button>

            <span className="mx-0.5 hidden h-4 w-px shrink-0 bg-[#262626] sm:block" />

            {/* Alignment cycle */}
            <button
              type="button"
              onClick={() => {
                const order = ['left', 'center', 'right', 'justify'] as const;
                const cur = order.find((a) => editor.isActive({ textAlign: a })) || 'left';
                const next = order[(order.indexOf(cur) + 1) % order.length];
                editor.chain().focus().setTextAlign(next).run();
              }}
              className={btnCls(false)}
              title="Text alignment"
            >
              {editor.isActive({ textAlign: 'center' }) ? (
                <AlignCenter size={13} />
              ) : editor.isActive({ textAlign: 'right' }) ? (
                <AlignRight size={13} />
              ) : editor.isActive({ textAlign: 'justify' }) ? (
                <AlignJustify size={13} />
              ) : (
                <AlignLeft size={13} />
              )}
            </button>

            {/* Lists */}
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              className={btnCls(editor.isActive('bulletList'))}
              title="Bullet list"
            >
              <List size={13} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              className={btnCls(editor.isActive('orderedList'))}
              title="Numbered list"
            >
              <ListOrdered size={13} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleTaskList().run()}
              className={`hidden sm:inline-flex ${btnCls(editor.isActive('taskList'))}`}
              title="Checklist"
            >
              <CheckSquare size={13} />
            </button>

            <button
              type="button"
              onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
              className={`hidden md:inline-flex ${btnCls(editor.isActive('table'))}`}
              title="Insert 3×3 Table"
            >
              <Table2 size={13} />
            </button>

            <span className="mx-0.5 hidden h-4 w-px shrink-0 bg-[#262626] lg:block" />

            <button
              type="button"
              onClick={() => onChange({ ...docContent, showHeader: !docContent.showHeader })}
              className={`hidden lg:inline-flex ${btnCls(docContent.showHeader)}`}
              title="Toggle document header"
            >
              {docContent.showHeader ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>Header</span>
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...docContent, showFooter: !docContent.showFooter })}
              className={`hidden lg:inline-flex ${btnCls(docContent.showFooter)}`}
              title="Toggle document footer"
            >
              {docContent.showFooter ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>Footer</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...docContent,
                  pageSize: docContent.pageSize === 'a4' ? 'letter' : 'a4',
                })
              }
              className={`hidden xl:inline-flex ${btnCls(false)} border border-[#262626] bg-[#090909] px-2 font-mono uppercase`}
              title="Toggle A4 / US Letter export page size"
            >
              {docContent.pageSize}
            </button>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LIVE DOCUMENT OUTLINE PANEL */}
        {outlineOpen && (
          <aside className="studio-hover-scroll w-56 shrink-0 overflow-y-auto border-r border-[#262626] bg-[#141414] p-3.5 text-white">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[12px] font-semibold">Document Outline</h3>
              <button
                type="button"
                onClick={onCloseOutline}
                className="grid h-6 w-6 place-items-center rounded-full text-[#888888] hover:bg-[#1c1c1c] hover:text-white"
              >
                <X size={13} />
              </button>
            </div>
            {outlineHeadings.length === 0 ? (
              <p className="text-[11px] leading-relaxed text-[#777777]">
                Add Headings (H1, H2, H3) to navigate your document structure here.
              </p>
            ) : (
              <nav className="space-y-1">
                {outlineHeadings.map((h) => (
                  <button
                    key={`${h.index}-${h.text}`}
                    type="button"
                    onClick={() => scrollToHeadingIndex(h.index)}
                    style={{ paddingLeft: `${(h.level - 1) * 10 + 8}px` }}
                    className="block w-full cursor-pointer truncate rounded-[8px] py-1.5 pr-2 text-left text-[11.5px] text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white"
                  >
                    {h.text}
                  </button>
                ))}
              </nav>
            )}
            <div className="mt-4 border-t border-[#262626] pt-3 text-[10.5px] text-[#888888]">
              {stats.words} words · {stats.chars} characters
            </div>
          </aside>
        )}

        {/* SCROLLABLE FIXED-WIDTH PAPER SHEET (Never shrinks width as document grows vertically!) */}
        <div className="studio-hover-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-12 pt-[52px] sm:px-8">
          <div
            ref={sheetRef}
            style={{
              width: `${Math.round(816 * zoom)}px`,
              maxWidth: '100%',
            }}
            className="relative mx-auto flex min-h-[1056px] flex-col rounded-[6px] bg-white text-[#0f172a] shadow-[0_22px_70px_rgba(0,0,0,0.65)] ring-1 ring-white/10"
          >
            {/* Floating Left `+` Block Handle (Canva Docs style) */}
            {mode === 'editing' && editor && (
              <button
                type="button"
                onClick={() => {
                  const rect = sheetRef.current?.getBoundingClientRect();
                  setSlashPos({
                    top: Math.max(80, activeBlockTop + 26),
                    left: rect ? Math.min(rect.width - 250, 28) : 28,
                  });
                  setSlashIndex(0);
                  setSlashOpen((v) => !v);
                }}
                style={{ top: `${activeBlockTop}px` }}
                title="Add block (or type /)"
                className="absolute -left-10 z-20 hidden h-7 w-10 cursor-pointer items-center justify-center gap-0.5 rounded-full border border-[#262626] bg-[#141414] text-[#cccccc] shadow-md transition hover:border-[#0099ff] hover:text-white lg:flex"
              >
                <GripVertical size={11} className="text-[#666666]" />
                <Plus size={12} />
              </button>
            )}

            {/* DOCUMENT HEADER SECTION */}
            {docContent.showHeader && (
              <div className="group relative border-b border-dashed border-slate-200 px-12 pb-3 pt-6">
                <input
                  value={docContent.headerText}
                  disabled={mode !== 'editing'}
                  onChange={(e) => onChange({ ...docContent, headerText: e.target.value })}
                  placeholder="Document header (repeats on every PDF / DOCX page)…"
                  aria-label="Document header"
                  className="w-full bg-transparent text-right text-[11.5px] font-medium text-slate-500 outline-none placeholder:text-slate-300 focus:text-slate-700"
                />
              </div>
            )}

            {/* DOCUMENT BODY (Tiptap ProseMirror Unlimited Vertical Flow) */}
            <div className="studio-doc-prose flex-1 px-12 py-9">
              <EditorContent editor={editor} />
            </div>

            {/* DOCUMENT FOOTER SECTION */}
            {docContent.showFooter && (
              <div className="group relative mt-auto border-t border-dashed border-slate-200 px-12 pb-6 pt-3">
                <div className="flex items-center justify-between gap-3">
                  <input
                    value={docContent.footerText}
                    disabled={mode !== 'editing'}
                    onChange={(e) => onChange({ ...docContent, footerText: e.target.value })}
                    placeholder="Document footer · supports {{page}} and {{total_pages}}"
                    aria-label="Document footer"
                    className="min-w-0 flex-1 bg-transparent text-center text-[11.5px] text-slate-500 outline-none placeholder:text-slate-300 focus:text-slate-700"
                  />
                  <span className="shrink-0 text-[10px] font-medium text-slate-400">
                    {stats.words} words
                  </span>
                </div>
              </div>
            )}

            {/* SLASH COMMAND / BLOCK INSERT PALETTE */}
            {slashOpen && mode === 'editing' && (
              <div
                style={{ top: `${slashPos.top}px`, left: `${slashPos.left}px` }}
                className="studio-popover origin-top-left absolute z-50 max-h-72 w-64 overflow-y-auto rounded-[14px] border border-[#262626] bg-[#141414] p-1.5 text-white shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
              >
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#666666]">
                  Insert block
                </div>
                {slashCommands.map((cmd, idx) => {
                  const Icon = cmd.Icon;
                  const active = idx === slashIndex;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onMouseEnter={() => setSlashIndex(idx)}
                      onClick={() => {
                        setSlashOpen(false);
                        cmd.action();
                      }}
                      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 py-1.5 text-left transition-colors ${
                        active ? 'bg-[#0099ff]/20 text-white' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
                      }`}
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[7px] bg-[#090909] text-[#0099ff]">
                        <Icon size={14} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12px] font-medium">{cmd.label}</span>
                        <span className="block truncate text-[10px] text-[#777777]">{cmd.description}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export default DocWorkspace;
