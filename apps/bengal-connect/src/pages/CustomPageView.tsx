import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getCustomPage, submitCustomPageForm, getPageUploads } from 'zite-endpoints-sdk';
import type { GetCustomPageOutputType, GetPageUploadsOutputType } from 'zite-endpoints-sdk';
import { uploadFile } from 'zite-file-upload-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { CheckCircle2, Lock, LogIn, Music, Video, Upload, X, FileAudio, FileVideo, Users } from 'lucide-react';

type PageData = GetCustomPageOutputType;
type Field = PageData['fields'][0];
type MediaFile = PageData['page'] extends null ? never : NonNullable<PageData['page']>['mediaFiles'][0];

// ── Keyword-based theme detection ─────────────────────────────────────────────
interface PageTheme {
  gradient: string;
  patternColor: string;
  emoji: string;
  label: string;
}

function detectTheme(title: string): PageTheme {
  const t = title.toLowerCase();
  if (/(music|song|sing|melody|choir|band|concert|rhythm|baul|rabindra)/.test(t))
    return { gradient: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 50%, #fde68a 100%)', patternColor: '#f59e0b', emoji: '🎵', label: 'music' };
  if (/(danc|nritya|bharatnatyam|kathak|classical)/.test(t))
    return { gradient: 'linear-gradient(135deg, #fdf4ff 0%, #fae8ff 50%, #f3e8ff 100%)', patternColor: '#d946ef', emoji: '💃', label: 'dance' };
  if (/(food|cook|kitchen|recipe|eat|dish|feast|cuisine|bhojan|khana|mishti)/.test(t))
    return { gradient: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 50%, #fed7aa 100%)', patternColor: '#f97316', emoji: '🍽️', label: 'food' };
  if (/(sport|game|play|cricket|football|yoga|fitness|run|match)/.test(t))
    return { gradient: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 50%, #bbf7d0 100%)', patternColor: '#22c55e', emoji: '🏃', label: 'sports' };
  if (/(volunteer|help|seva|charity|community|donate|welfare|puja committee|committee)/.test(t))
    return { gradient: 'linear-gradient(135deg, #fefce8 0%, #fef9c3 50%, #fde047 20%)', patternColor: '#eab308', emoji: '🤝', label: 'volunteer' };
  if (/(art|culture|heritage|craft|paint|creative|design|thakur|tagore|literature|sahitya)/.test(t))
    return { gradient: 'linear-gradient(135deg, #faf5ff 0%, #f3e8ff 50%, #e9d5ff 100%)', patternColor: '#a855f7', emoji: '🎨', label: 'art' };
  if (/(nature|garden|environment|green|plant|earth|eco|paribesh)/.test(t))
    return { gradient: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 50%, #a7f3d0 100%)', patternColor: '#10b981', emoji: '🌿', label: 'nature' };
  if (/(travel|trip|journey|explore|tour|visit|adventure|bhraman)/.test(t))
    return { gradient: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 50%, #bae6fd 100%)', patternColor: '#0ea5e9', emoji: '✈️', label: 'travel' };
  if (/(tech|code|digital|online|virtual|ai|computer|software|it |hackathon)/.test(t))
    return { gradient: 'linear-gradient(135deg, #eef2ff 0%, #e0e7ff 50%, #c7d2fe 100%)', patternColor: '#6366f1', emoji: '💻', label: 'tech' };
  if (/(health|wellness|medical|doctor|hospital|swasthya)/.test(t))
    return { gradient: 'linear-gradient(135deg, #f0fdfa 0%, #ccfbf1 50%, #99f6e4 100%)', patternColor: '#14b8a6', emoji: '🏥', label: 'health' };
  if (/(festival|celebrat|puja|durga|navratri|diwali|holi|eid|christmas|pooja|bijoya|dashami|saraswati)/.test(t))
    return { gradient: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 30%, #fecdd3 70%, #fde68a 100%)', patternColor: '#f59e0b', emoji: '🎉', label: 'festival' };
  if (/(meet|connect|network|social|group|club|samaj|sangha|sangathan)/.test(t))
    return { gradient: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 50%, #bfdbfe 100%)', patternColor: '#3b82f6', emoji: '👥', label: 'community' };
  return { gradient: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 50%, #e2e8f0 100%)', patternColor: '#64748b', emoji: '📄', label: 'default' };
}

function getPatternSvg(theme: PageTheme): string {
  const c = theme.patternColor;
  const patterns: Record<string, string> = {
    music: `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60'><text x='10' y='30' font-size='20' opacity='0.08' fill='${c}'>♪</text><text x='35' y='50' font-size='16' opacity='0.06' fill='${c}'>♫</text></svg>`,
    dance: `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60'><circle cx='15' cy='15' r='8' fill='none' stroke='${c}' stroke-width='1' opacity='0.1'/><circle cx='45' cy='45' r='6' fill='none' stroke='${c}' stroke-width='1' opacity='0.08'/></svg>`,
    food: `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60'><circle cx='30' cy='30' r='12' fill='none' stroke='${c}' stroke-width='1.5' opacity='0.1'/><circle cx='30' cy='30' r='5' fill='${c}' opacity='0.07'/></svg>`,
    sports: `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60'><line x1='0' y1='30' x2='60' y2='30' stroke='${c}' stroke-width='1' opacity='0.08'/><line x1='30' y1='0' x2='30' y2='60' stroke='${c}' stroke-width='1' opacity='0.08'/></svg>`,
    festival: `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60'><polygon points='30,5 35,20 50,20 38,30 43,45 30,35 17,45 22,30 10,20 25,20' fill='${c}' opacity='0.07'/></svg>`,
    default: `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><circle cx='20' cy='20' r='1.5' fill='${c}' opacity='0.15'/></svg>`,
  };
  const svg = patterns[theme.label] ?? patterns['default'];
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// ── Member Uploads Gallery ────────────────────────────────────────────────────
type UploadItem = GetPageUploadsOutputType['uploads'][0];

function MemberUploadsGallery({ uploads }: { uploads: UploadItem[] }) {
  if (uploads.length === 0) return null;
  const audios = uploads.filter(u => u.fileType === 'audio');
  const videos = uploads.filter(u => u.fileType === 'video');
  const others = uploads.filter(u => u.fileType === 'unknown');

  const formatDate = (iso: string) => {
    try { return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch { return iso; }
  };

  const renderItem = (item: UploadItem) => (
    <div key={`${item.submissionId}-${item.fieldKey}`} className="rounded-xl border border-border bg-card p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {item.fileType === 'audio'
            ? <FileAudio size={14} className="text-amber-600 shrink-0" />
            : item.fileType === 'video'
            ? <FileVideo size={14} className="text-blue-600 shrink-0" />
            : <Upload size={14} className="text-muted-foreground shrink-0" />
          }
          <div className="min-w-0">
            <p className="text-xs font-medium truncate">{item.fieldLabel}</p>
            <p className="text-[10px] text-muted-foreground truncate">{item.submittedByEmail} · {formatDate(item.submittedAt)}</p>
          </div>
        </div>
      </div>
      {item.fileType === 'audio' && (
        <audio controls src={item.fileUrl} className="w-full" style={{ height: 36 }} />
      )}
      {item.fileType === 'video' && (
        <video controls src={item.fileUrl} className="w-full rounded-lg max-h-56" />
      )}
      {item.fileType === 'unknown' && (
        <a href={item.fileUrl} target="_blank" rel="noreferrer"
          className="text-xs text-primary underline truncate block">{item.fileUrl.split('/').pop()?.split('?')[0]}</a>
      )}
    </div>
  );

  return (
    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Users size={15} className="text-primary" />
        Member Uploads
        <span className="ml-auto text-xs font-normal text-muted-foreground">{uploads.length} file{uploads.length !== 1 ? 's' : ''}</span>
      </div>
      {videos.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground flex items-center gap-1"><FileVideo size={12} />Videos</p>
          <div className="grid gap-3 sm:grid-cols-2">{videos.map(renderItem)}</div>
        </div>
      )}
      {audios.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground flex items-center gap-1"><FileAudio size={12} />Audio</p>
          <div className="grid gap-3 sm:grid-cols-2">{audios.map(renderItem)}</div>
        </div>
      )}
      {others.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Other Files</p>
          <div className="grid gap-3 sm:grid-cols-2">{others.map(renderItem)}</div>
        </div>
      )}
    </div>
  );
}

// ── Audio/Video Upload Field ──────────────────────────────────────────────────
function MediaUploadField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const AUDIO_EXTS = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'];
  const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'avi', 'mkv'];
  const ext = value ? value.split('.').pop()?.toLowerCase().split('?')[0] ?? '' : '';
  const isAudio = AUDIO_EXTS.includes(ext);
  const isVideo = VIDEO_EXTS.includes(ext);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeMB = file.size / 1024 / 1024;
    if (sizeMB > 25) { toast.error('File too large (max 25 MB)'); return; }
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      onChange(fileUrl);
      toast.success('File uploaded!');
    } catch { toast.error('Upload failed. Please try again.'); }
    finally { setUploading(false); if (inputRef.current) inputRef.current.value = ''; }
  };

  return (
    <div className="space-y-2">
      <input ref={inputRef} type="file" className="hidden" accept="audio/*,video/*,.mp3,.wav,.ogg,.m4a,.aac,.mp4,.webm,.mov,.avi"
        onChange={handleFile} />
      {value ? (
        <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {isAudio ? <FileAudio size={16} className="text-amber-600 shrink-0" /> : isVideo ? <FileVideo size={16} className="text-blue-600 shrink-0" /> : <Upload size={16} className="text-muted-foreground shrink-0" />}
              <span className="text-xs text-muted-foreground truncate">{value.split('/').pop()?.split('?')[0] ?? 'Uploaded file'}</span>
            </div>
            <button type="button" onClick={() => onChange('')} className="text-muted-foreground hover:text-destructive shrink-0">
              <X size={14} />
            </button>
          </div>
          {isAudio && <audio controls src={value} className="w-full" style={{ height: 36 }} />}
          {isVideo && <video controls src={value} className="w-full rounded-lg max-h-48" />}
          <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => inputRef.current?.click()} disabled={uploading}>
            <Upload size={12} className="mr-1.5" /> Replace File
          </Button>
        </div>
      ) : (
        <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading}
          className="w-full border-2 border-dashed border-border hover:border-primary/50 rounded-xl p-6 flex flex-col items-center gap-2 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50">
          {uploading ? (
            <><div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" /><span className="text-sm">Uploading…</span></>
          ) : (
            <><div className="flex gap-2 text-2xl"><FileAudio className="text-amber-500" size={28} /><FileVideo className="text-blue-500" size={28} /></div>
            <span className="text-sm font-medium">{placeholder ?? 'Click to upload audio or video'}</span>
            <span className="text-xs">MP3, WAV, OGG, MP4, WebM, MOV · Max 25 MB</span></>
          )}
        </button>
      )}
    </div>
  );
}

