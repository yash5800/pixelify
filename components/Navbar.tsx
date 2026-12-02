import React, { useState, useRef, useEffect, useCallback, useLayoutEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Menu, Trash2, WifiOff, Wifi, Cpu, Gauge, ExternalLink, Globe, Languages, ChevronDown, Check, Pencil, Home, Eraser, Maximize, Wand2, ScanFace, Palette, MoreHorizontal } from 'lucide-react';
import type { ViewTab, ThemeMode } from '../types';
import type { ModelDownloadItem } from '../types';
import Icon from './Icon';
import Logo from './Logo';
import ModelDownloadIndicator from './ModelDownloadIndicator';
import { useApp } from './AppProvider';
import type { AiStudioEngines } from './AppProvider';
import { SITE_LANGUAGES, DEFAULT_LANGUAGE } from '../lib/i18n';
import { useTranslation } from '../locales';
import { getSavedDisplayName, requestDisplayNameEdit, VISITOR_PROFILE_UPDATED_EVENT } from '@/lib/visitor-profile';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import '@/styles/nav-more.css';

type Engine = 'webgpu' | 'wasm' | null;

/** Geometry of a nav item inside the pill bar, in bar-local pixels. */
interface NavPillRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Pill travel and name expansion run together for this long. */
const PILL_SLIDE_MS = 200;
/** Width of the More dropdown, in px. */
const MORE_MENU_WIDTH = 248;
/** Balanced ease-out: keeps moving/expanding through the whole beat instead
 *  of finishing the trip in the first two frames and crawling to the target. */
const PILL_EASE = 'cubic-bezier(0.215, 0.61, 0.355, 1)';

/** The four desktop destinations. Object Remover / Face Enhancer / Photo Colorizer are children
 *  of More, so no route ever maps to the "more" key itself. */
type NavKey = 'home' | 'bg_remove' | 'upscaler' | 'more';

const NAV_KEY_BY_TAB: Partial<Record<ViewTab, NavKey>> = {
  home: 'home',
  bg_remove: 'bg_remove',
  upscaler: 'upscaler',
  objectRemover: 'more',
  faceEnhancer: 'more',
  photoColorizer: 'more',
};

function navKeyForTab(tab: ViewTab): NavKey | null {
  return NAV_KEY_BY_TAB[tab] ?? null;
}

/** Shared language dropdown body, used by the desktop pill and the mobile
 *  quick button so both stay in sync visually and behaviourally. */
