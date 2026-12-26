'use client';

import PhotoColorizerWorkspace from '../ai/PhotoColorizerWorkspace';
import PhotoColorizerLanding from '../ai/landing/PhotoColorizerLanding';

export default function PhotoColorizerView() {
  return (
    <div className="ai-studio flex w-full min-h-[calc(100vh-72px)] flex-col">
      <div className="w-full flex-1">
        <PhotoColorizerWorkspace landing={<PhotoColorizerLanding />} />
      </div>
    </div>
  );
}
