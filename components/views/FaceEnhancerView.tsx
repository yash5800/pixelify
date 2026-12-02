'use client';

import { useApp } from '../AppProvider';
import DeviceRecommendationNotice from '../DeviceRecommendationNotice';
import Footer from '../Footer';
import FaceEnhancerWorkspace from '../ai/FaceEnhancerWorkspace';

export default function FaceEnhancerView() {
  const { navigateTo } = useApp();

  return (
    <div className="ai-studio flex w-full flex-col">
      <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-8 px-4 pb-16 sm:px-6 lg:px-8">
        <DeviceRecommendationNotice tool="faceEnhancer" variant="studio" />
        <FaceEnhancerWorkspace />
      </div>
      <Footer onTabChange={navigateTo} />
    </div>
  );
}