function LanguageMenu({
  currentLang,
  selectLabel,
  soonLabel,
  onSelect,
  className = '',
}: {
  currentLang: string;
  selectLabel: string;
  soonLabel: string;
  onSelect: (code: string) => void;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl bg-[#121218]/95 backdrop-blur-xl border border-white/15 p-1.5 shadow-2xl animate-fade-in flex flex-col gap-0.5 ${className}`}>
      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
        {selectLabel}
      </div>
      {SITE_LANGUAGES.map((lang) => {
        const isSelected = currentLang === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            disabled={!lang.active}
            onClick={() => {
              if (lang.active) onSelect(lang.code);
            }}
            className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-xs transition-colors ${isSelected
                ? 'bg-white/15 text-white font-bold'
                : lang.active
                  ? 'text-white/80 hover:bg-white/10 hover:text-white'
                  : 'text-white/30 cursor-not-allowed opacity-50'
              }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate">{lang.nativeLabel}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 ml-2">
              <span className="font-mono text-[10.5px] font-bold text-white/50">
                {lang.short}
              </span>
              <div className="w-4 h-4 flex items-center justify-center shrink-0">
                {isSelected && <Check size={14} className="text-[#00ff85]" />}
              </div>
              {!lang.active && (
                <span className="text-[9px] font-medium tracking-wide px-1.5 py-0.5 rounded bg-white/5 text-white/40">
                  {soonLabel}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}

interface NavbarProps {
  activeTab: ViewTab;
  onTabChange: (tab: ViewTab) => void;
  /** Live list of AI model downloads (navbar badge). */
  modelDownloads?: ModelDownloadItem[];
  /** Live engine of the upscaler's ONNX session (from session EPs) */
  upscalerEngine: Engine;
  /** Live engine reported by the BG remover worker pipeline */
  bgEngine: Engine;
  /** Live engine per studio tool (null until that model is loaded) */
  aiStudioEngines: AiStudioEngines;
  webgpuAvailable: boolean | null;
  modelStatus: string;
  isClearingModelCache: boolean;
  canClearModelCache: boolean;
  onClearModelCache: () => void;
  historyCount?: number;
  /** Opens the mobile navigation sidebar (hamburger, < md only) */
  onOpenMobileSidebar?: () => void;
  /** Whether the mobile navigation sidebar drawer is currently open */
  isMobileSidebarOpen?: boolean;
  /** Hides the navbar on mobile (< lg) - e.g. when the upscaler workspace owns the screen */
  mobileHidden?: boolean;
  /** Offline / online status */
  isOnline?: boolean;
  justReconnected?: boolean;
}

/** Small dynamic engine pill used in the settings dropdown & mobile sidebar (exported) */
export function EngineRow({
  label,
  engine,
  idleLabel = 'DETECTING…',
  idleHint = 'Checking the fastest available engine for this tool',
}: {
  label: string;
  engine: Engine;
  /** Shown while `engine` is null (e.g. model not loaded yet). */
  idleLabel?: string;
  idleHint?: string;
}) {
  return (
    <div className="flex items-center justify-between text-[11px]">
      <span className="font-semibold text-neutral-400">{label}</span>
      {engine === null ? (
        <span
          className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-bold text-neutral-500 bg-white/5 border border-white/10 px-1.5 py-0.5 rounded"
          title={idleHint}
        >
          <span className="h-1 w-1 rounded-full bg-neutral-500 animate-pulse" />
          {idleLabel}
        </span>
      ) : engine === 'webgpu' ? (
        <span
          className="font-mono text-[9.5px] font-bold text-[#00FF85] bg-[#00FF85]/10 border border-[#00FF85]/20 px-1.5 py-0.5 rounded"
          title="Hardware-accelerated GPU inference (Fast)"
        >
          Fast
        </span>
      ) : (
        <span
          className="font-mono text-[9.5px] font-bold text-sky-300 bg-sky-400/10 border border-sky-400/20 px-1.5 py-0.5 rounded"
          title="CPU inference (Standard)"
        >
          Standard
        </span>
      )}
    </div>
  );
}

export default function Navbar({
  activeTab,
  onTabChange,
  modelDownloads = [],
  upscalerEngine,
  bgEngine,
  aiStudioEngines,
  webgpuAvailable,
  modelStatus,
  isClearingModelCache,
  canClearModelCache,
  onClearModelCache,
  historyCount = 0,
  onOpenMobileSidebar,
  isMobileSidebarOpen = false,
  mobileHidden = false,
  isOnline = true,
  justReconnected = false,
}: NavbarProps) {
  const { warmup, isMobileSidebarOpen: ctxMobileOpen, currentLang, setCurrentLang } = useApp();
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();

  /* Prefetch the main tab routes once on mount. The navbar navigates with
     router.push (not <Link>), so Next never fetches these chunks on its own -
     without this the first tap on BG Remove / Upscaler blocks on the route
     chunk (three.js etc.) and the pill animation stutters. */
  useEffect(() => {
    const langCode = (currentLang || 'en');
    const prefix = langCode === 'en' ? '' : `/${langCode}`;
    const paths = [
      `${prefix || ''}/`,
      `${prefix}/bg_remove/`,
      `${prefix}/upscaler/`,
      `${prefix}/object-remover/`,
      `${prefix}/face-enhancer/`,
      `${prefix}/photo-colorizer/`,
    ];
    const seen = new Set<string>();
    for (const p of paths) {
      const normalized = p.replace(/\/+/g, '/');
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      try { router.prefetch(normalized); } catch { /* route missing - skip */ }
    }
  }, [router, currentLang]);
  
  const handleLanguageChange = useCallback((newLang: string) => {
    setCurrentLang(newLang);
    setIsLangOpen(false);

    if (!pathname) return;

    if (pathname.startsWith('/blog')) {
      const rawSegments = pathname.replace(/^\/blog\/?/, '').split('/').filter(Boolean);
      // Case 1: Blog index (/blog or /blog/)
      if (rawSegments.length === 0) {
        router.push(newLang === 'en' ? '/blog/' : `/blog/${newLang}/`);
        return;
      }

      // Case 2: One segment: could be a language index (e.g. 'es') or an English article slug (e.g. 'enable_webgpu_guide_b5c9e8')
      if (rawSegments.length === 1) {
        const seg = rawSegments[0];
        const isLangIndex = SITE_LANGUAGES.some((l) => l.code === seg);
        if (isLangIndex) {
          router.push(newLang === 'en' ? '/blog/' : `/blog/${newLang}/`);
        } else {
          router.push(newLang === 'en' ? `/blog/${seg}/` : `/blog/${newLang}/${seg}/`);
        }
        return;
      }

      // Case 3: Two segments: [lang, slug] e.g. ['es', 'enable_webgpu_guide_b5c9e8']
      if (rawSegments.length >= 2) {
        const slug = rawSegments[1];
        router.push(newLang === 'en' ? `/blog/${slug}/` : `/blog/${newLang}/${slug}/`);
        return;
      }
    }

    // General route handling across the entire site (e.g. /, /upscaler, /bg_remove, /about, /docs, etc.)
    const cleanPath = pathname.replace(/^\//, '').replace(/\/$/, '');
    const segments = cleanPath.split('/').filter(Boolean);

    // If first segment is an existing language code, strip it
    if (segments.length > 0 && SITE_LANGUAGES.some((l) => l.code === segments[0])) {
      segments.shift();
    }

    const restPath = segments.join('/');
    // English lives at the unprefixed routes: `/`, `/upscaler/`, not `/en/...`.
    const target =
      newLang === DEFAULT_LANGUAGE
        ? restPath
          ? `/${restPath}/`
          : '/'
        : restPath
          ? `/${newLang}/${restPath}/`
          : `/${newLang}/`;
    router.push(target);
  }, [pathname, router, setCurrentLang]);

  /* Icon-only by default; the selected item expands to icon + name inside a
     white pill. Icons match the mobile sidebar so a page keeps its symbol
     across both navigation surfaces. */
  const desktopNavItems: { key: NavKey; label: string; Icon: React.ElementType; warmup?: boolean }[] = useMemo(() => [
    { key: 'home', label: t.nav.home, Icon: Home },
    { key: 'bg_remove', label: t.nav.bgRemove, Icon: Eraser, warmup: true },
    { key: 'upscaler', label: t.nav.upscaler, Icon: Maximize, warmup: true },
    { key: 'more', label: t.nav.more, Icon: MoreHorizontal },
  ], [t.nav.home, t.nav.bgRemove, t.nav.upscaler, t.nav.more]);

  /* The three AI tools that live under More. Simple icon + name rows, the way
     a quiet product menu reads: no badges, no secondary copy. */
  const moreNavItems: {
    tab: ViewTab;
    label: string;
    Icon: React.ElementType;
  }[] = useMemo(() => [
    {
      tab: 'objectRemover',
      label: t.nav.objectRemover,
      Icon: Wand2,
    },
    {
      tab: 'faceEnhancer',
      label: t.nav.faceEnhancer,
      Icon: ScanFace,
    },
    {
      tab: 'photoColorizer',
      label: t.nav.photoColorizer,
      Icon: Palette,
    },
  ], [t.nav.objectRemover, t.nav.faceEnhancer, t.nav.photoColorizer]);

  const isMobileMenuOpen = isMobileSidebarOpen || ctxMobileOpen || false;
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  /** Viewport-anchored position for the portaled dropdown. */
  const [moreMenuPos, setMoreMenuPos] = useState<{ left: number; top: number } | null>(null);
  const [isNavHidden, setIsNavHidden] = useState(false);
  const [displayName, setDisplayName] = useState('Anonymous player');
  const lastScrollY = useRef(0);
  const settingsRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);
  const mobileLangRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const moreCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const syncDisplayName = () => setDisplayName(getSavedDisplayName() || 'Anonymous player');
    syncDisplayName();
    window.addEventListener(VISITOR_PROFILE_UPDATED_EVENT, syncDisplayName);
    return () => window.removeEventListener(VISITOR_PROFILE_UPDATED_EVENT, syncDisplayName);
  }, []);

  // Breakpoint split for the two nav behaviours. CSS already handles which
  // labels are visible; this state only picks the geometry used for the slide.
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsWideNav(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  /* DESKTOP PILL CHOREOGRAPHY (ONE BEAT, ~200ms)
     On click, labelTab flips immediately. Tablet: the old name collapses and
     the new name expands while the white pill leaves the old item and flies to
     the new one. PC: the names are static and the same window slides between
     them. The pill is a window over a mirrored copy of the bar, so it always
     shows readable black content on the way. Travel and expansion share the
     same duration/easing, so the window lands exactly on the fully-expanded
     destination and hands the pixels to that button's own background. */
  const navRef = useRef<HTMLElement>(null);
  const navBtnRefs = useRef<Partial<Record<NavKey, HTMLButtonElement | null>>>({});
  /** Hidden, always-laid-out copy of every item with its name expanded. */
  const meterRefs = useRef<Partial<Record<NavKey, HTMLSpanElement | null>>>({});
  const meterLabelRefs = useRef<Partial<Record<NavKey, HTMLSpanElement | null>>>({});
  const overlayRef = useRef<HTMLSpanElement>(null);
  const overlayContentRef = useRef<HTMLSpanElement>(null);
  /** aria-current / route intent (updates on click, before navigation lands) */
  const [selectedTab, setSelectedTab] = useState<NavKey | null>(() => navKeyForTab(activeTab));
  /** Which item owns the white pill + the expanded name */
  const [labelTab, setLabelTab] = useState<NavKey | null>(() => navKeyForTab(activeTab));
  /** Floating pill while it is travelling between items */
  const [slide, setSlide] = useState<{ targetKey: NavKey; fromRect: NavPillRect; targetRect: NavPillRect } | null>(null);
  /** ≥1024px (PC): every item shows icon + name and the pill slides between
   *  static buttons. 768–1023px (tablet): icon-only, active name expands. */
  const [isWideNav, setIsWideNav] = useState(false);
  const slideRef = useRef(false);
  /** The route to open when the current pill travel lands. More always points
   *  at one of its three children, never at a "/more" route. */
  const pendingRouteRef = useRef<ViewTab | null>(null);
  const slideAnimRef = useRef<Animation | null>(null);
  const slideContentAnimRef = useRef<Animation | null>(null);
  /** Latest navigate callback; kept in a ref so it cannot restart a slide. */
  const onTabChangeRef = useRef(onTabChange);
  onTabChangeRef.current = onTabChange;

  /* ----------------------------------------------------------
     MORE MENU OPEN / CLOSE
     Desktop hover opens the sheet, but the timer gives the pointer time
     to cross into the panel. Touch/coarse pointers skip hover entirely so
     the first tap only opens instead of opening and immediately toggling.
     ---------------------------------------------------------- */
  const clearMoreCloseTimer = useCallback(() => {
    if (moreCloseTimerRef.current !== null) {
      clearTimeout(moreCloseTimerRef.current);
      moreCloseTimerRef.current = null;
    }
  }, []);

  const canHoverNav = useCallback(() => (
    typeof window !== 'undefined'
    && window.matchMedia('(hover: hover) and (pointer: fine)').matches
  ), []);

  const handleMoreMouseEnter = useCallback(() => {
    if (!canHoverNav()) return;
    clearMoreCloseTimer();
    setIsMoreOpen(true);
  }, [canHoverNav, clearMoreCloseTimer]);

  const handleMoreMouseLeave = useCallback(() => {
    if (!canHoverNav()) return;
    clearMoreCloseTimer();
    moreCloseTimerRef.current = setTimeout(() => {
      setIsMoreOpen(false);
      moreCloseTimerRef.current = null;
    }, 160);
  }, [canHoverNav, clearMoreCloseTimer]);

  const handleMoreClick = useCallback(() => {
    clearMoreCloseTimer();
    setIsMoreOpen((open) => !open);
  }, [clearMoreCloseTimer]);

  const handleMoreTriggerKeyDown = useCallback((event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const focusLast = event.key === 'ArrowUp';
    setIsMoreOpen(true);
    requestAnimationFrame(() => {
      const items = moreMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
      if (!items?.length) return;
      items[focusLast ? items.length - 1 : 0]?.focus();
    });
  }, []);

  const handleMoreMenuKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab') {
      // The sheet lives in a portal at the end of <body>, so document-order
      // Tab would skip the rest of the header. Hand focus back to the trigger.
      event.preventDefault();
      setIsMoreOpen(false);
      navBtnRefs.current.more?.focus();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;

    const items = Array.from(
      moreMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []
    );
    if (!items.length) return;
    event.preventDefault();

    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    let next = 0;
    if (event.key === 'End') {
      next = items.length - 1;
    } else if (event.key === 'ArrowUp') {
      next = current <= 0 ? items.length - 1 : current - 1;
    } else if (event.key === 'ArrowDown') {
      next = current < 0 || current === items.length - 1 ? 0 : current + 1;
    }
    items[next]?.focus();
  }, []);

  /* The sheet is portaled to <body> so its backdrop-filter samples the page
     itself. Inside the sticky, transformed header (which also paints its own
     backdrop blur) the glass can lose its blur and read as plain transparency
     in some browsers. Position is measured from the trigger and snapped to
     whole pixels so 14px text is not drawn across half-pixel edges. */
  useLayoutEffect(() => {
    if (!isMoreOpen) {
      setMoreMenuPos(null);
      return;
    }
    const place = () => {
      const trigger = navBtnRefs.current.more;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const maxLeft = window.innerWidth - MORE_MENU_WIDTH - 8;
      const left = Math.round(
        Math.min(Math.max(8, rect.left + rect.width / 2 - MORE_MENU_WIDTH / 2), maxLeft)
      );
      setMoreMenuPos({ left, top: Math.round(rect.bottom) });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [isMoreOpen]);

  // The header hides on scroll; a viewport-fixed sheet cannot follow it.
  useEffect(() => {
    if (!isMoreOpen) return;
    const close = () => setIsMoreOpen(false);
    window.addEventListener('scroll', close, { passive: true });
    return () => window.removeEventListener('scroll', close);
  }, [isMoreOpen]);

  /** Button rect relative to the nav's padding box (absolute child origin). */
  const measureTab = useCallback((key: NavKey): NavPillRect | null => {
    const nav = navRef.current;
    const btn = navBtnRefs.current[key];
    if (!nav || !btn) return null;
    const navRect = nav.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    return {
      x: btnRect.left - navRect.left - nav.clientLeft,
      y: btnRect.top - navRect.top - nav.clientTop,
      width: btnRect.width,
      height: btnRect.height,
    };
  }, []);

  /** Live rect of the travelling pill (mid-animation included). */
  const measureOverlay = useCallback((): NavPillRect | null => {
    const nav = navRef.current;
    const overlay = overlayRef.current;
    if (!nav || !overlay) return null;
    const navRect = nav.getBoundingClientRect();
    const overlayRect = overlay.getBoundingClientRect();
    return {
      x: overlayRect.left - navRect.left - nav.clientLeft,
      y: overlayRect.top - navRect.top - nav.clientTop,
      width: overlayRect.width,
      height: overlayRect.height,
    };
  }, []);

  /** Where `key`'s pill will sit once its name has finished expanding.
   *  The final row is just this item expanded and every other item collapsed,
   *  so its x is the item index times a collapsed icon slot - no need to wait
   *  for the label transition to finish before starting the pill. */
  const measureFinalTab = useCallback((key: NavKey): NavPillRect | null => {
    const nav = navRef.current;
    const meterItem = meterRefs.current[key];
    const meterLabel = meterLabelRefs.current[key];
    const btn = navBtnRefs.current[key];
    const index = desktopNavItems.findIndex((item) => item.key === key);
    if (!nav || !meterItem || !meterLabel || !btn || index < 0) return null;

    const style = getComputedStyle(nav);
    const padLeft = parseFloat(style.paddingLeft) || 0;
    const padTop = parseFloat(style.paddingTop) || 0;
    const gap = parseFloat(style.columnGap) || 0;
    const expandedWidth = meterItem.getBoundingClientRect().width;
    const labelWidth = meterLabel.getBoundingClientRect().width;
    const collapsedWidth = Math.max(0, expandedWidth - labelWidth);

    return {
      x: padLeft + index * (collapsedWidth + gap),
      y: padTop,
      width: expandedWidth,
      height: btn.getBoundingClientRect().height,
    };
  }, [desktopNavItems]);

  /** Move the white window to a desktop item, then open `navigateTo`.
   *  A submenu choice therefore travels to More first and only mounts the
   *  child page after the beat, exactly like a top-level tab. */
  const movePillTo = useCallback((targetKey: NavKey, navigateTo: ViewTab) => {
    // Already the pill owner: navigate now, or update where an in-flight
    // slide should land (covers quickly switching between More children).
    if (targetKey === labelTab) {
      pendingRouteRef.current = navigateTo;
      if (!slideRef.current) onTabChange(navigateTo);
      return;
    }

    // PC: every name is already expanded, so the pill simply travels from
    // the old button's static rect to the new one's. Tablet: aim at the
    // destination's rect after its name finishes expanding.
    const targetRect = isWideNav ? measureTab(targetKey) : measureFinalTab(targetKey);
    const fromRect = slideRef.current
      ? measureOverlay()
      : labelTab
        ? measureTab(labelTab)
        : null;

    // Coming from a page with no nav item, or no geometry: switch instantly.
    if (!targetRect || !fromRect) {
      slideRef.current = false;
      setSlide(null);
      pendingRouteRef.current = navigateTo;
      setSelectedTab(targetKey);
      setLabelTab(targetKey);
      onTabChange(navigateTo);
      return;
    }

    const reduceMotion = typeof window !== 'undefined'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      slideRef.current = false;
      setSlide(null);
      pendingRouteRef.current = navigateTo;
      setSelectedTab(targetKey);
      setLabelTab(targetKey);
      onTabChange(navigateTo);
      return;
    }

    // Move the pill and expand the name in the SAME beat. labelTab flips
    // now, so the old name collapses and the new one grows while the pill
    // travels to the new item's final expanded rect. Navigation is held
    // until the slide lands, otherwise the page mount can block the main
    // thread and stutter the motion (the ref has the latest callback).
    slideRef.current = true;
    pendingRouteRef.current = navigateTo;
    setSelectedTab(targetKey);
    setLabelTab(targetKey);
    setSlide({ targetKey, fromRect, targetRect });
  }, [labelTab, measureFinalTab, measureOverlay, measureTab, onTabChange, isWideNav]);

  const selectTab = useCallback((key: NavKey) => {
    if (key === 'more') return;
    movePillTo(key, key);
  }, [movePillTo]);

  const selectMoreChild = useCallback((tab: ViewTab) => {
    clearMoreCloseTimer();
    setIsMoreOpen(false);
    movePillTo('more', tab);
  }, [clearMoreCloseTimer, movePillTo]);

  // Drive the travelling overlay. Its base style already sits at the target;
  // the animation supplies the origin on the first frame (before paint).
  //
  // The pill is a WINDOW over a mirrored copy of the bar, exactly like the old
  // pill: the real bar shows light icons/labels, the copy shows black ones,
  // and the white window slides over the copy. The mirror is always mounted,
  // so its names transition at the same instant as the real names and stay
  // pixel-aligned while the window travels.
  //
  // The window animates translate + width (width, not scaleX, so the mirrored
  // icons/text keep their proportions); the copy is counter-translated by the
  // same amount each frame, pinning it to the real bar's coordinates. Both the
  // window and the names use PILL_SLIDE_MS/PILL_EASE, so the pill lands on the
  // fully-expanded destination instead of waiting for it.
  useLayoutEffect(() => {
    if (!slide) return;
    const { targetKey, fromRect, targetRect } = slide;
    const destination = pendingRouteRef.current
      ?? (targetKey === 'more' ? null : targetKey);

    // No geometry (or no overlay): skip the show and navigate immediately.
    if (!overlayRef.current || targetRect.width <= 0) {
      slideRef.current = false;
      slideContentAnimRef.current = null;
      setSlide(null);
      if (destination) onTabChangeRef.current(destination);
      return;
    }

    // Drop any previous (finished or in-flight) fills so only this slide's
    // animation is driving the window and its pinned content.
    overlayRef.current.getAnimations().forEach((anim) => anim.cancel());
    const previousContent = overlayContentRef.current;
    previousContent?.getAnimations().forEach((anim) => anim.cancel());
    slideAnimRef.current = null;
    slideContentAnimRef.current = null;

    const animation = overlayRef.current.animate(
      [
        {
          transform: `translate(${fromRect.x}px, ${fromRect.y}px)`,
          width: `${fromRect.width}px`,
        },
        {
          transform: `translate(${targetRect.x}px, ${targetRect.y}px)`,
          width: `${targetRect.width}px`,
        },
      ],
      { duration: PILL_SLIDE_MS, easing: PILL_EASE, fill: 'both' }
    );
    slideAnimRef.current = animation;

    const content = overlayContentRef.current;
    if (content) {
      slideContentAnimRef.current = content.animate(
        [
          { transform: `translate(${-fromRect.x}px, ${-fromRect.y}px)` },
          { transform: `translate(${-targetRect.x}px, ${-targetRect.y}px)` },
        ],
        { duration: PILL_SLIDE_MS, easing: PILL_EASE, fill: 'both' }
      );
    }

    // The name has finished expanding at the same moment the pill lands
    // (same duration + easing). Swap the window for the button's own
    // background, then navigate - holding the route mount until now keeps it
    // from stuttering the motion on slow pages.
    animation.finished
      .then(() => {
        if (slideAnimRef.current !== animation) return; // cancelled/retargeted
        slideAnimRef.current = null;
        slideContentAnimRef.current = null;
        slideRef.current = false;
        setSlide(null);
        // Same values as the base style, so cancelling here is invisible - it
        // just stops the finished fill from piling up on later slides.
        animation.cancel();
        content?.getAnimations().forEach((anim) => anim.cancel());
        const landing = pendingRouteRef.current
          ?? (targetKey === 'more' ? null : targetKey);
        if (landing) onTabChangeRef.current(landing);
      })
      .catch(() => { /* cancelled by a retarget or unmount */ });
  }, [slide]);

  // Route changed from outside the navbar (back/forward, footer links) → follow
  // it. Our own click navigation is ignored while the pill is travelling.
  // Object Remover / Face Enhancer / Photo Colorizer all resolve to the More item.
  const routeNavKey = navKeyForTab(activeTab);
  useLayoutEffect(() => {
    setIsMoreOpen(false);
    if (activeTab === pendingRouteRef.current) { // our navigation landed
      pendingRouteRef.current = null;
      return;
    }
    if (slideRef.current) {
      // Unexpected route change mid-slide → cancel and follow the route.
      slideAnimRef.current?.cancel();
      slideContentAnimRef.current?.cancel();
      slideAnimRef.current = null;
      slideContentAnimRef.current = null;
      slideRef.current = false;
      setSlide(null);
    }
    setSelectedTab(routeNavKey);
    setLabelTab(routeNavKey);
  }, [activeTab, routeNavKey]);

  // Clean up the overlay animations and hover timer on unmount.
  useEffect(() => () => {
    slideAnimRef.current?.cancel();
    slideContentAnimRef.current?.cancel();
    if (moreCloseTimerRef.current !== null) {
      clearTimeout(moreCloseTimerRef.current);
    }
  }, []);

  // Close the More menu on Escape (even when focus is still on the trigger),
  // returning focus to the trigger only if the menu had it.
  useEffect(() => {
    if (!isMoreOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const focusWasInMenu = moreMenuRef.current?.contains(document.activeElement) ?? false;
      setIsMoreOpen(false);
      if (focusWasInMenu) navBtnRefs.current.more?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isMoreOpen]);

  // Close dropdowns on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setIsSettingsOpen(false);
      }
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        if (!mobileLangRef.current?.contains(event.target as Node)) {
          setIsLangOpen(false);
        }
      }
      if (moreRef.current && !moreRef.current.contains(event.target as Node)
        && !moreMenuRef.current?.contains(event.target as Node)) {
        setIsMoreOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Hide the navbar while scrolling down, and reveal it as soon as scrolling
  // moves upward. Keep it available at the top and while the mobile menu is open.
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = Math.max(0, window.scrollY);
      const delta = currentScrollY - lastScrollY.current;

      if (currentScrollY <= 24) {
        setIsNavHidden(false);
      } else if (delta > 1) {
        setIsNavHidden(true);
      } else if (delta < -1) {
        setIsNavHidden(false);
      }

      lastScrollY.current = currentScrollY;
    };
    lastScrollY.current = window.scrollY;
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <>
      <header className={`sticky top-0 inset-x-0 z-[60] w-full select-none py-3.5 bg-transparent border-none pointer-events-none transform-gpu transition-transform duration-300 ease-out will-change-transform ${isNavHidden && !isMobileMenuOpen ? '-translate-y-full' : 'translate-y-0'} ${mobileHidden ? 'max-lg:hidden' : ''}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex items-center justify-between gap-4 relative">

          {/* MOBILE QUICK BAR (< md): menu + language + downloads, grouped
              tight on the left so the logo keeps the right edge. All three
              controls share the same 40px height. The download slot is
              absolutely positioned so it never pushes or clips the logo. */}
          <div className="pointer-events-auto relative flex shrink-0 items-center gap-1 min-[360px]:gap-1.5 md:hidden">
            <button
              type="button"
              onClick={() => onOpenMobileSidebar?.()}
              aria-label="Open navigation menu"
              className="pointer-events-auto
                h-10
                w-10
                shrink-0
                cursor-pointer
                flex
                items-center
                justify-center
                rounded-full
                bg-white/10
                border
                border-white/20
                backdrop-blur-xl
                text-white
                shadow-xl
                transition-all
                duration-200
                active:scale-95"
            >
              <Menu size={18} strokeWidth={2.2} />
            </button>

            {/* Language quick switch, mirrors the desktop selector */}
            <div className="relative" ref={mobileLangRef}>
              <button
                type="button"
                onClick={() => {
                  setIsLangOpen(!isLangOpen);
                  setIsSettingsOpen(false);
                }}
                className="flex h-10 items-center justify-center gap-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-xl px-2.5 min-[360px]:px-3 text-white transition-all shadow-xl active:scale-95"
                title={`Select Language (${(currentLang || 'en').toUpperCase()})`}
                aria-label={`Select Language, current: ${(currentLang || 'en').toUpperCase()}`}
                aria-expanded={isLangOpen}
              >
                <Languages size={18} strokeWidth={2} className="shrink-0 text-gray-200" />
                <ChevronDown
                  size={13}
                  strokeWidth={2.4}
                  aria-hidden="true"
                  className={`shrink-0 text-gray-300 transition-transform duration-200 ${isLangOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isLangOpen && (
                <LanguageMenu
                  currentLang={currentLang || 'en'}
                  selectLabel={t.nav.selectLanguage}
                  soonLabel={t.common.soon}
                  onSelect={handleLanguageChange}
                  className="absolute left-0 top-full mt-2.5 z-[80] w-48"
                />
              )}
            </div>

            {/* Model downloads (only while a transfer is running). Out of
                flow so the icon appears beside the language pill without
                shifting the logo on narrow screens. */}
            <div className="absolute left-full top-0 ml-1.5">
              <ModelDownloadIndicator items={modelDownloads} compact />
            </div>
          </div>

          {/* LOGO (Mobile: All the way right & fades when sidebar opens, Desktop: Left) */}
          <div
            className={`pointer-events-auto
              h-11
              shrink-0
              flex
              items-center
              bg-transparent
              border-0
              p-0
              shadow-none
              transition-all
              duration-300
              order-3 md:order-1
              ${isMobileMenuOpen
                ? 'max-md:opacity-0 max-md:pointer-events-none max-md:scale-90 max-md:invisible'
                : 'max-md:opacity-100 max-md:scale-100 max-md:visible'
              }`}
          >
            <button
              type="button"
              onClick={() => selectTab("home")}
              className="
                pointer-events-auto
                shrink-0
                h-11
                flex
                items-center
                justify-center
                cursor-pointer
                bg-transparent
                border-0
                outline-none
                p-0
                transition-transform
                duration-200
                hover:scale-[1.025]
                active:scale-[0.97]
              "
              aria-label="Go to home"
            >
              <Logo
                size="sm"
                className="
                  !text-[1.728rem]
                  sm:!text-[1.872rem]
                  md:!text-[2.4rem]
                "
              />
            </button>
          </div>

          {/* DESKTOP CENTERED FLOATING PILL NAV BAR (HIDDEN ON MOBILE < md)
              Tablet (md–lg): icon-only, and the selected item expands to
              icon + name inside the white pill. PC (lg+): names only (icons
              hidden) and the white pill slides between the static items -
              one 200ms beat on both. */}
          <nav
            ref={navRef}
            aria-label="Desktop Navigation"
            className={`pointer-events-auto hidden md:flex absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 w-max h-11 bg-white/10 border border-white/20 rounded-full p-1 items-center gap-1 lg:gap-0.5 xl:gap-1 shadow-xl ${slide && !isWideNav
                // The bar resizes every frame while a name expands. Re-blurring
                // a live video/WebGL backdrop at that rate is the one expensive
                // part of the beat, so drop the blur for its duration only.
                // On PC the names never resize, so keep the blur.
                ? 'backdrop-blur-none'
                : 'backdrop-blur-xl'
              }`}
          >
            {desktopNavItems.map(({ key, label, Icon: TabIcon, warmup: needsWarmup }) => {
              const isMore = key === 'more';
              const isExpanded = labelTab === key;
              const showPill = isExpanded && !slide;
              const navButton = (
                <button
                  key={key}
                  ref={(el) => { navBtnRefs.current[key] = el; }}
                  type="button"
                  onClick={isMore ? handleMoreClick : () => selectTab(key)}
                  onMouseEnter={needsWarmup && key !== 'more' ? () => warmup(key) : undefined}
                  onKeyDown={isMore ? handleMoreTriggerKeyDown : undefined}
                  aria-label={label}
                  aria-current={selectedTab === key ? 'page' : undefined}
                  aria-haspopup={isMore ? 'menu' : undefined}
                  aria-expanded={isMore ? isMoreOpen : undefined}
                  aria-controls={isMore ? 'nav-more-menu' : undefined}
                  title={isWideNav ? undefined : isExpanded ? undefined : label}
                  className={`relative z-10 h-full shrink-0 rounded-full px-3.5 text-[13px] lg:px-3 lg:text-[12.5px] xl:px-5 xl:text-sm font-semibold flex items-center justify-center whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090d] ${showPill
                      ? 'bg-white text-black shadow-md'
                      : slide
                        ? 'text-neutral-300'
                        : 'text-neutral-300 hover:text-white hover:bg-white/10 transition-[color] duration-200'
                    }`}
                >
                  <TabIcon size={18} strokeWidth={2.1} aria-hidden="true" className="shrink-0 lg:hidden" />

                  {/* Tablet: collapsed to 0fr for icon-only items, expands to
                      1fr on select. The duration matches the pill travel
                      exactly so both finish on the same frame. PC: every name
                      stays expanded (lg:grid-cols-[1fr]) and the white window
                      simply slides over the static labels. During a tablet
                      slide this copy is hidden: only the mirrored label inside
                      the travelling white window is visible, so the name cannot
                      appear at the destination before the pill gets there. */}
                  <span
                    aria-hidden="true"
                    style={{ transitionDuration: `${PILL_SLIDE_MS}ms`, transitionTimingFunction: PILL_EASE }}
                    className={`grid items-center overflow-hidden transition-[grid-template-columns,opacity] motion-reduce:transition-none lg:grid-cols-[1fr] lg:opacity-100 ${slide ? 'max-lg:invisible' : ''} ${isExpanded
                        ? 'grid-cols-[1fr] opacity-100'
                        : 'grid-cols-[0fr] opacity-0'
                      }`}
                  >
                    <span className="min-w-0 overflow-hidden">
                      <span className={`flex items-center pl-2 lg:pl-0 ${isMore ? 'gap-1' : ''}`}>
                        <span className="block">{label}</span>
                        {isMore && (
                          <ChevronDown
                            size={12}
                            strokeWidth={2.4}
                            aria-hidden="true"
                            className={`shrink-0 transition-transform duration-200 ${isMoreOpen ? 'rotate-180' : ''}`}
                          />
                        )}
                      </span>
                    </span>
                  </span>
                </button>
              );

              if (!isMore) return navButton;

              return (
                <div
                  key={key}
                  ref={moreRef}
                  className="relative h-full shrink-0"
                  onMouseEnter={handleMoreMouseEnter}
                  onMouseLeave={handleMoreMouseLeave}
                >
                  {navButton}

                  {isMoreOpen && moreMenuPos && typeof document !== 'undefined' && createPortal(
                    <div
                      ref={moreMenuRef}
                      id="nav-more-menu"
                      role="menu"
                      aria-label={t.nav.more}
                      aria-orientation="vertical"
                      onKeyDown={handleMoreMenuKeyDown}
                      onMouseEnter={handleMoreMouseEnter}
                      onMouseLeave={handleMoreMouseLeave}
                      style={{ left: moreMenuPos.left, top: moreMenuPos.top, width: MORE_MENU_WIDTH }}
                      className="fixed z-[100] pt-2.5"
                    >
                      <div className="nav-more-menu overflow-hidden rounded-[20px] p-3">
                        <div className="relative z-10 flex flex-col gap-0.5">
                          {moreNavItems.map(({ tab, label: itemLabel, Icon: ItemIcon }) => {
                            const isActive = activeTab === tab;
                            return (
                              <button
                                key={tab}
                                type="button"
                                role="menuitem"
                                aria-current={isActive ? 'page' : undefined}
                                onClick={() => selectMoreChild(tab)}
                                className="nav-more-item group/more flex w-full items-center justify-center gap-2 rounded-[10px] px-3 py-3 text-left outline-none transition-colors duration-150 hover:bg-white/[0.05] focus-visible:bg-white/[0.07] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/25"
                              >
                                <ItemIcon
                                  size={19}
                                  strokeWidth={1.8}
                                  aria-hidden="true"
                                  className={`shrink-0 transition-colors duration-150 ${isActive ? 'text-white/85' : 'text-white/40 group-hover/more:text-white/65'}`}
                                />
                                <span className="flex min-w-0 items-center gap-5">
                                  <span
                                    className={`truncate text-[14px] font-bold tracking-[-0.01em] transition-colors duration-150 ${isActive ? 'text-white' : 'text-white/75 group-hover/more:text-white'}`}
                                  >
                                    {itemLabel}
                                  </span>
                                  <span className="nav-new-pill" aria-hidden="true">
                                    <span className="nav-new-pill__text">New</span>
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>,
                    document.body
                  )}
                </div>
              );
            })}

            {/* HIDDEN METER - every name expanded, never painted. Measures the
                exact width an item will have at the end of the pill animation
                so the window can be aimed at it before the label transitions
                have finished. */}
            <span
              aria-hidden="true"
              className="pointer-events-none invisible absolute left-0 top-0 flex w-max items-center gap-1 p-1 whitespace-nowrap lg:gap-0.5 xl:gap-1"
            >
              {desktopNavItems.map(({ key, label, Icon: TabIcon }) => (
                <span
                  key={key}
                  ref={(el) => { meterRefs.current[key] = el; }}
                  className="flex h-[34px] shrink-0 items-center justify-center rounded-full px-3.5 text-[13px] font-semibold"
                >
                  <TabIcon size={18} strokeWidth={2.1} aria-hidden="true" className="shrink-0" />
                  <span ref={(el) => { meterLabelRefs.current[key] = el; }} className="flex items-center pl-2">
                    <span>{label}</span>
                    {key === 'more' && (
                      <ChevronDown size={12} strokeWidth={2.4} aria-hidden="true" className="ml-1 shrink-0" />
                    )}
                  </span>
                </span>
              ))}
            </span>

            {/* TRAVELLING PILL - always mounted (hidden at rest) so its mirrored
                names transition at the same instant as the real names. During
                a slide it is the only white pill: it lifts off the old item,
                travels and grows to the final expanded rect, then hands those
                identical pixels to the destination's own background. */}
            <span
              ref={overlayRef}
              aria-hidden="true"
              style={slide ? {
                transform: `translate(${slide.targetRect.x}px, ${slide.targetRect.y}px)`,
                width: slide.targetRect.width,
                height: slide.targetRect.height,
                opacity: 1,
                willChange: 'transform, width',
              } : {
                transform: 'translate(0px, 0px)',
                width: 0,
                height: 0,
                opacity: 0,
                willChange: 'transform, width',
              }}
              className="pointer-events-none absolute left-0 top-0 z-20 overflow-hidden rounded-full bg-white shadow-md"
            >
              <span
                ref={overlayContentRef}
                aria-hidden="true"
                style={{ transform: `translate(${-(slide?.targetRect.x ?? 0)}px, ${-(slide?.targetRect.y ?? 0)}px)` }}
                className="absolute left-0 top-0 flex w-max items-center gap-1 p-1 whitespace-nowrap lg:gap-0.5 xl:gap-1"
              >
                {desktopNavItems.map(({ key, label, Icon: TabIcon }) => (
                  <span
                    key={key}
                    className="flex h-[34px] shrink-0 items-center justify-center rounded-full px-3.5 text-[13px] font-semibold text-black lg:px-3 lg:text-[12.5px] xl:px-5 xl:text-sm"
                  >
                    <TabIcon size={18} strokeWidth={2.1} aria-hidden="true" className="shrink-0 lg:hidden" />
                    <span
                      aria-hidden="true"
                      style={{ transitionDuration: `${PILL_SLIDE_MS}ms`, transitionTimingFunction: PILL_EASE }}
                      className={`grid items-center overflow-hidden transition-[grid-template-columns,opacity] motion-reduce:transition-none lg:grid-cols-[1fr] lg:opacity-100 ${labelTab === key
                          ? 'grid-cols-[1fr] opacity-100'
                          : 'grid-cols-[0fr] opacity-0'
                        }`}
                    >
                      <span className="min-w-0 overflow-hidden">
                        <span className={`flex items-center pl-2 lg:pl-0 ${key === 'more' ? 'gap-1' : ''}`}>
                          <span className="block">{label}</span>
                          {key === 'more' && (
                            <ChevronDown size={12} strokeWidth={2.4} aria-hidden="true" className="shrink-0" />
                          )}
                        </span>
                      </span>
                    </span>
                  </span>
                ))}
              </span>
            </span>
          </nav>

          {/* RIGHT SIDE GROUP: connection badge + model downloads badge + settings gear */}
          <div className="pointer-events-auto relative ml-auto flex items-center gap-2 order-2 md:order-2">
            {/* OFFLINE / RECONNECTED BADGE */}
            {!isOnline ? (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-semibold backdrop-blur-md shadow-sm transition-all"
                title="Offline Mode - WebGPU & WebAssembly AI runs 100% locally on your device"
              >
                <WifiOff size={13} className="text-amber-400 animate-pulse shrink-0" />
                <span className="hidden sm:inline">Offline</span>
                <span className="sm:hidden">Offline</span>
              </div>
            ) : justReconnected ? (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#00FF85]/15 border border-[#00FF85]/30 text-[#00FF85] text-[11px] font-semibold backdrop-blur-md shadow-sm animate-fade-in"
                title="Online - Back online"
              >
                <Wifi size={13} className="text-[#00FF85] shrink-0" />
                <span className="hidden sm:inline">Online</span>
              </div>
            ) : null}

            {/* MODEL DOWNLOADS BADGE - only while models are transferring
                (mobile shows its compact twin beside the menu) */}
            {modelDownloads.length > 0 && (
              <div className="hidden md:block">
                <ModelDownloadIndicator items={modelDownloads} />
              </div>
            )}

            {/* SETTINGS GEAR ICON BUTTON */}
            <div className="relative" ref={settingsRef}>
              <button
                onClick={() => {
                  setIsSettingsOpen(!isSettingsOpen);
                  setIsLangOpen(false);
                }}
                className="hidden sm:flex w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-xl text-white items-center justify-center transition-all shadow-xl active:scale-95"
                title="Settings & Preferences"
                aria-label="Settings and Preferences"
              >
                <Icon className='text-gray-300' name="settings" size={19} />
              </button>

              {/* SETTINGS DROPDOWN MENU */}
              {isSettingsOpen && (
                <div className="absolute right-0 mt-2.5 w-72 rounded-2xl bg-[#121218]/95 backdrop-blur-xl border border-white/15 p-3 shadow-2xl z-50 animate-fade-in flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => { setIsSettingsOpen(false); requestDisplayNameEdit(); }}
                    className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.035] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.07]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-sky-200/20 bg-sky-200/[0.08] text-sm font-semibold text-sky-100" aria-hidden="true">
                      {displayName.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-white/90">{displayName}</span>
                      <span className="mt-0.5 block text-[10px] text-white/40">Display name</span>
                    </span>
                    <Pencil size={14} className="shrink-0 text-white/45" aria-hidden="true" />
                  </button>
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-200/70">
                      <Cpu size={12} /> {t.nav.processingEngines} <span className="ml-auto h-px flex-1 bg-gradient-to-r from-violet-300/20 to-transparent" />
                    </div>
                    <div className="space-y-1 rounded-xl border border-white/[0.07] bg-black/25 px-2.5 py-2">
                      <div className="settings-row-enter engine-row-shell" style={{ animationDelay: '55ms' }}><EngineRow label={t.nav.upscaler} engine={upscalerEngine} /></div>
                      <div className="settings-row-enter engine-row-shell" style={{ animationDelay: '105ms' }}><EngineRow label={t.nav.bgRemove} engine={bgEngine} /></div>
                      <div className="my-1 h-px bg-white/[0.06]" aria-hidden="true" />
                      <div className="settings-row-enter engine-row-shell" style={{ animationDelay: '155ms' }}><EngineRow label={t.nav.objectRemover} engine={aiStudioEngines.objectRemover} idleLabel={t.nav.notLoaded} idleHint="Model not loaded yet — it will run on the fastest available engine when you use this tool" /></div>
                      <div className="settings-row-enter engine-row-shell" style={{ animationDelay: '205ms' }}><EngineRow label={t.nav.faceEnhancer} engine={aiStudioEngines.faceEnhancer} idleLabel={t.nav.notLoaded} idleHint="Model not loaded yet — it will run on the fastest available engine when you use this tool" /></div>
                      <div className="settings-row-enter engine-row-shell" style={{ animationDelay: '255ms' }}><EngineRow label={t.nav.photoColorizer} engine={aiStudioEngines.photoColorizer} idleLabel={t.nav.notLoaded} idleHint="Model not loaded yet — it will run on the fastest available engine when you use this tool" /></div>
                    </div>
                    <div className="settings-row-enter mt-1.5 flex items-center justify-between rounded-xl border border-violet-200/[0.13] bg-gradient-to-r from-violet-300/[0.08] via-white/[0.035] to-teal-200/[0.06] px-2.5 py-1.5" style={{ animationDelay: '305ms' }}>
                      <span className="flex items-center gap-1.5 text-[11px] font-medium text-white/70"><Gauge size={13} className="text-violet-200/70" />{t.nav.webgpuSupport}</span>
                      <span className={`text-[10px] font-semibold ${webgpuAvailable === null ? 'text-white/40' : webgpuAvailable ? 'text-emerald-300' : 'text-sky-300'}`}>
                        {webgpuAvailable === null ? t.nav.checking : webgpuAvailable ? t.nav.available : t.nav.unavailable}
                      </span>
                    </div>
                    <p className="mt-1.5 px-0.5 text-[9.5px] leading-relaxed text-white/35">{modelStatus}</p>
                  </div>

                  <div className="settings-row-enter grid grid-cols-2 gap-1.5 pt-1.5" style={{ animationDelay: '355ms' }}>
                    <button
                      type="button"
                      onClick={onClearModelCache}
                      disabled={isClearingModelCache || !canClearModelCache}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-2 py-2 text-center text-[11px] font-medium text-white/70 hover:bg-white/[0.08] hover:text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                      title={!canClearModelCache && !isClearingModelCache ? (t.nav?.noModelsCached || 'No models currently cached') : t.nav.clearModelsDesc}
                    >
                      <Trash2 size={13} className="shrink-0 text-white/50" />
                      <span className="truncate">{isClearingModelCache ? t.nav.clearing : t.nav.clearModels}</span>
                    </button>
                    <Link
                      href={"/blog/enable_webgpu_guide_b5c9e8"}
                      onClick={() => setIsSettingsOpen(false)}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-violet-400/20 bg-violet-400/[0.07] px-2 py-2 text-center text-[11px] font-medium text-violet-200 hover:bg-violet-400/[0.14] hover:text-violet-100 transition-colors"
                      title={t.nav.learnWebgpu}
                    >
                      <ExternalLink size={13} className="shrink-0 text-violet-300" />
                      <span className="truncate">{t.nav.learnWebgpu}</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* LANGUAGE SELECTOR PILL BUTTON (Desktop/tablet >= md only; mobile uses drawer buttons) */}
            <div className="relative hidden md:block" ref={langRef}>
              <button
                type="button"
                onClick={() => {
                  setIsLangOpen(!isLangOpen);
                  setIsSettingsOpen(false);
                }}
                className="flex items-center gap-1.5 h-10 sm:h-11 px-3 sm:px-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-xl text-white transition-all shadow-xl active:scale-95 text-xs font-semibold"
                title="Select Language"
                aria-label="Select Language"
                aria-expanded={isLangOpen}
              >
                <Languages size={16} className="text-gray-300 shrink-0" />
                <span className="font-bold tracking-wider text-white/95 text-xs sm:text-[13px]">
                  {(currentLang || 'en').toUpperCase()}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-gray-400 shrink-0 transition-transform duration-200 ${isLangOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {/* LANGUAGE DROPDOWN MENU */}
              {isLangOpen && (
                <LanguageMenu
                  currentLang={currentLang || 'en'}
                  selectLabel={t.nav.selectLanguage}
                  soonLabel={t.common.soon}
                  onSelect={handleLanguageChange}
                  className="absolute right-0 top-full mt-2.5 z-50 w-48"
                />
              )}
            </div>
          </div>

        </div>
      </header>

    </>
  );
}
