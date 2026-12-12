'use client';

import FaceEnhancerWorkspace from '../ai/FaceEnhancerWorkspace';
import FaceEnhancerLanding from '../ai/landing/FaceEnhancerLanding';

export default function FaceEnhancerView() {
  return (
    <div className="ai-studio flex w-full min-h-screen flex-col">
      <div className="w-full flex-1 pb-6">
        <FaceEnhancerWorkspace landing={<FaceEnhancerLanding />} />
      </div>
    </div>
  );
}
