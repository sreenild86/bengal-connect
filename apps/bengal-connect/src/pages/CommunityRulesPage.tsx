import { useState, useEffect } from 'react';
import { getCommunityRules } from 'zitejs/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@project/components/ui/card';
import { Skeleton } from '@project/components/ui/skeleton';
import { format } from 'date-fns';

export default function CommunityRulesPage() {
  const [rules, setRules] = useState<string[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCommunityRules({})
      .then(res => {
        setRules(res.rules);
        setUpdatedAt(res.updatedAt);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-10 max-w-2xl space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <div className="mb-8 text-center">
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4 text-2xl">📋</div>
        <h1 className="text-3xl font-bold text-foreground">Community Rules & Guidelines</h1>
        <p className="text-muted-foreground mt-2">
          Bongo Buddies in Bengaluru — keeping our community safe, respectful & welcoming for everyone
        </p>
        {updatedAt && (
          <p className="text-xs text-muted-foreground mt-1">
            Last updated: {(() => { try { return format(new Date(updatedAt), 'MMMM d, yyyy'); } catch { return '—'; } })()}
          </p>
        )}
      </div>

      <Card className="border-primary/20 overflow-hidden shadow-sm">
        <CardHeader className="bg-primary/5 border-b border-primary/20">
          <CardTitle className="text-base flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-base">🤝</span>
            BBB Community Rules
          </CardTitle>
          <CardDescription>
            All members are expected to follow these rules at all times.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5 pb-6">
          <div className="space-y-3">
            {rules.map((rule, i) => (
              <div key={i} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <p className="text-sm text-foreground/85 leading-relaxed">{rule}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="mt-8 text-center">
        <p className="text-sm text-muted-foreground">
          By joining our community, you agree to abide by these rules.
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          © {new Date().getFullYear()} Bongo Buddies in Bengaluru
        </p>
      </div>
    </div>
  );
}
