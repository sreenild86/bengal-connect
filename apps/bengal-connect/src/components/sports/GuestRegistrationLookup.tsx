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
            <li key={i} className="flex items-start justify-between gap-3 rounded-lg bg-muted/50 p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{r.tournamentName}</p>
                <p className="text-xs text-muted-foreground">
                  {r.kind}{r.teamName ? ` · ${r.teamName}` : ''}{r.name ? ` · ${r.name}` : ''}
                </p>
              </div>
              <Badge className={`${tone(r.status)} border-0 shrink-0`}>{r.status}</Badge>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
