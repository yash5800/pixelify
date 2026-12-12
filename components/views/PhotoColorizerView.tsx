'use client';

import PhotoColorizerWorkspace from '../ai/PhotoColorizerWorkspace';
import PhotoColorizerLanding from '../ai/landing/PhotoColorizerLanding';

export default function PhotoColorizerView() {
  return (
    <div className="ai-studio flex w-full min-h-screen flex-col">
      <div className="w-full flex-1 pb-6">
        <PhotoColorizerWorkspace landing={<PhotoColorizerLanding />} />
      </div>
    </div>
  );
}
