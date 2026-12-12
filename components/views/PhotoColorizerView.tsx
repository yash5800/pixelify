'use client';

import PhotoColorizerWorkspace from '../ai/PhotoColorizerWorkspace';

export default function PhotoColorizerView() {
  return (
    <div className="ai-studio flex w-full min-h-screen flex-col">
      <div className="w-full flex-1 pb-6">
        <PhotoColorizerWorkspace />
      </div>
    </div>
  );
}
