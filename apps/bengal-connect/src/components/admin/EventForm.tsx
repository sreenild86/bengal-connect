import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { adminGetForms } from 'zite-endpoints-sdk';
import type { AdminSaveEventInputType, AdminGetAllOutputType, AdminGetFormsOutputType } from 'zite-endpoints-sdk';

type EventRecord = AdminGetAllOutputType['events'][0];
type AppForm = AdminGetFormsOutputType['forms'][0];

interface Props {
  initial?: EventRecord;
  onSave: (v: AdminSaveEventInputType) => Promise<void>;
  onClose: () => void;
}

export default function EventForm({ initial, onSave, onClose }: Props) {
  const [form, setForm] = useState<AdminSaveEventInputType>({
    id: initial?.id,
    eventTitle: initial?.eventTitle ?? '',
    description: initial?.description ?? '',
    location: initial?.location ?? '',
    eventDate: initial?.eventDate ? initial.eventDate.slice(0, 16) : '',
    status: (initial?.status as 'Draft' | 'Published' | 'Cancelled') ?? 'Draft',
    coverImageUrl: initial?.coverImageUrl ?? '',
    maxAttendees: initial?.maxAttendees,
    registrationFormId: (initial as EventRecord & { registrationFormId?: string })?.registrationFormId ?? '',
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
      await onSave({ ...form, eventDate: form.eventDate ? new Date(form.eventDate).toISOString() : undefined });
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
            <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as 'Draft' | 'Published' | 'Cancelled' }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Draft">Draft</SelectItem>
                <SelectItem value="Published">Published</SelectItem>
                <SelectItem value="Cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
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
