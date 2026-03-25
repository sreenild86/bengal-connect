import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getPageMessages, sendPageMessage, adminDeletePageMessage, getApprovedMemberNames } from 'zite-endpoints-sdk';
import type { GetPageMessagesOutputType, GetApprovedMemberNamesOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { Send, Trash2, MessageCircle, LogIn } from 'lucide-react';
import { toast } from 'sonner';

type Message = GetPageMessagesOutputType['messages'][0];
type Member = GetApprovedMemberNamesOutputType['members'][0];

function initials(name: string) {
  return name.split(' ').map(n => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
}

function formatTime(iso: string) {
  try {
    const d = new Date(iso);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    if (isToday) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' · ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch { return iso; }
}

/** Render message content with @mentions highlighted */
function MessageContent({ content, members }: { content: string; members: Member[] }) {
  if (members.length === 0) return <span>{content}</span>;

  // Build regex from known member names (longest first to avoid partial matches)
  const sorted = [...members].sort((a, b) => b.fullName.length - a.fullName.length);
  const escaped = sorted.map(m => m.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`@(${escaped.join('|')})`, 'g');

  const parts: { text: string; isMention: boolean }[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content)) !== null) {
    if (match.index > lastIndex) parts.push({ text: content.slice(lastIndex, match.index), isMention: false });
    parts.push({ text: match[1], isMention: true });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < content.length) parts.push({ text: content.slice(lastIndex), isMention: false });

  return (
    <>
      {parts.map((p, i) =>
        p.isMention ? (
          <span key={i} className="font-semibold text-primary bg-primary/10 rounded px-0.5">@{p.text}</span>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </>
  );
}

export default function PageChatPanel({ slug, loginWithRedirect }: {
  slug: string;
  loginWithRedirect: (opts?: { redirectUrl?: string }) => void;
}) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);

  // Member list for @mentions
  const [members, setMembers] = useState<Member[]>([]);
  const [mentionQuery, setMentionQuery] = useState('');
  const [showMentionList, setShowMentionList] = useState(false);
  const [mentionedIds, setMentionedIds] = useState<string[]>([]);
  const [activeMentionIndex, setActiveMentionIndex] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isAdmin = user?.role === 'Admin';

  // Filtered suggestions
  const mentionSuggestions = useMemo(() => {
    const q = mentionQuery.trim().toLowerCase();
    return members
      .filter(m => m.fullName.toLowerCase().includes(q) && m.id !== user?.id)
      .slice(0, 8);
  }, [mentionQuery, members, user?.id]);

  useEffect(() => {
    if (user) {
      getApprovedMemberNames({}).then(res => setMembers(res.members)).catch(() => {});
    }
  }, [user]);

  const scrollToBottom = (smooth = true) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant' });
  };

  const fetchMessages = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const data = await getPageMessages({ slug });
      setHasAccess(data.hasAccess);
      setMessages(data.messages);
      if (showLoader) setTimeout(() => scrollToBottom(false), 100);
    } catch { /* silent */ }
    finally { if (showLoader) setLoading(false); }
  }, [slug]);

  useEffect(() => {
    fetchMessages(true);
    const interval = setInterval(() => fetchMessages(false), 5000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  useEffect(() => {
    if (isAtBottom) scrollToBottom();
  }, [messages.length, isAtBottom]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setIsAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 60);
  };

  // Detect @mention at cursor position
  const detectMention = (value: string, cursorPos: number) => {
    const textBefore = value.slice(0, cursorPos);
    const match = textBefore.match(/@([\w][^@]*)$/);
    if (match) {
      setMentionQuery(match[1]);
      setShowMentionList(true);
      setActiveMentionIndex(0);
    } else {
      setShowMentionList(false);
      setMentionQuery('');
    }
  };

  const insertMention = (member: Member) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const cursor = textarea.selectionStart ?? input.length;
    const textBefore = input.slice(0, cursor);
    const match = textBefore.match(/@([\w][^@]*)$/);
    if (match) {
      const before = textBefore.slice(0, textBefore.length - match[0].length);
      const after = input.slice(cursor);
      const newText = `${before}@${member.fullName} ${after}`;
      setInput(newText);
      setTimeout(() => {
        const newCursor = before.length + member.fullName.length + 2;
        textarea.setSelectionRange(newCursor, newCursor);
        textarea.focus();
      }, 0);
    }
    setMentionedIds(prev => [...new Set([...prev, member.id])]);
    setShowMentionList(false);
    setMentionQuery('');
  };

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    const content = input.trim();
    const ids = [...mentionedIds];
    setSending(true);
    setInput('');
    setMentionedIds([]);
    setShowMentionList(false);

    const optimisticId = `opt-${Date.now()}`;
    const optimistic: Message = {
      id: optimisticId,
      content,
      senderEmail: user?.email ?? '',
      senderName: user?.firstName ? `${user.firstName} ${user.lastName ?? ''}`.trim() : (user?.email ?? 'You'),
      senderPhotoUrl: '',
      senderUserId: user?.id ?? '',
      sentAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, optimistic]);
    setIsAtBottom(true);
    try {
      const { message } = await sendPageMessage({ slug, content, mentionedUserIds: ids });
      setMessages(prev => prev.map(m => m.id === optimisticId ? message : m));
    } catch {
      toast.error('Failed to send message');
      setMessages(prev => prev.filter(m => m.id !== optimisticId));
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleDelete = async (messageId: string) => {
    setDeletingId(messageId);
    try {
      await adminDeletePageMessage({ messageId });
      setMessages(prev => prev.filter(m => m.id !== messageId));
      toast.success('Message deleted');
    } catch {
      toast.error('Failed to delete message');
    } finally {
      setDeletingId(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentionList && mentionSuggestions.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActiveMentionIndex(i => Math.min(i + 1, mentionSuggestions.length - 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setActiveMentionIndex(i => Math.max(i - 1, 0)); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); insertMention(mentionSuggestions[activeMentionIndex]); return; }
      if (e.key === 'Escape') { setShowMentionList(false); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInput(val);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
    detectMention(val, e.target.selectionStart ?? val.length);
  };

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className={`flex gap-2.5 ${i % 3 !== 0 ? 'flex-row-reverse' : ''}`}>
            <Skeleton className="w-8 h-8 rounded-full shrink-0" />
            <Skeleton className={`h-12 rounded-2xl ${i % 3 !== 0 ? 'w-52' : 'w-40'}`} />
          </div>
        ))}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
          <MessageCircle size={28} className="text-primary/60" />
        </div>
        <div>
          <p className="font-semibold">Sign in to join the chat</p>
          <p className="text-sm text-muted-foreground mt-1">Only members with page access can chat here</p>
        </div>
        <Button size="sm" onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}>
          <LogIn size={13} className="mr-1.5" />Sign In
        </Button>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 p-8 text-center text-muted-foreground">
        <MessageCircle size={36} className="opacity-20" />
        <p className="text-sm">You don't have access to this page chat.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Message list */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0"
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-3">
            <MessageCircle size={40} className="opacity-15" />
            <p className="font-medium text-sm">No messages yet</p>
            <p className="text-xs opacity-70">Start the conversation! Type @ to mention someone.</p>
          </div>
        )}

        {messages.map((msg, idx) => {
          const isOwn = msg.senderUserId === user.id || msg.senderEmail === user.email;
          const prevMsg = messages[idx - 1];
          const isSameAuthor = prevMsg && prevMsg.senderUserId === msg.senderUserId;
          const isOptimistic = msg.id.startsWith('opt-');

          return (
            <div key={msg.id} className={`flex gap-2 group ${isOwn ? 'flex-row-reverse' : ''} ${isSameAuthor ? 'mt-0.5' : 'mt-3'}`}>
              <div className="w-8 h-8 shrink-0 mt-0.5">
                {!isSameAuthor && (
                  <Avatar className="w-8 h-8">
                    <AvatarImage src={msg.senderPhotoUrl} alt={msg.senderName} className="object-cover" />
                    <AvatarFallback className="text-[10px] font-bold bg-primary/10 text-primary">
                      {initials(msg.senderName)}
                    </AvatarFallback>
                  </Avatar>
                )}
              </div>

              <div className={`flex flex-col gap-0.5 max-w-[75%] ${isOwn ? 'items-end' : 'items-start'}`}>
                {!isSameAuthor && (
                  <div className={`flex items-center gap-1.5 px-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
                    <span className="text-[11px] font-semibold text-foreground">
                      {isOwn ? 'You' : msg.senderName}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{formatTime(msg.sentAt)}</span>
                  </div>
                )}

                <div className={`flex items-end gap-1.5 ${isOwn ? 'flex-row-reverse' : ''}`}>
                  <div
                    className={`px-3 py-2 rounded-2xl text-sm leading-relaxed break-words max-w-full ${
                      isOwn
                        ? 'bg-primary text-primary-foreground rounded-tr-sm'
                        : 'bg-muted text-foreground rounded-tl-sm'
                    } ${isOptimistic ? 'opacity-70' : ''}`}
                  >
                    <MessageContent content={msg.content} members={members} />
                  </div>

                  {isAdmin && !isOptimistic && (
                    <button
                      onClick={() => handleDelete(msg.id)}
                      disabled={deletingId === msg.id}
                      title="Delete message"
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground/50 hover:text-destructive transition-all shrink-0 mb-1"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>

                {isSameAuthor && (
                  <span className="text-[10px] text-muted-foreground px-1">{formatTime(msg.sentAt)}</span>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Scroll-to-bottom nudge */}
      {!isAtBottom && messages.length > 0 && (
        <div className="flex justify-center py-1.5 shrink-0">
          <button
            onClick={() => { setIsAtBottom(true); scrollToBottom(); }}
            className="text-xs text-primary bg-primary/10 hover:bg-primary/20 px-3 py-1 rounded-full transition-colors"
          >
            ↓ New messages
          </button>
        </div>
      )}

      {/* Input bar */}
      <div className="border-t border-border bg-card px-3 py-2.5 shrink-0">
        {/* @mention autocomplete dropdown */}
        {showMentionList && mentionSuggestions.length > 0 && (
          <div className="mb-2 border border-border rounded-xl bg-card shadow-lg overflow-hidden max-h-48 overflow-y-auto">
            <div className="px-3 py-1.5 border-b border-border bg-muted/40">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Mention a member</p>
            </div>
            {mentionSuggestions.map((m, i) => (
              <button
                key={m.id}
                onMouseDown={(e) => { e.preventDefault(); insertMention(m); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors text-sm ${
                  i === activeMentionIndex ? 'bg-primary/10 text-primary' : 'hover:bg-muted/60 text-foreground'
                }`}
              >
                <Avatar className="w-6 h-6 shrink-0">
                  <AvatarFallback className="text-[9px] font-bold bg-primary/10 text-primary">
                    {initials(m.fullName)}
                  </AvatarFallback>
                </Avatar>
                <span className="font-medium">{m.fullName}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex gap-2 items-end max-w-2xl mx-auto">
          <Avatar className="w-7 h-7 shrink-0 mb-1">
            <AvatarFallback className="text-[9px] font-bold bg-primary/10 text-primary">
              {initials(user.firstName ? `${user.firstName} ${user.lastName ?? ''}`.trim() : user.email)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              placeholder="Type a message… @ to mention someone"
              rows={1}
              style={{ height: 'auto', minHeight: '38px', maxHeight: '120px', resize: 'none' }}
              className="w-full rounded-2xl border border-border bg-background px-3.5 py-2 text-sm leading-snug focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors placeholder:text-muted-foreground overflow-y-auto"
            />
          </div>
          <Button
            size="sm"
            onClick={handleSend}
            disabled={sending || !input.trim()}
            className="h-9 w-9 p-0 rounded-full shrink-0 mb-0.5"
          >
            <Send size={14} />
          </Button>
        </div>
      </div>
    </div>
  );
}
