import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getSiteSettings, adminSaveSiteSettings } from 'zitejs/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@project/components/ui/card';
import { Switch } from '@project/components/ui/switch';
import { Textarea } from '@project/components/ui/textarea';
import { Button } from '@project/components/ui/button';
import { Label } from '@project/components/ui/label';
import { Skeleton } from '@project/components/ui/skeleton';

export const DEFAULT_MAINTENANCE_MESSAGE = "We're making some improvements. Please check back soon!";

export default function MaintenancePanel() {
  const [loading, setLoading] = useState(true);
  const [pub, setPub] = useState(false);
  const [mem, setMem] = useState(false);
  const [msg, setMsg] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSiteSettings({}).then(({ settings }) => {
      setPub(settings['maintenancePublic'] === 'true');
      setMem(settings['maintenanceMembers'] === 'true');
      setMsg(settings['maintenanceMessage'] ?? '');
      setSavedMsg(settings['maintenanceMessage'] ?? '');
    }).catch(() => toast.error('Failed to load settings')).finally(() => setLoading(false));
  }, []);

  const toggle = async (key: string, value: boolean, set: (v: boolean) => void) => {
    set(value);
    try {
      await adminSaveSiteSettings({ settingKey: key, settingValue: String(value) });
      toast.success(value ? 'Maintenance mode ON' : 'Maintenance mode OFF');
    } catch { set(!value); toast.error('Could not save'); }
  };

  const saveMsg = async () => {
    setSaving(true);
    try {
      await adminSaveSiteSettings({ settingKey: 'maintenanceMessage', settingValue: msg.trim() });
      setSavedMsg(msg.trim());
      toast.success('Message saved');
    } catch { toast.error('Could not save'); } finally { setSaving(false); }
  };

  if (loading) return <Skeleton className="h-64 w-full" />;

  return (
    <Card>
      <CardHeader>
        <CardTitle>🛠️ Maintenance Mode</CardTitle>
        <CardDescription>Hide the website behind a maintenance screen. Admins and Super Admins always see the full site.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <Row label="Public visitors (not logged in)" checked={pub} onChange={v => toggle('maintenancePublic', v, setPub)} />
        <Row label="Logged-in members" checked={mem} onChange={v => toggle('maintenanceMembers', v, setMem)} />
        <div className="space-y-2">
          <Label>Message on the maintenance screen</Label>
          <Textarea rows={3} maxLength={300} value={msg} placeholder={DEFAULT_MAINTENANCE_MESSAGE} onChange={e => setMsg(e.target.value)} />
          <Button size="sm" onClick={saveMsg} disabled={saving || msg.trim() === savedMsg}>Save message</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Row({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border p-3">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <span className={`text-xs font-semibold ${checked ? 'text-destructive' : 'text-muted-foreground'}`}>{checked ? 'ON' : 'OFF'}</span>
        <Switch checked={checked} onCheckedChange={onChange} />
      </div>
    </div>
  );
}
