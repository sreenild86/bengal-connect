import { useState, useCallback, useEffect } from 'react';
import { adminGetEventRegistrations, adminGetHistory, adminGetArchivedRegistrations } from 'zitejs/api';
import type { AdminGetEventRegistrationsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Skeleton } from '@project/components/ui/skeleton';
import { Download, RefreshCw, CalendarDays, Users, Archive } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import AdminTable from '@/components/admin/AdminTable';
import { useDebouncedCallback } from 'use-debounce';

type Registration = AdminGetEventRegistrationsOutputType['registrations'][0];
type EventOption = AdminGetEventRegistrationsOutputType['events'][0];
type ArchivedEvent = { id: string; title: string; type: string; registrationCount?: number };

const REG_COLUMNS = ['fullName', 'noOfPeople', 'food', 'youAreAccompaniedWithIfAny', 'status', 'registeredAt'];
const REG_LABELS: Record<string, string> = {
  fullName: 'Name:',
  noOfPeople: 'No of People:',
  food: 'Food:',
  youAreAccompaniedWithIfAny: 'Your Partner:',
  status: 'Status:',
  registeredAt: 'Registered At:',
  customResponses: 'Custom Responses',
};

export default function EventRegistrationsAdminPanel() {
  const [events, setEvents] = useState<EventOption[]>([]);
  const [archivedEvents, setArchivedEvents] = useState<ArchivedEvent[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [archivedRows, setArchivedRows] = useState<Record<string, any>[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [isViewingArchive, setIsViewingArchive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');

  const fetchData = useCallback(async (eventId: string, p: number, ps: number, q: string) => {
    setLoading(true);
    setIsViewingArchive(false);
    setArchivedRows([]);
    try {
      const [res, historyRes] = await Promise.all([
        adminGetEventRegistrations({
          eventId: eventId && eventId !== 'all' ? eventId : undefined,
          page: p, pageSize: ps, search: q || undefined,
        }),
        archivedEvents.length === 0 ? adminGetHistory({}) : Promise.resolve(null),
      ]);
      setEvents(res.events);
      setRegistrations(res.registrations);
      setPage(res.page);
      setPageSize(res.pageSize);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      if (historyRes) {
        setArchivedEvents(historyRes.history.filter(h => h.type === 'Event').map(h => ({
          id: h.id, title: h.title, type: h.type, registrationCount: h.registrationCount,
        })));
      }
      setLoaded(true);
    } catch {
      toast.error('Failed to load registrations');
    } finally {
      setLoading(false);
    }
  }, [archivedEvents.length]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q); setPage(1); fetchData(selectedEventId, 1, pageSize, q);
  }, 400);

  const handleEventChange = async (val: string) => {
    setSelectedEventId(val);
    setSearch(''); setSearchInput(''); setPage(1);

    // Check if it's an archived event
    const archived = archivedEvents.find(a => a.id === val);
    if (archived) {
      setLoading(true);
      setIsViewingArchive(true);
      setRegistrations([]);
      try {
        const res = await adminGetArchivedRegistrations({ historyId: val });
        setArchivedRows(res.registrations);
      } catch { toast.error('Failed to load archived data'); }
      finally { setLoading(false); }
      return;
    }

    setIsViewingArchive(false);
    setArchivedRows([]);
    fetchData(val, 1, pageSize, '');
  };

  const exportToExcel = () => {
    const dataToExport = isViewingArchive ? archivedRows : registrations;
    if (dataToExport.length === 0) { toast.error('No registrations to export.'); return; }

    const selectedEvent = events.find(e => e.id === selectedEventId);
    const archivedEvent = archivedEvents.find(a => a.id === selectedEventId);
    const selectedEventName = selectedEvent?.eventTitle ?? archivedEvent?.title ?? 'All Events';

    if (isViewingArchive) {
      const headers = Object.keys(archivedRows[0]).filter(h => h !== 'customResponses');
      const escape = (val: any) => {
        const str = String(val ?? '').replace(/"/g, '""');
        return str.includes(',') || str.includes('\n') || str.includes('"') ? `"${str}"` : str;
      };
      const rows = archivedRows.map(r => headers.map(h => escape(r[h])).join(','));
      const csv = [headers.join(','), ...rows].join('\n');
      downloadCSV(csv, selectedEventName);
    } else {
      const headers = ['Full Name', 'No of People', 'Food', 'Event', 'Status', 'Registered At', 'Custom Responses'];
      const escape = (val?: string) => {
        if (!val) return '';
        const str = String(val).replace(/"/g, '""');
        return str.includes(',') || str.includes('\n') || str.includes('"') ? `"${str}"` : str;
      };
      const rows = registrations.map(r => [
        escape(r.fullName), escape(r.noOfPeople), escape(r.customResponses ? JSON.parse(r.customResponses).food : ''), escape(r.customResponses ? JSON.parse(r.customResponses).youAreAccompaniedWithIfAny : ''),
        escape(r.status),
        escape(r.registeredAt ? format(new Date(r.registeredAt), 'yyyy-MM-dd HH:mm') : undefined),
        escape(r.customResponses),
      ].join(','));
      const csv = [headers.join(','), ...rows].join('\n');
      downloadCSV(csv, selectedEventName);
    }
  };

  const downloadCSV = (csv: string, name: string) => {
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = name.replace(/[^a-z0-9]/gi, '_').slice(0, 40);
    a.download = `BBB_Registrations_${safeName}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported registrations`);
  };

  if (!loaded) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <CalendarDays size={40} className="text-muted-foreground" />
        <p className="text-muted-foreground">Click below to load event registrations.</p>
        <Button onClick={() => fetchData('all', 1, pageSize, '')} disabled={loading}>
          {loading ? 'Loading...' : 'Load Registrations'}
        </Button>
      </div>
    );
  }

  const totalCount = isViewingArchive ? archivedRows.length : total;
  const selectedEventName = events.find(e => e.id === selectedEventId)?.eventTitle
    ?? archivedEvents.find(a => a.id === selectedEventId)?.title;

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="flex-1 min-w-[200px] max-w-xs">
          <Select value={selectedEventId} onValueChange={handleEventChange}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by event..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Events</SelectItem>
              {events.map(e => (
                <SelectItem key={e.id} value={e.id}>{e.eventTitle ?? '—'}</SelectItem>
              ))}
              {archivedEvents.length > 0 && (
                <>
                  <div className="px-2 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1 mt-1 border-t border-border pt-2">
                    <Archive size={10} /> Archived
                  </div>
                  {archivedEvents.map(a => (
                    <SelectItem key={a.id} value={a.id}>📦 {a.title}</SelectItem>
                  ))}
                </>
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-sm text-muted-foreground flex items-center gap-1">
            <Users size={14} />{totalCount} registrations
            {isViewingArchive && <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full ml-1">Archived</span>}
          </span>
          <Button variant="outline" size="sm" onClick={exportToExcel} disabled={totalCount === 0}>
            <Download size={14} className="mr-1" />Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => fetchData(selectedEventId, page, pageSize, search)} disabled={loading}>
            <RefreshCw size={14} className={`mr-1 ${loading ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </div>
      </div>

      {selectedEventName && (
        <p className="text-sm font-medium mb-3">
          Showing: <span className="text-primary">{selectedEventName}</span>
          {isViewingArchive && <span className="text-xs text-amber-600 ml-2">(from archive)</span>}
        </p>
      )}

      {!registrations.length && !archivedRows.length && loading ? (
        <div className="space-y-2">
          {Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}
        </div>
      ) : isViewingArchive ? (
        archivedRows.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Archive size={36} className="mx-auto mb-3 opacity-30" />
            No archived registrations found.
          </div>
        ) : (
          <ArchivedRegTable rows={archivedRows} />
        )
      ) : (
        <AdminTable
          rows={registrations.map(r => ({ ...r } as Record<string, unknown>))}
          columns={REG_COLUMNS}
          labels={REG_LABELS}
          readOnly
          searchPlaceholder="Search registrations…"
          serverPagination={{
            page, totalPages, total, pageSize, search: searchInput, loading,
            onPageChange: p => { setPage(p); fetchData(selectedEventId, p, pageSize, search); },
            onPageSizeChange: ps => { setPageSize(ps); setPage(1); fetchData(selectedEventId, 1, ps, search); },
            onSearchChange: q => { setSearchInput(q); debouncedSearch(q); },
          }}
        />
      )}
    </div>
  );
}

function ArchivedRegTable({ rows }: { rows: Record<string, any>[] }) {
  if (rows.length === 0) return null;
  const headers = Object.keys(rows[0]).filter(h => h !== 'customResponses');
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
          {rows.map((r, i) => (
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
