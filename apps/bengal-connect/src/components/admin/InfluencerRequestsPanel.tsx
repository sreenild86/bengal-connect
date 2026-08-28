import { useEffect, useState, useMemo } from 'react';
import { adminGetInfluencerRequests, adminUpdateInfluencerRequest } from 'zitejs/api';
import type { AdminGetInfluencerRequestsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Badge } from '@project/components/ui/badge';
import { Skeleton } from '@project/components/ui/skeleton';
import { Input } from '@project/components/ui/input';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import { CheckCircle, XCircle, Instagram, ExternalLink, Trash2, RotateCcw, RefreshCw, Youtube, Search, Linkedin } from 'lucide-react';

type Request = AdminGetInfluencerRequestsOutputType['requests'][0];

export default function InfluencerRequestsPanel() {
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [acting, setActing] = useState<string | null>(null);
  const [noteModal, setNoteModal] = useState<{ id: string; action: 'Approved' | 'Rejected' } | null>(null);
  const [noteText, setNoteText] = useState('');
  const [confirm, setConfirm] = useState<{ id: string; action: 'clearInsta' | 'clearYt' | 'revoke' } | null>(null);

  const load = () => {
    setLoading(true);
    adminGetInfluencerRequests({}).then(r => setRequests(r.requests)).catch(() => toast.error('Failed to load')).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return requests;
    const q = search.toLowerCase();
    return requests.filter(r => r.memberName.toLowerCase().includes(q) || r.memberEmail.toLowerCase().includes(q) || r.status.toLowerCase().includes(q));
  }, [requests, search]);

  const handleAction = async (id: string, status: 'Approved' | 'Rejected', adminNotes?: string) => {
    setActing(id);
    try {
      await adminUpdateInfluencerRequest({ id, status, adminNotes });
      toast.success(`Request ${status.toLowerCase()}`);
      load();
    } catch { toast.error('Action failed'); }
    setActing(null);
    setNoteModal(null);
    setNoteText('');
  };

  const handleConfirmAction = async () => {
    if (!confirm) return;
    setActing(confirm.id);
    try {
      if (confirm.action === 'clearInsta') {
        await adminUpdateInfluencerRequest({ id: confirm.id, clearInstagramLink: true });
        toast.success('Instagram link removed');
      } else if (confirm.action === 'clearYt') {
        await adminUpdateInfluencerRequest({ id: confirm.id, clearYoutubeLink: true });
        toast.success('YouTube link removed');
      } else {
        await adminUpdateInfluencerRequest({ id: confirm.id, status: 'Pending', clearInstagramLink: true, clearYoutubeLink: true });
        toast.success('Approval revoked');
      }
      load();
    } catch { toast.error('Action failed'); }
    setActing(null);
    setConfirm(null);
  };

  if (loading && requests.length === 0) return <Skeleton className="h-40 rounded-xl" />;

  const confirmTitle = confirm?.action === 'clearInsta' ? 'Remove Instagram Link?' : confirm?.action === 'clearYt' ? 'Remove YouTube Link?' : 'Revoke Approval?';
  const confirmDesc = confirm?.action === 'revoke'
    ? 'This will reset the member back to Pending status, remove all their links, and hide them from the public influencer directory.'
    : `This will remove the ${confirm?.action === 'clearInsta' ? 'Instagram' : 'YouTube'} link.`;

  return (
    <>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3">
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, email, status…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 text-xs h-8" />
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading} className="gap-1.5 shrink-0">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Instagram size={36} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">{requests.length === 0 ? 'No social profile requests yet.' : 'No matching requests.'}</p>
        </div>
      ) : (
        <div className="border border-border rounded-xl overflow-hidden bg-card">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60">
                  <TableHead className="text-xs font-semibold text-foreground uppercase tracking-wide">Member</TableHead>
                  <TableHead className="text-xs font-semibold text-foreground uppercase tracking-wide">Status</TableHead>
                  <TableHead className="text-xs font-semibold text-foreground uppercase tracking-wide">Instagram</TableHead>
                  <TableHead className="text-xs font-semibold text-foreground uppercase tracking-wide">YouTube</TableHead>
                  <TableHead className="text-xs font-semibold text-foreground uppercase tracking-wide">LinkedIn</TableHead>
                  <TableHead className="text-xs font-semibold text-foreground uppercase tracking-wide">Requested</TableHead>
                  <TableHead className="text-xs font-semibold text-foreground uppercase tracking-wide text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(req => (
                  <TableRow key={req.id} className="group">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        {req.profilePhotoUrl ? (
                          <img src={req.profilePhotoUrl} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-bold shrink-0">{req.memberName.charAt(0)}</div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{req.memberName}</p>
                          <p className="text-xs text-muted-foreground truncate">{req.memberEmail}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={req.status === 'Pending' ? 'secondary' : req.status === 'Approved' ? 'default' : 'destructive'} className="text-[11px]">
                        {req.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {req.instagramLink ? (
                        <a href={req.instagramLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline max-w-[180px] truncate">
                          <Instagram size={12} className="shrink-0" />
                          <span className="truncate">{req.instagramLink.replace(/^https?:\/\/(www\.)?instagram\.com\/?/, '')}</span>
                          <ExternalLink size={10} className="shrink-0" />
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {req.youtubeLink ? (
                        <a href={req.youtubeLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline max-w-[180px] truncate">
                          <Youtube size={12} className="shrink-0" />
                          <span className="truncate">{req.youtubeLink.replace(/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\/?/, '')}</span>
                          <ExternalLink size={10} className="shrink-0" />
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {req.linkedinLink ? (
                        <div>
                          <a href={req.linkedinLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline max-w-[180px] truncate">
                            <Linkedin size={12} className="shrink-0" />
                            <span className="truncate">{req.linkedinLink.replace(/^https?:\/\/(www\.)?linkedin\.com\/?/, '')}</span>
                            <ExternalLink size={10} className="shrink-0" />
                          </a>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{req.linkedinVisibility || 'Members Only'}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {req.requestedAt ? new Date(req.requestedAt).toLocaleDateString() : '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1 flex-wrap">
                        {req.status === 'Pending' && (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => { setNoteModal({ id: req.id, action: 'Approved' }); setNoteText(''); }} disabled={acting === req.id} className="gap-1 text-xs h-7 px-2">
                              <CheckCircle size={13} /> Approve
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => { setNoteModal({ id: req.id, action: 'Rejected' }); setNoteText(''); }} disabled={acting === req.id} className="gap-1 text-xs h-7 px-2 text-destructive">
                              <XCircle size={13} /> Reject
                            </Button>
                          </>
                        )}
                        {req.status === 'Approved' && req.instagramLink && (
                          <Button size="sm" variant="ghost" onClick={() => setConfirm({ id: req.id, action: 'clearInsta' })} disabled={acting === req.id} className="gap-1 text-xs h-7 px-2">
                            <Trash2 size={12} /> Insta
                          </Button>
                        )}
                        {req.status === 'Approved' && req.youtubeLink && (
                          <Button size="sm" variant="ghost" onClick={() => setConfirm({ id: req.id, action: 'clearYt' })} disabled={acting === req.id} className="gap-1 text-xs h-7 px-2">
                            <Trash2 size={12} /> YT
                          </Button>
                        )}
                        {req.status === 'Approved' && (
                          <Button size="sm" variant="ghost" onClick={() => setConfirm({ id: req.id, action: 'revoke' })} disabled={acting === req.id} className="gap-1 text-xs h-7 px-2 text-destructive">
                            <RotateCcw size={12} /> Revoke
                          </Button>
                        )}
                        {req.status === 'Rejected' && (
                          <Button size="sm" variant="ghost" onClick={() => handleAction(req.id, 'Approved')} disabled={acting === req.id} className="gap-1 text-xs h-7 px-2">
                            <CheckCircle size={13} /> Approve
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Approve/Reject with notes dialog */}
      <AlertDialog open={!!noteModal} onOpenChange={open => { if (!open) setNoteModal(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{noteModal?.action === 'Approved' ? 'Approve' : 'Reject'} Request</AlertDialogTitle>
            <AlertDialogDescription>Add optional admin notes before confirming.</AlertDialogDescription>
          </AlertDialogHeader>
          <Input placeholder="Admin notes (optional)" value={noteText} onChange={e => setNoteText(e.target.value)} className="text-sm" />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => noteModal && handleAction(noteModal.id, noteModal.action, noteText || undefined)}
              className={noteModal?.action === 'Rejected' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : ''}
            >
              {noteModal?.action === 'Approved' ? 'Approve' : 'Reject'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm destructive action dialog */}
      <AlertDialog open={!!confirm} onOpenChange={open => { if (!open) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{confirmDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmAction} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
