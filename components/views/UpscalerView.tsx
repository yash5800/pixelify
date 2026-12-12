'use client';

import DeviceRecommendationNotice from '../DeviceRecommendationNotice';
import UploadArea from '../UploadArea';
import UpscaleWorkspace from '../UpscaleWorkspace';
import UpscaleShowcase from '../upscaler/UpscaleShowcase';
import UpscaleShowreel from '../upscaler/UpscaleShowreel';
import UpscaleCapabilities from '../upscaler/UpscaleCapabilities';
import UpscaleJourney from '../upscaler/UpscaleJourney';
import UpscaleFaq from '../upscaler/UpscaleFaq';
import Footer from '../Footer';
import { useApp } from '../AppProvider';
import { useTranslation } from '@/locales';
import { UpscalerSampleGallery } from "../upscaler/UpscalerSampleGallery";
import { useWorkspaceHandoff } from '@/hooks/useWorkspaceHandoff';
export default function UpscalerView() {
  const { t } = useTranslation();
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
          <UploadArea
            onFile={addUpscaleFile}
            isLoading={items.some((i) => i.status === 'processing')}
            fileName={items[0]?.name}
            fileSize={items[0]?.size}
            onClear={onClearAll}
            title={t.uploadArea?.upscaleTitle || "Upscale"}
            description={t.uploadArea?.upscaleDesc || "Upload your images to\n enhance their resolution and quality."}
            beforeImage="/upscaler/shoes.jpeg"
            afterImage="/upscaler/shoes.png"
            maxSizeMB={15}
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
