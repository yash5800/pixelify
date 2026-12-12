'use client';

import {
  FolderOpen,
  LayoutGrid,
  Palette,
  PenTool,
  Shapes,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import type { ToolTab } from '@/lib/studioTypes';

interface EditorLeftRailProps {
  activeTab: ToolTab | null;
  onSelectTab: (tab: ToolTab) => void;
  disabled?: boolean;
  kitName?: string;
  kitPrimaryColor?: string | null;
}

const RAIL_ITEMS: {
  id: Exclude<ToolTab, 'position'>;
  label: string;
  Icon?: typeof Shapes;
  iconSrc?: string;
}[] = [
  { id: 'templates', label: 'Templates', iconSrc: '/editor/dashboard2.svg' },
  { id: 'elements', label: 'Elements', Icon: Shapes },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'brand', label: 'Your Kit', Icon: Palette },
  { id: 'uploads', label: 'Uploads', Icon: Upload },
  { id: 'tools', label: 'Tools', Icon: PenTool },
  { id: 'projects', label: 'Projects', Icon: FolderOpen },
  { id: 'apps', label: 'Apps', Icon: LayoutGrid },
];

export default function EditorLeftRail({
  activeTab,
  onSelectTab,
  disabled = false,
  kitName,
  kitPrimaryColor,
}: EditorLeftRailProps) {
  return (
    <nav
      aria-label="Studio tools"
      className="studio-hover-scroll z-20 flex w-[62px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-[#262626] bg-[#141414] py-2.5 sm:w-[72px]"
    >
      {RAIL_ITEMS.map(({ id, label, Icon, iconSrc }) => {
        const active = activeTab === id;
        const displayLabel = id === 'brand' ? kitName?.trim() || label : label;
        const showKitDot = id === 'brand' && Boolean(kitPrimaryColor);
        return (
          <button
            key={id}
            type="button"
            disabled={disabled}
            onClick={() => onSelectTab(id)}
            aria-pressed={active}
            title={displayLabel}
            className={`group flex w-full cursor-pointer flex-col items-center gap-1 px-1 py-1.5 text-[10px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              active ? 'text-white' : 'text-[#888888] hover:text-white'
            }`}
          >
            <span
              className={`relative grid h-9 w-9 place-items-center rounded-[11px] border transition-colors ${
                active
                  ? 'border-[#0099ff]/50 bg-[#0099ff]/15 text-[#0099ff]'
                  : 'border-transparent bg-transparent group-hover:bg-[#1c1c1c]'
              }`}
            >
              {iconSrc ? (
                <img
                  src={iconSrc}
                  alt=""
                  width={18}
                  height={18}
                  className="h-[18px] w-[18px] object-contain"
                />
              ) : Icon ? (
                <Icon size={17} />
              ) : null}
              {showKitDot && (
                <span
                  aria-hidden="true"
                  className="absolute right-1 top-1 h-2 w-2 rounded-full border border-[#141414]"
                  style={{ backgroundColor: kitPrimaryColor! }}
                />
              )}
            </span>
            <span className="max-w-full truncate px-0.5 leading-none">{displayLabel}</span>
          </button>
        );
      })}
      <div className="mt-auto flex flex-col items-center gap-1 pt-2 text-[9px] text-[#555555]">
        <Sparkles size={13} className="text-[#0099ff]" />
        <span>On-device</span>
      </div>
    </nav>
  );
}
