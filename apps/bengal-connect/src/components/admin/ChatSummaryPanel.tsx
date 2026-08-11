import { useRef, useState } from 'react';
import { adminSummarizeChat } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import {
  Upload, Sparkles, FileText, X, Calendar, RefreshCw,
  Copy, CheckCheck, MessageSquare, Users, Clock,
} from 'lucide-react';
import { toast } from 'sonner';
type Phase = 'idle' | 'streaming' | 'done' | 'error';

function WaIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 fill-[#25D366]" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

export default function ChatSummaryPanel() {
  const [file, setFile] = useState<File | null>(null);
  const [chatText, setChatText] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [focus, setFocus] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [streamedText, setStreamedText] = useState('');
  const [meta, setMeta] = useState<{ messageCount: number; dateRange: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (f: File) => {
    if (!f.name.endsWith('.txt') && !f.name.endsWith('.zip')) {
      toast.error('Please upload a .txt WhatsApp export file');
      return;
    }
    setFile(f);
    const reader = new FileReader();
    reader.onload = e => setChatText((e.target?.result as string) ?? '');
    reader.readAsText(f, 'utf-8');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  // Convert HTML date input (YYYY-MM-DD) to WhatsApp format (DD/MM/YYYY)
  const toWaDate = (iso: string) => {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  };

  const handleSummarise = async () => {
    if (!chatText.trim()) { toast.error('Please upload a chat export file first'); return; }

    setPhase('streaming');
    setStreamedText('');
    setMeta(null);

    try {
      const stream = adminSummarizeChat({
        chatText,
        fromDate: toWaDate(fromDate),
        toDate: toWaDate(toDate),
        focus: focus.trim() || undefined,
      });

      for await (const chunk of stream) {
        setStreamedText(prev => prev + chunk);
      }

      const result = await stream.result;
      setMeta({ messageCount: result.messageCount, dateRange: result.dateRange });
      setPhase('done');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate summary';
      toast.error(msg);
      setPhase('error');
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(streamedText).then(() => {
      setCopied(true);
      toast.success('Summary copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleReset = () => {
    setFile(null);
    setChatText('');
    setFromDate('');
    setToDate('');
    setFocus('');
    setStreamedText('');
    setMeta(null);
    setPhase('idle');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-start gap-3 p-4 rounded-xl border border-border bg-card">
        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
          <WaIcon />
        </div>
        <div>
          <h3 className="font-semibold text-foreground">WhatsApp Chat AI Summariser</h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            Export your WhatsApp group chat as a <strong>.txt</strong> file, upload it here, pick a date range, and get an instant AI-powered summary.
          </p>
          <details className="mt-2">
            <summary className="text-xs text-primary cursor-pointer select-none">How to export from WhatsApp?</summary>
            <div className="mt-1.5 text-xs text-muted-foreground space-y-1 pl-1">
              <p><strong>Android:</strong> Open group → ⋮ menu → More → Export chat → Without media → Share/Save .txt file</p>
              <p><strong>iPhone:</strong> Open group → Group name → Export Chat → Without media → Save to Files</p>
            </div>
          </details>
        </div>
      </div>

      {/* Upload zone */}
      <div
        onDrop={handleDrop}
        onDragOver={e => e.preventDefault()}
        onClick={() => !file && fileRef.current?.click()}
        className={`relative rounded-xl border-2 border-dashed transition-colors cursor-pointer
          ${file ? 'border-green-300 bg-green-50/50' : 'border-border bg-muted/20 hover:border-primary/50 hover:bg-muted/40'}`}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".txt"
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />
        <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
          {file ? (
            <>
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center mb-2">
                <FileText size={20} className="text-green-700" />
              </div>
              <p className="font-medium text-sm text-foreground">{file.name}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {(file.size / 1024).toFixed(1)} KB · {chatText.split('\n').length.toLocaleString()} lines
              </p>
              <button
                onClick={e => { e.stopPropagation(); setFile(null); setChatText(''); }}
                className="mt-2 text-xs text-destructive hover:underline flex items-center gap-1"
              >
                <X size={11} /> Remove file
              </button>
            </>
          ) : (
            <>
              <Upload size={28} className="text-muted-foreground mb-2" />
              <p className="font-medium text-sm text-foreground">Drop your chat export here</p>
              <p className="text-xs text-muted-foreground mt-1">or click to browse · .txt files only</p>
            </>
          )}
        </div>
      </div>

      {/* Date range & focus */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium flex items-center gap-1.5">
            <Calendar size={12} /> From Date <span className="text-muted-foreground font-normal">(optional)</span>
          </Label>
          <Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="h-9 text-sm" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium flex items-center gap-1.5">
            <Calendar size={12} /> To Date <span className="text-muted-foreground font-normal">(optional)</span>
          </Label>
          <Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="h-9 text-sm" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-medium flex items-center gap-1.5">
          <Sparkles size={12} /> Focus / Custom Instruction <span className="text-muted-foreground font-normal">(optional)</span>
        </Label>
        <Textarea
          placeholder="e.g. Focus on event planning discussions, or Highlight any complaints from members…"
          value={focus}
          onChange={e => setFocus(e.target.value)}
          className="resize-none text-sm min-h-[72px]"
        />
      </div>

      {/* Action buttons */}
      <div className="flex gap-2">
        <Button
          className="flex-1 gap-2"
          onClick={handleSummarise}
          disabled={!chatText || phase === 'streaming'}
        >
          {phase === 'streaming' ? (
            <><RefreshCw size={15} className="animate-spin" /> Generating summary…</>
          ) : (
            <><Sparkles size={15} /> Generate AI Summary</>
          )}
        </Button>
        {(phase === 'done' || phase === 'error') && (
          <Button variant="outline" onClick={handleReset} className="gap-1.5">
            <X size={14} /> Reset
          </Button>
        )}
      </div>

      {/* Streaming / result */}
      {(phase === 'streaming' || phase === 'done') && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {/* Result header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-primary" />
              <span className="text-sm font-semibold">AI Summary</span>
              {phase === 'streaming' && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground animate-pulse">
                  <RefreshCw size={11} className="animate-spin" /> Thinking…
                </span>
              )}
            </div>
            {phase === 'done' && (
              <Button size="sm" variant="ghost" className="h-7 gap-1.5 text-xs" onClick={handleCopy}>
                {copied ? <CheckCheck size={13} className="text-green-600" /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            )}
          </div>

          {/* Meta stats */}
          {meta && (
            <div className="flex flex-wrap gap-4 px-4 py-2.5 border-b border-border bg-muted/10 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><MessageSquare size={11} /> {meta.messageCount.toLocaleString()} messages analysed</span>
              <span className="flex items-center gap-1.5"><Clock size={11} /> {meta.dateRange}</span>
            </div>
          )}

          {/* Summary content */}
          <div className="px-4 py-4 prose prose-sm max-w-none text-foreground">
            {streamedText ? (
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">{streamedText}</pre>
            ) : (
              <div className="space-y-3">
                <Skeleton className="h-4 w-3/4 rounded" />
                <Skeleton className="h-4 w-full rounded" />
                <Skeleton className="h-4 w-5/6 rounded" />
                <Skeleton className="h-4 w-2/3 rounded" />
              </div>
            )}
            {phase === 'streaming' && streamedText && (
              <span className="inline-block w-1.5 h-4 bg-primary animate-pulse rounded ml-0.5 align-middle" />
            )}
          </div>
        </div>
      )}

      {phase === 'error' && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Something went wrong. Please check your file format or try a smaller date range.
        </div>
      )}
    </div>
  );
}
