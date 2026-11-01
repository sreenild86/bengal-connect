import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';

export type TeamPlayer = { name: string; phone: string; position: string; level: string };
export const emptyPlayer = (): TeamPlayer => ({ name: '', phone: '', position: '', level: '' });
const LEVELS = ['Beginner', 'Amateur', 'Intermediate', 'Advanced'];

export function validatePlayers(players: TeamPlayer[]): string | null {
  if (!players.length) return 'Add at least one player';
  for (const [i, p] of players.entries()) {
    if (!p.name.trim()) return `Player ${i + 1}: name is required`;
    if (!/^(\+91|0)?[6-9][0-9]{9}$/.test(p.phone.replace(/[\s\-().]/g, ''))) return `Player ${i + 1}: enter a valid mobile number`;
    if (!p.position.trim()) return `Player ${i + 1}: playing position is required`;
    if (!p.level) return `Player ${i + 1}: select a level`;
  }
  return null;
}

export default function TeamPlayersEditor({ players, onChange }: { players: TeamPlayer[]; onChange: (p: TeamPlayer[]) => void }) {
  const set = (i: number, k: keyof TeamPlayer, v: string) =>
    onChange(players.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-foreground block">Team Players *</label>
      {players.map((p, i) => (
        <div key={i} className="rounded-lg border border-border p-2.5 space-y-2 bg-muted/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Player {i + 1}</span>
            {players.length > 1 && (
              <button type="button" onClick={() => onChange(players.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive" aria-label="Remove player">
                <Trash2 size={14} />
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="Name" value={p.name} onChange={e => set(i, 'name', e.target.value)} />
            <Input placeholder="Mobile number" inputMode="tel" value={p.phone} onChange={e => set(i, 'phone', e.target.value)} />
            <Input placeholder="Position" value={p.position} onChange={e => set(i, 'position', e.target.value)} />
            <Select value={p.level || undefined} onValueChange={v => set(i, 'level', v)}>
              <SelectTrigger><SelectValue placeholder="Level" /></SelectTrigger>
              <SelectContent>{LEVELS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
      ))}
      {players.length < 40 && (
        <Button type="button" variant="outline" size="sm" className="w-full gap-1" onClick={() => onChange([...players, emptyPlayer()])}>
          <Plus size={14} /> Add player
        </Button>
      )}
    </div>
  );
}
