import { useState, useEffect, useRef } from 'react';
import { ThumbsUp, ThumbsDown, MessageCircle, Send, LogIn } from 'lucide-react';
import { useAuth } from 'zite-auth-sdk';
import { getInteractions, toggleReaction, addComment } from 'zite-endpoints-sdk';
import type { GetInteractionsOutputType } from 'zite-endpoints-sdk';
import CommentItem from '@/components/CommentItem';

type Comment = GetInteractionsOutputType['comments'][0];

interface Props {
  targetType: 'Story' | 'Gallery';
  targetId: string;
  theme?: 'light' | 'dark';
}

export default function InteractionPanel({ targetType, targetId, theme = 'light' }: Props) {
  const { user } = useAuth();
  const [likes, setLikes] = useState(0);
  const [dislikes, setDislikes] = useState(0);
  const [userReaction, setUserReaction] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reacting, setReacting] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    getInteractions({ targetType, targetId, userId: user?.id }).then(data => {
      setLikes(data.likes);
      setDislikes(data.dislikes);
      setUserReaction(data.userReaction);
      setComments(data.comments);
      setLoaded(true);
    });
  }, [targetType, targetId, user?.id]);

  const handleReaction = async (reaction: 'Like' | 'Dislike') => {
    if (!user || reacting) return;
    setReacting(reaction);
    try {
      const result = await toggleReaction({ targetType, targetId, reaction });
      setLikes(result.likes);
      setDislikes(result.dislikes);
      setUserReaction(result.userReaction);
    } finally {
      setReacting(null);
    }
  };

  const handleSubmitComment = async () => {
    if (!user || !commentText.trim() || submitting) return;
    setSubmitting(true);
    try {
      const comment = await addComment({ targetType, targetId, content: commentText.trim() });
      setComments(prev => [...prev, comment]);
      setCommentText('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCommentReaction = (id: string, l: number, d: number, ur: string | null) => {
    setComments(prev => prev.map(c => c.id === id ? { ...c, likes: l, dislikes: d, userReaction: ur } : c));
  };

  const handleDeleteComment = (id: string) => setComments(prev => prev.filter(c => c.id !== id));

  const isDark = theme === 'dark';
  const border = isDark ? 'border-white/10' : 'border-border';
  const muted = isDark ? 'text-white/50' : 'text-muted-foreground';
  const btnBase = isDark
    ? 'border-white/20 text-white/70 hover:bg-white/10'
    : 'border-border text-muted-foreground hover:bg-muted';
  const activeLike = isDark
    ? 'bg-green-500/20 border-green-400/40 text-green-400'
    : 'bg-green-50 border-green-300 text-green-600';
  const activeDislike = isDark
    ? 'bg-red-500/20 border-red-400/40 text-red-400'
    : 'bg-red-50 border-red-300 text-red-500';
  const inputBg = isDark ? 'bg-white/5 border-white/15 text-white placeholder:text-white/30 focus:border-white/30' : 'bg-background border-border text-foreground placeholder:text-muted-foreground focus:border-primary';
  const submitBtn = isDark ? 'bg-primary text-primary-foreground hover:bg-primary/80' : 'bg-primary text-primary-foreground hover:bg-primary/90';

  return (
    <div className={`border-t ${border} pt-3 space-y-3`}>
      {/* Reaction bar */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => handleReaction('Like')}
          disabled={!user || reacting !== null}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-medium transition-all ${userReaction === 'Like' ? activeLike : btnBase} disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <ThumbsUp size={14} className={reacting === 'Like' ? 'animate-bounce' : ''} />
          <span>{loaded ? likes : '—'}</span>
        </button>
        <button
          onClick={() => handleReaction('Dislike')}
          disabled={!user || reacting !== null}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-medium transition-all ${userReaction === 'Dislike' ? activeDislike : btnBase} disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <ThumbsDown size={14} className={reacting === 'Dislike' ? 'animate-bounce' : ''} />
          <span>{loaded ? dislikes : '—'}</span>
        </button>
        <button
          onClick={() => { setShowComments(s => !s); setTimeout(() => textareaRef.current?.focus(), 100); }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-medium transition-all ml-auto ${showComments ? (isDark ? 'bg-white/10 border-white/30 text-white' : 'bg-muted border-border text-foreground') : btnBase}`}
        >
          <MessageCircle size={14} />
          <span>{loaded ? `${comments.length}` : '—'}</span>
        </button>
      </div>

      {!user && (
        <p className={`text-xs flex items-center gap-1 ${muted}`}>
          <LogIn size={12} /> Sign in to like or comment
        </p>
      )}

      {/* Comments section */}
      {showComments && (
        <div className="space-y-3">
          {user && (
            <div className="flex gap-2">
              <textarea
                ref={textareaRef}
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmitComment(); }}}
                placeholder="Write a comment..."
                rows={2}
                className={`flex-1 text-sm rounded-xl border px-3 py-2 resize-none outline-none transition-colors ${inputBg}`}
              />
              <button
                onClick={handleSubmitComment}
                disabled={!commentText.trim() || submitting}
                className={`self-end p-2 rounded-xl transition-colors ${submitBtn} disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                <Send size={14} />
              </button>
            </div>
          )}
          {comments.length === 0 ? (
            <p className={`text-xs text-center py-3 ${muted}`}>No comments yet. Be the first!</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
              {comments.map(c => (
                <CommentItem
                  key={c.id}
                  comment={c}
                  userId={user?.id}
                  theme={theme}
                  onDelete={handleDeleteComment}
                  onReactionUpdate={handleCommentReaction}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
