import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getTelemetry } from 'zite-endpoints-sdk';
import type { GetTelemetryOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend,
} from 'recharts';
import { Activity, Eye, TrendingUp, RefreshCw, Globe, Monitor, Smartphone, Tablet, Chrome } from 'lucide-react';
import { toast } from 'sonner';

type TelemetryData = GetTelemetryOutputType;

const DEVICE_ICONS: Record<string, React.ReactNode> = {
  Desktop: <Monitor size={12} />,
  Mobile: <Smartphone size={12} />,
  Tablet: <Tablet size={12} />,
};

const PIE_COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--primary) / 0.7)',
  'hsl(var(--primary) / 0.5)',
  'hsl(var(--primary) / 0.35)',
  'hsl(var(--muted-foreground) / 0.4)',
];

function MiniBar({ label, count, max, icon }: { label: string; count: number; max: number; icon?: React.ReactNode }) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  return (
    <div className="flex items-center gap-2 py-1">
      {icon && <span className="text-muted-foreground shrink-0">{icon}</span>}
      <span className="text-xs text-foreground truncate flex-1 min-w-0">{label}</span>
      <div className="w-16 shrink-0">
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
      </div>
      <span className="text-xs font-bold text-foreground w-7 text-right shrink-0">{count}</span>
    </div>
  );
}

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-border bg-card p-4 ${className}`}>{children}</div>;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-3">{children}</p>;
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

function PageHitCard({ emoji, label, count, max }: { emoji: string; label: string; count: number; max: number }) {
  const pct = max > 0 ? Math.min((count / max) * 100, 100) : 0;
  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl leading-none">{emoji}</span>
          <span className="text-sm font-semibold text-foreground leading-tight">{label}</span>
        </div>
        <span className="text-2xl font-bold text-foreground tabular-nums shrink-0">{count.toLocaleString()}</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[11px] text-muted-foreground">{count === 0 ? 'No visits yet' : `${count} page hit${count !== 1 ? 's' : ''}`}</p>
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
    if (user?.role === 'Admin' || user?.role === 'Super Admin') load();
  }, [user]);

  if (isLoading || !user) return null;
  if (user.role !== 'Admin' && user.role !== 'Super Admin') {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <p className="text-muted-foreground">Access denied. Admins only.</p>
      </div>
    );
  }

  const chartData = (data?.keyPages ?? []).map(p => ({ label: p.label, count: p.count }));
  const deviceData = (data?.devices ?? []).map((d, i) => ({ name: d.label, value: d.count, color: PIE_COLORS[i] }));
  const maxHit = Math.max(...(data?.keyPages ?? []).map(p => p.count), 1);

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
            <p className="text-xs text-muted-foreground mt-0.5">Page-view tracking · Admin pages excluded</p>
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
          <div className="grid grid-cols-3 gap-3">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{Array(8).fill(0).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
          <div className="grid md:grid-cols-3 gap-4">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-52 rounded-xl" />)}</div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Top stat pills */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: <Eye size={16} />, label: 'Total Page Views', value: (data?.pageViews ?? 0).toLocaleString() },
              { icon: <Activity size={16} />, label: 'Total Events', value: (data?.totalCount ?? 0).toLocaleString() },
              { icon: <TrendingUp size={16} />, label: 'Unique Pages', value: data?.uniquePages.length ?? 0 },
            ].map(s => (
              <div key={s.label} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
                <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">{s.icon}</div>
                <div>
                  <p className="text-xl font-bold text-foreground leading-none">{s.value}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 uppercase tracking-wide">{s.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* ── KEY PAGE HIT COUNTERS ── */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-3 px-0.5">
              Page Hit Counters
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(data?.keyPages ?? []).map(p => (
                <PageHitCard key={p.path} emoji={p.emoji} label={p.label} count={p.count} max={maxHit} />
              ))}
            </div>
          </div>

          {/* ── CHART + DEVICE PIE ── */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Panel className="md:col-span-2">
              <SectionTitle>Visits by Page (Bar Chart)</SectionTitle>
              {chartData.every(d => d.count === 0) ? (
                <p className="text-xs text-muted-foreground text-center py-10">No visits recorded yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={190}>
                  <BarChart data={chartData} margin={{ top: 2, right: 0, left: -20, bottom: 28 }}>
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false} tickLine={false}
                      angle={-30} textAnchor="end" interval={0}
                    />
                    <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomBarTooltip />} cursor={{ fill: 'hsl(var(--muted)/0.4)' }} />
                    <Bar dataKey="count" radius={[5, 5, 0, 0]}>
                      {chartData.map((_, i) => (
                        <Cell key={i} fill={`hsl(var(--primary) / ${Math.max(0.35, 1 - i * 0.08)})`} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Panel>

            <Panel>
              <SectionTitle>Device Types</SectionTitle>
              {deviceData.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-10">No data yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={190}>
                  <PieChart>
                    <Pie data={deviceData} cx="50%" cy="42%" outerRadius={62} dataKey="value" nameKey="name">
                      {deviceData.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                    <Legend
                      iconType="circle" iconSize={8}
                      formatter={v => <span className="text-[11px] text-foreground">{v}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Panel>
          </div>

          {/* ── SYSTEM DETAIL PANELS ── */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Panel>
              <SectionTitle>Browsers</SectionTitle>
              <div className="space-y-0.5">
                {(data?.browsers ?? []).slice(0, 6).map(b => (
                  <MiniBar key={b.label} label={b.label} count={b.count}
                    max={data?.browsers[0]?.count ?? 1} icon={<Chrome size={12} />} />
                ))}
                {(data?.browsers ?? []).length === 0 && <p className="text-xs text-muted-foreground py-2">No data yet.</p>}
              </div>
            </Panel>

            <Panel>
              <SectionTitle>Operating Systems</SectionTitle>
              <div className="space-y-0.5">
                {(data?.operatingSystems ?? []).slice(0, 6).map(o => (
                  <MiniBar key={o.label} label={o.label} count={o.count}
                    max={data?.operatingSystems[0]?.count ?? 1}
                    icon={DEVICE_ICONS[['iOS', 'Android'].includes(o.label) ? 'Mobile' : 'Desktop'] ?? <Monitor size={12} />} />
                ))}
                {(data?.operatingSystems ?? []).length === 0 && <p className="text-xs text-muted-foreground py-2">No data yet.</p>}
              </div>
            </Panel>

            <Panel className="col-span-2 md:col-span-1">
              <SectionTitle>Traffic Sources</SectionTitle>
              <div className="space-y-0.5">
                {(data?.referrers ?? []).slice(0, 6).map(r => (
                  <MiniBar key={r.label} label={r.label} count={r.count}
                    max={data?.referrers[0]?.count ?? 1} icon={<Globe size={12} />} />
                ))}
                {(data?.referrers ?? []).length === 0 && <p className="text-xs text-muted-foreground py-2">No data yet.</p>}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
