import { useState, useRef, useEffect, useCallback } from 'react';
import { MessageCircle, X, Send, Bot, User, Sparkles } from 'lucide-react';
import { publicChat } from 'zite-endpoints-sdk';

type Message = { role: 'user' | 'assistant'; content: string };

const WELCOME_MSG = "স্বাগতম! 🙏 I'm BBB Bot — your guide to Bongo Buddies in Bengaluru. Ask me about registration, events, meetups, or how to join our community!";

const QUICK_QUESTIONS = [
  '📝 How do I register?',
  '🎉 Any upcoming events?',
  '📱 How to join WhatsApp?',
  '📸 Instagram link?',
];

export default function PublicChatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streaming]);

  useEffect(() => {
    if (open && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [open]);

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;

    const userMsg: Message = { role: 'user', content: trimmed };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput('');
    setStreaming(true);

    // Add empty assistant message for streaming
    setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

    try {
      const stream = publicChat({
        messages: updated.map(m => ({ role: m.role, content: m.content })),
      });

      for await (const chunk of stream) {
        setMessages(prev => {
          const copy = [...prev];
          const last = copy[copy.length - 1];
          if (last?.role === 'assistant') {
            copy[copy.length - 1] = { ...last, content: last.content + chunk };
          }
          return copy;
        });
      }
    } catch {
      setMessages(prev => {
        const copy = [...prev];
        const last = copy[copy.length - 1];
        if (last?.role === 'assistant' && !last.content) {
          copy[copy.length - 1] = { ...last, content: 'Sorry, something went wrong. Please try again! 🙏' };
        }
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }, [messages, streaming]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const showQuickQuestions = messages.length === 0;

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
        <div className="fixed bottom-5 right-5 z-50 w-[360px] max-w-[calc(100vw-2rem)] h-[520px] max-h-[calc(100vh-6rem)] rounded-2xl bg-card border border-border shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-300">
          {/* Header */}
          <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-primary-foreground/20 flex items-center justify-center">
                <Bot size={20} />
              </div>
              <div>
                <p className="font-semibold text-sm leading-tight">BBB Bot</p>
                <p className="text-[11px] opacity-80">Ask about BBB community</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="p-1.5 rounded-full hover:bg-primary-foreground/20 transition-colors">
              <X size={18} />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {/* Welcome message */}
            <BotBubble content={WELCOME_MSG} />

            {/* Quick questions */}
            {showQuickQuestions && (
              <div className="flex flex-wrap gap-1.5 pb-1">
                {QUICK_QUESTIONS.map(q => (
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

          {/* Footer */}
          <div className="px-3 pb-2 pt-0.5 shrink-0">
            <p className="text-[10px] text-muted-foreground/50 text-center">
              BBB Bot shares only public community info • No member data
            </p>
          </div>
        </div>
      )}
    </>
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

/** Simple markdown-ish renderer for bot messages */
function ChatContent({ text }: { text: string }) {
  if (!text) return null;

  // Convert markdown links, bold, and bullet points
  const lines = text.split('\n');
  return (
    <>
      {lines.map((line, i) => {
        const isBullet = /^[-•]\s/.test(line.trim());
        const processed = line
          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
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
