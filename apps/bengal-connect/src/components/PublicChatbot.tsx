import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import { MessageCircle, X, Send, Bot, Sparkles, Search, ArrowLeft, UserRoundSearch, CheckCircle2, ScrollText, ClipboardList, Clock, XCircle } from 'lucide-react';
import { publicChat, chatSearchProfession, requestContactPermission, getMyContactRequests } from 'zitejs/api';
import type { ChatSearchProfessionOutputType, GetMyContactRequestsOutputType } from 'zitejs/api';
import { toast } from 'sonner';

type Message = { role: 'user' | 'assistant'; content: string };
type SearchResult = ChatSearchProfessionOutputType['members'][0];
type ContactRequest = GetMyContactRequestsOutputType['requests'][0];

const WELCOME_MSG = "স্বাগতম! 🙏 I'm BBB Bot — your guide to Bongo Buddies in Bengaluru. Ask me about registration, events, meetups, or how to join our community!";
const MEMBER_WELCOME = "স্বাগতম! 🙏 I'm BBB Bot. As a member, you can also use **🔍 Find Professionals** above to search for doctors, lawyers, and other professionals in the community!";

const PUBLIC_QUICK = [
  '📝 How do I register?',
  '🎉 Any upcoming events?',
  '📱 How to join WhatsApp?',
  '📸 Instagram link?',
];
const MEMBER_QUICK = [
  '🎉 Any upcoming events?',
  '👨‍⚕️ Find a doctor in BBB',
  '⚖️ Find a lawyer in BBB',
  '📸 Instagram link?',
];

