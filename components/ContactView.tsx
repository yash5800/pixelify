"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import {
  Lightbulb,
  Bug,
  ShieldCheck,
  Code2,
  MessageSquare,
} from "lucide-react";
import { FeedbackForm } from "@/components/FeedbackSection";

const SUPPORT_ITEMS = [
  {
    icon: Lightbulb,
    title: "Feature requests & ideas",
    description:
      "Have an idea to make Pixelify better? We love hearing community suggestions.",
  },
  {
    icon: Bug,
    title: "Bug & error reporting",
    description:
      "Encountered an issue? Tell us your browser (Chrome, Edge, Safari) and what happened.",
  },
  {
    icon: ShieldCheck,
    title: "Private & secure",
    description:
      "Your message is delivered straight to the engineers. Images are never sent or stored.",
  },
];

export default function ContactView() {
  return (
    <main className="px-design-page relative min-h-screen bg-[#090909] text-white flex flex-col justify-between overflow-x-hidden selection:bg-[#0099ff]/25 selection:text-white">
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-6 sm:px-8 sm:py-8 lg:px-10">
        {/* Main Content: Left Form + Right Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start flex-1 pt-2 sm:pt-4">
          {/* Left Form Column */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
            className="lg:col-span-7 flex flex-col"
          >
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141414] border border-[#262626] text-[11px] font-mono uppercase tracking-[0.14em] text-[#999999] mb-3">
                <MessageSquare className="h-3 w-3 text-[#0099ff]" />
                <span>Support & Feedback</span>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-tight text-white leading-tight">
                Share your thoughts
              </h1>

              <p className="mt-2 text-sm text-[#999999] leading-relaxed max-w-lg">
                Have an idea, found an issue, or want to say hello? Drop us a note below.
              </p>
            </div>

            {/* Form Card */}
            <div className="rounded-[20px] border border-[#262626] bg-[#141414] p-5 sm:p-7 shadow-xl shadow-black/40">
              <FeedbackForm standalone />
            </div>
          </motion.section>

          {/* Right Reference Sidebar - positioned below heading to align with the form card */}
          {/* NOTE: You can adjust `lg:pt-28` higher or lower (e.g. lg:pt-20, lg:pt-24, lg:pt-32) to move this section down or up on desktop */}
          <motion.aside
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.32, delay: 0.06, ease: [0.23, 1, 0.32, 1] }}
            className="lg:col-span-5 flex flex-col gap-3.5 lg:pt-28"
          >
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#999999] mb-0.5">
              Helpful notes
            </div>

            {SUPPORT_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#262626] bg-[#141414] p-4 transition-[border-color,background-color] duration-150 hover:border-[#383838] hover:bg-[#1c1c1c]"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-7 w-7 rounded-lg bg-[#1c1c1c] border border-[#262626] flex items-center justify-center text-white shrink-0 mt-0.5">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-xs font-semibold text-white">
                        {item.title}
                      </h2>
                      <p className="mt-1 text-xs text-[#999999] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Indie note */}
            <div className="mt-2 rounded-2xl border border-[#262626] bg-[#141414] p-3.5 flex items-center gap-3">
              <div className="h-7 w-7 rounded-full bg-[#1c1c1c] border border-[#262626] flex items-center justify-center text-[#0099ff] shrink-0">
                <Code2 className="h-3.5 w-3.5" />
              </div>
              <p className="text-xs text-[#999999] leading-relaxed">
                Made by independent developers. Your feedback directly shapes the next release.
              </p>
            </div>
          </motion.aside>
        </div>

        {/* Clean Footer */}
        <footer className="mt-12 sm:mt-16 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#1a1a1a] pt-6 pb-2 text-xs text-[#999999]">
          <div className="flex items-center gap-3">
            <span>© 2026 PIXELIFY</span>
            <span>•</span>
            <Link href="/privacy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <span>•</span>
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms of Service
            </Link>
          </div>

          <span className="text-[11px] text-[#737373]">
            Local browser AI photo editor
          </span>
        </footer>
      </div>
    </main>
  );
}
