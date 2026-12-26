'use client';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  variant?: 'white' | 'blue' | 'purple';
  disabled?: boolean;
  className?: string;
}

/**
 * Standardized pill toggle switch (24 × 40px, 1.67:1 ratio).
 * Borderless box math for uniform 2px inset on all sides:
 * - Track: 40 × 24px (no border eating content width)
 * - Knob:  20 × 20px positioned at left: 2px, top: 2px
 * - Travel: 40 - 2 - 20 - 2 = 16px
 */
export default function ToggleSwitch({
  checked,
  onChange,
  ariaLabel,
  variant = 'white',
  disabled = false,
  className = '',
}: ToggleSwitchProps) {
  const trackCls = checked
    ? variant === 'blue'
      ? 'bg-[#0099ff]'
      : variant === 'purple'
        ? 'bg-[#a855f7]'
        : 'bg-white'
    : 'bg-[#2a2a30] ring-1 ring-inset ring-white/10';

  const knobCls = checked
    ? variant === 'white'
      ? 'translate-x-[16px] bg-[#0a0a0c]'
      : 'translate-x-[16px] bg-white'
    : 'translate-x-0 bg-[#a1a1aa]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`studio-no-focus-ring relative inline-flex h-[24px] w-[40px] shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-40 ${trackCls} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-[2px] top-[2px] h-[20px] w-[20px] rounded-full transition-transform duration-150 ease-out ${knobCls}`}
      />
    </button>
  );
}