// ── Field Renderer ────────────────────────────────────────────────────────────
function FieldRenderer({ field, value, onChange }: { field: Field; value: string; onChange: (v: string) => void }) {
  switch (field.fieldType) {
    case 'long_text':
      return <Textarea className="w-full" placeholder={field.placeholder} value={value} onChange={e => onChange(e.target.value)} rows={4} />;
    case 'number':
      return <Input type="number" className="w-full" placeholder={field.placeholder} value={value} onChange={e => onChange(e.target.value)} />;
    case 'date':
      return <Input type="date" className="w-full" value={value} onChange={e => onChange(e.target.value)} />;
    case 'email':
      return <Input type="email" className="w-full" placeholder={field.placeholder ?? 'email@example.com'} value={value} onChange={e => onChange(e.target.value)} />;
    case 'phone':
      return <Input type="tel" className="w-full" placeholder={field.placeholder ?? '+91 00000 00000'} value={value} onChange={e => onChange(e.target.value)} />;
    case 'checkbox':
      return (
        <div className="flex items-center gap-2">
          <Checkbox id={field.id} checked={value === 'true'} onCheckedChange={v => onChange(v ? 'true' : 'false')} />
          <label htmlFor={field.id} className="text-sm cursor-pointer">{field.fieldLabel}</label>
        </div>
      );
    case 'dropdown':
      return (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="w-full"><SelectValue placeholder={field.placeholder ?? 'Select an option…'} /></SelectTrigger>
          <SelectContent>{field.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
        </Select>
      );
    case 'upload_audio_video':
    case 'Upload Audio/Video':
      return <MediaUploadField value={value} onChange={onChange} placeholder={field.placeholder} />;
    default:
      return <Input className="w-full" placeholder={field.placeholder} value={value} onChange={e => onChange(e.target.value)} />;
  }
}

// ── Media Player Section ──────────────────────────────────────────────────────
function MediaSection({ mediaFiles }: { mediaFiles: MediaFile[] }) {
  if (!mediaFiles || mediaFiles.length === 0) return null;
  const audios = mediaFiles.filter(f => f.fileType === 'audio');
  const videos = mediaFiles.filter(f => f.fileType === 'video');
  return (
    <div className="space-y-3">
      {audios.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Music size={15} className="text-primary" /> Audio Files
          </div>
          {audios.map(f => (
            <div key={f.id} className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">{f.name}</p>
              <audio controls className="w-full" src={f.url} style={{ height: 36 }} />
            </div>
          ))}
        </div>
      )}
      {videos.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Video size={15} className="text-primary" /> Video Files
          </div>
          {videos.map(f => (
            <div key={f.id} className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">{f.name}</p>
              <video controls className="w-full rounded-lg max-h-64" src={f.url} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Form renderer by layout ───────────────────────────────────────────────────
function FormFields({ fields, responses, onChange, layout }: {
  fields: Field[];
  responses: Record<string, string>;
  onChange: (key: string, val: string) => void;
  layout: string;
}) {
  const renderField = (field: Field) => (
    <div key={field.id} className={layout === 'card_grid' ? 'rounded-xl border border-border bg-card p-4' : ''}>
      {field.fieldType !== 'checkbox' && (
        <label className="block text-sm font-semibold mb-1.5">
          {field.fieldLabel}
          {field.required && <span className="text-destructive ml-1">*</span>}
        </label>
      )}
      <FieldRenderer field={field} value={responses[field.fieldKey] ?? ''} onChange={v => onChange(field.fieldKey, v)} />
    </div>
  );

  if (layout === 'two_column') {
    return (
      <div className="grid sm:grid-cols-2 gap-4">
        {fields.map(renderField)}
      </div>
    );
  }
  if (layout === 'card_grid') {
    return <div className="grid sm:grid-cols-2 gap-3">{fields.map(renderField)}</div>;
  }
  if (layout === 'minimal') {
    return <div className="space-y-5">{fields.map(renderField)}</div>;
  }
  // default
  return (
    <div className="rounded-xl border border-border bg-card p-6 space-y-5">
      {fields.map(renderField)}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function CustomPageView() {
  const { slug } = useParams<{ slug: string }>();
  const { user, isLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();
  const [pageData, setPageData] = useState<PageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [memberUploads, setMemberUploads] = useState<GetPageUploadsOutputType['uploads']>([]);

  const loadUploads = (s: string) => {
    getPageUploads({ slug: s }).then(d => setMemberUploads(d.uploads)).catch(() => {});
  };

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    getCustomPage({ slug }).then(d => {
      setPageData(d);
      const init: Record<string, string> = {};
      d.fields.forEach(f => { init[f.fieldKey] = f.fieldType === 'checkbox' ? 'false' : ''; }); // audio/video stays empty string until uploaded
      setResponses(init);
    }).catch(() => toast.error('Failed to load page')).finally(() => setLoading(false));
    loadUploads(slug);
  }, [slug]);

  if (loading || isLoading) {
    return (
      <div className="container mx-auto px-4 py-10 max-w-2xl space-y-4">
        <Skeleton className="h-10 w-48 rounded-xl" />
        <Skeleton className="h-4 w-full rounded" />
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
      </div>
    );
  }

  if (!pageData?.page) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-md text-center">
        <Lock size={48} className="mx-auto mb-4 text-muted-foreground/40" />
        <h1 className="text-xl font-bold mb-2">Page Not Found</h1>
        <p className="text-muted-foreground text-sm mb-6">This page does not exist or is not active.</p>
        <Button variant="outline" onClick={() => navigate('/')}>Go Home</Button>
      </div>
    );
  }

  if (!pageData.hasAccess && !user) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-md text-center">
        <div className="rounded-full w-16 h-16 bg-primary/10 flex items-center justify-center mx-auto mb-4">
          <LogIn size={28} className="text-primary" />
        </div>
        <h1 className="text-xl font-bold mb-2">Login Required</h1>
        <p className="text-muted-foreground text-sm mb-6">You need to sign in to access <strong>{pageData.page.pageName}</strong>.</p>
        <Button onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}>Sign In to Continue</Button>
      </div>
    );
  }

  if (!pageData.hasAccess) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-md text-center">
        <Lock size={48} className="mx-auto mb-4 text-muted-foreground/40" />
        <h1 className="text-xl font-bold mb-2">Access Restricted</h1>
        <p className="text-muted-foreground text-sm mb-6">You don't have permission to view this page.</p>
        <Button variant="outline" onClick={() => navigate('/')}>Go Home</Button>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-md text-center">
        <div className="rounded-full w-16 h-16 bg-green-100 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 size={32} className="text-green-600" />
        </div>
        <h1 className="text-xl font-bold mb-2">Submitted!</h1>
        <p className="text-muted-foreground text-sm mb-6">Your response has been recorded. Thank you!</p>
        <div className="flex gap-3 justify-center">
          <Button variant="outline" onClick={() => {
            setSubmitted(false);
            setResponses(Object.fromEntries(pageData.fields.map(f => [f.fieldKey, f.fieldType === 'checkbox' ? 'false' : ''])));

          }}>Submit Again</Button>
          <Button onClick={() => navigate('/')}>Go Home</Button>
        </div>
      </div>
    );
  }

  const { page, fields } = pageData;
  const layout = page.layout ?? 'default';
  const theme = detectTheme(page.pageName);
  const patternSvg = getPatternSvg(theme);

  const handleSubmit = async () => {
    if (!user) { loginWithRedirect({ redirectUrl: window.location.href }); return; }
    const missing = fields.filter(f => f.required && f.fieldType !== 'checkbox' && !['Upload Audio/Video', 'upload_audio_video'].includes(f.fieldType ?? '') && !responses[f.fieldKey]?.trim());
    const missingMedia = fields.filter(f => f.required && ['Upload Audio/Video', 'upload_audio_video'].includes(f.fieldType ?? '') && !responses[f.fieldKey]);
    const allMissing = [...missing, ...missingMedia];
    if (allMissing.length > 0) { toast.error(`Please fill in: ${allMissing.map(f => f.fieldLabel).join(', ')}`); return; }
    setSubmitting(true);
    try {
      await submitCustomPageForm({ pageId: page.id, pageName: page.pageName, responses });
      setSubmitted(true);
      if (slug) loadUploads(slug);
    } catch { toast.error('Failed to submit. Please try again.'); }
    finally { setSubmitting(false); }
  };

  const setResponse = (key: string, val: string) => setResponses(prev => ({ ...prev, [key]: val }));

  // ── HERO layout ──
  if (layout === 'hero') {
    return (
      <div>
        {/* Hero banner */}
        <div className="relative overflow-hidden"
          style={{ background: theme.gradient, backgroundImage: `${patternSvg}, ${theme.gradient}`, minHeight: 220 }}>
          <div className="absolute inset-0 opacity-30" style={{ backgroundImage: patternSvg, backgroundSize: '60px 60px' }} />
          <div className="relative container mx-auto px-4 py-14 max-w-3xl">
            <span className="text-5xl mb-4 block">{page.icon ?? theme.emoji}</span>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground leading-tight">{page.pageName}</h1>
            {page.description && <p className="text-muted-foreground mt-3 text-lg max-w-xl leading-relaxed">{page.description}</p>}
            {page.isPublic && (
              <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-background/60 text-foreground border border-border/40 mt-4 backdrop-blur-sm">
                🌐 Public Page
              </span>
            )}
          </div>
        </div>

        <div className="container mx-auto px-4 py-8 max-w-3xl space-y-6">
          <MediaSection mediaFiles={page.mediaFiles as MediaFile[]} />
          {fields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
              <p>This page has no form fields yet.</p>
            </div>
          ) : (
            <>
              <FormFields fields={fields} responses={responses} onChange={setResponse} layout={layout} />
              <SubmitBlock user={user} submitting={submitting} onSubmit={handleSubmit} onLogin={() => loginWithRedirect({ redirectUrl: window.location.href })} />
            </>
          )}
          <MemberUploadsGallery uploads={memberUploads} />
        </div>
      </div>
    );
  }

  // ── MINIMAL layout ──
  if (layout === 'minimal') {
    return (
      <div className="container mx-auto px-4 py-10 max-w-xl">
        <div className="mb-8 border-b border-border pb-6">
          <span className="text-3xl mb-2 block">{page.icon ?? theme.emoji}</span>
          <h1 className="text-2xl font-bold">{page.pageName}</h1>
          {page.description && <p className="text-muted-foreground mt-2 leading-relaxed">{page.description}</p>}
        </div>
        <div className="space-y-6">
          <MediaSection mediaFiles={page.mediaFiles as MediaFile[]} />
          {fields.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">This page has no form fields yet.</p>
          ) : (
            <>
              <FormFields fields={fields} responses={responses} onChange={setResponse} layout={layout} />
              <SubmitBlock user={user} submitting={submitting} onSubmit={handleSubmit} onLogin={() => loginWithRedirect({ redirectUrl: window.location.href })} />
            </>
          )}
          <MemberUploadsGallery uploads={memberUploads} />
        </div>
      </div>
    );
  }

  // ── DEFAULT / TWO_COLUMN / CARD_GRID ──
  const maxW = layout === 'two_column' || layout === 'card_grid' ? 'max-w-3xl' : 'max-w-2xl';
  return (
    <div>
      {/* Subtle keyword-based header stripe */}
      <div className="h-1.5 w-full" style={{ background: `linear-gradient(90deg, ${theme.patternColor}60 0%, ${theme.patternColor}20 100%)` }} />

      <div className={`container mx-auto px-4 py-10 ${maxW}`}>
        <div className="mb-8 flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shrink-0 border border-border"
            style={{ background: theme.gradient }}>
            {page.icon ?? theme.emoji}
          </div>
          <div className="flex-1">
            <h1 className="text-2xl md:text-3xl font-bold leading-tight">{page.pageName}</h1>
            {page.description && <p className="text-muted-foreground mt-1.5 leading-relaxed">{page.description}</p>}
            {page.isPublic && (
              <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 mt-2">
                🌐 Public Page
              </span>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <MediaSection mediaFiles={page.mediaFiles as MediaFile[]} />
          {fields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
              <p>This page has no form fields yet.</p>
            </div>
          ) : (
            <>
              <FormFields fields={fields} responses={responses} onChange={setResponse} layout={layout} />
              <SubmitBlock user={user} submitting={submitting} onSubmit={handleSubmit} onLogin={() => loginWithRedirect({ redirectUrl: window.location.href })} />
            </>
          )}
          <MemberUploadsGallery uploads={memberUploads} />
        </div>
      </div>
    </div>
  );
}

function SubmitBlock({ user, submitting, onSubmit, onLogin }: {
  user: { email: string } | undefined;
  submitting: boolean;
  onSubmit: () => void;
  onLogin: () => void;
}) {
  if (!user) {
    return (
      <div className="rounded-xl border border-border bg-muted/30 p-4 text-center">
        <p className="text-sm text-muted-foreground mb-3">You need to sign in to submit this form.</p>
        <Button onClick={onLogin}><LogIn size={14} className="mr-1.5" /> Sign In to Submit</Button>
      </div>
    );
  }
  return (
    <Button className="w-full" size="lg" onClick={onSubmit} disabled={submitting}>
      {submitting ? 'Submitting…' : 'Submit'}
    </Button>
  );
}
