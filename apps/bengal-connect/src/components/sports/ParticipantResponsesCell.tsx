import { useState } from 'react';
import { adminUpdateParticipantResponses } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import CustomFieldInputs, { type TournamentField } from './CustomFieldInputs';

/** Shows a participant's answers to admin-defined fields, with an edit dialog for organisers. */
export default function ParticipantResponsesCell({ participantId, name, fields, responses, onSaved }: {
  participantId: string; name: string; fields: TournamentField[]; responses: Record<string, string>; onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>(responses);
  const [saving, setSaving] = useState(false);
  const answered = fields.filter(f => (responses[f.fieldKey!] ?? '').trim());

  const save = async () => {
    setSaving(true);
    try {
      await adminUpdateParticipantResponses({ id: participantId, customResponses: { ...responses, ...values } });
      toast.success('Details saved');
      setOpen(false);
      onSaved();
    } catch { toast.error('Failed to save details'); }
    finally { setSaving(false); }
  };

  return (
    <>
      <div className="flex items-start gap-1.5 min-w-[160px]">
        <div className="flex-1 space-y-0.5">
          {answered.length === 0 ? <span className="text-xs text-muted-foreground">—</span> : answered.map(f => (
            <p key={f.id} className="text-xs"><span className="text-muted-foreground">{f.fieldLabel}:</span> <span className="font-medium">{responses[f.fieldKey!]}</span></p>
          ))}
        </div>
        {fields.length > 0 && (
          <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0" onClick={() => { setValues(responses); setOpen(true); }} aria-label="Edit details">
            <Pencil size={12} />
          </Button>
        )}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Details — {name}</DialogTitle></DialogHeader>
          <div className="space-y-4"><CustomFieldInputs fields={fields} values={values} onChange={setValues} /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
