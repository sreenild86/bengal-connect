import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import {
  getCustomPage, submitCustomPageForm, getPageUploads, getPageMembers,
  getPageMemberContent, getPageAllSubmissions, updateMySubmission, deleteMySubmission,
  adminDeleteSubmission, adminLockSubmission,
} from 'zite-endpoints-sdk';
import type {
  GetCustomPageOutputType, GetPageUploadsOutputType, GetPageMembersOutputType,
  GetPageMemberContentOutputType, GetPageAllSubmissionsOutputType,
} from 'zite-endpoints-sdk';
import { uploadFile } from 'zite-file-upload-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import {
  CheckCircle2, Lock, LogIn, Music, Video, Upload, X, FileAudio, FileVideo,
  Users, Search, ChevronRight, Briefcase, ArrowLeft, UserCircle2, Plus,
  Pencil, Trash2, LayoutGrid, Download, Link2, ExternalLink, ImageIcon, MessageCircle,
} from 'lucide-react';
import PageChatPanel from '@/components/PageChatPanel';

type PageData = GetCustomPageOutputType;
type Field = PageData['fields'][0];
type MediaFile = PageData['page'] extends null ? never : NonNullable<PageData['page']>['mediaFiles'][0];
type AllSubmission = GetPageAllSubmissionsOutputType['submissions'][0];

