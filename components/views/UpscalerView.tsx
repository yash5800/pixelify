'use client';

import DeviceRecommendationNotice from '../DeviceRecommendationNotice';
import AiStudioUpload from '../ai/AiStudioUpload';
import UpscaleWorkspace from '../UpscaleWorkspace';
import UpscaleShowcase from '../upscaler/UpscaleShowcase';
import UpscaleShowreel from '../upscaler/UpscaleShowreel';
import UpscaleCapabilities from '../upscaler/UpscaleCapabilities';
import UpscaleJourney from '../upscaler/UpscaleJourney';
import UpscaleFaq from '../upscaler/UpscaleFaq';
import Footer from '../Footer';
import { useApp } from '../AppProvider';
import { UpscalerSampleGallery } from "../upscaler/UpscalerSampleGallery";
import { useWorkspaceHandoff } from '@/hooks/useWorkspaceHandoff';
export default function UpscalerView() {
  const {
    navigateTo,
    step,
    items,
    selectedId,
    setSelectedId,
    addUpscaleFile,
    modelLoading,
    modelProgress,
    onItemModelChange,
    onItemOptionsChange,
    onResetItemSettings,
    onUpscaleItem,
    onCancelUpscale,
    onDownloadItem,
    onRemoveItem,
    onClearAll,
    onExitWorkspace,
  } = useApp();

  // An image sent from another workspace lands in the upscaler queue.
  useWorkspaceHandoff((file) => addUpscaleFile(file));

  return (
    <div className={`px-design-page flex flex-col w-full min-h-screen bg-[#090909] text-white ${step === 'upload' ? 'gap-8 px-2' : ''}`}>
      {step === 'upload' && <DeviceRecommendationNotice tool="upscale" />}

      {step === 'upload' && (
        <div className="mx-auto w-full max-w-[1280px] px-2 sm:px-4 lg:px-6">
          <AiStudioUpload
            title={
              <>
                Every detail,
                <br />
                back in <span className="pxup-quiet">place.</span>
              </>
            }
            lede="Drop a photo and the neural upscaler rebuilds real detail at up to 8×. Super-resolution that runs in your browser, with nothing uploaded."
            leftShot={{
              src: '/upscaler/shoes.webp',
              alt: 'Product photo of a pink sneaker before upscaling, soft and low resolution',
              label: 'Original',
              badge: 'Low res',
            }}
            rightShot={{
              src: '/upscaler/shoes-upscaled.webp',
              alt: 'The same pink sneaker after upscaling with sharp texture and clean edges',
              label: 'Upscaled',
              badge: '8× detail',
              check: true,
            }}
            samples={[
              { src: '/upscaler/demo/jcc.webp', name: 'portrait' },
              { src: '/upscaler/demo/nature.webp', name: 'nature' },
              { src: '/upscaler/demo/nike.webp', name: 'product' },
            ]}
            onFile={addUpscaleFile}
            isLoading={items.some((i) => i.status === 'processing')}
            maxSizeMB={15}
            trust={['Runs locally', 'Up to 8×', 'Free to try']}
          />
        </div>
      )}

      {step === 'upload' && (
        <>
          <UpscaleShowcase />
          <UpscaleShowreel />
          <UpscaleCapabilities />
          <UpscaleJourney />
          <UpscalerSampleGallery  
            onSampleSelect={(file, sample) => {
              addUpscaleFile(file);
            }}/>
          <UpscaleFaq />
        </>
      )}

      {step !== 'upload' && (
        <div className="w-full min-w-0">
          <UpscaleWorkspace
            items={items}
            selectedId={selectedId || (items[0]?.id ?? '')}
            onSelectId={setSelectedId}
            onRemoveId={onRemoveItem}
            onAddFile={addUpscaleFile}
            isLoading={modelLoading}
            modelProgress={modelProgress}
            onModelChange={onItemModelChange}
            onOptionsChange={onItemOptionsChange}
            onResetSettings={onResetItemSettings}
            onUpscale={onUpscaleItem}
            onCancel={onCancelUpscale}
            onDownload={onDownloadItem}
            onReset={onClearAll}
            onExitWorkspace={onExitWorkspace}
          />
        </div>
      )}

      {step === 'upload' && <Footer onTabChange={navigateTo} />}
    </div>
  );
}
