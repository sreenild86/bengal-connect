import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Upload, Check } from 'lucide-react';
import { useUpload } from 'zitejs/upload';
import { matchLabUpdateJourney } from 'zitejs/api';
import type { MatchLabGetMyStateOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Switch } from '@project/components/ui/switch';
import { Textarea } from '@project/components/ui/textarea';
import { cn } from '@project/components/lib/utils';

type Match = MatchLabGetMyStateOutputType['matches'][0];
type Prompt = MatchLabGetMyStateOutputType['prompts'][0];
const STEPS = [{ w: 1, label: 'Icebreaker' }, { w: 2, label: 'Activity' }, { w: 3, label: 'Decision' }];

export default function JourneyPanel({ match, prompts, onChange }: { match: Match; prompts: Prompt[]; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState(match.closingNote);
  const { upload, isUploading } = useUpload();
  const week = match.status === 'Active' ? match.journeyWeek : 3;
  const weekPrompts = prompts.filter(p => p.week === `Week ${week}`);

  const run = async (key: string, input: Omit<Parameters<typeof matchLabUpdateJourney>[0], 'matchId'>, msg?: string) => {
    setBusy(key);
    try { await matchLabUpdateJourney({ matchId: match.id, ...input }); if (msg) toast.success(msg); onChange(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Could not update'); }
    finally { setBusy(null); }
  };
  const onPhoto = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try { const { url } = await upload(file); await run('photo', { closingPhotoUrl: url }, 'Photo added'); } catch { toast.error('Upload failed'); }
  };

  return (
    <div className="space-y-4 border-t border-border pt-4">
      <div className="flex items-center gap-2">
        {STEPS.map(s => (
          <div key={s.w} className="flex-1">
            <div className={cn('h-1.5 rounded-full', s.w <= week ? 'bg-primary' : 'bg-muted')} />
            <p className={cn('text-[11px] mt-1', s.w === week ? 'text-primary font-semibold' : 'text-muted-foreground')}>Week {s.w} · {s.label}</p>
          </div>
        ))}
      </div>
      {match.status === 'Active' && weekPrompts.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">This week's prompts</p>
          {weekPrompts.map(p => (
            <div key={p.id} className="rounded-lg bg-muted/60 p-3">
              <p className="text-sm font-medium">{p.title}</p><p className="text-sm text-muted-foreground">{p.prompt}</p>
            </div>
          ))}
        </div>
      )}
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Show us on the community Fun Matches wall <span className="text-muted-foreground">(needs both of you)</span></span>
        <Switch checked={match.myWallConsent} disabled={busy === 'wall'} onCheckedChange={v => run('wall', { wallConsent: v })} />
      </label>
      {match.status === 'Active' && !match.myFinal && (
        <div className="flex flex-wrap gap-2">
          {week >= 3 && <Button size="sm" disabled={!!busy} onClick={() => run('final', { finalDecision: 'Continue' }, 'Lovely! Your choice is saved.')}>💞 Continue the connection</Button>}
          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run('final', { finalDecision: 'Close' }, 'Closed respectfully.')}>Close respectfully</Button>
        </div>
      )}
      {match.myFinal && match.status === 'Active' && <p className="text-sm text-muted-foreground"><Check className="inline w-4 h-4" /> You chose to {match.myFinal.toLowerCase()} — waiting for your match.</p>}
      {(match.status === 'Continuing' || match.status === 'Closed') && (
        <div className="space-y-3 rounded-xl border border-dashed border-border p-4">
          <p className="text-sm font-semibold">📸 Share your meet-up (optional)</p>
          {match.closingPhotoUrl && <img src={match.closingPhotoUrl} alt="" className="w-full max-h-64 object-cover rounded-lg" />}
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer rounded-md border border-border px-3 py-2 hover:bg-muted">
            {isUploading || busy === 'photo' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {match.closingPhotoUrl ? 'Change photo' : 'Upload photo'}
            <input type="file" accept="image/*" className="hidden" onChange={onPhoto} disabled={isUploading} />
          </label>
          <Textarea rows={2} placeholder="A short note about your experience…" value={note} onChange={e => setNote(e.target.value)} />
          <Button size="sm" variant="outline" disabled={busy === 'note' || note === match.closingNote} onClick={() => run('note', { closingNote: note }, 'Note saved')}>Save note</Button>
        </div>
      )}
    </div>
  );
}
