import { useEffect, useState } from 'react';
import { getSports } from 'zitejs/api';

const MODES = ['Both', 'Individual', 'Team'] as const;

export const splitSports = (s?: string) => (s ?? '').split(',').map(x => x.trim()).filter(Boolean);

/** Lets admins limit a tournament-registration question to specific sports and registration modes. */
export default function SportAudienceEditor({ sports, mode, onChange }: {
  sports: string; mode: string; onChange: (v: { showForSports: string; showForMode: string }) => void;
}) {
  const [all, setAll] = useState<{ sportName: string; emoji: string }[]>([]);
  useEffect(() => { getSports({}).then(r => setAll(r.sports)).catch(() => {}); }, []);
  const selected = splitSports(sports);
  const toggle = (name: string) => {
    const next = selected.includes(name) ? selected.filter(s => s !== name) : [...selected, name];
    onChange({ showForSports: next.join(', '), showForMode: mode });
  };
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-xs font-medium transition-colors ${active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-primary/40'}`;

  return (
    <div className="rounded-lg border border-border p-3 space-y-3">
      <div>
        <p className="text-sm font-medium">Show for sports</p>
        <p className="text-xs text-muted-foreground mb-2">Leave all unselected to show for every sport</p>
        <div className="flex flex-wrap gap-1.5">
          {all.map(s => (
            <button key={s.sportName} type="button" className={chip(selected.includes(s.sportName))} onClick={() => toggle(s.sportName)}>
              {s.emoji} {s.sportName}
            </button>
          ))}
          {all.length === 0 && <span className="text-xs text-muted-foreground">No sports yet</span>}
        </div>
      </div>
      <div>
        <p className="text-sm font-medium mb-2">Show for registration type</p>
        <div className="flex gap-1.5">
          {MODES.map(m => (
            <button key={m} type="button" className={chip((mode || 'Both') === m)} onClick={() => onChange({ showForSports: sports, showForMode: m })}>{m}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
