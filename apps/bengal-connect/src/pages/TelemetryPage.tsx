import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getTelemetry } from 'zite-endpoints-sdk';
import type { GetTelemetryOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Activity, Eye, LayoutGrid, Link as LinkIcon } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

type TelemetryData = GetTelemetryOutputType;

export default function TelemetryPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [data, setData] = useState<TelemetryData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user]);

  useEffect(() => {
    if (user?.role === 'Admin') {
      getTelemetry({}).then(setData).catch(() => toast.error('Failed to load telemetry')).finally(() => setLoading(false));
    }
  }, [user]);

  if (isLoading || !user) return null;
  if (user.role !== 'Admin') return <div className="container mx-auto px-4 py-20 text-center"><p className="text-muted-foreground">Access denied. Admins only.</p></div>;

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <h1 className="text-3xl font-bold mb-1 flex items-center gap-2"><Activity size={26} className="text-primary" />Telemetry</h1>
      <p className="text-muted-foreground mb-8">Analytics and usage data for the Bengali Community platform.</p>

      {loading ? (
        <div className="grid sm:grid-cols-3 gap-4 mb-8">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
      ) : (
        <>
          <div className="grid sm:grid-cols-3 gap-4 mb-8">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10"><Eye size={20} className="text-primary" /></div>
                  <div>
                    <p className="text-sm text-muted-foreground">Page Views</p>
                    <p className="text-2xl font-bold">{data?.pageViews ?? 0}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10"><Activity size={20} className="text-primary" /></div>
                  <div>
                    <p className="text-sm text-muted-foreground">Total Events</p>
                    <p className="text-2xl font-bold">{data?.totalCount ?? 0}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10"><LayoutGrid size={20} className="text-primary" /></div>
                  <div>
                    <p className="text-sm text-muted-foreground">Unique Pages</p>
                    <p className="text-2xl font-bold">{data?.uniquePages.length ?? 0}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {(data?.uniquePages ?? []).length > 0 && (
            <Card className="mb-8">
              <CardHeader><CardTitle className="text-base">Top Pages</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={data?.uniquePages.slice(0, 10) ?? []}>
                    <XAxis dataKey="page" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Recent Events</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 pr-4 text-muted-foreground font-medium">Type</th>
                      <th className="text-left py-2 pr-4 text-muted-foreground font-medium">Page</th>
                      <th className="text-left py-2 pr-4 text-muted-foreground font-medium">Referrer</th>
                      <th className="text-left py-2 text-muted-foreground font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.records ?? []).map(r => (
                      <tr key={r.id} className="border-b last:border-0">
                        <td className="py-2 pr-4"><span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{r.eventType}</span></td>
                        <td className="py-2 pr-4 text-foreground">{r.page ?? '—'}</td>
                        <td className="py-2 pr-4 text-muted-foreground truncate max-w-[160px]">{r.referrer ? <span className="flex items-center gap-1"><LinkIcon size={10} />{r.referrer}</span> : '—'}</td>
                        <td className="py-2 text-muted-foreground text-xs">{r.timestamp ? format(new Date(r.timestamp), 'MMM d, HH:mm') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(data?.records ?? []).length === 0 && <p className="text-center text-muted-foreground py-8">No telemetry data yet.</p>}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
