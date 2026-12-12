'use client';

import ObjectRemoverWorkspace from '../ai/ObjectRemoverWorkspace';
import ObjectRemoverLanding from '../ai/landing/ObjectRemoverLanding';

export default function ObjectRemoverView() {
  return (
    <div className="ai-studio flex w-full min-h-screen flex-col">
      <div className="w-full flex-1 pb-6">
        <ObjectRemoverWorkspace landing={<ObjectRemoverLanding />} />
      </div>
    </div>
  );
}
