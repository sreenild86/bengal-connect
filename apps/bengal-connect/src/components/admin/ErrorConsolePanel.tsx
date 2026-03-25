import { useState, useEffect, useRef, useCallback } from 'react';
import {
  superAdminGetErrorLogs, superAdminClearErrorLogs,
} from 'zite-endpoints-sdk';
import type { SuperAdminGetErrorLogsOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  RefreshCw, Search, Trash2, ChevronLeft, ChevronRight,
  AlertTriangle, AlertCircle, Info, Terminal, Pause, Play, Circle,
  ChevronDown, ChevronUp, Clock, User, Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useDebouncedCallback } from 'use-debounce';

type LogEntry = SuperAdminGetErrorLogsOutputType['logs'][0];

const SEVERITY_CONFIG = {
  Error: { icon: AlertCircle, cls: 'bg-destructive/10 text-destructive border-destructive/30', dotCls: 'bg-destructive' },
  Warning: { icon: AlertTriangle, cls: 'bg-amber-500/10 text-amber-600 border-amber-500/30', dotCls: 'bg-amber-500' },
  Info: { icon: Info, cls: 'bg-blue-500/10 text-blue-600 border-blue-500/30', dotCls: 'bg-blue-500' },
} as const;

function SeverityBadge({ severity }: { severity?: string }) {
  const s = (severity ?? 'Error') as keyof typeof SEVERITY_CONFIG;
  const config = SEVERITY_CONFIG[s] ?? SEVERITY_CONFIG.Error;
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${config.cls}`}>
      <Icon size={10} /> {severity ?? 'Error'}
    </span>
  );
}

/* ── Log Detail Row ── */
function LogRow({ log, isExpanded, onToggle }: { log: LogEntry; isExpanded: boolean; onToggle: () => void }) {
  const s = (log.severity ?? 'Error') as keyof typeof SEVERITY_CONFIG;
  const config = SEVERITY_CONFIG[s] ?? SEVERITY_CONFIG.Error;
  const timeStr = log.occurredAt
    ? (() => { try { return format(new Date(log.occurredAt), 'MMM d, h:mm:ss a'); } catch { return '—'; } })()
    : '—';

  return (
    <div className={`border rounded-lg overflow-hidden transition-colors ${isExpanded ? 'border-primary/40 shadow-sm' : 'border-border hover:border-primary/20'}`}>
      {/* Summary row */}
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-muted/30 transition-colors"
      >
        <div className={`w-2 h-2 rounded-full shrink-0 ${config.dotCls}`} />
        <SeverityBadge severity={log.severity} />
        <span className="text-xs font-mono font-semibold text-primary truncate max-w-[140px]">{log.endpoint ?? 'unknown'}</span>
        <span className="text-xs text-muted-foreground truncate flex-1">{log.errorMessage ?? '—'}</span>
        <span className="text-[10px] text-muted-foreground whitespace-nowrap hidden sm:inline">{timeStr}</span>
        {isExpanded ? <ChevronUp size={13} className="text-muted-foreground shrink-0" /> : <ChevronDown size={13} className="text-muted-foreground shrink-0" />}
      </button>

      {/* Expanded details */}
      {isExpanded && (
        <div className="border-t border-border bg-muted/20 px-3 py-3 space-y-3">
          {/* Meta row */}
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Clock size={10} /> {timeStr}</span>
            {log.userEmail && <span className="flex items-center gap-1"><User size={10} /> {log.userEmail}</span>}
            {log.httpStatus && <span className="flex items-center gap-1"><Zap size={10} /> HTTP {log.httpStatus}</span>}
          </div>

          {/* Error message */}
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Error Message</p>
            <div className="bg-background border border-border rounded-md px-3 py-2 text-sm font-mono text-destructive whitespace-pre-wrap break-all">
              {log.errorMessage ?? '—'}
            </div>
          </div>

          {/* Stack trace */}
          {log.stackTrace && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Stack Trace</p>
              <div className="bg-foreground/5 border border-border rounded-md px-3 py-2 text-[11px] font-mono text-foreground/70 whitespace-pre-wrap break-all max-h-48 overflow-y-auto">
                {log.stackTrace}
              </div>
            </div>
          )}

          {/* Request input */}
          {log.requestInput && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Request Input</p>
              <div className="bg-foreground/5 border border-border rounded-md px-3 py-2 text-[11px] font-mono text-foreground/70 whitespace-pre-wrap break-all max-h-32 overflow-y-auto">
                {log.requestInput}
              </div>
            </div>
          )}

          {/* User agent */}
          {log.userAgent && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">User Agent</p>
              <p className="text-[11px] font-mono text-muted-foreground break-all">{log.userAgent}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Main Console ── */
export default function ErrorConsolePanel() {
  const [data, setData] = useState<SuperAdminGetErrorLogsOutputType | null>(null);
  const [loading, setLoading] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [severity, setSeverity] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showClearDialog, setShowClearDialog] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [newCount, setNewCount] = useState(0);
  const prevCountRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isPollingRef = useRef(false);

  const fetchLogs = useCallback(async (p: number, ps: number, sev: string, q: string, isAutoRefresh = false) => {
    // Don't show loading spinner for auto-refresh polls — prevents flickering
    if (!isAutoRefresh) setLoading(true);
    // Skip if a poll is already in flight
    if (isAutoRefresh && isPollingRef.current) return;
    if (isAutoRefresh) isPollingRef.current = true;
    try {
      const res = await superAdminGetErrorLogs({
        page: p,
        pageSize: ps,
        severity: sev !== 'all' ? sev as 'Error' | 'Warning' | 'Info' : undefined,
        search: q || undefined,
      });
      // Track new errors
      if (prevCountRef.current > 0 && res.total > prevCountRef.current) {
        setNewCount(prev => prev + (res.total - prevCountRef.current));
      }
      prevCountRef.current = res.total;
      // Only update state if data actually changed (prevents flickering)
      setData(prev => {
        if (!prev) return res;
        const prevIds = prev.logs.map(l => l.id).join(',');
        const newIds = res.logs.map(l => l.id).join(',');
        if (prevIds === newIds && prev.total === res.total && prev.page === res.page) return prev;
        return res;
      });
    } catch {
      if (!isAutoRefresh) toast.error('Failed to fetch error logs');
    } finally {
      if (!isAutoRefresh) setLoading(false);
      if (isAutoRefresh) isPollingRef.current = false;
    }
  }, []);

  // Live polling
  useEffect(() => {
    if (isLive) {
      fetchLogs(page, pageSize, severity, search, false);
      intervalRef.current = setInterval(() => {
        fetchLogs(page, pageSize, severity, search, true);
      }, 5000); // poll every 5s
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isLive, page, pageSize, severity, search, fetchLogs]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q);
    setPage(1);
    if (data) fetchLogs(1, pageSize, severity, q);
  }, 400);

  const handleSearchInput = (val: string) => {
    setSearchInput(val);
    debouncedSearch(val);
  };

  const startLive = () => {
    setIsLive(true);
    setNewCount(0);
  };

  const stopLive = () => setIsLive(false);

  const handlePageChange = (p: number) => {
    setPage(p);
    fetchLogs(p, pageSize, severity, search);
  };

  const handleSeverityChange = (s: string) => {
    setSeverity(s);
    setPage(1);
    fetchLogs(1, pageSize, s, search);
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      const res = await superAdminClearErrorLogs({});
      toast.success(`Cleared ${res.deleted} error log${res.deleted !== 1 ? 's' : ''}`);
      setShowClearDialog(false);
      prevCountRef.current = 0;
      setNewCount(0);
      fetchLogs(1, pageSize, severity, search);
    } catch {
      toast.error('Failed to clear logs');
    } finally {
      setClearing(false);
    }
  };

  const refresh = () => {
    setNewCount(0);
    fetchLogs(page, pageSize, severity, search);
  };

  const logs = data?.logs ?? [];
  const errorCount = data?.total ?? 0;

  // Not started yet — show launch screen
  if (!data && !loading) {
    return (
      <Card className="border-2 border-dashed border-primary/30">
        <CardContent className="py-16 flex flex-col items-center justify-center text-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-foreground/5 flex items-center justify-center border border-border">
            <Terminal size={28} className="text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-foreground">Live Error Console</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-md">
              Monitor API errors, exceptions, and frontend crashes in real-time.
              Click below to start live debugging — the console will auto-refresh every 5 seconds.
            </p>
          </div>
          <Button size="lg" onClick={startLive} className="gap-2">
            <Play size={16} /> Start Live Debugging
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Console header bar */}
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex items-center gap-3">
          {/* Live indicator */}
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold ${
            isLive
              ? 'bg-destructive/10 text-destructive border-destructive/30'
              : 'bg-muted text-muted-foreground border-border'
          }`}>
            {isLive && <Circle size={8} className="fill-destructive text-destructive animate-pulse" />}
            {isLive ? 'LIVE' : 'PAUSED'}
          </div>

          {isLive ? (
            <Button size="sm" variant="outline" onClick={stopLive} className="h-8 text-xs gap-1.5">
              <Pause size={12} /> Pause
            </Button>
          ) : (
            <Button size="sm" onClick={startLive} className="h-8 text-xs gap-1.5">
              <Play size={12} /> Resume Live
            </Button>
          )}

          <Button size="sm" variant="outline" onClick={refresh} disabled={loading} className="h-8 text-xs gap-1.5">
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Error count */}
          <Badge variant="outline" className="text-xs gap-1.5 py-1">
            <AlertCircle size={11} /> {errorCount} total
          </Badge>
          {newCount > 0 && (
            <Badge className="bg-destructive text-destructive-foreground text-xs animate-pulse gap-1">
              +{newCount} new
            </Badge>
          )}

          {/* Clear all */}
          {errorCount > 0 && (
            <Button size="sm" variant="outline" onClick={() => setShowClearDialog(true)} className="h-8 text-xs gap-1.5 text-destructive hover:text-destructive">
              <Trash2 size={12} /> Clear All
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search endpoint, error, user…"
            value={searchInput}
            onChange={e => handleSearchInput(e.target.value)}
            className="pl-8 h-8 text-sm font-mono"
          />
        </div>
        <Select value={severity} onValueChange={handleSeverityChange}>
          <SelectTrigger className="h-8 w-[120px] text-xs">
            <SelectValue placeholder="Severity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Severity</SelectItem>
            <SelectItem value="Error">🔴 Error</SelectItem>
            <SelectItem value="Warning">🟡 Warning</SelectItem>
            <SelectItem value="Info">🔵 Info</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Log entries */}
      {loading && logs.length === 0 ? (
        <div className="space-y-2">
          {Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
        </div>
      ) : logs.length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center text-center gap-3 text-muted-foreground">
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
              <Terminal size={20} className="opacity-40" />
            </div>
            <p className="text-sm font-medium">No errors logged yet</p>
            <p className="text-xs">Errors and exceptions will appear here in real-time when they occur.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {logs.map(log => (
            <LogRow
              key={log.id}
              log={log}
              isExpanded={expandedId === log.id}
              onToggle={() => setExpandedId(expandedId === log.id ? null : log.id)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground pt-2">
          <span>
            Showing {((data.page - 1) * data.pageSize) + 1}–{Math.min(data.page * data.pageSize, data.total)} of {data.total}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => handlePageChange(data.page - 1)} disabled={data.page <= 1}>
              <ChevronLeft size={13} />
            </Button>
            <span className="px-2">{data.page} / {data.totalPages}</span>
            <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => handlePageChange(data.page + 1)} disabled={data.page >= data.totalPages}>
              <ChevronRight size={13} />
            </Button>
          </div>
        </div>
      )}

      {/* Clear confirmation */}
      <AlertDialog open={showClearDialog} onOpenChange={v => !clearing && setShowClearDialog(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 size={16} /> Clear All Error Logs?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all {errorCount} error log{errorCount !== 1 ? 's' : ''}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={clearing}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleClear} disabled={clearing} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {clearing ? 'Clearing…' : 'Clear All Logs'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