export default function PublicChatbot() {
  const { user } = useAuth();
  const isLoggedIn = !!user;
  const isAdmin = user?.role === 'Admin' || user?.role === 'Super Admin';

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Profession search state
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Contact request state
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set());

  // My Requests panel state
  const [showMyRequests, setShowMyRequests] = useState(false);
  const [myRequests, setMyRequests] = useState<ContactRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, streaming]);

  useEffect(() => {
    if (open && !showSearch && !showMyRequests && inputRef.current) setTimeout(() => inputRef.current?.focus(), 200);
  }, [open, showSearch, showMyRequests]);

  const loadMyRequests = useCallback(async () => {
    setLoadingRequests(true);
    try {
      const res = await getMyContactRequests({});
      setMyRequests(res.requests);
    } catch {
      toast.error('Failed to load your requests');
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;
    const userMsg: Message = { role: 'user', content: trimmed };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput('');
    setStreaming(true);
    setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

    try {
      const stream = publicChat({
        messages: updated.map(m => ({ role: m.role, content: m.content })),
        isLoggedIn,
      });
      for await (const chunk of stream) {
        setMessages(prev => {
          const copy = [...prev];
          const last = copy[copy.length - 1];
          if (last?.role === 'assistant') copy[copy.length - 1] = { ...last, content: last.content + chunk };
          return copy;
        });
      }
    } catch {
      setMessages(prev => {
        const copy = [...prev];
        const last = copy[copy.length - 1];
        if (last?.role === 'assistant' && !last.content)
          copy[copy.length - 1] = { ...last, content: 'Sorry, something went wrong. Please try again! 🙏' };
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }, [messages, streaming, isLoggedIn]);

  const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); sendMessage(input); };

  const handleSearch = async () => {
    if (!searchQuery.trim() || searching) return;
    setSearching(true);
    setHasSearched(true);
    try {
      const res = await chatSearchProfession({ query: searchQuery.trim() });
      setSearchResults(res.members);
    } catch {
      toast.error('Search failed. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  const handleRequestContact = async (memberId: string) => {
    if (!reason.trim() || submittingRequest) return;
    setSubmittingRequest(true);
    try {
      const res = await requestContactPermission({ targetMemberId: memberId, reason: reason.trim() });
      if (res.success) {
        toast.success(res.message);
        setSentRequests(prev => new Set(prev).add(memberId));
        setRequestingId(null);
        setReason('');
      } else {
        toast.info(res.message);
      }
    } catch (err: any) {
      toast.error(err?.message ?? 'Failed to send request');
    } finally {
      setSubmittingRequest(false);
    }
  };

  const showQuickQuestions = messages.length === 0;
  const quickQuestions = isLoggedIn && !isAdmin ? MEMBER_QUICK : PUBLIC_QUICK;
  const welcomeMsg = isLoggedIn && !isAdmin ? MEMBER_WELCOME : WELCOME_MSG;
  const canSearch = isLoggedIn && !isAdmin;

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-50 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl transition-all hover:scale-105 flex items-center justify-center group"
          aria-label="Open chat"
        >
          <MessageCircle size={24} className="group-hover:scale-110 transition-transform" />
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-background animate-pulse" />
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-5 right-5 z-50 w-[380px] max-w-[calc(100vw-2rem)] h-[560px] max-h-[calc(100vh-6rem)] rounded-2xl bg-card border border-border shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-300">
          {/* Header */}
          <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              {(showSearch || showMyRequests) ? (
                <button onClick={() => { setShowSearch(false); setShowMyRequests(false); }} className="p-1 rounded-full hover:bg-primary-foreground/20 transition-colors">
                  <ArrowLeft size={18} />
                </button>
              ) : (
                <div className="w-9 h-9 rounded-full bg-primary-foreground/20 flex items-center justify-center">
                  <Bot size={20} />
                </div>
              )}
              <div>
                <p className="font-semibold text-sm leading-tight">{showMyRequests ? 'My Requests' : showSearch ? 'Find Professionals' : 'BBB Bot'}</p>
                <p className="text-[11px] opacity-80">{showMyRequests ? 'Track your contact requests' : showSearch ? 'Search by profession' : 'Ask about BBB community'}</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="p-1.5 rounded-full hover:bg-primary-foreground/20 transition-colors">
              <X size={18} />
            </button>
          </div>

          {/* Quick links bar */}
          {!showSearch && !showMyRequests && (
            <div className="mx-3 mt-2.5 flex items-center gap-2 flex-wrap">
              <a
                href="/community-rules"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 transition-colors text-xs font-medium text-foreground"
              >
                <ScrollText size={13} className="text-muted-foreground" />
                Community Rules
              </a>
            </div>
          )}

          {/* Member action buttons */}
          {canSearch && !showSearch && !showMyRequests && (
            <div className="mx-3 mt-2.5 flex flex-col gap-2">
              <button
                onClick={() => { setShowSearch(true); setSearchResults([]); setHasSearched(false); setSearchQuery(''); setRequestingId(null); }}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-primary/20 bg-primary/5 hover:bg-primary/10 transition-colors text-sm text-primary font-medium"
              >
                <UserRoundSearch size={16} />
                🔍 Find Professionals (Doctors, Lawyers, etc.)
              </button>
              <button
                onClick={() => { setShowMyRequests(true); loadMyRequests(); }}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border bg-muted/30 hover:bg-muted/60 transition-colors text-sm text-foreground font-medium"
              >
                <ClipboardList size={16} className="text-muted-foreground" />
                📋 My Contact Requests
              </button>
            </div>
          )}

          {/* ─── MY REQUESTS PANEL ─── */}
          {showMyRequests ? (
            <MyRequestsPanel requests={myRequests} loading={loadingRequests} />
          ) : showSearch ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Search input */}
              <div className="px-3 pt-3 pb-2 shrink-0">
                <form onSubmit={e => { e.preventDefault(); handleSearch(); }} className="flex gap-2">
                  <div className="flex-1 flex items-center gap-2 border border-border rounded-lg px-3 py-2 bg-background">
                    <Search size={15} className="text-muted-foreground shrink-0" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder='e.g. "Doctor", "Lawyer", "Engineer"'
                      className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
                      autoFocus
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!searchQuery.trim() || searching}
                    className="px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-40 hover:bg-primary/90 transition-colors shrink-0"
                  >
                    {searching ? '...' : 'Search'}
                  </button>
                </form>
                <p className="text-[10px] text-muted-foreground mt-1.5 px-1">
                  Search returns names only. Request admin permission to connect.
                </p>
              </div>

              {/* Search results */}
              <div className="flex-1 overflow-y-auto px-3 pb-3">
                {searching && (
                  <div className="flex items-center justify-center py-10">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                )}

                {!searching && hasSearched && searchResults.length === 0 && (
                  <div className="text-center py-10 text-muted-foreground text-sm">
                    <p className="text-2xl mb-2">🔍</p>
                    <p>No members found for "{searchQuery}"</p>
                    <p className="text-xs mt-1">Try a different keyword (e.g. Doctor, Software, Teacher)</p>
                  </div>
                )}

                {!searching && searchResults.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground font-medium px-1">
                      {searchResults.length} member{searchResults.length !== 1 ? 's' : ''} found
                    </p>
                    {searchResults.map(m => (
                      <div key={m.id} className="border border-border rounded-xl overflow-hidden bg-background">
                        <div className="px-3.5 py-3 flex items-center justify-between">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">{m.fullName}</p>
                            <p className="text-xs text-muted-foreground truncate">{m.location}</p>
                          </div>
                          {sentRequests.has(m.id) ? (
                            <div className="flex items-center gap-1 text-xs text-green-600 font-medium shrink-0">
                              <CheckCircle2 size={14} /> Sent
                            </div>
                          ) : requestingId === m.id ? null : (
                            <button
                              onClick={() => { setRequestingId(m.id); setReason(''); }}
                              className="text-xs px-2.5 py-1.5 rounded-lg bg-primary/10 text-primary font-medium hover:bg-primary/20 transition-colors shrink-0"
                            >
                              Request Contact
                            </button>
                          )}
                        </div>

                        {/* Request form inline */}
                        {requestingId === m.id && !sentRequests.has(m.id) && (
                          <div className="px-3.5 pb-3 border-t border-border pt-2.5 space-y-2 bg-muted/30">
                            <p className="text-xs text-muted-foreground">
                              Why do you want to contact <strong>{m.fullName}</strong>?
                            </p>
                            <textarea
                              value={reason}
                              onChange={e => setReason(e.target.value)}
                              placeholder="Briefly describe your reason (min 5 chars)..."
                              rows={2}
                              className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-background outline-none focus:ring-1 focus:ring-primary resize-none"
                              maxLength={500}
                              autoFocus
                            />
                            <div className="flex gap-2 justify-end">
                              <button
                                onClick={() => setRequestingId(null)}
                                className="text-xs px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted/60 transition-colors"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => handleRequestContact(m.id)}
                                disabled={reason.trim().length < 5 || submittingRequest}
                                className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground font-medium disabled:opacity-40 hover:bg-primary/90 transition-colors"
                              >
                                {submittingRequest ? 'Sending...' : 'Send to Admin'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {!searching && !hasSearched && (
                  <div className="text-center py-8 text-muted-foreground">
                    <p className="text-3xl mb-3">👨‍⚕️ ⚖️ 👩‍💻</p>
                    <p className="text-sm font-medium">Search by profession</p>
                    <p className="text-xs mt-1.5 max-w-[240px] mx-auto leading-relaxed">
                      Find doctors, lawyers, engineers, teachers, and other professionals in the BBB community. Only names are shown — admin approval is required to connect.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* ─── CHAT MESSAGES ─── */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
                <BotBubble content={welcomeMsg} />

                {showQuickQuestions && (
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {quickQuestions.map(q => (
                      <button
                        key={q}
                        onClick={() => sendMessage(q)}
                        className="text-xs px-3 py-1.5 rounded-full border border-primary/30 text-primary hover:bg-primary/10 transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}

                {messages.map((msg, i) => (
                  msg.role === 'user' ? (
                    <UserBubble key={i} content={msg.content} />
                  ) : (
                    <BotBubble key={i} content={msg.content} isStreaming={streaming && i === messages.length - 1 && !msg.content} />
                  )
                ))}
              </div>

              {/* Input */}
              <form onSubmit={handleSubmit} className="border-t border-border px-3 py-2.5 flex items-center gap-2 shrink-0 bg-background/50">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="Type your question..."
                  disabled={streaming}
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60 disabled:opacity-50"
                  maxLength={500}
                />
                <button
                  type="submit"
                  disabled={!input.trim() || streaming}
                  className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 disabled:opacity-40 hover:bg-primary/90 transition-colors"
                >
                  <Send size={14} />
                </button>
              </form>

              <div className="px-3 pb-2 pt-0.5 shrink-0">
                <p className="text-[10px] text-muted-foreground/50 text-center">
                  BBB Bot shares only public community info • No member data
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

function MyRequestsPanel({ requests, loading }: { requests: ContactRequest[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="text-center text-muted-foreground">
          <p className="text-3xl mb-3">📭</p>
          <p className="text-sm font-medium">No contact requests yet</p>
          <p className="text-xs mt-1.5 leading-relaxed">
            Use "Find Professionals" to search for members and request to connect. Your requests and their status will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
      {requests.map(req => {
        const isPending = req.status === 'Pending';
        const isApproved = req.status === 'Approved';
        const isRejected = req.status === 'Rejected';

        return (
          <div key={req.id} className="border border-border rounded-xl overflow-hidden bg-background">
            <div className="px-3.5 py-3">
              {/* Header: name + status badge */}
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <p className="text-sm font-semibold text-foreground truncate">{req.targetMemberName}</p>
                <span className={`shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                  isApproved ? 'bg-green-50 text-green-700 border-green-200' :
                  isRejected ? 'bg-red-50 text-red-700 border-red-200' :
                  'bg-yellow-50 text-yellow-700 border-yellow-200'
                }`}>
                  {isApproved ? <CheckCircle2 size={11} /> : isRejected ? <XCircle size={11} /> : <Clock size={11} />}
                  {req.status}
                </span>
              </div>

              {/* Your reason */}
              <div className="bg-muted/40 rounded-lg px-2.5 py-2 mb-2">
                <p className="text-[10px] text-muted-foreground font-medium mb-0.5">Your reason</p>
                <p className="text-xs text-foreground leading-relaxed">{req.reason}</p>
              </div>

              {/* Admin response */}
              {req.adminNotes && (
                <div className={`rounded-lg px-2.5 py-2 mb-2 ${isApproved ? 'bg-green-50 border border-green-100' : isRejected ? 'bg-red-50 border border-red-100' : 'bg-primary/5 border border-primary/10'}`}>
                  <p className={`text-[10px] font-semibold mb-0.5 ${isApproved ? 'text-green-700' : isRejected ? 'text-red-700' : 'text-primary'}`}>
                    Admin Response
                  </p>
                  <p className="text-xs text-foreground leading-relaxed">{req.adminNotes}</p>
                </div>
              )}

              {/* Status message when no admin notes */}
              {!req.adminNotes && !isPending && (
                <div className={`rounded-lg px-2.5 py-2 mb-2 ${isApproved ? 'bg-green-50 border border-green-100' : 'bg-red-50 border border-red-100'}`}>
                  <p className={`text-xs font-medium ${isApproved ? 'text-green-700' : 'text-red-700'}`}>
                    {isApproved
                      ? '✅ Approved! The admin will facilitate the connection.'
                      : '❌ This request was not approved.'}
                  </p>
                </div>
              )}

              {isPending && (
                <p className="text-[10px] text-yellow-600 font-medium">⏳ Waiting for admin review...</p>
              )}

              {/* Timestamp */}
              {req.requestedAt && (
                <p className="text-[10px] text-muted-foreground mt-1.5">
                  {new Date(req.requestedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function BotBubble({ content, isStreaming }: { content: string; isStreaming?: boolean }) {
  return (
    <div className="flex items-start gap-2">
      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
        <Sparkles size={13} className="text-primary" />
      </div>
      <div className="bg-muted/60 rounded-2xl rounded-tl-sm px-3.5 py-2.5 max-w-[85%] text-sm leading-relaxed whitespace-pre-wrap">
        {isStreaming ? (
          <span className="inline-flex gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '300ms' }} />
          </span>
        ) : (
          <ChatContent text={content} />
        )}
      </div>
    </div>
  );
}

function UserBubble({ content }: { content: string }) {
  return (
    <div className="flex justify-end">
      <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-3.5 py-2.5 max-w-[85%] text-sm leading-relaxed">
        {content}
      </div>
    </div>
  );
}

function ChatContent({ text }: { text: string }) {
  if (!text) return null;
  const lines = text.split('\n');
  return (
    <>
      {lines.map((line, i) => {
        // Check for image markdown: ![alt](url)
        const imgMatch = line.trim().match(/^!\[([^\]]*)\]\((https?:\/\/[^\)]+)\)$/);
        if (imgMatch) {
          return (
            <a key={i} href={imgMatch[2]} target="_blank" rel="noopener noreferrer" className="block my-2">
              <img
                src={imgMatch[2]}
                alt={imgMatch[1] || 'Image'}
                className="rounded-lg w-full max-w-[280px] border border-border shadow-sm cursor-pointer hover:opacity-90 transition-opacity"
                loading="lazy"
              />
            </a>
          );
        }

        const isBullet = /^[-•]\s/.test(line.trim());
        const processed = line
          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
          // Inline images within text
          .replace(/!\[([^\]]*)\]\((https?:\/\/[^\)]+)\)/g, '<img src="$2" alt="$1" class="rounded-lg w-full max-w-[280px] border border-border shadow-sm my-1.5" loading="lazy" />')
          .replace(/\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="underline text-primary hover:opacity-80">$1</a>');
        return (
          <span key={i}>
            {isBullet && <span className="inline-block w-1 h-1 rounded-full bg-current mr-1.5 mb-0.5 align-middle" />}
            <span dangerouslySetInnerHTML={{ __html: isBullet ? processed.replace(/^[-•]\s/, '') : processed }} />
            {i < lines.length - 1 && <br />}
          </span>
        );
      })}
    </>
  );
}
