import { useEffect, useState, useCallback } from 'react';
import { volunteerGetZones, volunteerGetZoneMembers, volunteerGetMemberPhone, volunteerTrackPhoneView } from 'zitejs/api';
import type { VolunteerGetZonesOutputType, VolunteerGetZoneMembersOutputType } from 'zitejs/api';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Badge } from '@project/components/ui/badge';
import { Button } from '@project/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { toast } from 'sonner';
import {
  Search, MapPin, Users, Droplets, Phone, RefreshCw, ArrowLeft, Eye, Loader2,
} from 'lucide-react';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

type ZoneInfo = VolunteerGetZonesOutputType['zones'][0];
type Member = VolunteerGetZoneMembersOutputType['members'][0];

function MemberRow({ m, zone }: { m: Member; zone: string }) {
  const [phone, setPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePhoneClick = async () => {
    if (phone !== null || loading) return;
    setLoading(true);
    try {
      const res = await volunteerGetMemberPhone({ memberId: m.id });
      setPhone(res.phone || '—');
      if (res.phone) {
        volunteerTrackPhoneView({ memberName: m.fullName, memberPhone: res.phone, zone }).catch(() => {});
      }
    } catch {
      toast.error('Failed to fetch phone number');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b border-border/50 last:border-b-0 hover:bg-muted/30 transition-colors">
      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary shrink-0">
        {(m.fullName || '?')[0].toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{m.fullName || '—'}</p>
        {m.neighborhood && (
          <p className="text-xs text-muted-foreground truncate">📍 {m.neighborhood}</p>
        )}
      </div>
      <Badge variant="outline" className={`text-[10px] shrink-0 gap-1 ${m.bloodGroup ? 'border-destructive/30 text-destructive' : 'border-border text-muted-foreground'}`}>
        <Droplets size={10} /> {m.bloodGroup || '—'}
      </Badge>
      {phone !== null ? (
        <a
          href={`tel:${phone}`}
          className="text-xs text-primary flex items-center gap-1 shrink-0 font-medium"
        >
          <Phone size={12} /> {phone}
        </a>
      ) : (
        <button
          onClick={handlePhoneClick}
          disabled={loading}
          className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 shrink-0 transition-colors disabled:opacity-50"
          title="Tap to reveal phone number"
        >
          {loading ? <Loader2 size={12} className="animate-spin" /> : <Eye size={12} />}
          {loading ? '…' : 'Show'}
        </button>
      )}
    </div>
  );
}

/* ─── Zone Selection Grid ─── */
function ZoneGrid({ zones, onSelect }: { zones: ZoneInfo[]; onSelect: (z: string) => void }) {
  const [search, setSearch] = useState('');
  const q = search.toLowerCase().trim();
  const filtered = q ? zones.filter(z => z.zone.toLowerCase().includes(q)) : zones;

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search zones…"
          className="pl-8 h-9 text-sm"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>
      {filtered.length === 0 ? (
        <div className="text-center py-14 text-muted-foreground border border-dashed border-border rounded-xl">
          <MapPin size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No zones found</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {filtered.map(z => (
            <button
              key={z.zone}
              onClick={() => onSelect(z.zone)}
              className="rounded-xl border border-border bg-card p-4 hover:bg-muted/50 hover:border-primary/30 transition-all text-left group"
            >
              <div className="flex items-center gap-2 mb-2">
                <MapPin size={14} className="text-primary shrink-0" />
                <span className="font-semibold text-sm text-foreground truncate">{z.zone}</span>
              </div>
              <Badge variant="secondary" className="text-xs">
                <Users size={10} className="mr-1" /> {z.memberCount}
              </Badge>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Zone Members List ─── */
function ZoneMembersList({ zone, onBack }: { zone: string; onBack: () => void }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [bloodFilter, setBloodFilter] = useState('all');

  useEffect(() => {
    setLoading(true);
    volunteerGetZoneMembers({ zone })
      .then(d => setMembers(d.members))
      .catch(() => toast.error('Failed to load members'))
      .finally(() => setLoading(false));
  }, [zone]);

  const q = search.toLowerCase().trim();
  const filtered = members.filter(m => {
    if (bloodFilter !== 'all' && m.bloodGroup !== bloodFilter) return false;
    if (!q) return true;
    return m.fullName.toLowerCase().includes(q) || m.neighborhood.toLowerCase().includes(q) || m.bloodGroup.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button size="sm" variant="ghost" onClick={onBack} className="gap-1.5">
          <ArrowLeft size={14} /> Back
        </Button>
        <div className="flex items-center gap-2">
          <MapPin size={15} className="text-primary" />
          <span className="font-semibold text-foreground">{zone}</span>
          <Badge variant="secondary" className="text-xs">{members.length} members</Badge>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[160px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, location, blood group…" className="pl-8 h-9 text-sm" value={search} onChange={e => setSearch(e.target.value)} />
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
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-14 text-muted-foreground border border-dashed border-border rounded-xl">
          <Users size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No members found</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {filtered.map(m => <MemberRow key={m.id} m={m} zone={zone} />)}
        </div>
      )}
    </div>
  );
}

/* ─── Main Panel ─── */
export default function ZoneMembersPanel() {
  const [zones, setZones] = useState<ZoneInfo[]>([]);
  const [totalMembers, setTotalMembers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);

  const loadZones = useCallback(() => {
    setLoading(true);
    volunteerGetZones({})
      .then(d => { setZones(d.zones); setTotalMembers(d.totalMembers); })
      .catch(() => toast.error('Failed to load zones'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadZones(); }, [loadZones]);

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10"><Users size={16} className="text-primary" /></div>
          <div>
            <p className="text-xl font-bold text-foreground leading-none">{totalMembers}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Total Members</p>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10"><MapPin size={16} className="text-primary" /></div>
          <div>
            <p className="text-xl font-bold text-foreground leading-none">{zones.length}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Zones</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      ) : selectedZone ? (
        <ZoneMembersList zone={selectedZone} onBack={() => setSelectedZone(null)} />
      ) : (
        <ZoneGrid zones={zones} onSelect={setSelectedZone} />
      )}
    </div>
  );
}
