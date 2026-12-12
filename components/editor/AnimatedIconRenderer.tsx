'use client';

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { KineticIcon } from 'kineticons';
import type { IconDef } from '@kineticons/core';
import type { AnimatedIconSpec } from '@/lib/studioTypes';
import {
  type AnimateIconRefHandle,
  type KubaiJsonIconData,
  customizeMeteoconSvg,
  getCachedAnimateIconComponent,
  getCachedKineticonDef,
  getCachedKubaiIconData,
  getCachedMeteoconSvgRaw,
  getCachedUseAnimationsRuntime,
  loadAnimateIconComponent,
  loadKineticonDef,
  loadKubaiIconData,
  loadMeteoconSvgRaw,
  loadUseAnimationsRuntime,
  meteoconStyleForVariant,
} from '@/lib/animatedIcons';

interface AnimatedIconRendererProps {
  spec: AnimatedIconSpec;
  color: string;
  sizePx?: number;
  layerId?: string;
  className?: string;
  /** Override trigger (e.g., use 'hover' in library grid tiles to save CPU) */
  overrideTrigger?: AnimatedIconSpec['trigger'];
}

export default function AnimatedIconRenderer({
  spec,
  color,
  sizePx = 48,
  layerId,
  className = '',
  overrideTrigger,
}: AnimatedIconRendererProps) {
  const trigger = overrideTrigger ?? spec.trigger;
  const speed = Math.max(0.25, spec.speed || 1);
  const effectiveSize = Math.max(16, Math.round(sizePx));
  const instanceUid = useId();
  const meteoconStyle = meteoconStyleForVariant(spec.variant);

  const [kiDef, setKiDef] = useState<IconDef | null>(() =>
    spec.source === 'kineticons' ? getCachedKineticonDef(spec.packageKey) : null
  );
  const [kubaiData, setKubaiData] = useState<KubaiJsonIconData | null>(() =>
    spec.source === 'kubai' ? getCachedKubaiIconData(spec.packageKey) : null
  );
  const [meteoconRaw, setMeteoconRaw] = useState<string | null>(() =>
    spec.source === 'meteocons' ? getCachedMeteoconSvgRaw(spec.packageKey, meteoconStyle) : null
  );
  const [hovered, setHovered] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [ruaState, setRuaState] = useState<{
    UseAnimations: typeof import('react-useanimations').default;
    animation: import('react-useanimations').Animation;
  } | null>(() => {
    if (spec.source !== 'useanimations') return null;
    const rt = getCachedUseAnimationsRuntime();
    const anim = rt?.icons[spec.packageKey];
    return rt && anim ? { UseAnimations: rt.UseAnimations, animation: anim } : null;
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [AnimateComp, setAnimateComp] = useState<React.ForwardRefExoticComponent<any> | null>(() =>
    spec.source === 'animateicons-lucide' || spec.source === 'animateicons-huge'
      ? getCachedAnimateIconComponent(spec.source, spec.packageKey)
      : null
  );

  const animateRef = useRef<AnimateIconRefHandle | null>(null);
  const prevIdentityRef = useRef(`${spec.source}:${spec.packageKey}`);

  useEffect(() => {
    let cancelled = false;
    const identity = `${spec.source}:${spec.packageKey}`;
    const identityChanged = prevIdentityRef.current !== identity;
    prevIdentityRef.current = identity;
    setLoadFailed(false);

    if (identityChanged) {
      setKiDef(null);
      setKubaiData(null);
      setMeteoconRaw(null);
      setRuaState(null);
      setAnimateComp(null);
    }

    if (spec.source === 'kineticons') {
      const cached = getCachedKineticonDef(spec.packageKey);
      if (cached) {
        setKiDef(cached);
        return undefined;
      }
      void loadKineticonDef(spec.packageKey)
        .then((def) => {
          if (cancelled) return;
          if (def) setKiDef(def);
          else setLoadFailed(true);
        })
        .catch(() => {
          if (!cancelled) setLoadFailed(true);
        });
    } else if (spec.source === 'kubai') {
      const cached = getCachedKubaiIconData(spec.packageKey);
      if (cached) {
        setKubaiData(cached);
        return undefined;
      }
      void loadKubaiIconData(spec.packageKey)
        .then((data) => {
          if (cancelled) return;
          if (data) setKubaiData(data);
          else setLoadFailed(true);
        })
        .catch(() => {
          if (!cancelled) setLoadFailed(true);
        });
    } else if (spec.source === 'meteocons') {
      const cached = getCachedMeteoconSvgRaw(spec.packageKey, meteoconStyle);
      if (cached) {
        setMeteoconRaw(cached);
        return undefined;
      }
      void loadMeteoconSvgRaw(spec.packageKey, meteoconStyle)
        .then((svg) => {
          if (cancelled) return;
          if (svg) setMeteoconRaw(svg);
          else setLoadFailed(true);
        })
        .catch(() => {
          if (!cancelled) setLoadFailed(true);
        });
    } else if (spec.source === 'useanimations') {
      const cachedRt = getCachedUseAnimationsRuntime();
      const cachedAnim = cachedRt?.icons[spec.packageKey];
      if (cachedRt && cachedAnim) {
        setRuaState({ UseAnimations: cachedRt.UseAnimations, animation: cachedAnim });
        return undefined;
      }
      void loadUseAnimationsRuntime()
        .then((rt) => {
          if (cancelled) return;
          const anim = rt?.icons[spec.packageKey];
          if (rt && anim) setRuaState({ UseAnimations: rt.UseAnimations, animation: anim });
          else setLoadFailed(true);
        })
        .catch(() => {
          if (!cancelled) setLoadFailed(true);
        });
    } else {
      const cachedComp = getCachedAnimateIconComponent(spec.source, spec.packageKey);
      if (cachedComp) {
        setAnimateComp(() => cachedComp);
        return undefined;
      }
      void loadAnimateIconComponent(spec.source, spec.packageKey)
        .then((Comp) => {
          if (cancelled) return;
          if (Comp) setAnimateComp(() => Comp);
          else setLoadFailed(true);
        })
        .catch(() => {
          if (!cancelled) setLoadFailed(true);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [meteoconStyle, spec.packageKey, spec.source]);

  // Trigger loop / none behavior on @animateicons/react
  useEffect(() => {
    if (!AnimateComp) return;
    if (trigger === 'none') {
      animateRef.current?.stopAnimation();
      return;
    }
    if (trigger === 'loop') {
      const raf = window.requestAnimationFrame(() => {
        animateRef.current?.startAnimation();
      });
      const beatMs = Math.max(550, Math.round(1800 / speed));
      const timer = window.setInterval(() => {
        animateRef.current?.startAnimation();
      }, beatMs);
      return () => {
        window.cancelAnimationFrame(raf);
        window.clearInterval(timer);
      };
    }
    return undefined;
  }, [AnimateComp, speed, trigger]);

  const wrapperStyle: CSSProperties = {
    color,
    ...(spec.secondaryColor ? { ['--studio-ki-tone' as string]: spec.secondaryColor } : {}),
    ['--ki-in' as string]: `${Math.round(460 / speed)}ms`,
    ['--ki-out' as string]: `${Math.round(260 / speed)}ms`,
  };

  const hasSecondaryTone = Boolean(spec.secondaryColor && spec.source === 'kineticons');
  const safeScope = `${(layerId || instanceUid).replace(/[^a-z0-9_-]/gi, '')}-${spec.packageKey}`;

  return (
    <div
      data-animated-icon-root="true"
      data-animated-icon-layer={layerId}
      className={`flex h-full w-full min-h-0 min-w-0 items-center justify-center ${
        hasSecondaryTone ? 'studio-ki-secondary' : ''
      } ${className}`}
      style={wrapperStyle}
      onMouseEnter={() => {
        setHovered(true);
        if (trigger === 'hover') animateRef.current?.startAnimation();
      }}
      onMouseLeave={() => {
        setHovered(false);
        if (trigger === 'hover') animateRef.current?.stopAnimation();
      }}
    >
      {spec.source === 'kineticons' && kiDef ? (
        <KineticIcon
          icon={kiDef}
          variant={spec.variant}
          size="100%"
          strokeWidth={spec.strokeWidth || 1.75}
          trigger={trigger === 'none' ? 'none' : trigger === 'hover' ? 'hover' : 'loop'}
          loopEvery={Math.max(400, Math.round(1800 / speed))}
          style={{ width: '100%', height: '100%' }}
        />
      ) : spec.source === 'kubai' && kubaiData ? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox={kubaiData.viewBox || '0 -3 31 31'}
          width="100%"
          height="100%"
          fill="none"
          overflow="visible"
          aria-hidden="true"
          className={`kubai-icon kubai-icon-${kubaiData.name} ${
            trigger === 'loop'
              ? 'studio-kubai-loop'
              : trigger === 'hover'
                ? 'studio-kubai-hover'
                : ''
          }`}
          style={{
            ...(spec.variant === 'outline'
              ? {
                  ['--ki-c' as string]: 'color-mix(in srgb,currentColor 90%,#fff)',
                  ['--ki-e' as string]: 'color-mix(in srgb,currentColor 84%,#000)',
                  ['--ki-w' as string]: 'color-mix(in srgb,currentColor 65%,#000)',
                  ['--ki-l' as string]: '72%',
                }
              : {
                  ['--ki-c' as string]: 'initial',
                  ['--ki-e' as string]: 'initial',
                  ['--ki-w' as string]: 'initial',
                  ['--ki-l' as string]: 'initial',
                }),
            color,
            ...((spec.secondaryColor || kubaiData.tone)
              ? { ['--ki-b' as string]: spec.secondaryColor || kubaiData.tone }
              : {}),
            animationDuration: `${(1.8 / speed).toFixed(2)}s`,
            width: '100%',
            height: '100%',
          }}
          dangerouslySetInnerHTML={{
            __html: (kubaiData.markup || '').replace(/__K__/g, safeScope),
          }}
        />
      ) : spec.source === 'meteocons' && meteoconRaw ? (
        <div
          className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
          dangerouslySetInnerHTML={{
            __html: customizeMeteoconSvg(meteoconRaw, {
              sizeCss: '100%',
              color,
              style: meteoconStyle,
              animated: trigger === 'loop' || (trigger === 'hover' && hovered),
              speed,
              uniqueScope: safeScope,
            }),
          }}
        />
      ) : spec.source === 'useanimations' && ruaState ? (
        <ruaState.UseAnimations
          key={`${spec.packageKey}-${trigger}-${color}-${spec.secondaryColor || ''}-${speed}`}
          animation={ruaState.animation}
          size={effectiveSize}
          strokeColor={color}
          fillColor={spec.secondaryColor || color}
          speed={speed}
          autoplay={trigger === 'loop'}
          loop={trigger === 'loop'}
          interaction={
            trigger === 'loop' ? 'loop' : trigger === 'hover' ? 'hover-loop' : 'hover'
          }
          style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        />
      ) : AnimateComp ? (
        <AnimateComp
          ref={animateRef}
          size={effectiveSize}
          color={color}
          duration={1 / speed}
          isAnimated={trigger !== 'none'}
          className="h-full w-full"
        />
      ) : loadFailed ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-full w-full opacity-70"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" />
        </svg>
      ) : (
        <span
          aria-hidden="true"
          className="block h-5 w-5 animate-pulse rounded-full border border-current/25 bg-current/15"
        />
      )}
    </div>
  );
}
