import { useEffect, useState } from 'react';
import { matchLabGetWall } from 'zitejs/api';
import type { MatchLabGetWallOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';

export default function WallTab() {
  const [items, setItems] = useState<MatchLabGetWallOutputType['items'] | null>(null);
  useEffect(() => { matchLabGetWall({}).then(r => setItems(r.items)).catch(() => setItems([])); }, []);
  if (!items) return <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{[0, 1, 2].map(i => <Skeleton key={i} className="h-48 rounded-2xl" />)}</div>;
  if (!items.length) return <p className="text-center text-muted-foreground py-16">No Fun Matches on the wall yet — they appear here when both people agree 💞</p>;
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {items.map(m => (
        <div key={m.id} className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
          {m.photoUrl
            ? <img src={m.photoUrl} alt="" className="w-full aspect-[4/3] object-cover" />
            : <div className="w-full aspect-[4/3] bg-gradient-to-br from-primary/20 to-accent/40 flex items-center justify-center text-5xl">💞</div>}
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">{m.names}</p>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">MATCHED</span>
            </div>
            {m.note && <p className="text-sm text-muted-foreground mt-1">“{m.note}”</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
