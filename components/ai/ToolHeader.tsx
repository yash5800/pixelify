'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface ToolHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  icon: ReactNode;
  meta?: ReactNode;
}

export default function ToolHeader({
  eyebrow,
  title,
  description,
  icon,
  meta,
}: ToolHeaderProps) {
  const reduced = useReducedMotion();

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-3xl"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-[#00FF85]/20 bg-[#00FF85]/[0.07] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#00FF85]">
          {icon}
          {eyebrow}
        </span>
        <h1 className="mt-5 text-[clamp(2rem,5vw,3.4rem)] font-semibold leading-[0.95] tracking-[-0.055em] text-white">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-400 sm:text-[15px]">
          {description}
        </p>
      </motion.div>

      {meta ? (
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end"
        >
          {meta}
        </motion.div>
      ) : null}
    </div>
  );
}
