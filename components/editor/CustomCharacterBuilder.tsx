'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, LoaderCircle, Plus, RotateCcw, Shuffle } from 'lucide-react';
import { svgToDataUri } from '@/components/icons/icon-utils';
import { getAssetUrlPair } from '@/lib/studioAssetsCdn';
import {
  composeHumaansCharacterSpec,
  composeOpenPeepsCharacterSpec,
  fetchIllustrationPartSvg,
  isOpenPeepsSittingPose,
} from '@/lib/studioCharacterBuilder';
import type { IllustrationItem } from '@/lib/studioIllustrations';
import { extractSvgPaletteColors } from '@/lib/studioShapes';
import type { StudioShapeSpec } from '@/lib/studioTypes';
import HorizontalPillScroll from './HorizontalPillScroll';

interface CustomCharacterBuilderProps {
  library: 'humaans' | 'openpeeps';
  items: IllustrationItem[];
  onAddCharacter: (spec: StudioShapeSpec) => void;
  onAddSinglePart: (item: IllustrationItem) => void;
  onBack: () => void;
}

type HumaansFolder = 'Head' | 'Body' | 'Bottom' | 'Objects' | 'Scene';
type OpenPeepsFolder = 'Head' | 'Face' | 'Body' | 'Pose' | 'Facial hair' | 'Accessories';

const PILL_CLASS =
  'studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98]';

function pickRandom<T>(arr: T[]): T | undefined {
  if (!arr.length) return undefined;
  return arr[Math.floor(Math.random() * arr.length)];
}

