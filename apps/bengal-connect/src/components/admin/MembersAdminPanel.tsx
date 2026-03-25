import { useState } from 'react';
import { adminGetMembers, adminUpdateMemberStatus, adminDeleteMember } from 'zite-endpoints-sdk';
import type { AdminGetMembersOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CheckCircle2, XCircle, Clock, Trash2, Eye, RefreshCw, Download, Mail, Phone, User } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

type Member = AdminGetMembersOutputType['members'][0];

const statusConfig = {
  Pending:   { color: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: Clock },
  Verifying: { color: 'bg-blue-100 text-blue-800 border-blue-200', icon: Mail },
  Approved:  { color: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: CheckCircle2 },
  Rejected:  { color: 'bg-red-100 text-red-800 border-red-200', icon: XCircle },
};

/** Format phone to WhatsApp-compatible international number (India +91 default) */
function toWhatsAppNumber(phone?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return '91' + digits;
  if (digits.startsWith('91') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return '91' + digits.slice(1);
  return digits.length >= 10 ? digits : null;
}

/** Build a wa.me URL with a pre-filled message */
function whatsAppUrl(phone: string | null, name: string, status: string): string | null {
  if (!phone) return null;
  const msg =
    status === 'Verifying'
      ? `Hello ${name}! 🙏 We have received your registration for the Bengali Community in Bengaluru. Your email has been verified and your profile is currently under review. We will notify you once it is approved. Thank you for joining us!`
      : status === 'Approved'
      ? `Hello ${name}! 🎉 Welcome to the Bengali Community in Bengaluru! Your membership has been approved. We are excited to have you with us!`
      : `Hello ${name}! 👋 We have received your registration for the Bengali Community in Bengaluru. We will review it shortly and keep you posted. Thank you!`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

function WhatsAppButton({ phone, name, status }: { phone?: string; name: string; status: string }) {
  const num = toWhatsAppNumber(phone);
  const url = whatsAppUrl(num, name, status);
  if (!url) return <span className="text-xs text-muted-foreground italic">No phone</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors bg-[#25D366]/10 border-[#25D366]/30 text-[#128C7E] hover:bg-[#25D366]/20"
      title={`Send WhatsApp to ${name}`}
    >
      {/* WhatsApp icon SVG */}
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current shrink-0" xmlns="http://www.w3.org/2000/svg">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
      </svg>
      WhatsApp
    </a>
  );
}

function MemberCard({
  member,
  onView,
  onApprove,
  onReject,
  onDelete,
}: {
  member: Member;
  onView: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  onDelete: () => void;
}) {
  const cfg = statusConfig[member.status as keyof typeof statusConfig] ?? statusConfig.Pending;
  const Icon = cfg.icon;
  const photo = member.profilePhoto?.[0]?.url;

  return (
    <div className="border border-border rounded-xl bg-card p-4 flex flex-col gap-3 hover:shadow-md transition-shadow">
      {/* Top row */}
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center shrink-0 overflow-hidden border border-border">
          {photo
            ? <img src={photo} alt={member.fullName} className="w-full h-full object-cover" />
            : <User size={18} className="text-muted-foreground" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-foreground truncate">{member.fullName || '—'}</p>
          {member.profession && <p className="text-xs text-muted-foreground truncate">{member.profession}</p>}
        </div>
        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium flex items-center gap-1 shrink-0 ${cfg.color}`}>
          <Icon size={10} />{member.status}
        </span>
      </div>

      {/* Contact info */}
      <div className="space-y-1">
        {member.phone && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Phone size={11} className="shrink-0" />
            <span className="truncate">{member.phone}</span>
          </div>
        )}
        {member.email && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Mail size={11} className="shrink-0" />
            <span className="truncate">{member.email}</span>
          </div>
        )}
        {member.hometown && (
          <div className="text-xs text-muted-foreground truncate">📍 {member.hometown}</div>
        )}
      </div>

      {/* WhatsApp button */}
      <WhatsAppButton phone={member.phone} name={member.fullName || 'there'} status={member.status || ''} />

      {/* Action buttons */}
      <div className="flex items-center gap-1.5 pt-1 border-t border-border flex-wrap">
        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={onView}>
          <Eye size={12} className="mr-1" />View
        </Button>
        {onApprove && (
          <Button size="sm" className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white" onClick={onApprove}>
            <CheckCircle2 size={12} className="mr-1" />Approve
          </Button>
        )}
        {onReject && (
          <Button size="sm" variant="outline" className="h-7 px-2 text-xs text-destructive border-destructive hover:bg-destructive/10" onClick={onReject}>
            <XCircle size={12} className="mr-1" />Reject
          </Button>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive ml-auto">
              <Trash2 size={12} />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Registration?</AlertDialogTitle>
              <AlertDialogDescription>This will permanently remove {member.fullName}'s registration.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={onDelete}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

export default function MembersAdminPanel() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [viewing, setViewing] = useState<Member | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminGetMembers({});
      setMembers(res.members);
      setLoaded(true);
    } catch {
      toast.error('Failed to load members');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id: string, status: 'Pending' | 'Approved' | 'Rejected') => {
    try {
      await adminUpdateMemberStatus({ id, status });
      setMembers(prev => prev.map(m => m.id === id ? { ...m, status } : m));
      toast.success(`Member ${status.toLowerCase()}`);
    } catch {
      toast.error('Failed to update status');
    }
  };

  const deleteMember = async (id: string) => {
    try {
      await adminDeleteMember({ id });
      setMembers(prev => prev.filter(m => m.id !== id));
      toast.success('Member deleted');
      if (viewing?.id === id) setViewing(null);
    } catch {
      toast.error('Failed to delete');
    }
  };

  const exportToExcel = () => {
    if (members.length === 0) { toast.error('No members to export.'); return; }
    const headers = ['Full Name', 'Status', 'Phone', 'Email', 'Date of Birth', 'Hometown', 'Neighborhood', 'Profession', 'About Me', 'Interests', 'Registered At'];
    const escape = (val?: string) => {
      if (!val) return '';
      const str = String(val).replace(/"/g, '""');
      return str.includes(',') || str.includes('\n') || str.includes('"') ? `"${str}"` : str;
    };
    const rows = members.map(m => [
      escape(m.fullName), escape(m.status), escape(m.phone), escape(m.email),
      escape(m.dateOfBirth ? format(new Date(m.dateOfBirth), 'yyyy-MM-dd') : undefined),
      escape(m.hometown), escape(m.neighborhoodInBengaluru), escape(m.profession),
      escape(m.aboutMe), escape(m.interests?.join('; ')),
      escape(m.registeredAt ? format(new Date(m.registeredAt), 'yyyy-MM-dd HH:mm') : undefined),
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BBB_Members_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${members.length} members`);
  };

  if (!loaded) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <p className="text-muted-foreground">Click below to load member registrations.</p>
        <Button onClick={load} disabled={loading}>
          {loading ? 'Loading...' : 'Load Members'}
        </Button>
      </div>
    );
  }

  const pendingMembers  = members.filter(m => m.status === 'Pending' || m.status === 'Verifying');
  const approvedMembers = members.filter(m => m.status === 'Approved');
  const rejectedMembers = members.filter(m => m.status === 'Rejected');

  return (
    <div className="space-y-8">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex gap-2 text-sm flex-wrap">
          <span className="px-2 py-1 rounded bg-muted text-muted-foreground">{members.length} total</span>
          {pendingMembers.length > 0  && <span className="px-2 py-1 rounded bg-yellow-100 text-yellow-800">{pendingMembers.length} pending review</span>}
          <span className="px-2 py-1 rounded bg-emerald-100 text-emerald-800">{approvedMembers.length} approved</span>
          {rejectedMembers.length > 0 && <span className="px-2 py-1 rounded bg-red-100 text-red-800">{rejectedMembers.length} rejected</span>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportToExcel} disabled={members.length === 0}>
            <Download size={14} className="mr-1" />Export
          </Button>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={14} className={`mr-1 ${loading ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </div>
      </div>

      {/* ── Grid 1: Pending Review ── */}
      <section>
        <div className="flex items-center gap-3 mb-4">
          <h3 className="text-base font-semibold text-foreground">Pending Review</h3>
          <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-800 border border-yellow-200 font-medium">
            {pendingMembers.length} awaiting
          </span>
        </div>
        {pendingMembers.length === 0 ? (
          <div className="border border-dashed border-border rounded-xl py-10 text-center text-muted-foreground text-sm">
            No members pending review 🎉
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingMembers.map(m => (
              <MemberCard
                key={m.id}
                member={m}
                onView={() => setViewing(m)}
                onApprove={() => updateStatus(m.id, 'Approved')}
                onReject={() => updateStatus(m.id, 'Rejected')}
                onDelete={() => deleteMember(m.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── Grid 2: Approved Members ── */}
      <section>
        <div className="flex items-center gap-3 mb-4">
          <h3 className="text-base font-semibold text-foreground">Approved Members</h3>
          <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 font-medium">
            {approvedMembers.length} members
          </span>
        </div>
        {approvedMembers.length === 0 ? (
          <div className="border border-dashed border-border rounded-xl py-10 text-center text-muted-foreground text-sm">
            No approved members yet
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {approvedMembers.map(m => (
              <MemberCard
                key={m.id}
                member={m}
                onView={() => setViewing(m)}
                onDelete={() => deleteMember(m.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── Grid 3: Rejected (collapsed, smaller) ── */}
      {rejectedMembers.length > 0 && (
        <section>
          <div className="flex items-center gap-3 mb-4">
            <h3 className="text-base font-semibold text-foreground">Rejected</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200 font-medium">
              {rejectedMembers.length}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {rejectedMembers.map(m => (
              <MemberCard
                key={m.id}
                member={m}
                onView={() => setViewing(m)}
                onApprove={() => updateStatus(m.id, 'Approved')}
                onDelete={() => deleteMember(m.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Detail Modal */}
      <Dialog open={!!viewing} onOpenChange={() => setViewing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{viewing?.fullName}</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-3 text-sm">
              {(() => {
                const cfg = statusConfig[viewing.status as keyof typeof statusConfig] ?? statusConfig.Pending;
                const Icon = cfg.icon;
                return (
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium flex items-center gap-1 ${cfg.color}`}>
                      <Icon size={11} />{viewing.status}
                    </span>
                  </div>
                );
              })()}
              <DetailRow label="Phone" value={viewing.phone} />
              <DetailRow label="Email" value={viewing.email} />
              <DetailRow label="Date of Birth" value={viewing.dateOfBirth ? format(new Date(viewing.dateOfBirth), 'MMMM d, yyyy') : undefined} />
              <DetailRow label="Hometown" value={viewing.hometown} />
              <DetailRow label="Neighborhood" value={viewing.neighborhoodInBengaluru} />
              <DetailRow label="Profession" value={viewing.profession} />
              {viewing.aboutMe && (
                <div>
                  <p className="text-muted-foreground text-xs uppercase tracking-wide mb-1">About</p>
                  <p className="text-foreground">{viewing.aboutMe}</p>
                </div>
              )}
              {viewing.interests && viewing.interests.length > 0 && (
                <div>
                  <p className="text-muted-foreground text-xs uppercase tracking-wide mb-1">Interests</p>
                  <div className="flex flex-wrap gap-1">
                    {viewing.interests.map(i => <Badge key={i} variant="secondary">{i}</Badge>)}
                  </div>
                </div>
              )}
              <DetailRow label="Registered" value={viewing.registeredAt ? format(new Date(viewing.registeredAt), 'PPP') : undefined} />

              {/* WhatsApp in modal */}
              <div className="pt-1">
                <WhatsAppButton phone={viewing.phone} name={viewing.fullName || 'there'} status={viewing.status || ''} />
              </div>

              <div className="pt-2 flex gap-2">
                {viewing.status !== 'Approved' && (
                  <Button size="sm" className="flex-1" onClick={() => { updateStatus(viewing.id, 'Approved'); setViewing(null); }}>
                    ✓ Approve
                  </Button>
                )}
                {viewing.status !== 'Rejected' && (
                  <Button size="sm" variant="outline" className="flex-1 text-destructive border-destructive"
                    onClick={() => { updateStatus(viewing.id, 'Rejected'); setViewing(null); }}>
                    ✗ Reject
                  </Button>
                )}
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" variant="ghost" className="w-full text-muted-foreground hover:text-destructive">
                    <Trash2 size={14} className="mr-1" />Delete Registration
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete Registration?</AlertDialogTitle>
                    <AlertDialogDescription>This will permanently remove {viewing.fullName}'s registration.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => { deleteMember(viewing.id); setViewing(null); }}>Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="flex gap-2">
      <span className="text-muted-foreground w-28 shrink-0">{label}</span>
      <span className="text-foreground">{value}</span>
    </div>
  );
}
