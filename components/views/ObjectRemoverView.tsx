'use client';

import ObjectRemoverWorkspace from '../ai/ObjectRemoverWorkspace';

export default function ObjectRemoverView() {
  return (
    <div className="ai-studio flex w-full min-h-screen flex-col">
      <div className="w-full flex-1 pb-6">
        <ObjectRemoverWorkspace />
      </div>
    </div>
  );
}
