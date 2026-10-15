import { useState } from 'react';
import { toast } from 'sonner';
import { adminSetMemberGender } from 'zitejs/api';
import type { AdminSetMemberGenderInputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';

const OPTIONS: AdminSetMemberGenderInputType['gender'][] = ['Male', 'Female', 'Non-binary / Third gender', 'Prefer not to say'];

export default function AdminGenderEditor({ memberId, gender, onSaved }: { memberId: string; gender: string; onSaved: (g: string) => void }) {
  const [value, setValue] = useState(gender);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await adminSetMemberGender({ memberId, gender: value as AdminSetMemberGenderInputType['gender'] });
      toast.success('Gender updated');
      onSaved(value);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not update'); }
    finally { setSaving(false); }
  };
  return (
    <div className="flex gap-2 items-center">
      <span className="text-muted-foreground w-28 shrink-0">Gender</span>
      <Select value={value || undefined} onValueChange={setValue}>
        <SelectTrigger className="h-8 flex-1"><SelectValue placeholder="Not set" /></SelectTrigger>
        <SelectContent>{OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
      </Select>
      <Button size="sm" variant="outline" disabled={saving || !value || value === gender} onClick={save}>Save</Button>
    </div>
  );
}
