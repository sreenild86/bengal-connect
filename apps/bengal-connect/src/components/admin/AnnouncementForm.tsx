import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import type { AdminSaveAnnouncementInputType } from 'zitejs/api';
import type { AdminGetAllOutputType } from 'zitejs/api';

type AnnRecord = AdminGetAllOutputType['announcements'][0];

interface Props {
  initial?: AnnRecord;
  onSave: (v: AdminSaveAnnouncementInputType) => Promise<void>;
  onClose: () => void;
}

export default function AnnouncementForm({ initial, onSave, onClose }: Props) {
  const [form, setForm] = useState<AdminSaveAnnouncementInputType>({
    id: initial?.id,
    title: initial?.title ?? '',
    content: initial?.content ?? '',
    category: (initial?.category as 'Meetup' | 'Event' | 'General') ?? 'General',
    location: initial?.location ?? '',
    eventDate: initial?.eventDate ? initial.eventDate.slice(0, 16) : '',
    status: (initial?.status as 'Draft' | 'Published') ?? 'Draft',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try { await onSave({ ...form, eventDate: form.eventDate ? new Date(form.eventDate).toISOString() : undefined }); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{initial ? 'Edit Announcement' : 'New Announcement'}</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><Label>Title *</Label><Input required value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></div>
          <div><Label>Content *</Label><Textarea rows={4} required value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} /></div>
          <div>
            <Label>Category</Label>
            <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v as 'Meetup' | 'Event' | 'General' }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="General">General</SelectItem>
                <SelectItem value="Meetup">Meetup</SelectItem>
                <SelectItem value="Event">Event</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Location</Label><Input value={form.location ?? ''} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} /></div>
          <div><Label>Date & Time</Label><Input type="datetime-local" value={form.eventDate ?? ''} onChange={e => setForm(f => ({ ...f, eventDate: e.target.value }))} /></div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as 'Draft' | 'Published' }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Draft">Draft</SelectItem>
                <SelectItem value="Published">Published</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving} className="flex-1">{saving ? 'Saving...' : 'Save'}</Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
