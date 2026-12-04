'use client';

import { useApp } from '../AppProvider';
import DeviceRecommendationNotice from '../DeviceRecommendationNotice';
import Footer from '../Footer';
import PhotoColorizerWorkspace from '../ai/PhotoColorizerWorkspace';

export default function PhotoColorizerView() {
  const { navigateTo } = useApp();

  return (
    <div className="ai-studio flex w-full min-h-screen flex-col gap-8 px-2">
      <DeviceRecommendationNotice tool="photoColorizer" variant="studio" />
      <div className="mx-auto w-full max-w-[1280px] flex-1 px-2 sm:px-4 lg:px-6 pb-8">
        <PhotoColorizerWorkspace />
      </div>
      <Footer onTabChange={navigateTo} />
    </div>
  );
}
