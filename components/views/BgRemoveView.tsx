'use client';

import { useCallback, useEffect } from 'react';
import { useApp } from '../AppProvider';
import Footer from '../Footer';
import BGRemoveWorkspace from '../BGRemoveWorkspace';
import Bgmarquee from '../bgremove/Bgmarquee';
import { BgSampleGallery, BgShowcase, BgPipeline, BgPrecision, BgFaq } from '../bgremove/BgSections';
import DeviceRecommendationNotice from '../DeviceRecommendationNotice';
import { bgRemoverService } from '../../services/bgRemoverService';
import { useWorkspaceHandoff } from '@/hooks/useWorkspaceHandoff';

export default function BgRemoveView() {
  const {
    navigateTo,
    addToast,
    bgJobs,
    setBgJobs,
    handleBGFiles,
    openPicker,
    setBgEngine,
    setBgWebgpuAvailable,
    loadBgSample,
  } = useApp();

  // An image sent from another workspace opens straight into the cutout tool.
  useWorkspaceHandoff((file) => handleBGFiles([file]));

  // Leaving the BG Remover tab should not leave the model's WASM/GPU arena
  // resident in the renderer; the weights stay cached for an instant reload.
  useEffect(() => () => bgRemoverService.recycleIdleWorker(), []);

  // Stable identity: an inline callback here re-ran the workspace init effect
  // on every provider render, which could restart the model download right
  // after the user cleared the cache.
  const handleEngineReport = useCallback(
    (engine: 'wasm' | 'webgpu', webgpuAvailable: boolean) => {
      setBgEngine(engine);
      setBgWebgpuAvailable(webgpuAvailable);
    },
    [setBgEngine, setBgWebgpuAvailable]
  );

  return (
    <div className={`px-design-page flex w-full min-h-[calc(100vh-72px)] bg-[#090909] text-white ${bgJobs.length > 0 ? 'flex-col' : 'flex-col gap-8 px-2'}`}>
      {bgJobs.length === 0 && <DeviceRecommendationNotice tool="bg_remove" />}

      <div className={bgJobs.length > 0 ? 'w-full min-w-0' : 'mx-auto w-full max-w-[1280px] px-2 sm:px-4 lg:px-6'}>
        <BGRemoveWorkspace
          jobs={bgJobs}
          setJobs={setBgJobs}
          addToast={addToast}
          onFileAdd={handleBGFiles}
          onOpenPicker={openPicker}
          onEngineReport={handleEngineReport}
        />
      </div>
      {bgJobs.length === 0 && (
        <>
          <BgShowcase />
          <Bgmarquee />
          <BgPipeline />
          <BgPrecision />
          <BgSampleGallery onLoadSample={loadBgSample} />
          <BgFaq />
        </>
      )}
      {bgJobs.length === 0 && <Footer onTabChange={navigateTo} />}
    </div>
  );
}
