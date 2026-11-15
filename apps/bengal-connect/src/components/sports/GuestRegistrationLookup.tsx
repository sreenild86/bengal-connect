import { useState } from 'react';
import { checkTournamentRegistration, type CheckTournamentRegistrationOutputType } from 'zitejs/api';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Badge } from '@project/components/ui/badge';
import { Search, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

type Result = CheckTournamentRegistrationOutputType['results'][0];

const tone = (s: string) =>
  s === 'Approved' ? 'bg-emerald-100 text-emerald-800' : s === 'Rejected' ? 'bg-destructive/10 text-destructive' : 'bg-amber-100 text-amber-800';

export default function GuestRegistrationLookup() {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await checkTournamentRegistration({ phone: phone.trim() });
      setResults(r.results);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not check right now');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div>
        <h3 className="font-semibold text-foreground">Check my registration</h3>
        <p className="text-xs text-muted-foreground">Registered without signing in? Enter the phone number you used.</p>
      </div>
      <form onSubmit={check} className="flex gap-2">
        <Input type="tel" inputMode="tel" placeholder="10-digit mobile number" value={phone} onChange={e => setPhone(e.target.value)} />
        <Button type="submit" disabled={loading || phone.replace(/\D/g, '').length < 10}>
          {loading ? <Loader2 className="animate-spin" size={16} /> : <Search size={16} />} Check
        </Button>
      </form>
      {results && (results.length === 0 ? (
        <p className="text-sm text-muted-foreground">No registrations found for this number.</p>
      ) : (
        <ul className="space-y-2">
          {results.map((r, i) => (
            <li key={i} className="rounded-lg bg-muted/50 p-3 space-y-2">
              <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{r.tournamentName}</p>
                <p className="text-xs text-muted-foreground">
                  {r.kind}{r.teamName ? ` · ${r.teamName}` : ''}{r.name ? ` · ${r.name}` : ''}
                </p>
              </div>
              <Badge className={`${tone(r.status)} border-0 shrink-0`}>{r.status}</Badge>
              </div>
              {r.team && (
                <div className="rounded-md border border-border bg-card p-3 text-xs space-y-1.5">
                  <p className="font-semibold text-foreground">👥 {r.team.teamName}{r.team.group ? ` · ${r.team.group}` : ''}</p>
                  {r.team.captain && <p className="text-muted-foreground">Captain: <span className="text-foreground">{r.team.captain}</span></p>}
                  <p className="text-muted-foreground">W {r.team.wins} · L {r.team.losses} · Pts {r.team.points}</p>
                  {r.team.players.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {r.team.players.map(p => <span key={p} className="px-2 py-0.5 rounded-full bg-muted text-foreground">{p}</span>)}
                    </div>
                  )}
                </div>
              )}
              {r.status === 'Approved' && !r.team && (
                <p className="text-xs text-muted-foreground">Approved — your team will appear here once the organisers assign it.</p>
              )}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
