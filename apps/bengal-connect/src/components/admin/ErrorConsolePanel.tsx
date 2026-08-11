import { useState, useEffect, useRef, useCallback } from 'react';
import {
  superAdminGetErrorLogs, superAdminClearErrorLogs,
} from 'zitejs/api';
import type { SuperAdminGetErrorLogsOutputType } from 'zitejs/api';
import { Card, CardContent } from '@project/components/ui/card';
import { Button } from '@project/components/ui/button';
import { Badge } from '@project/components/ui/badge';
import { Input } from '@project/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Skeleton } from '@project/components/ui/skeleton';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import {
  RefreshCw, Search, Trash2, ChevronLeft, ChevronRight,
  AlertTriangle, AlertCircle, Info, Terminal, Pause, Play, Circle,
  ChevronDown, ChevronUp, Clock, User, Zap, Globe, Filter,
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useDebouncedCallback } from 'use-debounce';

type LogEntry = SuperAdminGetErrorLogsOutputType['logs'][0];

const SEVERITY_CONFIG = {
  Error: { icon: AlertCircle, cls: 'bg-destructive/10 text-destructive border-destructive/30', dotCls: 'bg-destructive' },
  Warning: { icon: AlertTriangle, cls: 'bg-amber-500/10 text-amber-600 border-amber-500/30', dotCls: 'bg-amber-500' },
  Info: { icon: Info, cls: 'bg-sky-500/10 text-sky-600 border-sky-500/30', dotCls: 'bg-sky-500' },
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

function UserBadge({ email }: { email?: string }) {
  if (!email || !email.trim()) {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground border border-border">
        <Globe size={9} /> Public
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary border border-primary/20 max-w-[140px] truncate">
      <User size={9} className="shrink-0" /> {email}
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
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-muted/30 transition-colors"
      >
        <div className={`w-2 h-2 rounded-full shrink-0 ${config.dotCls}`} />
        <SeverityBadge severity={log.severity} />
        <UserBadge email={log.userEmail} />
        <span className="text-xs font-mono font-semibold text-primary truncate max-w-[140px]">{log.endpoint ?? 'unknown'}</span>
        <span className="text-xs text-muted-foreground truncate flex-1">{log.errorMessage ?? '—'}</span>
        <span className="text-[10px] text-muted-foreground whitespace-nowrap hidden sm:inline">{timeStr}</span>
        {isExpanded ? <ChevronUp size={13} className="text-muted-foreground shrink-0" /> : <ChevronDown size={13} className="text-muted-foreground shrink-0" />}
      </button>

      {isExpanded && (
        <div className="border-t border-border bg-muted/20 px-3 py-3 space-y-3">
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Clock size={10} /> {timeStr}</span>
            <span className="flex items-center gap-1">
              {log.userEmail ? <><User size={10} /> {log.userEmail}</> : <><Globe size={10} /> Public (unauthenticated)</>}
            </span>
            {log.httpStatus && <span className="flex items-center gap-1"><Zap size={10} /> HTTP {log.httpStatus}</span>}
          </div>

          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Error Message</p>
            <div className="bg-background border border-border rounded-md px-3 py-2 text-sm font-mono text-destructive whitespace-pre-wrap break-all">
              {log.errorMessage ?? '—'}
            </div>
          </div>

          {log.stackTrace && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Stack Trace</p>
              <div className="bg-foreground/5 border border-border rounded-md px-3 py-2 text-[11px] font-mono text-foreground/70 whitespace-pre-wrap break-all max-h-48 overflow-y-auto">
                {log.stackTrace}
              </div>
            </div>
          )}

          {log.requestInput && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Request Input</p>
              <div className="bg-foreground/5 border border-border rounded-md px-3 py-2 text-[11px] font-mono text-foreground/70 whitespace-pre-wrap break-all max-h-32 overflow-y-auto">
                {log.requestInput}
              </div>
            </div>
          )}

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
  const [pageSize] = useState(25);
  const [severity, setSeverity] = useState<string>('all');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showClearDialog, setShowClearDialog] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [newCount, setNewCount] = useState(0);
  const prevCountRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isPollingRef = useRef(false);
  const [uniqueUsers, setUniqueUsers] = useState<string[]>([]);

  const fetchLogs = useCallback(async (p: number, ps: number, sev: string, q: string, userEmail: string, isAutoRefresh = false) => {
    if (!isAutoRefresh) setLoading(true);
    if (isAutoRefresh && isPollingRef.current) return;
    if (isAutoRefresh) isPollingRef.current = true;

    try {
      const res = await superAdminGetErrorLogs({
        page: p,
        pageSize: ps,
        severity: sev !== 'all' ? sev as 'Error' | 'Warning' | 'Info' : undefined,
        search: q || undefined,
        userEmail: userEmail !== 'all' ? userEmail : undefined,
      });

      if (prevCountRef.current > 0 && res.total > prevCountRef.current) {
        setNewCount(prev => prev + (res.total - prevCountRef.current));
      }
      prevCountRef.current = res.total;

      // Update unique users list
      if (res.uniqueUsers && res.uniqueUsers.length > 0) {
        setUniqueUsers(res.uniqueUsers);
      }

      // Only update if data changed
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
      fetchLogs(page, pageSize, severity, search, userFilter, false);
      intervalRef.current = setInterval(() => {
        fetchLogs(page, pageSize, severity, search, userFilter, true);
      }, 5000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isLive, page, pageSize, severity, search, userFilter, fetchLogs]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q);
    setPage(1);
  }, 400);

  const handleSearchInput = (val: string) => {
    setSearchInput(val);
    debouncedSearch(val);
  };

  const startLive = () => {
    setIsLive(true);
    setNewCount(0);
    // Immediately fetch on start
    fetchLogs(1, pageSize, severity, search, userFilter, false);
  };

  const stopLive = () => setIsLive(false);

  const handlePageChange = (p: number) => {
    setPage(p);
    fetchLogs(p, pageSize, severity, search, userFilter, false);
  };

  const handleSeverityChange = (s: string) => {
    setSeverity(s);
    setPage(1);
    fetchLogs(1, pageSize, s, search, userFilter, false);
  };

  const handleUserFilterChange = (u: string) => {
    setUserFilter(u);
    setPage(1);
    fetchLogs(1, pageSize, severity, search, u, false);
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      const res = await superAdminClearErrorLogs({});
      toast.success(`Cleared ${res.deleted} error log${res.deleted !== 1 ? 's' : ''}`);
      setShowClearDialog(false);
      prevCountRef.current = 0;
      setNewCount(0);
      setUniqueUsers([]);
      fetchLogs(1, pageSize, severity, search, userFilter, false);
    } catch {
      toast.error('Failed to clear logs');
    } finally {
      setClearing(false);
    }
  };

  const refresh = () => {
    setNewCount(0);
    fetchLogs(page, pageSize, severity, search, userFilter, false);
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
              Monitor API errors, warnings, and info logs in real-time — from both public (unauthenticated) and logged-in user API hits.
              Filter by severity, user account, or search text. Auto-refreshes every 5 seconds.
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
              <Play size={12} /> Resume
            </Button>
          )}

          <Button size="sm" variant="outline" onClick={refresh} disabled={loading} className="h-8 text-xs gap-1.5">
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="text-xs gap-1.5 py-1">
            <AlertCircle size={11} /> {errorCount} total
          </Badge>
          {newCount > 0 && (
            <Badge className="bg-destructive text-destructive-foreground text-xs animate-pulse gap-1">
              +{newCount} new
            </Badge>
          )}
          {errorCount > 0 && (
            <Button size="sm" variant="outline" onClick={() => setShowClearDialog(true)} className="h-8 text-xs gap-1.5 text-destructive hover:text-destructive">
              <Trash2 size={12} /> Clear All
            </Button>
          )}
        </div>
      </div>

      {/* Filters row */}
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

        {/* Severity filter */}
        <Select value={severity} onValueChange={handleSeverityChange}>
          <SelectTrigger className="h-8 w-[130px] text-xs">
            <SelectValue placeholder="Severity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Severity</SelectItem>
            <SelectItem value="Error">🔴 Error</SelectItem>
            <SelectItem value="Warning">🟡 Warning</SelectItem>
            <SelectItem value="Info">🔵 Info</SelectItem>
          </SelectContent>
        </Select>

        {/* User filter */}
        <Select value={userFilter} onValueChange={handleUserFilterChange}>
          <SelectTrigger className="h-8 w-[200px] text-xs">
            <div className="flex items-center gap-1.5 truncate">
              <Filter size={11} className="shrink-0 text-muted-foreground" />
              <span className="truncate">
                {userFilter === 'all' ? 'All Users' : userFilter === '__public__' ? 'Public (no login)' : userFilter}
              </span>
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            <SelectItem value="__public__">
              <span className="flex items-center gap-1.5"><Globe size={11} /> Public (unauthenticated)</span>
            </SelectItem>
            {uniqueUsers.map(email => (
              <SelectItem key={email} value={email}>
                <span className="flex items-center gap-1.5"><User size={11} /> {email}</span>
              </SelectItem>
            ))}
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
            <p className="text-sm font-medium">
              {severity !== 'all' || userFilter !== 'all' || search
                ? 'No logs match the current filters'
                : 'No errors logged yet'}
            </p>
            <p className="text-xs">
              {severity !== 'all' || userFilter !== 'all' || search
                ? 'Try adjusting your severity, user, or search filters.'
                : 'Errors, warnings, and info logs will appear here in real-time.'}
            </p>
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
