import { useState, useMemo } from 'react';
import { adminGetMembers, adminToggleWhatsApp, adminUpdateMemberStatus } from 'zitejs/api';
import type { AdminGetMembersOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Badge } from '@project/components/ui/badge';
import { Switch } from '@project/components/ui/switch';
import { Skeleton } from '@project/components/ui/skeleton';
import { RefreshCw, Search, Phone, Users, UserCheck, UserX, Copy, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';

type Member = AdminGetMembersOutputType['members'][0];

function WaIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" style={{ width: size, height: size }} className="shrink-0 fill-[#25D366]" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  );
}

export default function WhatsAppGroupPanel() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'in-group' | 'not-in-group'>('all');
  const [toggling, setToggling] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminGetMembers({});
      // Only show approved members
      setMembers(res.members.filter(m => m.status === 'Approved'));
      setLoaded(true);
    } catch {
      toast.error('Failed to load members');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (member: Member, value: boolean) => {
    setToggling(member.id);
    try {
      await adminToggleWhatsApp({ id: member.id, whatsAppMember: value });
      setMembers(prev => prev.map(m => m.id === member.id ? { ...m, whatsAppMember: value } : m));
      toast.success(value ? `${member.fullName} marked as WhatsApp member` : `${member.fullName} removed from WhatsApp group`);
    } catch {
      toast.error('Failed to update');
    } finally {
      setToggling(null);
    }
  };

  const handleReject = async (member: Member) => {
    setRejectingId(member.id);
    try {
      await adminUpdateMemberStatus({ id: member.id, status: 'Rejected' });
      setMembers(prev => prev.filter(m => m.id !== member.id));
      toast.success(`${member.fullName} has been rejected and their account removed`);
    } catch {
      toast.error('Failed to reject member');
    } finally {
      setRejectingId(null);
    }
  };

  const filtered = useMemo(() => {
    return members.filter(m => {
      if (filter === 'in-group' && !m.whatsAppMember) return false;
      if (filter === 'not-in-group' && m.whatsAppMember) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (m.fullName ?? '').toLowerCase().includes(q) ||
        (m.phone ?? '').toLowerCase().includes(q) ||
        (m.email ?? '').toLowerCase().includes(q);
    });
  }, [members, filter, search]);

  const inGroupCount = members.filter(m => m.whatsAppMember).length;
  const notInGroupCount = members.filter(m => !m.whatsAppMember).length;

  const copyPhoneList = () => {
    const inGroup = members.filter(m => m.whatsAppMember && m.phone);
    if (inGroup.length === 0) { toast.error('No WhatsApp members with phone numbers'); return; }
    const text = inGroup.map(m => `${m.fullName}: ${m.phone}`).join('\n');
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast.success(`Copied ${inGroup.length} phone numbers`);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (!loaded) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
          <WaIcon size={32} />
        </div>
        <div>
          <p className="font-semibold text-foreground">WhatsApp Group Tracker</p>
          <p className="text-sm text-muted-foreground mt-1">Track which approved members have joined your WhatsApp group.</p>
        </div>
        <Button onClick={load} disabled={loading}>{loading ? 'Loading...' : 'Load Members'}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3">
          <Users size={18} className="text-muted-foreground shrink-0" />
          <div>
            <p className="text-xl font-bold leading-none">{members.length}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Approved</p>
          </div>
        </div>
        <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-3">
          <UserCheck size={18} className="text-green-700 shrink-0" />
          <div>
            <p className="text-xl font-bold leading-none text-green-700">{inGroupCount}</p>
            <p className="text-xs text-green-600 mt-0.5">In WA Group</p>
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center gap-3">
          <UserX size={18} className="text-amber-700 shrink-0" />
          <div>
            <p className="text-xl font-bold leading-none text-amber-700">{notInGroupCount}</p>
            <p className="text-xs text-amber-600 mt-0.5">Not in Group</p>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[160px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name or phone…" className="pl-8 h-9 text-sm" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="flex rounded-lg border border-border overflow-hidden text-xs">
          {(['all', 'in-group', 'not-in-group'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 py-2 transition-colors ${filter === f ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:bg-muted'}`}>
              {f === 'all' ? 'All' : f === 'in-group' ? '✅ In Group' : '❌ Not In Group'}
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={copyPhoneList}>
          {copied ? <CheckCheck size={14} className="text-green-600" /> : <Copy size={14} />}
          Copy Phone List
        </Button>
        <Button size="sm" variant="outline" className="h-9" onClick={load}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </Button>
      </div>

      {/* Member List */}
      {loading ? (
        <div className="space-y-2">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-14 text-muted-foreground border border-dashed border-border rounded-xl">
          <WaIcon size={36} />
          <p className="font-medium mt-3">No members found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(member => (
            <div key={member.id}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors ${member.whatsAppMember ? 'border-green-200 bg-green-50/50' : 'border-border bg-card'}`}>
              {/* Avatar */}
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${member.whatsAppMember ? 'bg-green-100 text-green-700' : 'bg-muted text-muted-foreground'}`}>
                {(member.fullName ?? '?')[0].toUpperCase()}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm text-foreground truncate">{member.fullName ?? '—'}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  {member.phone ? (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Phone size={10} />{member.phone}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground italic">No phone</span>
                  )}
                  {member.whatsAppMember && (
                    <Badge className="text-[10px] px-1.5 py-0 bg-green-100 text-green-700 border border-green-200 font-medium flex items-center gap-1">
                      <WaIcon size={9} /> In Group
                    </Badge>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-3 shrink-0">
                {/* Reject button — only for non-WhatsApp members */}
                {!member.whatsAppMember && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive px-2"
                    disabled={rejectingId === member.id}
                    onClick={() => handleReject(member)}
                    title="Reject & ban this member"
                  >
                    <UserX size={13} className="mr-1" />
                    {rejectingId === member.id ? 'Rejecting…' : 'Reject'}
                  </Button>
                )}

                {/* WhatsApp toggle */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground hidden sm:block">
                    {member.whatsAppMember ? 'In group' : 'Not joined'}
                  </span>
                  <Switch
                    checked={!!member.whatsAppMember}
                    disabled={toggling === member.id}
                    onCheckedChange={val => handleToggle(member, val)}
                    className="data-[state=checked]:bg-green-500"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Info footer */}
      <p className="text-xs text-muted-foreground text-center pb-2">
        Toggle the switch to mark members as joined your WhatsApp group. Use <strong>Reject</strong> to ban members not in the group.
      </p>
    </div>
  );
}
