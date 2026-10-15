import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Upload } from 'lucide-react';
import { useUpload } from 'zitejs/upload';
import { matchLabSaveProfile } from 'zitejs/api';
import type { MatchLabGetMyStateOutputType, MatchLabSaveProfileInputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Label } from '@project/components/ui/label';
import { Switch } from '@project/components/ui/switch';
import ChipPicker from './ChipPicker';
import { GENDERS, HOBBIES, LIFESTYLE, PERSONALITY } from '@/lib/matchLabOptions';

type State = MatchLabGetMyStateOutputType;

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-semibold">{label}</Label>
      {hint && <p className="text-xs text-muted-foreground -mt-1">{hint}</p>}
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export default function ProfileForm({ state, onSaved }: { state: State; onSaved: () => void }) {
  const d = state.defaults;
  const [f, setF] = useState<MatchLabSaveProfileInputType>(state.profile ?? {
    displayName: d.displayName, gender: GENDERS.includes(d.gender as never) ? d.gender : '', interestedIn: [],
    ageMin: null, ageMax: null, profession: d.profession, location: d.location, lifestyle: [], hobbies: [], personality: [],
    aboutMe: '', partnerExpectations: '', photoUrl: '', socialLink: '', showPhotoBeforeMatch: false, shareSocialAfterMatch: true, active: true,
  });
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);
  const { upload, isUploading } = useUpload();
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(p => ({ ...p, [k]: v }));

  const errors: Record<string, string> = {};
  if (!f.displayName.trim()) errors.displayName = 'Required';
  if (!f.gender) errors.gender = 'Required';
  if (!f.interestedIn.length) errors.interestedIn = 'Pick at least one';
  if (!f.hobbies.length) errors.hobbies = 'Pick at least one';
  if (f.ageMin && f.ageMax && f.ageMin > f.ageMax) errors.age = 'Min age must be below max age';
  if (f.socialLink && !/^https?:\/\//.test(f.socialLink)) errors.socialLink = 'Must start with http:// or https://';
  const valid = Object.keys(errors).length === 0;
  const e = (k: string) => (touched ? errors[k] : undefined);

  const onPhoto = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try { const { url } = await upload(file); set('photoUrl', url); } catch { toast.error('Photo upload failed'); }
  };

  const save = async () => {
    setTouched(true);
    if (!valid) return;
    setSaving(true);
    try { await matchLabSaveProfile(f); toast.success('Match Lab profile saved'); onSaved(); }
    catch (err) { toast.error(err instanceof Error ? err.message : 'Could not save'); }
    finally { setSaving(false); }
  };

  const num = (v: string) => (v ? Number(v) : null);

  return (
    <div className="space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="grid sm:grid-cols-2 gap-5">
        <Field label="Display name" hint="Only this is shown to matches" error={e('displayName')}>
          <Input value={f.displayName} onChange={x => set('displayName', x.target.value)} />
        </Field>
        <Field label="I am" error={e('gender')}>
          <ChipPicker options={GENDERS} value={f.gender ? [f.gender] : []} onChange={v => set('gender', v[v.length - 1] ?? '')} />
        </Field>
        <Field label="Interested in" error={e('interestedIn')}>
          <ChipPicker options={GENDERS} value={f.interestedIn} onChange={v => set('interestedIn', v)} />
        </Field>
        <Field label="Preferred age range" error={e('age')}>
          <div className="flex items-center gap-2">
            <Input type="number" placeholder="Min" value={f.ageMin ?? ''} onChange={x => set('ageMin', num(x.target.value))} />
            <span className="text-muted-foreground">–</span>
            <Input type="number" placeholder="Max" value={f.ageMax ?? ''} onChange={x => set('ageMax', num(x.target.value))} />
          </div>
        </Field>
        <Field label="Profession"><Input value={f.profession} onChange={x => set('profession', x.target.value)} /></Field>
        <Field label="Area in Bengaluru"><Input value={f.location} onChange={x => set('location', x.target.value)} /></Field>
      </div>
      <Field label="Hobbies & interests" error={e('hobbies')}><ChipPicker options={HOBBIES} value={f.hobbies} onChange={v => set('hobbies', v)} /></Field>
      <Field label="Lifestyle"><ChipPicker options={LIFESTYLE} value={f.lifestyle} onChange={v => set('lifestyle', v)} /></Field>
      <Field label="Personality" hint="Pick up to 4"><ChipPicker options={PERSONALITY} value={f.personality} onChange={v => set('personality', v)} max={4} /></Field>
      <Field label="About me"><Textarea rows={3} value={f.aboutMe} onChange={x => set('aboutMe', x.target.value)} placeholder="A little about you, your weekends, your adda style…" /></Field>
      <Field label="What I'm looking for"><Textarea rows={3} value={f.partnerExpectations} onChange={x => set('partnerExpectations', x.target.value)} /></Field>
      <div className="grid sm:grid-cols-2 gap-5">
        <Field label="Photo (optional)">
          <div className="flex items-center gap-3">
            {f.photoUrl && <img src={f.photoUrl} alt="" className="w-14 h-14 rounded-full object-cover" />}
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer rounded-md border border-border px-3 py-2 hover:bg-muted">
              {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {f.photoUrl ? 'Change' : 'Upload'}
              <input type="file" accept="image/*" className="hidden" onChange={onPhoto} disabled={isUploading} />
            </label>
            {f.photoUrl && <Button variant="ghost" size="sm" onClick={() => set('photoUrl', '')}>Remove</Button>}
          </div>
        </Field>
        <Field label="Social profile (optional)" error={e('socialLink')}>
          <Input placeholder="https://instagram.com/…" value={f.socialLink} onChange={x => set('socialLink', x.target.value)} />
        </Field>
      </div>
      <div className="rounded-xl bg-muted/50 p-4 space-y-3">
        <p className="text-sm font-semibold">🔒 Privacy</p>
        {([
          ['showPhotoBeforeMatch', 'Show my photo before we both accept'],
          ['shareSocialAfterMatch', 'Share my social profile once a match is active'],
          ['active', 'Include me in next week\'s matches'],
        ] as const).map(([k, label]) => (
          <label key={k} className="flex items-center justify-between gap-4 text-sm">
            {label}<Switch checked={f[k]} onCheckedChange={v => set(k, v)} />
          </label>
        ))}
      </div>
      <Button onClick={save} disabled={saving || isUploading || (touched && !valid)} className="w-full sm:w-auto">
        {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Save profile
      </Button>
    </div>
  );
}