// ── Keyword-based theme detection ─────────────────────────────────────────────
interface PageTheme { gradient: string; patternColor: string; emoji: string; label: string; }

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
          {item.fileType === 'audio' ? <FileAudio size={14} className="text-amber-600 shrink-0" />
            : item.fileType === 'video' ? <FileVideo size={14} className="text-blue-600 shrink-0" />
            : <Upload size={14} className="text-muted-foreground shrink-0" />}
          <div className="min-w-0">
            <p className="text-xs font-medium truncate">{item.fieldLabel}</p>
            <p className="text-[10px] text-muted-foreground truncate">{item.submittedByEmail} · {formatDate(item.submittedAt)}</p>
          </div>
        </div>
      </div>
      {item.fileType === 'audio' && <audio controls src={item.fileUrl} className="w-full" style={{ height: 36 }} />}
      {item.fileType === 'video' && <video controls src={item.fileUrl} className="w-full rounded-lg max-h-56" />}
      {item.fileType === 'unknown' && (
        <a href={item.fileUrl} target="_blank" rel="noreferrer" className="text-xs text-primary underline truncate block">
          {item.fileUrl.split('/').pop()?.split('?')[0]}
        </a>
      )}
    </div>
  );

  return (
    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Users size={15} className="text-primary" /> Member Uploads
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
    if (file.size / 1024 / 1024 > 25) { toast.error('File too large (max 25 MB)'); return; }
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      onChange(fileUrl); toast.success('File uploaded!');
    } catch { toast.error('Upload failed. Please try again.'); }
    finally { setUploading(false); if (inputRef.current) inputRef.current.value = ''; }
  };

  return (
    <div className="space-y-2">
      <input ref={inputRef} type="file" className="hidden" accept="audio/*,video/*,.mp3,.wav,.ogg,.m4a,.aac,.mp4,.webm,.mov,.avi" onChange={handleFile} />
      {value ? (
        <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {isAudio ? <FileAudio size={16} className="text-amber-600 shrink-0" /> : isVideo ? <FileVideo size={16} className="text-blue-600 shrink-0" /> : <Upload size={16} className="text-muted-foreground shrink-0" />}
              <span className="text-xs text-muted-foreground truncate">{value.split('/').pop()?.split('?')[0] ?? 'Uploaded file'}</span>
            </div>
            <button type="button" onClick={() => onChange('')} className="text-muted-foreground hover:text-destructive shrink-0"><X size={14} /></button>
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

// ── Screenshots Upload Field ──────────────────────────────────────────────────
function ScreenshotsUploadField({ value, onChange, placeholder, onUploadingChange }: {
  value: string; onChange: (v: string) => void; placeholder?: string | null;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);

  // Parse URLs from JSON value
  const urls: string[] = (() => {
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  })();

  const setUploadState = (state: boolean, count = 0) => {
    setUploading(state);
    setUploadingCount(count);
    onUploadingChange?.(state);
  };

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    // Capture current urls at the time of the event
    const currentUrls: string[] = (() => {
      if (!value) return [];
      try { const p = JSON.parse(value); return Array.isArray(p) ? p : []; } catch { return []; }
    })();
    if (currentUrls.length + files.length > 10) { toast.error('Max 10 screenshots allowed'); return; }
    const oversized = files.find(f => f.size / 1024 / 1024 > 10);
    if (oversized) { toast.error(`${oversized.name} exceeds 10 MB`); return; }
    setUploadState(true, files.length);
    try {
      const uploaded = await Promise.all(
        files.map(f => uploadFile({ data: f, filename: f.name }).then(r => r.fileUrl))
      );
      onChange(JSON.stringify([...currentUrls, ...uploaded]));
      toast.success(`${uploaded.length} screenshot${uploaded.length > 1 ? 's' : ''} uploaded!`);
    } catch { toast.error('Upload failed. Please try again.'); }
    finally {
      setUploadState(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = (idx: number) => {
    const next = urls.filter((_, i) => i !== idx);
    onChange(next.length ? JSON.stringify(next) : '');
  };

  return (
    <div className="space-y-2">
      <input ref={inputRef} type="file" className="hidden" accept="image/*" multiple onChange={handleFiles} />

      {/* Thumbnail grid */}
      {urls.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {urls.map((url, i) => (
            <div key={`${url}-${i}`} className="relative rounded-lg overflow-hidden border border-border aspect-square bg-muted">
              <img src={url} alt={`Screenshot ${i + 1}`} className="w-full h-full object-cover" />
              {/* Always-visible remove button — works on mobile too */}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); remove(i); }}
                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 hover:bg-black/90 flex items-center justify-center text-white transition-colors shadow"
                title="Remove screenshot"
              >
                <X size={10} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload button */}
      {urls.length < 10 && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="w-full border-2 border-dashed border-border hover:border-primary/50 rounded-xl p-5 flex flex-col items-center gap-2 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {uploading ? (
            <>
              <div className="w-7 h-7 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              <span className="text-sm">Uploading {uploadingCount > 1 ? `${uploadingCount} images` : 'image'}…</span>
            </>
          ) : (
            <>
              <ImageIcon size={26} className="text-primary/50" />
              <span className="text-sm font-medium">
                {placeholder ?? (urls.length > 0 ? 'Add more screenshots' : 'Click to upload screenshots')}
              </span>
              <span className="text-xs">PNG, JPG, GIF, WebP · Max 10 MB each · Up to 10 images</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

// ── Field Renderer ────────────────────────────────────────────────────────────
function FieldRenderer({ field, value, onChange, onUploadingChange }: {
  field: Field; value: string; onChange: (v: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  switch (field.fieldType) {
    case 'long_text': return <Textarea className="w-full" placeholder={field.placeholder} value={value} onChange={e => onChange(e.target.value)} rows={4} />;
    case 'number': return <Input type="number" className="w-full" placeholder={field.placeholder} value={value} onChange={e => onChange(e.target.value)} />;
    case 'date': return <Input type="date" className="w-full" value={value} onChange={e => onChange(e.target.value)} />;
    case 'email': return <Input type="email" className="w-full" placeholder={field.placeholder ?? 'email@example.com'} value={value} onChange={e => onChange(e.target.value)} />;
    case 'phone': return <Input type="tel" className="w-full" placeholder={field.placeholder ?? '+91 00000 00000'} value={value} onChange={e => onChange(e.target.value)} />;
    case 'checkbox': return (
      <div className="flex items-center gap-2">
        <Checkbox id={field.id} checked={value === 'true'} onCheckedChange={v => onChange(v ? 'true' : 'false')} />
        <label htmlFor={field.id} className="text-sm cursor-pointer">{field.fieldLabel}</label>
      </div>
    );
    case 'dropdown': return (
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full"><SelectValue placeholder={field.placeholder ?? 'Select an option…'} /></SelectTrigger>
        <SelectContent>{field.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
      </Select>
    );
    case 'upload_audio_video':
    case 'Upload Audio/Video': return <MediaUploadField value={value} onChange={onChange} placeholder={field.placeholder} />;
    case 'upload_screenshots': return <ScreenshotsUploadField value={value} onChange={onChange} placeholder={field.placeholder} onUploadingChange={onUploadingChange} />;
    case 'link': return (
      <div className="relative">
        <Link2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <Input type="url" className="w-full pl-9" placeholder={field.placeholder ?? 'https://…'} value={value} onChange={e => onChange(e.target.value)} />
      </div>
    );
    default: return <Input className="w-full" placeholder={field.placeholder} value={value} onChange={e => onChange(e.target.value)} />;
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
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground"><Music size={15} className="text-primary" /> Audio Files</div>
          {audios.map(f => (<div key={f.id} className="space-y-1"><p className="text-xs font-medium text-muted-foreground">{f.name}</p><audio controls className="w-full" src={f.url} style={{ height: 36 }} /></div>))}
        </div>
      )}
      {videos.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground"><Video size={15} className="text-primary" /> Video Files</div>
          {videos.map(f => (<div key={f.id} className="space-y-1"><p className="text-xs font-medium text-muted-foreground">{f.name}</p><video controls className="w-full rounded-lg max-h-64" src={f.url} /></div>))}
        </div>
      )}
    </div>
  );
}

// ── Form renderer by layout ───────────────────────────────────────────────────
function FormFields({ fields, responses, onChange, layout }: {
  fields: Field[]; responses: Record<string, string>; onChange: (key: string, val: string) => void; layout: string;
}) {
  const renderField = (field: Field) => (
    <div key={field.id} className={layout === 'card_grid' ? 'rounded-xl border border-border bg-card p-4' : ''}>
      {field.fieldType !== 'checkbox' && (
        <label className="block text-sm font-semibold mb-1.5">{field.fieldLabel}{field.required && <span className="text-destructive ml-1">*</span>}</label>
      )}
      <FieldRenderer field={field} value={responses[field.fieldKey] ?? ''} onChange={v => onChange(field.fieldKey, v)} />
    </div>
  );
  if (layout === 'two_column') return <div className="grid sm:grid-cols-2 gap-4">{fields.map(renderField)}</div>;
  if (layout === 'card_grid') return <div className="grid sm:grid-cols-2 gap-3">{fields.map(renderField)}</div>;
  if (layout === 'minimal') return <div className="space-y-5">{fields.map(renderField)}</div>;
  return <div className="rounded-xl border border-border bg-card p-6 space-y-5">{fields.map(renderField)}</div>;
}

// ── Shared helper ─────────────────────────────────────────────────────────────
function getFileType(url: string) {
  const ext = url.split('.').pop()?.toLowerCase().split('?')[0] ?? '';
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext)) return 'audio';
  if (['mp4', 'webm', 'mov', 'avi', 'mkv'].includes(ext)) return 'video';
  return 'other';
}

function formatDate(iso: string) {
  try { return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return iso; }
}

function initials(name: string) {
  return name.split(' ').map(n => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
}

// ── Field values (read-only) ──────────────────────────────────────────────────
function DownloadButton({ url, label }: { url: string; label: string }) {
  const filename = url.split('/').pop()?.split('?')[0] ?? label;
  const handleDownload = async () => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      window.open(url, '_blank');
    }
  };
  return (
    <button
      onClick={handleDownload}
      title={`Download ${filename}`}
      className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-primary border border-border hover:border-primary/40 bg-muted/30 hover:bg-primary/5 px-2 py-1 rounded-md transition-colors shrink-0"
    >
      <Download size={11} />
      Download
    </button>
  );
}

function FieldValueView({ fieldKey, fieldLabel, value }: { fieldKey: string; fieldLabel: string; value: string }) {
  // Detect screenshots: JSON array of image URL strings
  let screenshots: string[] | null = null;
  if (value.startsWith('[')) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed.every((u: unknown) => typeof u === 'string')) {
        screenshots = parsed as string[];
      }
    } catch {}
  }

  const ft = screenshots ? 'screenshots' : getFileType(value);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <p className="text-xs font-semibold text-muted-foreground">{fieldLabel}</p>
        {(ft === 'audio' || ft === 'video') && <DownloadButton url={value} label={fieldLabel} />}
      </div>
      {screenshots ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
          {screenshots.map((url, i) => (
            <a key={i} href={url} target="_blank" rel="noreferrer"
              className="aspect-square rounded-lg overflow-hidden border border-border bg-muted block hover:opacity-90 transition-opacity">
              <img src={url} alt={`Screenshot ${i + 1}`} className="w-full h-full object-cover" />
            </a>
          ))}
        </div>
      ) : ft === 'audio' ? (
        <audio controls src={value} className="w-full" style={{ height: 36 }} />
      ) : ft === 'video' ? (
        <video controls src={value} className="w-full rounded-lg max-h-48" />
      ) : value.startsWith('http') ? (
        <a href={value} target="_blank" rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-sm text-primary underline underline-offset-2 hover:opacity-80 break-all max-w-full">
          <ExternalLink size={12} className="shrink-0" />
          <span className="truncate">{value}</span>
        </a>
      ) : (
        <p className="text-sm leading-relaxed whitespace-pre-line">{value}</p>
      )}
    </div>
  );
}

