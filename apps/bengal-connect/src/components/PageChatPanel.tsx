import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import { getPageMessages, sendPageMessage, adminDeletePageMessage, getPageChatMembers } from 'zitejs/api';
import type { GetPageMessagesOutputType, GetPageChatMembersOutputType } from 'zitejs/api';
import { Avatar, AvatarFallback, AvatarImage } from '@project/components/ui/avatar';
import { Skeleton } from '@project/components/ui/skeleton';
import { Button } from '@project/components/ui/button';
import { Send, Trash2, MessageCircle, LogIn, AtSign, Users } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

type Message = GetPageMessagesOutputType['messages'][0];
type Member = GetPageChatMembersOutputType['members'][0];

const MENTION_REGEX = new RegExp('@([\\w][^@]*)$');

function initials(name: string) {
  return name.split(' ').map(n => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
}

function formatTime(iso: string) {
  try {
    const d = new Date(iso);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    if (isToday) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch { return iso; }
}

function MessageContent({ content, members, isOwn }: { content: string; members: Member[]; isOwn: boolean }) {
  if (members.length === 0) return <span className="whitespace-pre-wrap break-words">{content}</span>;

  const sorted = [...members].sort((a, b) => b.fullName.length - a.fullName.length);
  const escaped = sorted.map(m => m.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp('@(' + escaped.join('|') + ')', 'g');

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
    <span className="whitespace-pre-wrap break-words">
      {parts.map((p, i) =>
        p.isMention ? (
          <span
            key={i}
            className={
              isOwn
                ? 'font-bold rounded px-0.5 bg-primary-foreground/25 text-primary-foreground'
                : 'font-bold rounded px-0.5 bg-primary/15 text-primary'
            }
          >
            @{p.text}
          </span>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </span>
  );
}

export default function PageChatPanel({ slug, loginWithRedirect, triggerMention, onMentionConsumed }: {
  slug: string;
  loginWithRedirect: (opts?: { redirectUrl?: string }) => void;
  triggerMention?: { id: string; fullName: string } | null;
  onMentionConsumed?: () => void;
}) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);

  const [members, setMembers] = useState<Member[]>([]);
  const [mentionQuery, setMentionQuery] = useState('');
  const [showMentionList, setShowMentionList] = useState(false);
  const [mentionedIds, setMentionedIds] = useState<string[]>([]);
  const [activeMentionIndex, setActiveMentionIndex] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isAdmin = user?.role === 'Admin' || user?.role === 'Super Admin';

  const mentionSuggestions = useMemo(() => {
    const q = mentionQuery.trim().toLowerCase();
    return members
      .filter(m => m.fullName.toLowerCase().includes(q) && m.id !== user?.id)
      .slice(0, 7);
  }, [mentionQuery, members, user?.id]);

  useEffect(() => {
    if (user) {
      getPageChatMembers({ slug }).then(r => setMembers(r.members)).catch(() => {});
    }
  }, [user]);

  const scrollToBottom = useCallback((smooth = true) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant' });
  }, []);

  const fetchMessages = useCallback(async (initial = false) => {
    try {
      const data = await getPageMessages({ slug });
      setHasAccess(data.hasAccess);
      setMessages(prev => {
        if (
          prev.length === data.messages.length &&
          prev[prev.length - 1]?.id === data.messages[data.messages.length - 1]?.id
        ) return prev;
        return data.messages;
      });
      if (initial) setTimeout(() => scrollToBottom(false), 80);
    } catch { /* silent */ }
    finally { if (initial) setLoading(false); }
  }, [slug, scrollToBottom]);

  useEffect(() => {
    fetchMessages(true);
    // Poll every 8s, and only while the tab is visible
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') fetchMessages(false);
    }, 8000);
    return () => clearInterval(id);
  }, [fetchMessages]);

  useEffect(() => {
    if (isAtBottom) scrollToBottom();
  }, [messages.length, isAtBottom, scrollToBottom]);

  // Programmatic mention injection from parent (roster sidebar click)
  useEffect(() => {
    if (!triggerMention) return;
    setInput(prev => {
      const base = prev.trimEnd();
      return (base ? base + ' ' : '') + '@' + triggerMention.fullName + ' ';
    });
    setMentionedIds(prev => [...new Set([...prev, triggerMention.id])]);
    setShowMentionList(false);
    setTimeout(() => {
      const ta = textareaRef.current;
      if (ta) {
        ta.style.height = 'auto';
        ta.style.height = Math.min(ta.scrollHeight, 130) + 'px';
        ta.focus();
        const len = ta.value.length;
        ta.setSelectionRange(len, len);
      }
    }, 0);
    onMentionConsumed?.();
  }, [triggerMention]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setIsAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
  };

  const detectMention = (value: string, cursorPos: number) => {
    const textBefore = value.slice(0, cursorPos);
    const match = MENTION_REGEX.exec(textBefore);
    if (match) {
      setMentionQuery(match[1]);
      setShowMentionList(true);
      setActiveMentionIndex(0);
    } else {
      setShowMentionList(false);
      setMentionQuery('');
    }
  };

  const insertMention = useCallback((member: Member) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const cursor = ta.selectionStart ?? input.length;
    const before = input.slice(0, cursor);
    const match = MENTION_REGEX.exec(before);
    if (match) {
      const prefix = before.slice(0, before.length - match[0].length);
      const after = input.slice(cursor);
      const next = prefix + '@' + member.fullName + ' ' + after;
      setInput(next);
      const pos = prefix.length + member.fullName.length + 2;
      setTimeout(() => { ta.setSelectionRange(pos, pos); ta.focus(); }, 0);
    }
    setMentionedIds(prev => [...new Set([...prev, member.id])]);
    setShowMentionList(false);
    setMentionQuery('');
  }, [input]);

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    const content = input.trim();
    const ids = [...mentionedIds];
    setSending(true);
    setInput('');
    setMentionedIds([]);
    setShowMentionList(false);
    if (textareaRef.current) textareaRef.current.style.height = '38px';

    const optimisticId = 'opt-' + Date.now();
    const optimistic: Message = {
      id: optimisticId,
      content,
      senderName: user?.firstName ? (user.firstName + ' ' + (user.lastName ?? '')).trim() : (user?.email ?? 'You'),
      senderPhotoUrl: '',
      senderUserId: user?.id ?? '',
      sentAt: new Date().toISOString(),
      isOwnMessage: true,
    };
    setMessages(prev => [...prev, optimistic]);
    setIsAtBottom(true);

    try {
      const { message } = await sendPageMessage({ slug, content, mentionedUserIds: ids });
      setMessages(prev => prev.map(m => m.id === optimisticId ? message : m));
      setTimeout(() => fetchMessages(false), 200);
    } catch {
      toast.error('Failed to send message');
      setMessages(prev => prev.filter(m => m.id !== optimisticId));
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await adminDeletePageMessage({ messageId: id });
      setMessages(prev => prev.filter(m => m.id !== id));
      toast.success('Message deleted');
    } catch { toast.error('Failed to delete'); }
    finally { setDeletingId(null); }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentionList && mentionSuggestions.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActiveMentionIndex(i => Math.min(i + 1, mentionSuggestions.length - 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setActiveMentionIndex(i => Math.max(i - 1, 0)); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); insertMention(mentionSuggestions[activeMentionIndex]); return; }
      if (e.key === 'Escape') { setShowMentionList(false); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInput(val);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 130) + 'px';
    detectMention(val, e.target.selectionStart ?? val.length);
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full overflow-hidden bg-background">
        {/* Header skeleton */}
        <div className="shrink-0 border-b border-border px-4 py-3 bg-card/80 flex items-center gap-2">
          <Skeleton className="w-5 h-5 rounded-full" />
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={'flex gap-2.5 ' + (i % 2 === 0 ? 'flex-row-reverse' : '')}>
              <Skeleton className="w-8 h-8 rounded-full shrink-0" />
              <div className={'space-y-1.5 ' + (i % 2 === 0 ? 'items-end flex flex-col' : '')}>
                <Skeleton className="h-3 w-20" />
                <Skeleton className={'h-10 rounded-2xl ' + (i % 2 === 0 ? 'w-44' : 'w-56')} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col h-full overflow-hidden bg-background">
        <div className="shrink-0 border-b border-border px-4 py-3 bg-card/80 backdrop-blur-sm flex items-center gap-2">
          <MessageCircle size={15} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Members Chat</span>
        </div>
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <MessageCircle size={28} className="text-primary/60" />
          </div>
          <div>
            <p className="font-semibold text-foreground">Sign in to join the chat</p>
            <p className="text-sm text-muted-foreground mt-1">Only members can chat here</p>
          </div>
          <Button size="sm" onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}>
            <LogIn size={13} className="mr-1.5" />Sign In
          </Button>
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="flex flex-col h-full overflow-hidden bg-background">
        <div className="shrink-0 border-b border-border px-4 py-3 bg-card/80 backdrop-blur-sm flex items-center gap-2">
          <MessageCircle size={15} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Members Chat</span>
        </div>
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground">
          <MessageCircle size={36} className="opacity-20" />
          <p className="text-sm">You don't have access to this chat.</p>
        </div>
      </div>
    );
  }

  const myName = user.firstName ? (user.firstName + ' ' + (user.lastName ?? '')).trim() : user.email;

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">

      {/* ── Fixed Header ── */}
      <div className="shrink-0 border-b border-border bg-card/90 backdrop-blur-sm px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <MessageCircle size={14} className="text-primary" />
          </div>
          <span className="text-sm font-semibold text-foreground">Members Chat</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Users size={12} />
          <span>{members.length} member{members.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {/* ── Scrollable Messages (only this section scrolls) ── */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4"
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full py-16 text-muted-foreground gap-3">
            <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center">
              <MessageCircle size={28} className="opacity-30" />
            </div>
            <p className="font-medium text-sm">No messages yet</p>
            <p className="text-xs opacity-60">Be the first! Type @ to mention someone.</p>
          </div>
        )}

        <div className="space-y-0.5">
          <AnimatePresence initial={false}>
            {messages.map((msg, idx) => {
              const isOwn = msg.isOwnMessage || msg.senderUserId === user.id;
              const prev = messages[idx - 1];
              const next = messages[idx + 1];
              const sameAuthorAsPrev = !!prev && prev.senderUserId === msg.senderUserId;
              const sameAuthorAsNext = !!next && next.senderUserId === msg.senderUserId;
              const isOptimistic = msg.id.startsWith('opt-');
              const showAvatar = !isOwn && !sameAuthorAsNext;
              const topGap = sameAuthorAsPrev ? 'mt-0.5' : 'mt-4';

              let bubbleRound = 'rounded-2xl';
              if (isOwn) {
                if (!sameAuthorAsPrev && sameAuthorAsNext) bubbleRound = 'rounded-2xl rounded-br-md';
                else if (sameAuthorAsPrev && sameAuthorAsNext) bubbleRound = 'rounded-2xl rounded-r-md';
                else if (sameAuthorAsPrev && !sameAuthorAsNext) bubbleRound = 'rounded-2xl rounded-tr-md';
              } else {
                if (!sameAuthorAsPrev && sameAuthorAsNext) bubbleRound = 'rounded-2xl rounded-bl-md';
                else if (sameAuthorAsPrev && sameAuthorAsNext) bubbleRound = 'rounded-2xl rounded-l-md';
                else if (sameAuthorAsPrev && !sameAuthorAsNext) bubbleRound = 'rounded-2xl rounded-tl-md';
              }

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className={'flex items-end gap-2 group ' + (isOwn ? 'flex-row-reverse' : 'flex-row') + ' ' + topGap}
                >
                  <div className="w-7 shrink-0">
                    {showAvatar && (
                      <Avatar className="w-7 h-7">
                        <AvatarImage src={msg.senderPhotoUrl} className="object-cover" />
                        <AvatarFallback className="text-[9px] font-bold bg-primary/10 text-primary">
                          {initials(msg.senderName)}
                        </AvatarFallback>
                      </Avatar>
                    )}
                  </div>

                  <div className={'flex flex-col max-w-[72%] sm:max-w-[60%] ' + (isOwn ? 'items-end' : 'items-start')}>
                    {!isOwn && !sameAuthorAsPrev && (
                      <span className="text-[11px] font-semibold text-primary ml-1 mb-0.5">{msg.senderName}</span>
                    )}

                    <div className={'flex items-end gap-1.5 ' + (isOwn ? 'flex-row-reverse' : '')}>
                      <div
                        className={
                          'relative px-3.5 py-2 text-sm leading-relaxed shadow-sm ' +
                          bubbleRound + ' ' +
                          (isOwn
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-card border border-border text-foreground') +
                          (isOptimistic ? ' opacity-60' : '')
                        }
                      >
                        <MessageContent content={msg.content} members={members} isOwn={isOwn} />
                      </div>

                      {isAdmin && !isOptimistic && (
                        <button
                          onClick={() => handleDelete(msg.id)}
                          disabled={deletingId === msg.id}
                          className={
                            'p-1.5 rounded-full transition-all shrink-0 ' +
                            (deletingId === msg.id
                              ? 'opacity-40 cursor-not-allowed'
                              : 'text-muted-foreground/40 hover:text-destructive hover:bg-destructive/10 active:scale-90')
                          }
                          title="Delete message"
                        >
                          {deletingId === msg.id
                            ? <span className="w-3 h-3 border-2 border-muted-foreground/40 border-t-transparent rounded-full animate-spin inline-block" />
                            : <Trash2 size={12} />
                          }
                        </button>
                      )}
                    </div>

                    {!sameAuthorAsNext && (
                      <span className={'text-[10px] text-muted-foreground mt-1 px-1 ' + (isOwn ? 'text-right' : 'text-left')}>
                        {formatTime(msg.sentAt)}
                        {isOwn && isOptimistic && <span className="ml-1 opacity-60">sending…</span>}
                        {isOwn && !isOptimistic && <span className="ml-1">✓</span>}
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
        <div ref={bottomRef} />
      </div>

      {/* Scroll-to-bottom pill — floats above the footer */}
      <AnimatePresence>
        {!isAtBottom && messages.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15 }}
            className="shrink-0 flex justify-center py-1.5"
          >
            <button
              onClick={() => { setIsAtBottom(true); scrollToBottom(); }}
              className="text-xs text-primary bg-primary/10 hover:bg-primary/20 px-4 py-1.5 rounded-full transition-colors shadow-sm font-medium border border-primary/20"
            >
              ↓ Scroll to latest
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Fixed Footer (input area) ── */}
      <div className="shrink-0 border-t border-border bg-card/90 backdrop-blur-sm px-3 py-2.5">
        <AnimatePresence>
          {showMentionList && mentionSuggestions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.12 }}
              className="mb-2 border border-border rounded-2xl bg-card shadow-lg overflow-hidden"
            >
              <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-muted/50">
                <AtSign size={12} className="text-primary" />
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Mention a member</p>
              </div>
              {mentionSuggestions.map((m, i) => (
                <button
                  key={m.id}
                  onMouseDown={(e) => { e.preventDefault(); insertMention(m); }}
                  className={'w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors text-sm ' + (i === activeMentionIndex ? 'bg-primary/10 text-primary' : 'hover:bg-muted/60 text-foreground')}
                >
                  <Avatar className="w-7 h-7 shrink-0">
                    <AvatarFallback className={'text-[9px] font-bold ' + (i === activeMentionIndex ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary')}>
                      {initials(m.fullName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="font-medium">{m.fullName}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex gap-2 items-end">
          <Avatar className="w-8 h-8 shrink-0 mb-0.5">
            <AvatarFallback className="text-[9px] font-bold bg-primary/10 text-primary">
              {initials(myName)}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 flex items-end gap-2 bg-background border border-border rounded-2xl px-3 py-1.5 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/30 transition-all">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              placeholder="Message… type @ to tag someone"
              rows={1}
              style={{ height: 'auto', minHeight: '24px', maxHeight: '130px', resize: 'none' }}
              className="flex-1 bg-transparent text-sm leading-relaxed focus:outline-none placeholder:text-muted-foreground/60 py-0.5 overflow-y-auto"
            />
          </div>

          <button
            onClick={handleSend}
            disabled={sending || !input.trim()}
            className={'w-9 h-9 rounded-full flex items-center justify-center shrink-0 mb-0.5 transition-all ' + (input.trim() ? 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 active:scale-95' : 'bg-muted text-muted-foreground cursor-not-allowed')}
          >
            <Send size={15} className={input.trim() ? '' : 'opacity-40'} />
          </button>
        </div>

        <p className="text-center text-[10px] text-muted-foreground/40 mt-1.5">
          Enter to send · Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}
