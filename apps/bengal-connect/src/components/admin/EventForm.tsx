import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { adminGetForms } from 'zitejs/api';
import type { AdminSaveEventInputType, AdminGetAllOutputType, AdminGetFormsOutputType } from 'zitejs/api';
import { Switch } from '@project/components/ui/switch';

type EventRecord = AdminGetAllOutputType['events'][0];
type AppForm = AdminGetFormsOutputType['forms'][0];
type Visibility = 'Public' | 'Members Only' | 'Draft';

/** Convert an ISO/UTC date string to a `datetime-local` compatible string in the browser's local timezone */
function toLocalDatetimeString(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const VISIBILITY_OPTIONS: { value: Visibility; emoji: string; label: string; description: string }[] = [
  { value: 'Public', emoji: '🌐', label: 'Public', description: 'Anyone can see and register' },
  { value: 'Members Only', emoji: '🔐', label: 'Members Only', description: 'Signed-in users only' },
  { value: 'Draft', emoji: '📝', label: 'Draft', description: 'Hidden from everyone' },
];

interface Props {
  initial?: EventRecord;
  onSave: (v: AdminSaveEventInputType) => Promise<void>;
  onClose: () => void;
}

export default function EventForm({ initial, onSave, onClose }: Props) {
  const initialVisibility = ((initial as any)?.visibility ?? 'Public') as Visibility;

  const [form, setForm] = useState<AdminSaveEventInputType & { visibility: Visibility; allowedRoles: string; soldOut: boolean }>({
    id: initial?.id,
    eventTitle: initial?.eventTitle ?? '',
    description: initial?.description ?? '',
    location: initial?.location ?? '',
    eventDate: initial?.eventDate ? toLocalDatetimeString(initial.eventDate) : '',
    status: (initial?.status as 'Draft' | 'Upcoming' | 'Published' | 'Cancelled' | 'Completed') ?? 'Draft',
    coverImageUrl: initial?.coverImageUrl ?? '',
    maxAttendees: initial?.maxAttendees,
    registrationFormId: (initial as EventRecord & { registrationFormId?: string })?.registrationFormId ?? '',
    visibility: initialVisibility,
    allowedRoles: (initial as any)?.allowedRoles ?? '',
    soldOut: (initial as any)?.soldOut ?? false,
    eventMode: ((initial as any)?.eventMode as 'Online' | 'Offline') ?? 'Offline',
  });
  const [saving, setSaving] = useState(false);
  const [availableForms, setAvailableForms] = useState<AppForm[]>([]);

  useEffect(() => {
    adminGetForms({}).then(res => setAvailableForms(res.forms)).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...form,
        eventDate: form.eventDate ? new Date(form.eventDate).toISOString() : undefined,
        coverImageUrl: form.coverImageUrl?.trim() || undefined,
        maxAttendees: form.maxAttendees ?? undefined,
        allowedRoles: (form.status === 'Upcoming' || form.soldOut) ? form.allowedRoles : '',
        soldOut: form.soldOut,
        eventMode: form.eventMode,
      });
    } finally { setSaving(false); }
  };

  const eventForms = availableForms.filter(f => f.formType !== 'Member Registration');

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{initial ? 'Edit Event' : 'New Event'}</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><Label>Title *</Label><Input required value={form.eventTitle} onChange={e => setForm(f => ({ ...f, eventTitle: e.target.value }))} /></div>
          <div><Label>Description</Label><Textarea rows={3} value={form.description ?? ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
          <div><Label>Location</Label><Input value={form.location ?? ''} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} /></div>
          <div><Label>Event Date & Time</Label><Input type="datetime-local" value={form.eventDate ?? ''} onChange={e => setForm(f => ({ ...f, eventDate: e.target.value }))} /></div>
          <div><Label>Cover Image URL</Label><Input placeholder="https://..." value={form.coverImageUrl ?? ''} onChange={e => setForm(f => ({ ...f, coverImageUrl: e.target.value }))} /></div>
          <div><Label>Max Attendees</Label><Input type="number" value={form.maxAttendees ?? ''} onChange={e => setForm(f => ({ ...f, maxAttendees: e.target.value ? Number(e.target.value) : undefined }))} /></div>

          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as 'Draft' | 'Upcoming' | 'Published' | 'Cancelled' | 'Completed' }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Draft">Draft</SelectItem>
                <SelectItem value="Upcoming">Upcoming</SelectItem>
                <SelectItem value="Published">Published</SelectItem>
                <SelectItem value="Cancelled">Cancelled</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Allowed Roles for Upcoming events or Sold Out */}
          {(form.status === 'Upcoming' || form.soldOut) && (
            <div>
              <Label>Allowed Roles (comma-separated)</Label>
              <Input placeholder="e.g. Event Performers, Sports Person" value={form.allowedRoles} onChange={e => setForm(f => ({ ...f, allowedRoles: e.target.value }))} />
              <p className="text-xs text-muted-foreground mt-1">
                {form.soldOut
                  ? 'Members with these roles who haven\'t registered yet can still see and register for the event.'
                  : 'Only members with these roles will see this event. Leave empty to hide from all members.'}
              </p>
            </div>
          )}

          {/* Event Mode Toggle */}
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <Label className="text-sm font-semibold">Event Mode</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                {form.eventMode === 'Online'
                  ? 'Online event — no payment or check-in tracking needed.'
                  : 'Offline event — payment, check-in, and attendance tracking enabled.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-medium ${form.eventMode === 'Online' ? 'text-primary' : 'text-muted-foreground'}`}>Online</span>
              <Switch checked={form.eventMode === 'Offline'} onCheckedChange={v => setForm(f => ({ ...f, eventMode: v ? 'Offline' : 'Online' }))} />
              <span className={`text-xs font-medium ${form.eventMode === 'Offline' ? 'text-primary' : 'text-muted-foreground'}`}>Offline</span>
            </div>
          </div>

          {/* Sold Out Toggle */}
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <Label className="text-sm font-semibold">Sold Out</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Mark this event as sold out. Eligible role members who haven't registered can still see and register.
              </p>
            </div>
            <Switch checked={form.soldOut} onCheckedChange={v => setForm(f => ({ ...f, soldOut: v }))} />
          </div>

          {/* Visibility Control */}
          <div className="space-y-2">
            <Label>Visibility</Label>
            <div className="grid grid-cols-3 gap-2">
              {VISIBILITY_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, visibility: opt.value }))}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border text-xs font-medium transition-all ${
                    form.visibility === opt.value
                      ? 'border-primary bg-primary/5 text-primary shadow-sm'
                      : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground'
                  }`}
                >
                  <span className="text-lg">{opt.emoji}</span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {VISIBILITY_OPTIONS.find(o => o.value === form.visibility)?.description}
            </p>
          </div>

          <div>
            <Label>Registration Form</Label>
            <Select
              value={form.registrationFormId ?? 'none'}
              onValueChange={v => setForm(f => ({ ...f, registrationFormId: v === 'none' ? '' : v }))}>
              <SelectTrigger><SelectValue placeholder="Use default form (Name, Email, Phone)" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Default (Name, Email, Phone)</SelectItem>
                {eventForms.map(f => (
                  <SelectItem key={f.id} value={f.id}>{f.formName} <span className="text-muted-foreground text-xs ml-1">({f.formType})</span></SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">Link a custom form from the Form Builder, or leave as default.</p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving} className="flex-1">{saving ? 'Saving...' : 'Save Event'}</Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
