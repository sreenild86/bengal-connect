import { useEffect, useState } from 'react';
import { volunteerGetZoneMembers } from 'zite-endpoints-sdk';
import type { VolunteerGetZoneMembersOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import {
  Search, MapPin, Users, Droplets, Phone, RefreshCw, ChevronDown, ChevronRight,
} from 'lucide-react';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

type Zone = VolunteerGetZoneMembersOutputType['zones'][0];
type Member = Zone['members'][0];

function MemberRow({ m }: { m: Member }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b border-border/50 last:border-b-0 hover:bg-muted/30 transition-colors">
      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary shrink-0">
        {(m.fullName || '?')[0].toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{m.fullName || '—'}</p>
        <p className="text-xs text-muted-foreground truncate">
          {m.hometown ? `🏡 ${m.hometown}` : ''}
          {m.hometown && m.neighborhood ? ' · ' : ''}
          {m.neighborhood ? `📍 ${m.neighborhood}` : ''}
        </p>
      </div>
      <Badge variant="outline" className={`text-[10px] shrink-0 gap-1 ${m.bloodGroup ? 'border-destructive/30 text-destructive' : 'border-border text-muted-foreground'}`}>
        <Droplets size={10} /> {m.bloodGroup || '—'}
      </Badge>
      {m.phone && (
        <a
          href={`tel:${m.phone}`}
          className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 shrink-0"
          title={m.phone}
        >
          <Phone size={12} /> {m.phone}
        </a>
      )}
    </div>
  );
}

function ZoneCard({ zone, defaultOpen }: { zone: Zone; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <button
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors text-left"
        onClick={() => setOpen(o => !o)}
      >
        {open ? <ChevronDown size={16} className="text-muted-foreground shrink-0" /> : <ChevronRight size={16} className="text-muted-foreground shrink-0" />}
        <MapPin size={15} className="text-primary shrink-0" />
        <span className="font-semibold text-sm text-foreground flex-1">{zone.zone}</span>
        <Badge variant="secondary" className="text-xs">{zone.members.length}</Badge>
      </button>
      {open && (
        <div className="border-t border-border">
          {zone.members.map(m => <MemberRow key={m.id} m={m} />)}
        </div>
      )}
    </div>
  );
}

export default function ZoneMembersPanel() {
  const [data, setData] = useState<VolunteerGetZoneMembersOutputType | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [bloodFilter, setBloodFilter] = useState('all');

  const load = () => {
    setLoading(true);
    volunteerGetZoneMembers({})
      .then(setData)
      .catch(() => toast.error('Failed to load members'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const q = search.toLowerCase().trim();
  const filteredZones: Zone[] = (data?.zones ?? [])
    .map(z => ({
      ...z,
      members: z.members.filter(m => {
        if (bloodFilter !== 'all' && m.bloodGroup !== bloodFilter) return false;
        if (!q) return true;
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.neighborhood.toLowerCase().includes(q) ||
          m.hometown.toLowerCase().includes(q) ||
          m.bloodGroup.toLowerCase().includes(q) ||
          m.phone.includes(q)
        );
      }),
    }))
    .filter(z => z.members.length > 0);

  const filteredMemberCount = filteredZones.reduce((sum, z) => sum + z.members.length, 0);

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10"><Users size={16} className="text-primary" /></div>
          <div>
            <p className="text-xl font-bold text-foreground leading-none">{data?.totalMembers ?? 0}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Total Members</p>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10"><MapPin size={16} className="text-primary" /></div>
          <div>
            <p className="text-xl font-bold text-foreground leading-none">{data?.zones.length ?? 0}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Zones</p>
          </div>
        </div>
      </div>

      {/* Search + Blood Group Filter + Refresh */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[160px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, zone, blood group, phone…"
            className="pl-8 h-9 text-sm"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <Select value={bloodFilter} onValueChange={setBloodFilter}>
          <SelectTrigger className="h-9 text-sm w-40">
            <div className="flex items-center gap-1.5">
              <Droplets size={13} className="text-destructive" />
              <SelectValue placeholder="Blood Group" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Blood Groups</SelectItem>
            {BLOOD_GROUPS.map(bg => <SelectItem key={bg} value={bg}>{bg}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" className="h-9" onClick={load}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </Button>
      </div>

      {/* Active filter indicator */}
      {(bloodFilter !== 'all' || q) && !loading && (
        <p className="text-xs text-muted-foreground">
          Showing <span className="font-semibold text-foreground">{filteredMemberCount}</span> member{filteredMemberCount !== 1 ? 's' : ''}
          {bloodFilter !== 'all' && <> with blood group <Badge variant="outline" className="text-[10px] border-destructive/30 text-destructive mx-1 gap-0.5"><Droplets size={9} />{bloodFilter}</Badge></>}
          {q && <> matching &ldquo;<span className="font-medium text-foreground">{search}</span>&rdquo;</>}
        </p>
      )}

      {/* Zone list */}
      {loading ? (
        <div className="space-y-3">
          {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
        </div>
      ) : filteredZones.length === 0 ? (
        <div className="text-center py-14 text-muted-foreground border border-dashed border-border rounded-xl">
          <MapPin size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No members found</p>
          <p className="text-sm mt-1">
            {search ? 'Try a different search term.' : 'No approved members yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredZones.map((z, i) => (
            <ZoneCard key={z.zone} zone={z} defaultOpen={i === 0} />
          ))}
        </div>
      )}
    </div>
  );
}
