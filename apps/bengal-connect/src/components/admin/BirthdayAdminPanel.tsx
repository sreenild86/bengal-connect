import { useEffect, useState } from 'react';
import { getSiteSettings, adminSaveSiteSettings, getBirthdayData } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Label } from '@project/components/ui/label';
import { Switch } from '@project/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Card, CardContent } from '@project/components/ui/card';
import { Skeleton } from '@project/components/ui/skeleton';
import { toast } from 'sonner';
import { Cake, Eye, Save, Loader2, Users } from 'lucide-react';
import BirthdayOverlay from '@/components/BirthdayOverlay';
import BirthdayParticles from '@/components/BirthdayParticles';

const STYLE_OPTIONS = [
  { value: 'confetti',  label: '🎊 Confetti Rain' },
  { value: 'balloons',  label: '🎈 Rising Balloons' },
  { value: 'fireworks', label: '🎆 Fireworks Burst' },
  { value: 'sparkles',  label: '✨ Floating Sparkles' },
];

const SCHEME_OPTIONS = [
  { value: 'festive', label: '🎉 Festive (Rainbow)' },
  { value: 'royal',   label: '👑 Royal (Purple & Gold)' },
  { value: 'nature',  label: '🌿 Nature (Greens)' },
  { value: 'sunset',  label: '🌅 Sunset (Warm Orange)' },
  { value: 'ocean',   label: '🌊 Ocean (Blues)' },
];

export default function BirthdayAdminPanel() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [todaysCelebrants, setTodaysCelebrants] = useState<string[]>([]);

  const [enabled, setEnabled] = useState(false);
  const [animStyle, setAnimStyle] = useState('confetti');
  const [colorScheme, setColorScheme] = useState('festive');

  useEffect(() => {
    const localNow = new Date();
    const localMM = String(localNow.getMonth() + 1).padStart(2, '0');
    const localDD = String(localNow.getDate()).padStart(2, '0');
    Promise.all([getSiteSettings({}), getBirthdayData({ todayDate: `${localMM}-${localDD}` })])
      .then(([{ settings }, bday]) => {
        // Default is enabled — only explicitly 'false' disables it
        setEnabled(settings['birthday_enabled'] !== 'false');
        setAnimStyle(settings['birthday_style'] || 'confetti');
        setColorScheme(settings['birthday_color_scheme'] || 'festive');
        setTodaysCelebrants(bday.celebrants);
      })
      .catch(() => toast.error('Failed to load settings'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await Promise.all([
        adminSaveSiteSettings({ settingKey: 'birthday_enabled', settingValue: enabled ? 'true' : 'false' }), // 'false' = explicit disable; absence = enabled
        adminSaveSiteSettings({ settingKey: 'birthday_style', settingValue: animStyle }),
        adminSaveSiteSettings({ settingKey: 'birthday_color_scheme', settingValue: colorScheme }),
      ]);
      toast.success('Birthday animation settings saved!');
    } catch {
      toast.error('Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="space-y-4">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>;

  return (
    <div className="space-y-6">
      {/* Live preview inline */}
      <Card className="overflow-hidden relative min-h-[180px]">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-muted" />
        <BirthdayParticles animStyle={animStyle} colorScheme={colorScheme} />
        <CardContent className="relative z-10 flex flex-col items-center justify-center py-10 gap-2">
          <span className="text-4xl select-none">🎂</span>
          <p className="text-lg font-bold text-foreground">Live Preview</p>
          <p className="text-sm text-muted-foreground">Animation: <strong>{STYLE_OPTIONS.find(o => o.value === animStyle)?.label}</strong></p>
        </CardContent>
      </Card>

      {/* Toggle */}
      <div className="flex items-center justify-between p-4 border border-border rounded-xl bg-card">
        <div>
          <p className="font-semibold text-sm">Enable Birthday Animations</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Show animations on home page (public) and for logged-in celebrants (all pages)
          </p>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {/* Style + Color */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Animation Style</Label>
          <Select value={animStyle} onValueChange={setAnimStyle}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {STYLE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Color Scheme</Label>
          <Select value={colorScheme} onValueChange={setColorScheme}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {SCHEME_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Today's birthdays */}
      <div className="p-4 border border-border rounded-xl bg-card space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Cake size={16} className="text-primary" />
          Today's Celebrants
        </div>
        {todaysCelebrants.length === 0 ? (
          <p className="text-sm text-muted-foreground">No members have a birthday today.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {todaysCelebrants.map((name, i) => (
              <span key={i} className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium border border-primary/20">
                🎂 {name}
              </span>
            ))}
          </div>
        )}
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <Users size={11} />Based on approved members with date of birth set
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Button onClick={handleSave} disabled={saving} className="gap-1.5">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Save Settings
        </Button>
        <Button variant="outline" onClick={() => setPreviewing(true)} className="gap-1.5">
          <Eye size={14} /> Preview Overlay
        </Button>
      </div>

      {previewing && (
        <BirthdayOverlay
          name="Preview"
          animStyle={animStyle}
          colorScheme={colorScheme}
          onDismiss={() => setPreviewing(false)}
        />
      )}
    </div>
  );
}
