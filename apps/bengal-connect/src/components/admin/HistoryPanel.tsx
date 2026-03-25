import { useState } from 'react';
import { adminGetHistory, adminArchivePastEvents, adminGetArchivedRegistrations, adminDeleteHistory } from 'zite-endpoints-sdk';
import type { AdminGetHistoryOutputType, AdminGetArchivedRegistrationsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Archive, Download, Eye, Trash2, CalendarDays, MapPin, Users, RefreshCw, Trophy, TicketCheck } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

type HistoryItem = AdminGetHistoryOutputType['history'][0];

export default function HistoryPanel() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [archiving, setArchiving] = useState(false);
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

  const handleArchive = async () => {
    setArchiving(true);
    try {
      const res = await adminArchivePastEvents({});
      if (res.archivedEvents === 0 && res.archivedTournaments === 0) {
        toast.info('No past events or tournaments to archive.');
      } else {
        toast.success(`Archived ${res.archivedEvents} events, ${res.archivedTournaments} tournaments (${res.totalRegistrationsArchived} registrations)`);
      }
      load();
    } catch { toast.error('Archive failed'); }
    finally { setArchiving(false); }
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

  const handleDownloadCSV = async (item: HistoryItem) => {
    setViewLoading(true);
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
    finally { setViewLoading(false); }
  };

  if (!loaded) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <Archive size={40} className="text-muted-foreground" />
        <p className="text-muted-foreground">View archived registrations from past events and tournaments.</p>
        <Button onClick={load} disabled={loading}>{loading ? 'Loading...' : 'Load History'}</Button>
      </div>
    );
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <Button onClick={handleArchive} disabled={archiving} className="gap-1.5">
          <Archive size={14} />
          {archiving ? 'Archiving...' : 'Archive Past Events'}
        </Button>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-1 ml-auto">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />Refresh
        </Button>
      </div>

      <p className="text-xs text-muted-foreground mb-4">
        Click "Archive Past Events" to extract registrations from all past events and tournaments into downloadable records, then clean up the database.
      </p>

      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : history.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Archive size={36} className="mx-auto mb-3 opacity-30" />
          <p>No archived history yet. Past events will appear here after archiving.</p>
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

function HistoryCard({ item, onView, onDownload, onDelete }: {
  item: HistoryItem;
  onView: () => void;
  onDownload: () => void;
  onDelete: () => void;
}) {
  const isEvent = item.type === 'Event';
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
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive">
                <Trash2 size={14} />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete archived record?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete the archived registration data for "{item.title}". This cannot be undone.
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
