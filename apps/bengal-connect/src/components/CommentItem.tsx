import { useState } from 'react';
import { ThumbsUp, ThumbsDown, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toggleReaction, deleteComment } from 'zite-endpoints-sdk';
import type { GetInteractionsOutputType } from 'zite-endpoints-sdk';

type Comment = GetInteractionsOutputType['comments'][0];

interface Props {
  comment: Comment;
  userId?: string;
  theme: 'light' | 'dark';
  onDelete: (id: string) => void;
  onReactionUpdate: (id: string, likes: number, dislikes: number, userReaction: string | null) => void;
}

export default function CommentItem({ comment, userId, theme, onDelete, onReactionUpdate }: Props) {
  const [loading, setLoading] = useState<string | null>(null);
  const isDark = theme === 'dark';
  const isOwner = userId === comment.authorId;
  const timeAgo = comment.createdAt
    ? formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })
    : '';

  const handleReaction = async (reaction: 'Like' | 'Dislike') => {
    if (!userId || loading) return;
    setLoading(reaction);
    try {
      const result = await toggleReaction({ targetType: 'Comment', targetId: comment.id, reaction });
      onReactionUpdate(comment.id, result.likes, result.dislikes, result.userReaction);
    } finally {
      setLoading(null);
    }
  };

  const handleDelete = async () => {
    if (loading) return;
    setLoading('delete');
    try {
      await deleteComment({ commentId: comment.id });
      onDelete(comment.id);
    } finally {
      setLoading(null);
    }
  };

  const base = isDark ? 'text-white/90' : 'text-foreground';
  const muted = isDark ? 'text-white/50' : 'text-muted-foreground';
  const border = isDark ? 'border-white/10 bg-white/5' : 'border-border bg-muted/40';
  const btnBase = isDark ? 'hover:bg-white/10 border-white/20 text-white/60' : 'hover:bg-muted border-border text-muted-foreground';
  const activeClass = isDark ? 'text-primary bg-primary/20 border-primary/40' : 'text-primary bg-primary/10 border-primary/30';

  return (
    <div className={`rounded-xl border p-3 space-y-2 ${border}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className={`text-xs font-semibold ${base}`}>{comment.authorName}</span>
          <span className={`text-xs ml-2 ${muted}`}>{timeAgo}</span>
        </div>
        {isOwner && (
          <button
            onClick={handleDelete}
            disabled={loading === 'delete'}
            className={`p-1 rounded-md transition-colors ${btnBase} hover:text-destructive`}
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
      <p className={`text-sm leading-relaxed ${base}`}>{comment.content}</p>
      <div className="flex items-center gap-2">
        <button
          onClick={() => handleReaction('Like')}
          disabled={!userId || loading !== null}
          className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full border transition-all ${
            comment.userReaction === 'Like' ? activeClass : btnBase
          } disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <ThumbsUp size={11} />
          <span>{comment.likes}</span>
        </button>
        <button
          onClick={() => handleReaction('Dislike')}
          disabled={!userId || loading !== null}
          className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full border transition-all ${
            comment.userReaction === 'Dislike' ? activeClass : btnBase
          } disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <ThumbsDown size={11} />
          <span>{comment.dislikes}</span>
        </button>
      </div>
    </div>
  );
}
