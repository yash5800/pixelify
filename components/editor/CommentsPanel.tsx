'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  MessageSquare,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { StudioComment, StudioPage } from '@/lib/studioTypes';

interface CommentsPanelProps {
  pages: StudioPage[];
  activePageId: string;
  comments: StudioComment[];
  activeCommentId: string | null;
  onSelectComment: (commentId: string, pageIndex: number) => void;
  onAddComment: (text: string) => void;
  onReplyComment: (commentId: string, text: string) => void;
  onToggleResolve: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
  onClose: () => void;
}

export default function CommentsPanel({
  pages,
  activePageId,
  comments,
  activeCommentId,
  onSelectComment,
  onAddComment,
  onReplyComment,
  onToggleResolve,
  onDeleteComment,
  onClose,
}: CommentsPanelProps) {
  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [draft, setDraft] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const visible = comments.filter((c) => {
    if (filter === 'open') return !c.resolved;
    if (filter === 'resolved') return c.resolved;
    return true;
  });

  return (
    <aside
      aria-label="Comments"
      className="z-20 flex w-[280px] shrink-0 flex-col border-l border-[#262626] bg-[#141414] text-white lg:w-[310px]"
    >
      <div className="flex items-center justify-between border-b border-[#262626] px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare size={15} className="text-[#0099ff]" />
          <h2 className="text-[14px] font-semibold">Comments</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close comments"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white"
        >
          <X size={15} />
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-3 gap-1 border-b border-[#262626] p-2">
        {(['open', 'resolved', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`cursor-pointer rounded-full py-1 text-[11px] font-medium capitalize transition ${
              filter === tab
                ? 'bg-white font-semibold text-black'
                : 'text-[#888888] hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Quick Add Comment */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = draft.trim();
          if (!trimmed) return;
          onAddComment(trimmed);
          setDraft('');
        }}
        className="border-b border-[#262626] p-3"
      >
        <div className="flex gap-1.5">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Comment on current page… (or click canvas in Commenting mode)"
            className="min-w-0 flex-1 rounded-[10px] border border-[#262626] bg-[#090909] px-3 py-2 text-[11.5px] text-white outline-none placeholder:text-[#555555] focus:border-[#0099ff]"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Post comment"
            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-[10px] bg-[#0099ff] text-black disabled:opacity-35"
          >
            <Send size={13} />
          </button>
        </div>
      </form>

      <div className="studio-hover-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
        {visible.length === 0 ? (
          <div className="rounded-[14px] border border-dashed border-[#262626] p-6 text-center">
            <MessageSquare size={22} className="mx-auto mb-2 text-[#555555]" />
            <p className="text-[12px] font-medium text-white">No {filter === 'all' ? '' : filter} comments</p>
            <p className="mt-1 text-[10.5px] text-[#777777]">
              Switch to Commenting mode or post a note above to pin feedback on this design.
            </p>
          </div>
        ) : (
          visible.map((comment) => {
            const pIdx = Math.max(0, pages.findIndex((p) => p.id === comment.pageId));
            const isActive = activeCommentId === comment.id;
            const replyText = replyDrafts[comment.id] || '';
            return (
              <div
                key={comment.id}
                onClick={() => onSelectComment(comment.id, pIdx)}
                className={`cursor-pointer rounded-[13px] border p-3 transition ${
                  isActive
                    ? 'border-[#0099ff] bg-[#1c1c1c]'
                    : 'border-[#262626] bg-[#1c1c1c]/60 hover:border-[#3a3a3a]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11.5px] font-semibold text-white">{comment.author}</span>
                      <span className="rounded bg-[#090909] px-1.5 py-0.5 text-[9.5px] text-[#0099ff]">
                        Page {pIdx + 1}
                        {comment.pageId === activePageId ? '' : ' · jump'}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#666666]">
                      {new Date(comment.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleResolve(comment.id)}
                      title={comment.resolved ? 'Reopen comment' : 'Resolve comment'}
                      className={`grid h-6 w-6 cursor-pointer place-items-center rounded hover:bg-[#262626] ${
                        comment.resolved ? 'text-[#22c55e]' : 'text-[#888888] hover:text-white'
                      }`}
                    >
                      {comment.resolved ? <RotateCcw size={12} /> : <CheckCircle2 size={12} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteComment(comment.id)}
                      title="Delete comment"
                      className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#ff5577]/15 hover:text-[#ff5577]"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                <p className="mt-2 text-[12px] leading-relaxed text-[#e5e5e5]">{comment.text}</p>

                {comment.replies.length > 0 && (
                  <div className="mt-2.5 space-y-1.5 border-l-2 border-[#262626] pl-2.5">
                    {comment.replies.map((reply) => (
                      <div key={reply.id}>
                        <span className="text-[10.5px] font-semibold text-white">{reply.author}</span>
                        <p className="text-[11px] text-[#cccccc]">{reply.text}</p>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = replyText.trim();
                    if (!trimmed) return;
                    onReplyComment(comment.id, trimmed);
                    setReplyDrafts((prev) => ({ ...prev, [comment.id]: '' }));
                  }}
                  className="mt-2.5 flex gap-1"
                >
                  <input
                    value={replyText}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [comment.id]: e.target.value }))
                    }
                    placeholder="Reply…"
                    className="min-w-0 flex-1 rounded-[8px] border border-[#262626] bg-[#090909] px-2.5 py-1 text-[11px] text-white outline-none placeholder:text-[#555555] focus:border-[#0099ff]"
                  />
                  <button
                    type="submit"
                    disabled={!replyText.trim()}
                    className="rounded-[8px] bg-[#262626] px-2 text-[10.5px] font-medium text-white hover:bg-[#333333] disabled:opacity-40"
                  >
                    Reply
                  </button>
                </form>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