export default function CustomCharacterBuilder({
  library,
  items,
  onAddCharacter,
  onAddSinglePart,
  onBack,
}: CustomCharacterBuilderProps) {
  const isHumaans = library === 'humaans';

  // Mode: Humaans = 'standing' | 'sitting'; Open Peeps = 'bust' | 'standing' | 'sitting'
  const [mode, setMode] = useState<'bust' | 'standing' | 'sitting'>(
    isHumaans ? 'standing' : 'bust'
  );

  // Separate folder lists per selected library
  const humaansParts = useMemo(() => {
    const byCat = (cat: string) => items.filter((i) => i.pack === 'humaans' && i.category === cat);
    const allBottom = byCat('Bottom');
    return {
      Head: byCat('Head'),
      Body: byCat('Body'),
      BottomStanding: allBottom.filter((i) => i.path.includes('standing-')),
      BottomSitting: allBottom.filter((i) => i.path.includes('sitting-')),
      Objects: byCat('Objects'),
      Scene: byCat('Scene'),
    };
  }, [items]);

  const openPeepsParts = useMemo(() => {
    const byCat = (cat: string) => items.filter((i) => i.pack === 'openpeeps' && i.category === cat);
    const allPoses = byCat('Pose');
    return {
      Head: byCat('Head'),
      Face: byCat('Face'),
      Body: byCat('Body'),
      PoseStanding: allPoses.filter((i) => !isOpenPeepsSittingPose(i)),
      PoseSitting: allPoses.filter((i) => isOpenPeepsSittingPose(i)),
      FacialHair: byCat('Facial hair'),
      Accessories: byCat('Accessories'),
    };
  }, [items]);

  // Active folder tab
  const [activeHumaansFolder, setActiveHumaansFolder] = useState<HumaansFolder>('Head');
  const [activeOpenPeepsFolder, setActiveOpenPeepsFolder] = useState<OpenPeepsFolder>('Head');

  // Selected parts per slot (null = None for optional slots)
  const [selectedIds, setSelectedIds] = useState<Record<string, string | null>>(
    (): Record<string, string | null> => {
    if (isHumaans) {
      return {
        Head: items.find((i) => i.pack === 'humaans' && i.category === 'Head')?.id ?? null,
        Body: items.find((i) => i.pack === 'humaans' && i.category === 'Body')?.id ?? null,
        Bottom:
          items.find(
            (i) => i.pack === 'humaans' && i.category === 'Bottom' && i.path.includes('standing-')
          )?.id ?? null,
        Objects: null,
        Scene: null,
      };
    }
    const defaultFace =
      items.find(
        (i) => i.pack === 'openpeeps' && i.category === 'Face' && /smile/i.test(i.label)
      ) || items.find((i) => i.pack === 'openpeeps' && i.category === 'Face');
    return {
      Head: items.find((i) => i.pack === 'openpeeps' && i.category === 'Head')?.id ?? null,
      Face: defaultFace?.id ?? null,
      Body: items.find((i) => i.pack === 'openpeeps' && i.category === 'Body')?.id ?? null,
      Pose:
        items.find(
          (i) => i.pack === 'openpeeps' && i.category === 'Pose' && !isOpenPeepsSittingPose(i)
        )?.id ?? null,
      'Facial hair': null,
      Accessories: null,
    };
  });

  const [colorReplacements, setColorReplacements] = useState<Record<string, string>>({});
  const [svgMap, setSvgMap] = useState<Record<string, string>>({});
  const [loadingPreview, setLoadingPreview] = useState(true);

  const itemById = useMemo(() => {
    const map = new Map<string, IllustrationItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  // Keep Bottom / Pose aligned cleanly when switching Standing <-> Sitting
  useEffect(() => {
    if (isHumaans) {
      const targetPool =
        mode === 'sitting' ? humaansParts.BottomSitting : humaansParts.BottomStanding;
      if (targetPool.length > 0 && !targetPool.some((i) => i.id === selectedIds.Bottom)) {
        setSelectedIds((prev) => ({ ...prev, Bottom: targetPool[0].id }));
      }
      if (mode !== 'sitting' && activeHumaansFolder === 'Objects') {
        setActiveHumaansFolder('Bottom');
      }
    } else if (mode !== 'bust') {
      const targetPool =
        mode === 'sitting' ? openPeepsParts.PoseSitting : openPeepsParts.PoseStanding;
      if (targetPool.length > 0 && !targetPool.some((i) => i.id === selectedIds.Pose)) {
        setSelectedIds((prev) => ({ ...prev, Pose: targetPool[0].id }));
      }
      if (activeOpenPeepsFolder === 'Body') {
        setActiveOpenPeepsFolder('Pose');
      }
    } else if (activeOpenPeepsFolder === 'Pose') {
      setActiveOpenPeepsFolder('Body');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, isHumaans]);

  // Fetch required SVG texts lazily whenever selectedIds change
  useEffect(() => {
    let cancelled = false;
    const neededIds = Object.values(selectedIds).filter((v): v is string => Boolean(v));
    const missing = neededIds
      .map((id) => itemById.get(id))
      .filter((it): it is IllustrationItem => Boolean(it && !svgMap[it.id]));

    if (missing.length === 0) {
      setLoadingPreview(false);
      return;
    }

    setLoadingPreview(true);
    void Promise.all(
      missing.map(async (it) => {
        const text = await fetchIllustrationPartSvg(it);
        return [it.id, text] as const;
      })
    )
      .then((entries) => {
        if (cancelled) return;
        setSvgMap((prev) => {
          const next = { ...prev };
          for (const [id, text] of entries) next[id] = text;
          return next;
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedIds, itemById, svgMap]);

  // Compose un-tinted base SVG so palette extraction reflects current parts
  const baseSpec = useMemo(() => {
    if (isHumaans) {
      return composeHumaansCharacterSpec(
        {
          mode: mode === 'sitting' ? 'sitting' : 'standing',
          headSvg: selectedIds.Head ? svgMap[selectedIds.Head] : null,
          bodySvg: selectedIds.Body ? svgMap[selectedIds.Body] : null,
          bottomSvg: selectedIds.Bottom ? svgMap[selectedIds.Bottom] : null,
          objectSvg: mode === 'sitting' && selectedIds.Objects ? svgMap[selectedIds.Objects] : null,
          sceneSvg: selectedIds.Scene ? svgMap[selectedIds.Scene] : null,
        },
        'Custom Humaaan'
      );
    }
    return composeOpenPeepsCharacterSpec(
      {
        mode,
        bodyOrPoseSvg:
          mode === 'bust'
            ? selectedIds.Body
              ? svgMap[selectedIds.Body]
              : null
            : selectedIds.Pose
              ? svgMap[selectedIds.Pose]
              : null,
        headSvg: selectedIds.Head ? svgMap[selectedIds.Head] : null,
        faceSvg: selectedIds.Face ? svgMap[selectedIds.Face] : null,
        facialHairSvg: selectedIds['Facial hair'] ? svgMap[selectedIds['Facial hair']] : null,
        accessorySvg: selectedIds.Accessories ? svgMap[selectedIds.Accessories] : null,
      },
      'Custom Open Peep'
    );
  }, [isHumaans, mode, selectedIds, svgMap]);

  const palette = useMemo(
    () => extractSvgPaletteColors(baseSpec.svgMarkup, 8),
    [baseSpec.svgMarkup]
  );

  const composedSpec = useMemo(() => {
    if (isHumaans) {
      return composeHumaansCharacterSpec(
        {
          mode: mode === 'sitting' ? 'sitting' : 'standing',
          headSvg: selectedIds.Head ? svgMap[selectedIds.Head] : null,
          bodySvg: selectedIds.Body ? svgMap[selectedIds.Body] : null,
          bottomSvg: selectedIds.Bottom ? svgMap[selectedIds.Bottom] : null,
          objectSvg: mode === 'sitting' && selectedIds.Objects ? svgMap[selectedIds.Objects] : null,
          sceneSvg: selectedIds.Scene ? svgMap[selectedIds.Scene] : null,
          colorReplacements,
        },
        'Custom Humaaan'
      );
    }
    return composeOpenPeepsCharacterSpec(
      {
        mode,
        bodyOrPoseSvg:
          mode === 'bust'
            ? selectedIds.Body
              ? svgMap[selectedIds.Body]
              : null
            : selectedIds.Pose
              ? svgMap[selectedIds.Pose]
              : null,
        headSvg: selectedIds.Head ? svgMap[selectedIds.Head] : null,
        faceSvg: selectedIds.Face ? svgMap[selectedIds.Face] : null,
        facialHairSvg: selectedIds['Facial hair'] ? svgMap[selectedIds['Facial hair']] : null,
        accessorySvg: selectedIds.Accessories ? svgMap[selectedIds.Accessories] : null,
        colorReplacements,
      },
      'Custom Open Peep'
    );
  }, [isHumaans, mode, selectedIds, svgMap, colorReplacements]);

  const handleShuffle = () => {
    setColorReplacements({});
    if (isHumaans) {
      const bottomPool =
        mode === 'sitting' ? humaansParts.BottomSitting : humaansParts.BottomStanding;
      setSelectedIds({
        Head: pickRandom(humaansParts.Head)?.id ?? null,
        Body: pickRandom(humaansParts.Body)?.id ?? null,
        Bottom: pickRandom(bottomPool)?.id ?? null,
        Objects: mode === 'sitting' && Math.random() > 0.3 ? pickRandom(humaansParts.Objects)?.id ?? null : null,
        Scene: null,
      });
    } else {
      const posePool =
        mode === 'sitting' ? openPeepsParts.PoseSitting : openPeepsParts.PoseStanding;
      setSelectedIds({
        Head: pickRandom(openPeepsParts.Head)?.id ?? null,
        Face: pickRandom(openPeepsParts.Face)?.id ?? null,
        Body: pickRandom(openPeepsParts.Body)?.id ?? null,
        Pose: pickRandom(posePool)?.id ?? null,
        'Facial hair': Math.random() > 0.6 ? pickRandom(openPeepsParts.FacialHair)?.id ?? null : null,
        Accessories: Math.random() > 0.55 ? pickRandom(openPeepsParts.Accessories)?.id ?? null : null,
      });
    }
  };

  // Active folder part list & optional "None" support
  const activeFolderName = isHumaans ? activeHumaansFolder : activeOpenPeepsFolder;
  const { activeList, allowNone } = useMemo(() => {
    if (isHumaans) {
      switch (activeHumaansFolder) {
        case 'Head':
          return { activeList: humaansParts.Head, allowNone: false };
        case 'Body':
          return { activeList: humaansParts.Body, allowNone: false };
        case 'Bottom':
          return {
            activeList:
              mode === 'sitting' ? humaansParts.BottomSitting : humaansParts.BottomStanding,
            allowNone: false,
          };
        case 'Objects':
          return { activeList: humaansParts.Objects, allowNone: true };
        case 'Scene':
          return { activeList: humaansParts.Scene, allowNone: true };
      }
    }
    switch (activeOpenPeepsFolder) {
      case 'Head':
        return { activeList: openPeepsParts.Head, allowNone: false };
      case 'Face':
        return { activeList: openPeepsParts.Face, allowNone: false };
      case 'Body':
        return { activeList: openPeepsParts.Body, allowNone: false };
      case 'Pose':
        return {
          activeList:
            mode === 'sitting' ? openPeepsParts.PoseSitting : openPeepsParts.PoseStanding,
          allowNone: false,
        };
      case 'Facial hair':
        return {
          activeList: openPeepsParts.FacialHair.filter((i) => !/none/i.test(i.label)),
          allowNone: true,
        };
      case 'Accessories':
        return {
          activeList: openPeepsParts.Accessories.filter((i) => !/none/i.test(i.label)),
          allowNone: true,
        };
    }
  }, [isHumaans, activeHumaansFolder, activeOpenPeepsFolder, humaansParts, openPeepsParts, mode]);

  const folderTabs: (HumaansFolder | OpenPeepsFolder)[] = isHumaans
    ? mode === 'sitting'
      ? ['Head', 'Body', 'Bottom', 'Objects', 'Scene']
      : ['Head', 'Body', 'Bottom', 'Scene']
    : mode === 'bust'
      ? ['Head', 'Face', 'Body', 'Facial hair', 'Accessories']
      : ['Head', 'Face', 'Pose', 'Facial hair', 'Accessories'];

  return (
    <div className="space-y-3">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="studio-no-focus-ring inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-white hover:text-[#0099ff]"
        >
          <ArrowLeft size={14} />
          <span>{isHumaans ? 'Humaans' : 'Open Peeps'} · Create your own</span>
        </button>
        <button
          type="button"
          onClick={handleShuffle}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#262626] bg-[#1c1c1c] px-2.5 py-1 text-[11px] font-medium text-[#cccccc] hover:border-[#0099ff]/60 hover:text-white"
        >
          <Shuffle size={11} />
          <span>Randomize</span>
        </button>
      </div>

      {/* Mode pills */}
      <div className="flex items-center gap-1.5">
        {(isHumaans ? (['standing', 'sitting'] as const) : (['bust', 'standing', 'sitting'] as const)).map(
          (m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`${PILL_CLASS} capitalize ${
                mode === m
                  ? 'bg-white font-semibold text-[#0a0a0a]'
                  : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
              }`}
            >
              {m}
            </button>
          )
        )}
      </div>

      {/* Live Preview */}
      <div className="rounded-[12px] border border-[#262626] bg-[#141414] p-2.5">
        <div className="relative flex h-[176px] w-full items-center justify-center overflow-hidden rounded-[9px] bg-[#f4f4f6] p-2">
          {loadingPreview ? (
            <LoaderCircle size={18} className="animate-spin text-[#666666]" />
          ) : (
            <img
              src={svgToDataUri(composedSpec.svgMarkup)}
              alt={composedSpec.label}
              draggable={false}
              className="h-full w-full object-contain"
            />
          )}
        </div>

        {/* Part colors */}
        {palette.length > 0 && (
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {palette.slice(0, 7).map((origHex) => {
                const activeHex = colorReplacements[origHex] || origHex;
                return (
                  <label
                    key={origHex}
                    title={`Recolour ${origHex}`}
                    className="relative h-5 w-5 cursor-pointer rounded-md border border-[#3a3a3a] transition-transform hover:scale-110"
                    style={{ backgroundColor: activeHex }}
                  >
                    <input
                      type="color"
                      value={activeHex}
                      onChange={(e) =>
                        setColorReplacements((prev) => ({
                          ...prev,
                          [origHex]: e.target.value,
                        }))
                      }
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                );
              })}
              {Object.keys(colorReplacements).length > 0 && (
                <button
                  type="button"
                  onClick={() => setColorReplacements({})}
                  title="Reset colours"
                  className="inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-[10px] text-[#999999] hover:text-white"
                >
                  <RotateCcw size={10} /> Reset
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={loadingPreview}
              onClick={() => onAddCharacter(composedSpec)}
              className="shrink-0 cursor-pointer rounded-[8px] bg-[#0099ff] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#1aa3ff] active:scale-[0.98] disabled:opacity-50"
            >
              Add to canvas
            </button>
          </div>
        )}
      </div>

      {/* Separated Folder Tabs matching exact library folder names */}
      <HorizontalPillScroll
        ariaLabel="Character folders"
        arrowVariant="plain"
        stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {folderTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() =>
              isHumaans
                ? setActiveHumaansFolder(tab as HumaansFolder)
                : setActiveOpenPeepsFolder(tab as OpenPeepsFolder)
            }
            className={`${PILL_CLASS} ${
              activeFolderName === tab
                ? 'bg-white font-semibold text-[#0a0a0a]'
                : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </HorizontalPillScroll>

      <div className="flex items-center justify-between text-[11px] text-[#888888]">
        <span>Select {activeFolderName} part</span>
        <span>{activeList.length}</span>
      </div>

      {/* Separated Parts Grid */}
      <div className="grid grid-cols-3 gap-2">
        {allowNone && (
          <button
            type="button"
            onClick={() =>
              setSelectedIds((prev) => ({
                ...prev,
                [activeFolderName]: null,
              }))
            }
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[11px] border p-2 text-center transition ${
              !selectedIds[activeFolderName]
                ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:border-[#3a3a3a] hover:text-white'
            }`}
          >
            <span className="flex aspect-square w-full items-center justify-center rounded-[7px] border border-dashed border-[#333333] text-[10.5px]">
              None
            </span>
            <span className="w-full truncate text-[10px]">None</span>
          </button>
        )}

        {activeList.map((part) => {
          const isSelected = selectedIds[activeFolderName] === part.id;
          const { primary, fallback } = getAssetUrlPair(part.path);
          return (
            <div
              key={part.id}
              className={`group relative flex flex-col rounded-[11px] border p-1.5 transition ${
                isSelected
                  ? 'border-[#0099ff] bg-[#0099ff]/15'
                  : 'border-[#262626] bg-[#1c1c1c] hover:border-[#3a3a3a] hover:bg-[#242424]'
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  setSelectedIds((prev) => ({
                    ...prev,
                    [activeFolderName]: part.id,
                  }))
                }
                title={`Use ${part.label}`}
                className="flex w-full cursor-pointer flex-col items-center gap-1 text-center"
              >
                <span className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-[7px] bg-[#f4f4f6] p-1.5">
                  <img
                    src={primary}
                    alt={part.label}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    onError={(event) => {
                      const img = event.currentTarget;
                      if (img.dataset.fallbackTried === '1') return;
                      img.dataset.fallbackTried = '1';
                      if (img.src !== fallback) img.src = fallback;
                    }}
                    className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-105"
                  />
                </span>
                <span className="w-full truncate text-[10px] font-medium text-[#cccccc] group-hover:text-white">
                  {part.label}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onAddSinglePart(part)}
                title={`Add ${part.label} alone to canvas`}
                className="absolute right-2 top-2 hidden h-5 w-5 cursor-pointer items-center justify-center rounded-md bg-black/80 text-white hover:bg-[#0099ff] group-hover:flex"
              >
                <Plus size={11} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
