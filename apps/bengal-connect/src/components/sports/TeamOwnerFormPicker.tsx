import { useEffect, useState } from 'react';
import { Crown } from 'lucide-react';
import { getTeamOwnerForms, GetTeamOwnerFormsOutputType } from 'zitejs/api';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';

type Form = GetTeamOwnerFormsOutputType['forms'][0];

export default function TeamOwnerFormPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [forms, setForms] = useState<Form[] | null>(null);
  useEffect(() => { getTeamOwnerForms({}).then(r => setForms(r.forms)).catch(() => setForms([])); }, []);

  return (
    <div className="rounded-lg border border-border p-3 space-y-2">
      <p className="text-xs font-semibold text-foreground flex items-center gap-1.5"><Crown size={13} className="text-primary" />Team Owner Registration</p>
      <p className="text-[11px] text-muted-foreground">Link a Team Owner form so people can apply to own a team in this tournament. A "Register as Team Owner" button appears on the tournament card.</p>
      {forms && forms.length === 0 ? (
        <p className="text-[11px] text-muted-foreground italic">No Team Owner forms yet — an admin can create one in Admin → Form Builder (type "Team Owner Registration").</p>
      ) : (
        <Select value={value || 'none'} onValueChange={v => onChange(v === 'none' ? '' : v)} disabled={!forms}>
          <SelectTrigger><SelectValue placeholder="Loading…" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No team owner registration</SelectItem>
            {(forms ?? []).map(f => (
              <SelectItem key={f.id} value={f.id}>{f.formName}{f.active ? '' : ' (inactive)'}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
