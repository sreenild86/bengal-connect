import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getTelemetry } from 'zite-endpoints-sdk';
import type { GetTelemetryOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend,
} from 'recharts';
import {
  Activity, Eye, TrendingUp, Home, Megaphone, Images, BookOpen,
  Users, UserCircle, FileText, ClipboardList, CalendarDays,
  Monitor, Smartphone, Tablet, Globe, Chrome, RefreshCw,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

type TelemetryData = GetTelemetryOutputType;
type Record_ = TelemetryData['records'][0];

const PAGE_ICONS: Record<string, React.ReactNode> = {
  'Home': <Home size={12} />, 'Events': <CalendarDays size={12} />,
  'Event Detail': <CalendarDays size={12} />, 'Announcements': <Megaphone size={12} />,
  'Gallery': <Images size={12} />, 'Stories': <BookOpen size={12} />,
  'Member Directory': <Users size={12} />, 'Profile': <UserCircle size={12} />,
  'My Submissions': <ClipboardList size={12} />, 'Form': <FileText size={12} />,
};

const DEVICE_ICONS: Record<string, React.ReactNode> = {
  Desktop: <Monitor size={13} />, Mobile: <Smartphone size={13} />, Tablet: <Tablet size={13} />,
};

const PIE_COLORS = [
  'hsl(var(--primary))', 'hsl(var(--primary) / 0.7)', 'hsl(var(--primary) / 0.5)',
  'hsl(var(--primary) / 0.35)', 'hsl(var(--muted-foreground) / 0.4)',
];

function MiniBar({ label, count, max, icon }: { label: string; count: number; max: number; icon?: React.ReactNode }) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  return (
    <div className="flex items-center gap-2 py-1">
      {icon && <span className="text-muted-foreground shrink-0">{icon}</span>}
      <span className="text-xs text-foreground truncate flex-1 min-w-0">{label}</span>
      <div className="w-20 shrink-0">
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
      </div>
      <span className="text-xs font-semibold text-foreground w-6 text-right shrink-0">{count}</span>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">{children}</p>;
}

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-border bg-card p-4 ${className}`}>
      {children}
    </div>
  );
}

function CustomBarTooltip({ active, payload }: { active?: boolean; payload?: { payload: { label: string; count: number } }[] }) {
  if (!active || !payload?.length) return null;
  const { label, count } = payload[0].payload;
  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-foreground">{label}</p>
      <p className="text-muted-foreground">{count} view{count !== 1 ? 's' : ''}</p>
    </div>
  );
}

function CustomPieTooltip({ active, payload }: { active?: boolean; payload?: { name: string; value: number }[] }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-foreground">{payload[0].name}</p>
      <p className="text-muted-foreground">{payload[0].value} events</p>
    </div>
  );
}

function StatPill({ label, value, icon }: { label: string; value: number | string; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">{icon}</div>
      <div>
        <p className="text-2xl font-bold text-foreground leading-none">{value}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5 uppercase tracking-wide">{label}</p>
      </div>
    </div>
  );
}

export default function TelemetryPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [data, setData] = useState<TelemetryData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  const load = () => {
    setLoading(true);
    getTelemetry({})
      .then(setData)
      .catch(() => toast.error('Failed to load telemetry'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user?.role === 'Admin') load();
  }, [user]);

  if (isLoading || !user) return null;
  if (user.role !== 'Admin') {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <p className="text-muted-foreground">Access denied. Admins only.</p>
      </div>
    );
  }

  const chartData = (data?.uniquePages ?? []).slice(0, 8).map(p => ({ label: p.label, count: p.count }));
  const deviceData = (data?.devices ?? []).map((d, i) => ({ name: d.label, value: d.count, color: PIE_COLORS[i] }));

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-primary/10">
            <Activity size={18} className="text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground leading-none">Analytics</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Public &amp; member pages · admin excluded</p>
          </div>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border border-border rounded-lg px-3 py-2 bg-card hover:bg-muted/40 transition-colors"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
          <div className="grid grid-cols-2 gap-3">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>
          <Skeleton className="h-52 rounded-xl" />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Stat pills */}
          <div className="grid grid-cols-3 gap-3">
            <StatPill icon={<Eye size={16} />} label="Page Views" value={(data?.pageViews ?? 0).toLocaleString()} />
            <StatPill icon={<Activity size={16} />} label="Total Events" value={(data?.totalCount ?? 0).toLocaleString()} />
            <StatPill icon={<TrendingUp size={16} />} label="Unique Pages" value={data?.uniquePages.length ?? 0} />
          </div>

          {/* Middle row: chart + device pie + system info */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Views by page bar chart */}
            <Panel className="md:col-span-2">
              <SectionTitle>Views by Page</SectionTitle>
              {chartData.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">No data yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={chartData} margin={{ top: 2, right: 0, left: -20, bottom: 0 }}>
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomBarTooltip />} cursor={{ fill: 'hsl(var(--muted)/0.4)' }} />
                    <Bar dataKey="count" radius={[5, 5, 0, 0]}>
                      {chartData.map((_, i) => (
                        <Cell key={i} fill={`hsl(var(--primary) / ${Math.max(0.3, 1 - i * 0.08)})`} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Panel>

            {/* Device breakdown pie */}
            <Panel>
              <SectionTitle>Device Types</SectionTitle>
              {deviceData.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">No data yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={deviceData} cx="50%" cy="45%" outerRadius={60} dataKey="value" nameKey="name">
                      {deviceData.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      formatter={(value) => <span className="text-[11px] text-foreground">{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Panel>
          </div>

          {/* System details row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* Browsers */}
            <Panel>
              <SectionTitle>Browsers</SectionTitle>
              <div className="space-y-0.5">
                {(data?.browsers ?? []).slice(0, 6).map(b => (
                  <MiniBar key={b.label} label={b.label} count={b.count}
                    max={data?.browsers[0]?.count ?? 1}
                    icon={<Chrome size={12} />}
                  />
                ))}
              </div>
            </Panel>

            {/* OS */}
            <Panel>
              <SectionTitle>Operating System</SectionTitle>
              <div className="space-y-0.5">
                {(data?.operatingSystems ?? []).slice(0, 6).map(o => (
                  <MiniBar key={o.label} label={o.label} count={o.count}
                    max={data?.operatingSystems[0]?.count ?? 1}
                    icon={DEVICE_ICONS[o.label === 'iOS' || o.label === 'Android' ? 'Mobile' : o.label === 'Windows' || o.label === 'macOS' || o.label === 'Linux' ? 'Desktop' : 'Desktop'] ?? <Monitor size={12} />}
                  />
                ))}
              </div>
            </Panel>

            {/* Referrers */}
            <Panel>
              <SectionTitle>Traffic Sources</SectionTitle>
              <div className="space-y-0.5">
                {(data?.referrers ?? []).slice(0, 6).map(r => (
                  <MiniBar key={r.label} label={r.label} count={r.count}
                    max={data?.referrers[0]?.count ?? 1}
                    icon={<Globe size={12} />}
                  />
                ))}
              </div>
            </Panel>

            {/* Page breakdown compact */}
            <Panel>
              <SectionTitle>Top Pages</SectionTitle>
              <div className="space-y-0.5">
                {(data?.uniquePages ?? []).slice(0, 6).map(p => (
                  <MiniBar key={p.page} label={p.label} count={p.count}
                    max={data?.uniquePages[0]?.count ?? 1}
                    icon={PAGE_ICONS[p.label] ?? <FileText size={12} />}
                  />
                ))}
              </div>
            </Panel>
          </div>

          {/* Recent activity feed — compact, info-rich */}
          <Panel>
            <SectionTitle>Recent Activity · last 50 events</SectionTitle>
            {(data?.records ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">No telemetry data yet.</p>
            ) : (
              <div className="divide-y divide-border -mx-4">
                {(data?.records ?? []).map((r: Record_) => (
                  <div key={r.id} className="flex items-center gap-3 px-4 py-2 hover:bg-muted/20 transition-colors">
                    <span className="text-primary shrink-0">{PAGE_ICONS[r.pageLabel ?? ''] ?? <Activity size={12} />}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-medium text-foreground">{r.pageLabel ?? r.page ?? '—'}</span>
                        <span className="text-[10px] text-muted-foreground font-mono hidden sm:inline">{r.page}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {r.device && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                            {DEVICE_ICONS[r.device] ?? <Monitor size={10} />} {r.device}
                          </span>
                        )}
                        {r.browser && (
                          <span className="text-[10px] text-muted-foreground">· {r.browser}</span>
                        )}
                        {r.os && (
                          <span className="text-[10px] text-muted-foreground">· {r.os}</span>
                        )}
                        {r.referrerLabel && r.referrerLabel !== 'Direct' && (
                          <span className="text-[10px] text-muted-foreground">· via {r.referrerLabel}</span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="text-[10px] text-muted-foreground">
                        {r.timestamp ? formatDistanceToNow(new Date(r.timestamp), { addSuffix: true }) : '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
