import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getTelemetry } from 'zite-endpoints-sdk';
import type { GetTelemetryOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import {
  Activity, Eye, LayoutGrid, TrendingUp, Clock, Home, Megaphone,
  Images, BookOpen, Users, UserCircle, FileText, ClipboardList, CalendarDays,
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

type TelemetryData = GetTelemetryOutputType;

const PAGE_ICONS: Record<string, React.ReactNode> = {
  'Home': <Home size={13} />,
  'Events': <CalendarDays size={13} />,
  'Event Detail': <CalendarDays size={13} />,
  'Announcements': <Megaphone size={13} />,
  'Gallery': <Images size={13} />,
  'Stories': <BookOpen size={13} />,
  'Member Directory': <Users size={13} />,
  'Profile': <UserCircle size={13} />,
  'My Submissions': <ClipboardList size={13} />,
  'Form': <FileText size={13} />,
};

function StatCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: number | string; sub?: string }) {
  return (
    <Card>
      <CardContent className="pt-5 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
            <p className="text-3xl font-bold mt-1 text-foreground">{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
          </div>
          <div className="p-2.5 rounded-xl bg-primary/10 text-primary">{icon}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: { payload: { label: string; count: number } }[] }) {
  if (!active || !payload?.length) return null;
  const { label, count } = payload[0].payload;
  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg text-sm">
      <p className="font-semibold text-foreground">{label}</p>
      <p className="text-muted-foreground">{count} view{count !== 1 ? 's' : ''}</p>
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

  useEffect(() => {
    if (user?.role === 'Admin') {
      getTelemetry({})
        .then(setData)
        .catch(() => toast.error('Failed to load telemetry'))
        .finally(() => setLoading(false));
    }
  }, [user]);

  if (isLoading || !user) return null;
  if (user.role !== 'Admin') {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <p className="text-muted-foreground">Access denied. Admins only.</p>
      </div>
    );
  }

  const chartData = (data?.uniquePages ?? []).slice(0, 10).map(p => ({
    label: p.label,
    count: p.count,
  }));

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="p-2 rounded-xl bg-primary/10">
            <Activity size={20} className="text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Analytics</h1>
        </div>
        <p className="text-sm text-muted-foreground ml-0.5">
          Page-view tracking for public &amp; member-accessible pages only. Admin pages are excluded.
        </p>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            {Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <StatCard
              icon={<Eye size={18} />}
              label="Total Page Views"
              value={(data?.pageViews ?? 0).toLocaleString()}
              sub="across tracked pages"
            />
            <StatCard
              icon={<TrendingUp size={18} />}
              label="Total Events"
              value={(data?.totalCount ?? 0).toLocaleString()}
              sub="all event types"
            />
            <StatCard
              icon={<LayoutGrid size={18} />}
              label="Unique Pages"
              value={data?.uniquePages.length ?? 0}
              sub="with at least 1 view"
            />
          </div>

          {/* Tracked pages list */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <LayoutGrid size={15} className="text-primary" />
                Tracked Pages
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {[
                  'Home', 'Events', 'Event Detail', 'Announcements', 'Gallery',
                  'Stories', 'Member Directory', 'Profile', 'My Submissions', 'Form',
                ].map(label => (
                  <span key={label} className="flex items-center gap-1.5 text-xs bg-muted/60 border border-border rounded-full px-3 py-1 text-foreground">
                    <span className="text-primary">{PAGE_ICONS[label]}</span>
                    {label}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Bar chart */}
          {chartData.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp size={15} className="text-primary" />
                  Views by Page
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'hsl(var(--muted)/0.4)' }} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {chartData.map((_, i) => (
                        <Cell
                          key={i}
                          fill={`hsl(var(--primary) / ${1 - i * 0.07 > 0.3 ? 1 - i * 0.07 : 0.3})`}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Page breakdown table */}
          {(data?.uniquePages ?? []).length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <LayoutGrid size={15} className="text-primary" />
                  Page Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-border">
                  {data!.uniquePages.map((p, i) => {
                    const pct = data!.pageViews > 0 ? (p.count / data!.pageViews) * 100 : 0;
                    return (
                      <div key={p.page} className="flex items-center gap-3 px-5 py-3">
                        <span className="text-xs text-muted-foreground w-5 shrink-0 font-mono">{i + 1}</span>
                        <span className="text-primary shrink-0">{PAGE_ICONS[p.label] ?? <FileText size={13} />}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground">{p.label}</p>
                          <p className="text-xs text-muted-foreground font-mono">{p.page}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="w-24 hidden sm:block">
                            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary rounded-full"
                                style={{ width: `${Math.min(pct, 100)}%` }}
                              />
                            </div>
                          </div>
                          <Badge variant="secondary" className="text-xs font-semibold min-w-10 justify-center">
                            {p.count}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent events */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock size={15} className="text-primary" />
                Recent Events
                <span className="text-xs text-muted-foreground font-normal ml-1">last 100</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {(data?.records ?? []).length === 0 ? (
                <p className="text-center text-muted-foreground py-10 text-sm">No telemetry data yet.</p>
              ) : (
                <div className="divide-y divide-border">
                  {(data?.records ?? []).map(r => (
                    <div key={r.id} className="flex items-center gap-3 px-5 py-2.5">
                      <span className="text-primary shrink-0">
                        {PAGE_ICONS[r.pageLabel ?? ''] ?? <Activity size={13} />}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {r.pageLabel ?? r.page ?? '—'}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono truncate">{r.page}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">{r.eventType}</Badge>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          {r.timestamp ? formatDistanceToNow(new Date(r.timestamp), { addSuffix: true }) : '—'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
