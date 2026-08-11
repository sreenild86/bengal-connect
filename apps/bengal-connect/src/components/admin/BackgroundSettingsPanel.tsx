import { useEffect, useState } from 'react';
import { getSiteSettings, adminSaveSiteSettings } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Slider } from '@project/components/ui/slider';
import { Skeleton } from '@project/components/ui/skeleton';
import { Badge } from '@project/components/ui/badge';
import { ImageIcon, Upload, Trash2, Globe, Home, CalendarDays, Megaphone, Image, UserPlus, GalleryHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { uploadFile } from 'zitejs/upload';
import type { PageBackgrounds, PageBgConfig } from '@/components/PageBackground';

const SETTING_KEY = 'page_backgrounds';

const PAGES: { key: keyof PageBackgrounds; label: string; icon: React.ReactNode; description: string }[] = [
  { key: 'global', label: 'Global (Fallback)', icon: <Globe size={16} />, description: 'Applies to all pages without a specific background' },
  { key: 'home', label: 'Home', icon: <Home size={16} />, description: 'Homepage background' },
  { key: 'events', label: 'Events', icon: <CalendarDays size={16} />, description: 'Events listing & detail pages' },
  { key: 'announcements', label: 'Announcements', icon: <Megaphone size={16} />, description: 'Announcements page' },
  { key: 'media', label: 'Media', icon: <Image size={16} />, description: 'Media gallery page' },
  { key: 'admin', label: 'Gallery', icon: <GalleryHorizontal size={16} />, description: 'Photo & video gallery flipbook page' },
  { key: 'register', label: 'Register', icon: <UserPlus size={16} />, description: 'Member registration page' },
];

export default function BackgroundSettingsPanel() {
  const [backgrounds, setBackgrounds] = useState<PageBackgrounds>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);

  useEffect(() => {
    getSiteSettings({}).then(res => {
      const raw = res.settings[SETTING_KEY];
      if (raw) { try { setBackgrounds(JSON.parse(raw)); } catch { /* ignore */ } }
    }).catch(() => toast.error('Failed to load settings')).finally(() => setLoading(false));
  }, []);

  const saveAll = async (updated: PageBackgrounds) => {
    setSaving('all');
    try {
      await adminSaveSiteSettings({ settingKey: SETTING_KEY, settingValue: JSON.stringify(updated) });
      toast.success('Background settings saved!');
    } catch { toast.error('Failed to save settings'); }
    finally { setSaving(null); }
  };

  const updatePage = (key: keyof PageBackgrounds, patch: Partial<PageBgConfig>) => {
    setBackgrounds(prev => ({
      ...prev,
      [key]: { url: '', blur: 6, opacity: 0.25, ...prev[key], ...patch },
    }));
  };

  const clearPage = async (key: keyof PageBackgrounds) => {
    const updated = { ...backgrounds };
    delete updated[key];
    setBackgrounds(updated);
    await saveAll(updated);
  };

  const handleUpload = async (key: keyof PageBackgrounds, file: File) => {
    if (!file.type.startsWith('image/')) { toast.error('Please upload an image file.'); return; }
    setUploading(key);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      const updated = {
        ...backgrounds,
        [key]: { blur: 6, opacity: 0.25, ...backgrounds[key], url: fileUrl },
      };
      setBackgrounds(updated);
      await saveAll(updated);
    } catch { toast.error('Upload failed. Please try again.'); }
    finally { setUploading(null); }
  };

  const handleSavePage = async (key: keyof PageBackgrounds) => {
    await saveAll(backgrounds);
  };

  if (loading) return <div className="space-y-3">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>;

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-lg bg-accent/50 border border-border text-sm text-muted-foreground flex items-start gap-2">
        <ImageIcon size={15} className="mt-0.5 shrink-0 text-primary" />
        <span>Set a blurred background image for each page. The <strong>Global</strong> image is used as a fallback for pages without their own background.</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {PAGES.map(({ key, label, icon, description }) => {
          const cfg = backgrounds[key];
          const isUploading = uploading === key;
          const isSaving = saving === 'all';

          return (
            <div key={key} className="border border-border rounded-2xl bg-card overflow-hidden shadow-sm">
              {/* Preview */}
              <div className="relative h-36 bg-muted flex items-center justify-center overflow-hidden">
                {cfg?.url ? (
                  <>
                    <img src={cfg.url} alt={label} className="absolute inset-0 w-full h-full object-cover" style={{ filter: `blur(${cfg.blur ?? 6}px)`, transform: 'scale(1.1)' }} />
                    <div className="absolute inset-0" style={{ backgroundColor: `rgba(0,0,0,${cfg.opacity ?? 0.25})` }} />
                    <Badge className="relative z-10 bg-card/80 text-foreground border border-border backdrop-blur-sm text-xs">Preview</Badge>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-muted-foreground">
                    <ImageIcon size={28} className="opacity-30" />
                    <span className="text-xs">No image set</span>
                  </div>
                )}
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">{icon}</span>
                  <div>
                    <p className="font-semibold text-sm">{label}</p>
                    <p className="text-xs text-muted-foreground">{description}</p>
                  </div>
                </div>

                {/* Upload button */}
                <label className="flex items-center gap-2 w-full cursor-pointer">
                  <Button asChild size="sm" variant="outline" className="w-full" disabled={isUploading}>
                    <span>
                      {isUploading ? <><Upload size={13} className="mr-1 animate-bounce" />Uploading...</> : <><Upload size={13} className="mr-1" />Upload Image</>}
                    </span>
                  </Button>
                  <input type="file" accept="image/*" className="sr-only" onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(key, f); e.target.value = ''; }} disabled={isUploading} />
                </label>

                {/* URL input */}
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Or paste image URL</Label>
                  <Input
                    placeholder="https://example.com/image.jpg"
                    value={cfg?.url ?? ''}
                    onChange={e => updatePage(key, { url: e.target.value })}
                    className="text-xs h-8"
                  />
                </div>

                {cfg?.url && (
                  <>
                    {/* Blur slider */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <Label className="text-xs text-muted-foreground">Blur</Label>
                        <span className="text-xs font-mono text-muted-foreground">{cfg.blur ?? 6}px</span>
                      </div>
                      <Slider
                        min={0} max={20} step={1}
                        value={[cfg.blur ?? 6]}
                        onValueChange={([v]) => updatePage(key, { blur: v })}
                      />
                    </div>

                    {/* Overlay opacity slider */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <Label className="text-xs text-muted-foreground">Dark Overlay</Label>
                        <span className="text-xs font-mono text-muted-foreground">{Math.round((cfg.opacity ?? 0.25) * 100)}%</span>
                      </div>
                      <Slider
                        min={0} max={0.8} step={0.05}
                        value={[cfg.opacity ?? 0.25]}
                        onValueChange={([v]) => updatePage(key, { opacity: v })}
                      />
                    </div>

                    {/* Save + Clear */}
                    <div className="flex gap-2 pt-1">
                      <Button size="sm" className="flex-1" disabled={isSaving} onClick={() => handleSavePage(key)}>
                        {isSaving ? 'Saving...' : 'Save'}
                      </Button>
                      <Button size="sm" variant="outline" className="text-destructive border-destructive" onClick={() => clearPage(key)}>
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
