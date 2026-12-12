import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { useApp } from './AppProvider';
import { useTranslation } from '@/locales';

interface BGRemoverSectionProps {
    onLaunchBGRemove: () => void;
}

export default function BGRemoverSection({ onLaunchBGRemove }: BGRemoverSectionProps) {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState(0);
    const [isHovered, setIsHovered] = useState(false);
    const [userInteracted, setUserInteracted] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);
    const inView = useInView(cardRef, { amount: 0.35, once: false });
    const { warmup } = useApp();

    useEffect(() => {
        if (inView && !userInteracted) {
            const timer = setTimeout(() => {
                setIsHovered(true);
            }, 450);
            return () => clearTimeout(timer);
        } else if (!inView && !userInteracted) {
            setIsHovered(false);
        }
    }, [inView, userInteracted]);

    return (
        <section className="w-full bg-transparent py-10 sm:py-12 lg:py-14 relative z-20 overflow-hidden">
            {/* Scoped styles replicating the exact 3D tilt & pop-out animation from ztest.html */}
            <style dangerouslySetInnerHTML={{ __html: `
        .bgr-3d-wrapper {
          position: relative;
          height: 360px;
          width: 100%;
          max-width: 320px;
          display: flex;
          align-items: center;
          justify-content: center;
          perspective: 900px;
        }

        @media (min-width: 480px) {
          .bgr-3d-wrapper {
            height: 440px;
            max-width: 400px;
          }
        }

        @media (min-width: 640px) {
          .bgr-3d-wrapper {
            height: 560px;
            max-width: 480px;
          }
        }

        .bgr-3d-card {
          position: relative;
          height: 100%;
          width: 90%;
          text-align: center;
          transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), filter 0.35s ease, height 0.35s ease;
          border-radius: 24px;
        }

        .bgr-3d-wrapper:hover .bgr-3d-card,
        .bgr-3d-wrapper.is-hovered .bgr-3d-card {
          transform: rotateX(48deg);
          transform-origin: bottom;
          filter: brightness(30%);
          height: 98%;
        }

        .bgr-3d-card img {
          height: 100%;
          width: 100%;
          border: 2px solid #fff;
          border-radius: 24px;
          object-fit: cover;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(0, 0, 0, 0.04);
        }

        .bgr-3d-popup {
          position: absolute;
          height: 100%;
          width: 100%;
          pointer-events: none;
        }

        .bgr-3d-popup img {
          position: absolute;
          height: 82%;
          top: 50%;
          left: 50%;
          opacity: 0;
          transform: translate(-50%, -50%) scale(0.72);
          transition: transform 0.45s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.35s ease;
          transition-delay: 0s;
          filter: drop-shadow(0 25px 35px rgba(0, 0, 0, 0.65));
        }

        .bgr-3d-wrapper:hover .bgr-3d-popup img,
        .bgr-3d-wrapper.is-hovered .bgr-3d-popup img {
          transform: translate(-50%, -50%) scale(1.2);
          transition-delay: 0.15s;
          opacity: 1;
        }
      `}} />

            <div className="fh-container flex flex-col gap-6 sm:gap-8 lg:gap-5">
                {/* ========================================================================= */}
                {/* SECTION HEADING: LEFT-ALIGNED WITH ABRIL FATFACE FONT                     */}
                {/* ========================================================================= */}
                <div className="flex flex-col items-start justify-start text-left">
                    <p className="fh-eyebrow mb-2">The Tools</p>
                    <h2 className="text-2xl sm:text-3xl lg:text-[34px] xl:text-[38px] font-normal text-white leading-tight" style={{ fontFamily: "'Abril Fatface', cursive, serif" }}>
                        {t.bgRemoverSection?.titlePrefix || 'Precision Background Removal'}{' '}
                        <span className="text-[#0099ff]" style={{ fontFamily: "'Abril Fatface', cursive, serif" }}>
                            {t.bgRemoverSection?.titleSuffix || 'with AI'}
                        </span>
                    </h2>
                </div>

                {/* ========================================================================= */}
                {/* 2-COLUMN CONTENT GRID                                                     */}
                {/* ========================================================================= */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16 items-center">
                    {/* ========================================================================= */}
                    {/* LEFT COLUMN: 3 TIERED STATEMENTS MATCHING REFERENCE UI */}
                    {/* ========================================================================= */}
                    <div className="lg:col-span-6 flex flex-col gap-6 sm:gap-10">
                        {/* 3 Tiered Headline Items */}
                        <div className="flex flex-col gap-5 sm:gap-8">
                            {/* Item 1 - Active Highlighted */}
                            <div
                                onClick={() => setActiveTab(0)}
                                className="cursor-pointer transition-all duration-300 select-none group"
                            >
                                <h3
                                    className={`text-xl sm:text-2xl lg:text-[32px] xl:text-[36px] font-semibold tracking-tight transition-colors duration-300 leading-tight ${activeTab === 0 ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                                        }`}
                                >
                                    <span className={activeTab === 0 ? 'text-[#0099ff]' : ''}>{t.bgRemoverSection?.item1TitleLead || '100% Free'} </span>{t.bgRemoverSection?.item1TitleTail || 'and unlimited.'}
                                </h3>
                                {activeTab === 0 && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.3 }}
                                        className="mt-3 flex flex-col gap-2 sm:gap-3 max-w-lg"
                                    >
                                        <p className="text-xs sm:text-sm lg:text-base text-neutral-400 font-normal leading-relaxed">
                                            {t.bgRemoverSection?.item1Desc || 'Remove backgrounds from portraits, product photos, and complex images in seconds. No tedious manual selection or paid credits required.'}
                                        </p>
                                    </motion.div>
                                )}
                            </div>

                            {/* Item 2 */}
                            <div
                                onClick={() => setActiveTab(1)}
                                className="cursor-pointer transition-all duration-300 select-none group"
                            >
                                <h3
                                    className={`text-xl sm:text-2xl lg:text-[32px] xl:text-[36px] font-semibold tracking-tight transition-colors duration-300 leading-tight ${activeTab === 1 ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                                        }`}
                                >
                                    <span className={activeTab === 1 ? 'text-[#0099ff]' : ''}>{t.bgRemoverSection?.item2TitleLead || 'On-Device Privacy'}</span> {t.bgRemoverSection?.item2TitleTail || 'with zero cloud uploads.'}
                                </h3>
                                {activeTab === 1 && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.3 }}
                                        className="mt-3 flex flex-col gap-2 sm:gap-3 max-w-lg"
                                    >
                                        <p className="text-xs sm:text-sm lg:text-base text-neutral-400 font-normal leading-relaxed">
                                            {t.bgRemoverSection?.item2Desc || 'Your images stay on your device while the AI processes them in your browser. Enjoy a more private workflow without uploading photos to a server.'}
                                        </p>
                                    </motion.div>
                                )}
                            </div>

                            {/* Item 3 */}
                            <div
                                onClick={() => setActiveTab(2)}
                                className="cursor-pointer transition-all duration-300 select-none group"
                            >
                                <h3
                                    className={`text-xl sm:text-2xl lg:text-[32px] xl:text-[36px] font-semibold tracking-tight transition-colors duration-300 leading-tight ${activeTab === 2 ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                                        }`}
                                >
                                    <span className={activeTab === 2 ? 'text-[#0099ff]' : ''}>{t.bgRemoverSection?.item3TitleLead || 'Custom Backdrops'}</span> {t.bgRemoverSection?.item3TitleTail || '& full original resolution export.'}
                                </h3>
                                {activeTab === 2 && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.3 }}
                                        className="mt-3 flex flex-col gap-2 sm:gap-3 max-w-lg"
                                    >
                                        <p className="text-xs sm:text-sm lg:text-base text-neutral-400 font-normal leading-relaxed">
                                            {t.bgRemoverSection?.item3Desc || 'Download crisp transparent PNG cutouts or give your images a new background. Export at the original image dimensions, ready for websites, stores, and creative projects.'}
                                        </p>
                                    </motion.div>
                                )}
                            </div>
                        </div>

                        {/* Action CTA Button (Desktop only, positioned under text) */}
                        <div className="hidden lg:flex pt-1 sm:pt-2 lg:pt-2 flex-col sm:flex-row items-center lg:items-start gap-3 sm:gap-4 w-full sm:w-auto">
                            <button
                                onClick={onLaunchBGRemove}
                                onMouseEnter={() => warmup('bg_remove')}
                                className="w-fit justify-center px-6 py-3.5 rounded-full bg-white hover:bg-neutral-200 text-black font-semibold text-sm shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-300 flex items-center gap-2 group cursor-pointer"
                            >
                                <span>{t.bgRemoverSection?.exploreButton || 'Explore BG Remover'}</span>
                                <span className="text-[#0099ff] group-hover:translate-x-1 transition-transform">→</span>
                            </button>
                        </div>
                    </div>

                    {/* ========================================================================= */}
                    {/* RIGHT COLUMN: EXACT 3D POP-OUT CUTOUT ANIMATION FROM ztest.html           */}
                    {/* ========================================================================= */}
                    <div className="lg:col-span-6 flex flex-col items-center justify-center p-2 sm:p-4 lg:p-6 gap-5 sm:gap-6">
                        <div
                            ref={cardRef}
                            onClick={() => {
                                setUserInteracted(true);
                                setIsHovered(!isHovered);
                            }}
                            onMouseEnter={() => {
                                setUserInteracted(true);
                                setIsHovered(true);
                            }}
                            onMouseLeave={() => {
                                setUserInteracted(true);
                                setIsHovered(false);
                            }}
                            className={`bgr-3d-wrapper cursor-pointer select-none ${isHovered ? 'is-hovered' : ''}`}
                        >
                            {/* Tilt Card (Original Photo) */}
                            <div className="bgr-3d-card">
                                <img src="/home/bgremover/bg-img.webp" alt="Original Photo" />
                            </div>

                            {/* Popup Cutout (Background Removed PNG) */}
                            <div className="bgr-3d-popup">
                                <img src="/home/bgremover/bg-removed.webp" alt="Background Removed Cutout" />
                            </div>
                        </div>

                        {/* Mobile Action CTA Button (below image on mobile) */}
                        <div className="flex lg:hidden justify-center w-full z-20">
                            <button
                                onClick={onLaunchBGRemove}
                                onMouseEnter={() => warmup('bg_remove')}
                                onTouchStart={() => warmup('bg_remove')}
                                className="w-fit justify-center px-6 py-3.5 rounded-full bg-white hover:bg-neutral-200 text-black font-semibold text-sm shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-300 flex items-center gap-2 group cursor-pointer"
                            >
                                <span>{t.bgRemoverSection?.exploreButton || 'Explore BG Remover'}</span>
                                <span className="text-[#0099ff] group-hover:translate-x-1 transition-transform">→</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
