import { useState } from 'react';
import { adminGetHistory, adminGetArchivedRegistrations, adminDeleteHistory, adminUnarchiveEvent } from 'zitejs/api';
import type { AdminGetHistoryOutputType, AdminGetArchivedRegistrationsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Card, CardContent } from '@project/components/ui/card';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { Archive, Download, Eye, Trash2, CalendarDays, MapPin, Users, RefreshCw, Trophy, TicketCheck, Undo2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

type HistoryItem = AdminGetHistoryOutputType['history'][0];

export default function HistoryPanel() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [viewData, setViewData] = useState<AdminGetArchivedRegistrationsOutputType | null>(null);
  const [viewLoading, setViewLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminGetHistory({});
      setHistory(res.history);
      setLoaded(true);
    } catch { toast.error('Failed to load history'); }
    finally { setLoading(false); }
  };

  const handleView = async (item: HistoryItem) => {
    setViewLoading(true);
    setViewData(null);
    try {
      const res = await adminGetArchivedRegistrations({ historyId: item.id });
      setViewData(res);
    } catch { toast.error('Failed to load archived data'); }
    finally { setViewLoading(false); }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminDeleteHistory({ id });
      toast.success('History record deleted');
      setHistory(h => h.filter(r => r.id !== id));
    } catch { toast.error('Failed to delete'); }
  };

  const handleUnarchive = async (item: HistoryItem) => {
    try {
      const res = await adminUnarchiveEvent({ historyId: item.id });
      toast.success(`Restored "${res.title}" with ${res.registrationsRestored} registrations`);
      setHistory(h => h.filter(r => r.id !== item.id));
    } catch (e: any) { toast.error(e.message || 'Un-archive failed'); }
  };

  const handleDownloadCSV = async (item: HistoryItem) => {
    try {
      const res = await adminGetArchivedRegistrations({ historyId: item.id });
      const regs = res.registrations;
      if (regs.length === 0) { toast.error('No data to export'); return; }

      const headers = Object.keys(regs[0]);
      const escape = (val: any) => {
        const str = String(val ?? '').replace(/"/g, '""');
        return str.includes(',') || str.includes('\n') || str.includes('"') ? `"${str}"` : str;
      };
      const rows = regs.map(r => headers.map(h => escape(r[h])).join(','));
      const csv = [headers.join(','), ...rows].join('\n');
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = (item.title || 'archive').replace(/[^a-z0-9]/gi, '_').slice(0, 40);
      a.download = `BBB_Archive_${safeName}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV downloaded');
    } catch { toast.error('Failed to download'); }
  };

  if (!loaded) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <Archive size={40} className="text-muted-foreground" />
        <p className="text-muted-foreground">View archived registrations from completed events and tournaments.</p>
        <p className="text-xs text-muted-foreground max-w-md">To archive an event or tournament, go to the <strong>Events</strong> or <strong>Sports</strong> tab and click the <strong>Archive</strong> button on any completed item.</p>
        <Button onClick={load} disabled={loading}>{loading ? 'Loading...' : 'Load History'}</Button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-5">
        <p className="text-xs text-muted-foreground flex-1">
          Archived registrations from completed events and tournaments. Use the Archive button in the Events or Sports tabs to add items here.
        </p>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-1 shrink-0">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />Refresh
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : history.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Archive size={36} className="mx-auto mb-3 opacity-30" />
          <p>No archived history yet.</p>
          <p className="text-xs mt-1">Mark events or tournaments as completed and archive them to see them here.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {history.map(item => (
            <HistoryCard
              key={item.id}
              item={item}
              onView={() => handleView(item)}
              onDownload={() => handleDownloadCSV(item)}
              onDelete={() => handleDelete(item.id)}
              onUnarchive={() => handleUnarchive(item)}
            />
          ))}
        </div>
      )}

      {/* View Registrations Dialog */}
      {(viewData || viewLoading) && (
        <Dialog open onOpenChange={o => { if (!o) setViewData(null); }}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {viewData?.type === 'Tournament' ? <Trophy size={18} /> : <TicketCheck size={18} />}
                {viewData?.title ?? 'Loading...'} — Archived Registrations
              </DialogTitle>
            </DialogHeader>
            {viewLoading ? (
              <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
            ) : viewData && viewData.registrations.length === 0 ? (
              <p className="text-center py-10 text-muted-foreground">No registration data found.</p>
            ) : viewData ? (
              <ArchivedTable registrations={viewData.registrations} />
            ) : null}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function HistoryCard({ item, onView, onDownload, onDelete, onUnarchive }: {
  item: HistoryItem;
  onView: () => void;
  onDownload: () => void;
  onDelete: () => void;
  onUnarchive: () => void;
}) {
  const isEvent = item.type === 'Event';
  const [unarchiving, setUnarchiving] = useState(false);

  const handleUnarchive = async () => {
    setUnarchiving(true);
    try { await onUnarchive(); }
    finally { setUnarchiving(false); }
  };
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start gap-2">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${isEvent ? 'bg-blue-100 text-blue-600' : 'bg-purple-100 text-purple-600'}`}>
            {isEvent ? <CalendarDays size={18} /> : <Trophy size={18} />}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-foreground text-sm leading-tight truncate">{item.title}</h3>
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${isEvent ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
              {item.type}
            </span>
          </div>
        </div>

        <div className="space-y-1 text-xs text-muted-foreground">
          {item.eventDate && (
            <p className="flex items-center gap-1"><CalendarDays size={11} />{format(new Date(item.eventDate), 'MMM d, yyyy')}</p>
          )}
          {item.location && (
            <p className="flex items-center gap-1"><MapPin size={11} />{item.location}</p>
          )}
          <p className="flex items-center gap-1"><Users size={11} />{item.registrationCount ?? 0} registrations</p>
          {item.archivedAt && (
            <p className="flex items-center gap-1"><Archive size={11} />Archived {format(new Date(item.archivedAt), 'MMM d, yyyy')}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5 pt-1">
          <Button variant="outline" size="sm" className="flex-1 gap-1 text-xs h-8" onClick={onView}>
            <Eye size={12} />View
          </Button>
          <Button variant="outline" size="sm" className="flex-1 gap-1 text-xs h-8" onClick={onDownload}>
            <Download size={12} />CSV
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 w-8 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50" title="Restore registrations back to active">
                <Undo2 size={14} />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Un-archive &quot;{item.title}&quot;?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will restore {item.registrationCount ?? 0} registrations back into the active database and remove this history record. The original event/tournament must still exist.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleUnarchive} disabled={unarchiving}>
                  {unarchiving ? 'Restoring...' : 'Restore'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive">
                <Trash2 size={14} />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete archived record?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete the archived registration data for &quot;{item.title}&quot;. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={onDelete}>Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  );
}

function ArchivedTable({ registrations }: { registrations: Record<string, any>[] }) {
  if (registrations.length === 0) return null;
  const headers = Object.keys(registrations[0]).filter(h => h !== 'customResponses');
  const friendlyName = (h: string) => h.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());

  return (
    <div className="overflow-x-auto border border-border rounded-lg">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/50">
            {headers.map(h => (
              <th key={h} className="text-left text-xs font-semibold text-muted-foreground px-3 py-2 whitespace-nowrap">{friendlyName(h)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {registrations.map((r, i) => (
            <tr key={i} className="border-b border-border last:border-0 hover:bg-muted/30">
              {headers.map(h => (
                <td key={h} className="px-3 py-2 text-xs text-foreground whitespace-nowrap max-w-[200px] truncate">
                  {String(r[h] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