// ── All Submissions Board ─────────────────────────────────────────────────────
function AllSubmissionsBoard({ slug, fields, currentUserEmail, isAdmin = false }: {
  slug: string; fields: Field[]; currentUserEmail?: string; isAdmin?: boolean;
}) {
  const [allSubs, setAllSubs] = useState<AllSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editResponses, setEditResponses] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [adminConfirmDeleteId, setAdminConfirmDeleteId] = useState<string | null>(null);
  const [adminDeleting, setAdminDeleting] = useState(false);
  const [lockingId, setLockingId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    getPageAllSubmissions({ slug })
      .then(d => setAllSubs(d.submissions))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [slug]);

  const startEdit = (sub: AllSubmission) => {
    const init: Record<string, string> = {};
    fields.forEach(f => { init[f.fieldKey] = f.fieldType === 'checkbox' ? 'false' : ''; });
    sub.fields.forEach(f => { init[f.fieldKey] = f.value; });
    setEditResponses(init);
    setEditingId(sub.id);
  };

  const handleSave = async () => {
    if (!editingId) return;
    setSaving(true);
    try {
      await updateMySubmission({ submissionId: editingId, responses: editResponses });
      toast.success('Submission updated!');
      setEditingId(null);
      load();
    } catch { toast.error('Failed to update'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      await deleteMySubmission({ submissionId: confirmDeleteId });
      toast.success('Submission deleted');
      setAllSubs(prev => prev.filter(s => s.id !== confirmDeleteId));
      setConfirmDeleteId(null);
    } catch { toast.error('Failed to delete'); }
    finally { setDeleting(false); }
  };

  const handleAdminDelete = async () => {
    if (!adminConfirmDeleteId) return;
    setAdminDeleting(true);
    try {
      await adminDeleteSubmission({ id: adminConfirmDeleteId });
      toast.success('Submission deleted');
      setAllSubs(prev => prev.filter(s => s.id !== adminConfirmDeleteId));
      setAdminConfirmDeleteId(null);
    } catch { toast.error('Failed to delete submission'); }
    finally { setAdminDeleting(false); }
  };

  const handleToggleLock = async (sub: AllSubmission) => {
    setLockingId(sub.id);
    try {
      await adminLockSubmission({ submissionId: sub.id, locked: !sub.locked });
      toast.success(sub.locked ? 'Submission unlocked' : 'Submission locked — members can no longer edit it');
      setAllSubs(prev => prev.map(s => s.id === sub.id ? { ...s, locked: !s.locked } : s));
    } catch { toast.error('Failed to update lock status'); }
    finally { setLockingId(null); }
  };

  if (loading) {
    return (
      <div className="p-5 space-y-4 max-w-2xl mx-auto">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)}
      </div>
    );
  }

  if (allSubs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <LayoutGrid size={40} className="mb-3 opacity-20" />
        <p className="font-medium">No submissions yet</p>
        <p className="text-sm mt-1">Switch to Members to add your first submission.</p>
      </div>
    );
  }

  const uniqueMembers = new Set(allSubs.map(s => s.submittedByEmail)).size;

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-2xl mx-auto w-full">
      <p className="text-xs text-muted-foreground font-medium">
        {allSubs.length} submission{allSubs.length !== 1 ? 's' : ''} from {uniqueMembers} member{uniqueMembers !== 1 ? 's' : ''}
      </p>

      {allSubs.map(sub => {
        const isOwn = sub.submittedByEmail === currentUserEmail;
        const isEditing = editingId === sub.id;

        return (
          <div key={sub.id} className={`rounded-xl border bg-card p-4 space-y-3 transition-shadow hover:shadow-sm ${sub.locked ? 'border-amber-200 bg-amber-50/30' : isOwn ? 'border-primary/40' : 'border-border'}`}>
            {/* Header row */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar className="w-9 h-9 shrink-0">
                  <AvatarImage src={sub.memberPhotoUrl} alt={sub.memberName} className="object-cover" />
                  <AvatarFallback className="text-xs font-semibold bg-primary/10 text-primary">{initials(sub.memberName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-sm font-semibold flex items-center gap-1.5 flex-wrap">
                    <span className="truncate">{sub.memberName}</span>
                    {isOwn && <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium shrink-0">You</span>}
                    {sub.locked && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] bg-amber-100 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded-full font-medium shrink-0">
                        <Lock size={9} />Locked
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{formatDate(sub.submittedAt)}</p>
                </div>
              </div>
              <div className="flex gap-1.5 shrink-0 flex-wrap justify-end">
                {isAdmin && !isEditing && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className={`h-7 text-xs px-2.5 ${sub.locked ? 'text-amber-600 border-amber-300 hover:bg-amber-50' : 'text-muted-foreground border-border'}`}
                      onClick={() => handleToggleLock(sub)}
                      disabled={lockingId === sub.id}
                    >
                      <Lock size={11} className="mr-1" />{lockingId === sub.id ? '…' : sub.locked ? 'Unlock' : 'Lock'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs px-2.5 text-destructive border-destructive/30 hover:bg-destructive/5"
                      onClick={() => setAdminConfirmDeleteId(sub.id)}
                    >
                      <Trash2 size={11} className="mr-1" />Delete
                    </Button>
                  </>
                )}
                {isOwn && !isAdmin && !isEditing && !sub.locked && (
                  <>
                    <Button size="sm" variant="outline" className="h-7 text-xs px-2.5" onClick={() => startEdit(sub)}>
                      <Pencil size={11} className="mr-1" />Edit
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs px-2.5 text-destructive border-destructive/30 hover:bg-destructive/5" onClick={() => setConfirmDeleteId(sub.id)}>
                      <Trash2 size={11} className="mr-1" />Delete
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Field values or edit form */}
            {!isEditing ? (
              <div className="space-y-3 pt-1 border-t border-border/50">
                {sub.fields.map(f => <FieldValueView key={f.fieldKey} fieldKey={f.fieldKey} fieldLabel={f.fieldLabel} value={f.value} />)}
              </div>
            ) : (
              <div className="space-y-3 pt-3 border-t border-primary/20">
                <p className="text-xs font-semibold text-primary flex items-center gap-1.5"><Pencil size={11} />Edit your submission</p>
                {fields.map(f => (
                  <div key={f.id}>
                    {f.fieldType !== 'checkbox' && (
                      <label className="block text-xs font-semibold mb-1.5">{f.fieldLabel}{f.required && <span className="text-destructive ml-1">*</span>}</label>
                    )}
                    <FieldRenderer field={f} value={editResponses[f.fieldKey] ?? ''} onChange={v => setEditResponses(p => ({ ...p, [f.fieldKey]: v }))} />
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <Button size="sm" className="flex-1" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
                  <Button size="sm" variant="outline" onClick={() => setEditingId(null)} disabled={saving}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <AlertDialog open={!!confirmDeleteId} onOpenChange={open => !open && setConfirmDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this submission?</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone. Your submission will be permanently removed from the shared board.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!adminConfirmDeleteId} onOpenChange={open => !open && setAdminConfirmDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this submission? (Admin)</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove this member's submission. This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={adminDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleAdminDelete} disabled={adminDeleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {adminDeleting ? 'Deleting…' : 'Delete Submission'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ── Member Directory Layout ───────────────────────────────────────────────────
type PageMember = GetPageMembersOutputType['members'][0];
type MemberContent = GetPageMemberContentOutputType;

type MemberSubmission = MemberContent['submissions'][0];

function MemberCard({ member, selected, onClick }: { member: PageMember; selected: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-3 text-left rounded-xl transition-colors ${selected ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/60'}`}>
      <Avatar className="w-10 h-10 shrink-0">
        <AvatarImage src={member.profilePhotoUrl} alt={member.fullName} className="object-cover" />
        <AvatarFallback className={`text-sm font-semibold ${selected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary'}`}>{initials(member.fullName)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className={`font-medium text-sm truncate ${selected ? 'text-primary-foreground' : ''}`}>{member.fullName}</p>
        {member.profession && <p className={`text-xs truncate mt-0.5 ${selected ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{member.profession}</p>}
        {member.customRoles.length > 0 && (
          <div className="flex gap-1 mt-1 flex-wrap">
            {member.customRoles.map(r => (
              <span key={r} className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${selected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary'}`}>{r}</span>
            ))}
          </div>
        )}
      </div>
      <ChevronRight size={14} className={selected ? 'text-primary-foreground/50 shrink-0' : 'text-muted-foreground/30 shrink-0'} />
    </button>
  );
}

function MemberContentPanel({ slug, member, pageId, fields, currentUserEmail, onSubmitted, onBack }: {
  slug: string; member: PageMember; pageId: string; fields: Field[];
  currentUserEmail?: string; onSubmitted: () => void; onBack?: () => void;
}) {
  const [content, setContent] = useState<MemberContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadingFields, setUploadingFields] = useState<Record<string, boolean>>({});
  const isAnyUploading = Object.values(uploadingFields).some(Boolean);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editResponses, setEditResponses] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Delete state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isSelf = member.email === currentUserEmail;

  const reload = async () => {
    const d = await getPageMemberContent({ slug, memberId: member.id });
    setContent(d);
    return d;
  };

  useEffect(() => {
    setLoading(true);
    setContent(null);
    setShowForm(false);
    setEditingId(null);
    getPageMemberContent({ slug, memberId: member.id })
      .then(d => { setContent(d); if (isSelf && d.submissions.length === 0) setShowForm(true); })
      .catch(() => {})
      .finally(() => setLoading(false));
    const init: Record<string, string> = {};
    fields.forEach(f => { init[f.fieldKey] = f.fieldType === 'checkbox' ? 'false' : ''; });
    setResponses(init);
  }, [member.id, slug]);

  const resetForm = () => {
    const init: Record<string, string> = {};
    fields.forEach(f => { init[f.fieldKey] = f.fieldType === 'checkbox' ? 'false' : ''; });
    setResponses(init);
    setUploadingFields({});
  };

  const handleSubmit = async () => {
    if (isAnyUploading) { toast.error('Please wait for uploads to finish before submitting.'); return; }
    const UPLOAD_TYPES = ['Upload Audio/Video', 'upload_audio_video', 'upload_screenshots'];
    const missing = fields.filter(f => f.required && f.fieldType !== 'checkbox' && !UPLOAD_TYPES.includes(f.fieldType) && !responses[f.fieldKey]?.trim());
    const missingUploads = fields.filter(f => f.required && UPLOAD_TYPES.includes(f.fieldType) && !responses[f.fieldKey]);
    const allMissing = [...missing, ...missingUploads];
    if (allMissing.length > 0) { toast.error(`Fill in: ${allMissing.map(f => f.fieldLabel).join(', ')}`); return; }
    setSubmitting(true);
    try {
      await submitCustomPageForm({ pageId, pageName: member.fullName, responses });
      toast.success('Submitted!');
      resetForm();
      setShowForm(false);
      onSubmitted();
      await reload();
    } catch { toast.error('Failed to submit'); }
    finally { setSubmitting(false); }
  };

  const startEdit = (sub: MemberSubmission) => {
    const init: Record<string, string> = {};
    fields.forEach(f => { init[f.fieldKey] = f.fieldType === 'checkbox' ? 'false' : ''; });
    sub.fields.forEach(f => { init[f.fieldKey] = f.value; });
    setEditResponses(init);
    setEditingId(sub.id);
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    setSaving(true);
    try {
      await updateMySubmission({ submissionId: editingId, responses: editResponses });
      toast.success('Submission updated!');
      setEditingId(null);
      await reload();
    } catch { toast.error('Failed to update'); }
    finally { setSaving(false); }
  };

  const handleDeleteSub = async () => {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      await deleteMySubmission({ submissionId: confirmDeleteId });
      toast.success('Submission deleted');
      setConfirmDeleteId(null);
      await reload();
    } catch { toast.error('Failed to delete'); }
    finally { setDeleting(false); }
  };

  return (
    <div className="h-full overflow-y-auto">
      {onBack && (
        <div className="sticky top-0 z-10 bg-background/90 backdrop-blur-sm border-b border-border px-4 py-3 md:hidden">
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5 -ml-1"><ArrowLeft size={16} />Back</Button>
        </div>
      )}
      <div className="p-5 md:p-7 space-y-5 max-w-lg mx-auto">
        {/* Profile header */}
        <div className="flex flex-col items-center text-center gap-3 pb-5 border-b border-border">
          <Avatar className="w-20 h-20 ring-4 ring-primary/20 shadow-md">
            <AvatarImage src={member.profilePhotoUrl} alt={member.fullName} className="object-cover" />
            <AvatarFallback className="text-2xl font-bold bg-primary/10 text-primary">{initials(member.fullName)}</AvatarFallback>
          </Avatar>
          <div>
            <h2 className="text-xl font-bold leading-tight">
              {member.fullName}
              {isSelf && <span className="ml-2 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-semibold align-middle">You</span>}
            </h2>
            {member.profession && <p className="text-muted-foreground text-sm mt-1 flex items-center justify-center gap-1.5"><Briefcase size={13} />{member.profession}</p>}
            {member.customRoles.length > 0 && (
              <div className="flex gap-1.5 mt-2 flex-wrap justify-center">
                {member.customRoles.map(r => <span key={r} className="text-xs bg-primary/10 text-primary px-2.5 py-1 rounded-full font-medium">{r}</span>)}
              </div>
            )}
          </div>
        </div>

        {loading && <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>}

        {!loading && content && (
          <>
            {/* Submissions */}
            {content.submissions.length > 0 && (
              <div className="space-y-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  {content.submissions.length} Submission{content.submissions.length !== 1 ? 's' : ''}
                </p>
                {content.submissions.map((sub, idx) => (
                  <div key={sub.id} className={`rounded-xl border bg-card p-4 space-y-4 ${sub.locked ? 'border-amber-200 bg-amber-50/30' : isSelf ? 'border-primary/30' : 'border-border'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {content.submissions.length > 1 && <span className="text-xs font-semibold text-primary">#{idx + 1}</span>}
                        <p className="text-[11px] text-muted-foreground">{sub.submittedAt ? formatDate(sub.submittedAt) : ''}</p>
                        {sub.locked && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] bg-amber-100 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded-full font-medium">
                            <Lock size={9} />Locked
                          </span>
                        )}
                      </div>
                      {isSelf && editingId !== sub.id && !sub.locked && (
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="outline" className="h-7 text-xs px-2.5" onClick={() => startEdit(sub)}>
                            <Pencil size={11} className="mr-1" />Edit
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 text-xs px-2.5 text-destructive border-destructive/30 hover:bg-destructive/5" onClick={() => setConfirmDeleteId(sub.id)}>
                            <Trash2 size={11} className="mr-1" />Delete
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Read-only view */}
                    {editingId !== sub.id ? (
                      <div className="space-y-3">
                        {sub.fields.map(f => <FieldValueView key={f.fieldKey} fieldKey={f.fieldKey} fieldLabel={f.fieldLabel} value={f.value} />)}
                      </div>
                    ) : (
                      /* Inline edit form */
                      <div className="space-y-3 border-t border-primary/20 pt-3">
                        <p className="text-xs font-semibold text-primary flex items-center gap-1.5"><Pencil size={11} />Edit submission</p>
                        {fields.map(f => (
                          <div key={f.id}>
                            {f.fieldType !== 'checkbox' && (
                              <label className="block text-xs font-semibold mb-1.5">{f.fieldLabel}{f.required && <span className="text-destructive ml-1">*</span>}</label>
                            )}
                            <FieldRenderer field={f} value={editResponses[f.fieldKey] ?? ''} onChange={v => setEditResponses(p => ({ ...p, [f.fieldKey]: v }))} />
                          </div>
                        ))}
                        <div className="flex gap-2 pt-1">
                          <Button size="sm" className="flex-1" onClick={handleSaveEdit} disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingId(null)} disabled={saving}>Cancel</Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {content.submissions.length === 0 && !isSelf && (
              <div className="text-center py-10 text-muted-foreground">
                <UserCircle2 size={36} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">No submissions yet from {member.fullName.split(' ')[0]}</p>
              </div>
            )}

            {/* Self: add submission form */}
            {isSelf && (
              <div className="pt-2">
                {!showForm ? (
                  <Button variant="outline" className="w-full gap-2" onClick={() => setShowForm(true)}>
                    <Plus size={14} />{content.submissions.length > 0 ? 'Add Another Submission' : 'Add Your Submission'}
                  </Button>
                ) : (
                  <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-4">
                    <p className="text-sm font-semibold text-primary">New Submission</p>
                    {fields.map(field => (
                      <div key={field.id}>
                        {field.fieldType !== 'checkbox' && (
                          <label className="block text-xs font-semibold mb-1.5">{field.fieldLabel}{field.required && <span className="text-destructive ml-1">*</span>}</label>
                        )}
                        <FieldRenderer
                          field={field}
                          value={responses[field.fieldKey] ?? ''}
                          onChange={v => setResponses(p => ({ ...p, [field.fieldKey]: v }))}
                          onUploadingChange={u => setUploadingFields(p => ({ ...p, [field.fieldKey]: u }))}
                        />
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <Button className="flex-1" onClick={handleSubmit} disabled={submitting || isAnyUploading}>
                        {isAnyUploading ? 'Uploading…' : submitting ? 'Submitting…' : 'Submit'}
                      </Button>
                      <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }} disabled={submitting}>Cancel</Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Delete confirmation */}
      <AlertDialog open={!!confirmDeleteId} onOpenChange={open => !open && setConfirmDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this submission?</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone. This submission will be permanently removed.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSub} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function MemberDirectoryLayoutWrapper({ slug, page, fields, user, loginWithRedirect }: {
  slug: string; page: NonNullable<GetCustomPageOutputType['page']>; fields: Field[];
  user: { email: string; id: string; role?: string } | undefined;
  loginWithRedirect: (opts?: { redirectUrl?: string }) => void;
}) {
  const [members, setMembers] = useState<PageMember[]>([]);
  const [pageId, setPageId] = useState('');
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [selectedMember, setSelectedMember] = useState<PageMember | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'members' | 'board' | 'chat'>(() =>
    window.location.hash === '#chat' ? 'chat' : 'members'
  );
  const theme = detectTheme(page.pageName);

  const loadMembers = (s: string) => {
    setLoadingMembers(true);
    getPageMembers({ slug: s })
      .then(d => { setMembers(d.members); setPageId(d.pageId); })
      .catch(() => {})
      .finally(() => setLoadingMembers(false));
  };

  useEffect(() => { loadMembers(slug); }, [slug]);

  const filtered = members.filter(m =>
    !search || m.fullName.toLowerCase().includes(search.toLowerCase()) || m.profession.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = (m: PageMember) => { setSelectedMember(m); setMobileView('detail'); };
  const handleSubmitted = () => loadMembers(slug);

  const listPanel = (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 border-b border-border shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search members…" className="pl-9 h-9 text-sm" />
        </div>
        <p className="text-[11px] text-muted-foreground mt-2 px-0.5">{filtered.length} member{filtered.length !== 1 ? 's' : ''}</p>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {loadingMembers ? (
          <div className="space-y-1">{[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5"><Skeleton className="w-10 h-10 rounded-full shrink-0" /><div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-3/4" /><Skeleton className="h-3 w-1/2" /></div></div>
          ))}</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground"><Users size={28} className="mx-auto mb-2 opacity-30" /><p className="text-sm">No members found</p></div>
        ) : filtered.map(m => (
          <MemberCard key={m.id} member={m} selected={selectedMember?.id === m.id} onClick={() => handleSelect(m)} />
        ))}
      </div>
    </div>
  );

  const detailPanel = selectedMember ? (
    <MemberContentPanel slug={slug} member={selectedMember} pageId={pageId} fields={fields}
      currentUserEmail={user?.email} onSubmitted={handleSubmitted} onBack={() => setMobileView('list')} />
  ) : (
    <div className="flex flex-col items-center justify-center h-full gap-4 text-center p-8">
      <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
        <UserCircle2 size={40} className="text-muted-foreground/30" />
      </div>
      <div>
        <p className="font-medium">Select a member</p>
        <p className="text-sm text-muted-foreground mt-1">Choose someone to view their submissions</p>
      </div>
      {!user && (
        <Button size="sm" onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}><LogIn size={13} className="mr-1.5" />Sign in to submit</Button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col" style={{ height: 'calc(100dvh - 64px)' }}>
      {/* Header — hidden when chat is active to maximise chat height */}
      {activeTab !== 'chat' && (
        <div className="border-b border-border bg-card px-4 md:px-6 py-3 shrink-0" style={{ borderTop: `3px solid ${theme.patternColor}40` }}>
          <div className="flex items-start gap-3 max-w-7xl mx-auto">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 mt-0.5" style={{ background: theme.gradient }}>
              {page.icon ?? theme.emoji}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-2 flex-wrap">
                <h1 className="text-base md:text-lg font-bold leading-tight break-words min-w-0">{page.pageName}</h1>
                {page.isPublic && <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 shrink-0 mt-0.5">🌐 Public</span>}
              </div>
              {page.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{page.description}</p>}
            </div>
          </div>
        </div>
      )}

      {/* Tabs — hidden in chat mode (chat has its own nav strip) */}
      {activeTab !== 'chat' && (
        <div className="border-b border-border bg-card shrink-0">
          <div className="flex max-w-7xl mx-auto px-4 md:px-6">
            <button
              onClick={() => setActiveTab('members')}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === 'members' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
              <Users size={14} />Members
            </button>
            <button
              onClick={() => setActiveTab('board')}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === 'board' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
              <LayoutGrid size={14} />Submissions Board
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 border-transparent text-muted-foreground hover:text-foreground transition-colors">
              <MessageCircle size={14} />Members Chat
            </button>
          </div>
        </div>
      )}

      {/* Tab content */}
      {activeTab === 'chat' ? (
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {/* Slim nav strip so user can switch back */}
          <div className="shrink-0 flex items-center justify-between border-b border-border bg-card/80 px-4 py-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg flex items-center justify-center text-sm shrink-0" style={{ background: theme.gradient }}>
                {page.icon ?? theme.emoji}
              </div>
              <span className="text-sm font-semibold text-foreground break-words line-clamp-2 leading-tight">{page.pageName}</span>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setActiveTab('members')} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground bg-muted hover:bg-muted/80 px-2.5 py-1.5 rounded-md font-medium transition-colors">
                <Users size={11} />Members
              </button>
              <button onClick={() => setActiveTab('board')} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground bg-muted hover:bg-muted/80 px-2.5 py-1.5 rounded-md font-medium transition-colors">
                <LayoutGrid size={11} />Board
              </button>
            </div>
          </div>
          <PageChatPanel slug={slug} loginWithRedirect={loginWithRedirect} />
        </div>
      ) : activeTab === 'board' ? (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <AllSubmissionsBoard slug={slug} fields={fields} currentUserEmail={user?.email} isAdmin={user?.role === 'Admin'} />
        </div>
      ) : (
        <>
          {/* Mobile */}
          <div className="flex flex-col flex-1 min-h-0 md:hidden">
            {mobileView === 'list' ? listPanel : detailPanel}
          </div>
          {/* Desktop */}
          <div className="hidden md:flex flex-1 min-h-0 max-w-7xl mx-auto w-full">
            <div className="w-72 lg:w-80 shrink-0 border-r border-border flex flex-col min-h-0">{listPanel}</div>
            <div className="flex-1 min-w-0 bg-background overflow-hidden">{detailPanel}</div>
          </div>
        </>
      )}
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
      d.fields.forEach(f => { init[f.fieldKey] = f.fieldType === 'checkbox' ? 'false' : ''; });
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

  if (layout === 'member_directory') {
    return <MemberDirectoryLayoutWrapper slug={slug!} page={page} fields={fields} user={user} loginWithRedirect={loginWithRedirect} />;
  }

  const theme = detectTheme(page.pageName);
  const patternSvg = getPatternSvg(theme);

  const handleSubmit = async () => {
    if (!user) { loginWithRedirect({ redirectUrl: window.location.href }); return; }
    const UPLOAD_TYPES_MAIN = ['Upload Audio/Video', 'upload_audio_video', 'upload_screenshots'];
    const missing = fields.filter(f => f.required && f.fieldType !== 'checkbox' && !UPLOAD_TYPES_MAIN.includes(f.fieldType ?? '') && !responses[f.fieldKey]?.trim());
    const missingMedia = fields.filter(f => f.required && UPLOAD_TYPES_MAIN.includes(f.fieldType ?? '') && !responses[f.fieldKey]);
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

  if (layout === 'hero') {
    return (
      <div>
        <div className="relative overflow-hidden" style={{ background: theme.gradient, backgroundImage: `${patternSvg}, ${theme.gradient}`, minHeight: 220 }}>
          <div className="absolute inset-0 opacity-30" style={{ backgroundImage: patternSvg, backgroundSize: '60px 60px' }} />
          <div className="relative container mx-auto px-4 py-14 max-w-3xl">
            <span className="text-5xl mb-4 block">{page.icon ?? theme.emoji}</span>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground leading-tight">{page.pageName}</h1>
            {page.description && <p className="text-muted-foreground mt-3 text-lg max-w-xl leading-relaxed">{page.description}</p>}
            {page.isPublic && <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-background/60 text-foreground border border-border/40 mt-4 backdrop-blur-sm">🌐 Public Page</span>}
          </div>
        </div>
        <div className="container mx-auto px-4 py-8 max-w-3xl space-y-6">
          <MediaSection mediaFiles={page.mediaFiles as MediaFile[]} />
          {fields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground"><p>This page has no form fields yet.</p></div>
          ) : (
            <><FormFields fields={fields} responses={responses} onChange={setResponse} layout={layout} />
            <SubmitBlock user={user} submitting={submitting} onSubmit={handleSubmit} onLogin={() => loginWithRedirect({ redirectUrl: window.location.href })} /></>
          )}
          <MemberUploadsGallery uploads={memberUploads} />
        </div>
      </div>
    );
  }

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
          {fields.length === 0 ? <p className="text-muted-foreground text-center py-8">This page has no form fields yet.</p> : (
            <><FormFields fields={fields} responses={responses} onChange={setResponse} layout={layout} />
            <SubmitBlock user={user} submitting={submitting} onSubmit={handleSubmit} onLogin={() => loginWithRedirect({ redirectUrl: window.location.href })} /></>
          )}
          <MemberUploadsGallery uploads={memberUploads} />
        </div>
      </div>
    );
  }

  const maxW = layout === 'two_column' || layout === 'card_grid' ? 'max-w-3xl' : 'max-w-2xl';
  return (
    <div>
      <div className="h-1.5 w-full" style={{ background: `linear-gradient(90deg, ${theme.patternColor}60 0%, ${theme.patternColor}20 100%)` }} />
      <div className={`container mx-auto px-4 py-10 ${maxW}`}>
        <div className="mb-8 flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shrink-0 border border-border" style={{ background: theme.gradient }}>
            {page.icon ?? theme.emoji}
          </div>
          <div className="flex-1">
            <h1 className="text-2xl md:text-3xl font-bold leading-tight">{page.pageName}</h1>
            {page.description && <p className="text-muted-foreground mt-1.5 leading-relaxed">{page.description}</p>}
            {page.isPublic && <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 mt-2">🌐 Public Page</span>}
          </div>
        </div>
        <div className="space-y-6">
          <MediaSection mediaFiles={page.mediaFiles as MediaFile[]} />
          {fields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground"><p>This page has no form fields yet.</p></div>
          ) : (
            <><FormFields fields={fields} responses={responses} onChange={setResponse} layout={layout} />
            <SubmitBlock user={user} submitting={submitting} onSubmit={handleSubmit} onLogin={() => loginWithRedirect({ redirectUrl: window.location.href })} /></>
          )}
          <MemberUploadsGallery uploads={memberUploads} />
        </div>
      </div>
    </div>
  );
}

function SubmitBlock({ user, submitting, onSubmit, onLogin }: {
  user: { email: string } | undefined; submitting: boolean; onSubmit: () => void; onLogin: () => void;
}) {
  if (!user) {
    return (
      <div className="rounded-xl border border-border bg-muted/30 p-4 text-center">
        <p className="text-sm text-muted-foreground mb-3">You need to sign in to submit this form.</p>
        <Button onClick={onLogin}><LogIn size={14} className="mr-1.5" /> Sign In to Submit</Button>
      </div>
    );
  }
  return <Button className="w-full" size="lg" onClick={onSubmit} disabled={submitting}>{submitting ? 'Submitting…' : 'Submit'}</Button>;
}
