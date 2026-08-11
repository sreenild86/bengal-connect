import { useEffect, useState, useCallback } from 'react';
import { useAuth } from 'zitejs/auth';
import { mrvGetRecentMembers } from 'zitejs/api';
import type { MrvGetRecentMembersOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { Badge } from '@project/components/ui/badge';
import { Users, RefreshCw } from 'lucide-react';
import { useDebouncedCallback } from 'use-debounce';
import AdminTable from '@/components/admin/AdminTable';

type Member = MrvGetRecentMembersOutputType['members'][0];

const MRV_COLUMNS = ['fullName', 'phone', 'joinedAs', 'registeredAt'];
const MRV_LABELS: Record<string, string> = {
  fullName: 'Name',
  phone: 'Phone',
  joinedAs: 'BBB Member Version',
  registeredAt: 'Registered',
};

export default function MemberRegistrationViewPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async (p: number, q: string) => {
    setLoading(true);
    try {
      const res = await mrvGetRecentMembers({ page: p, pageSize: 20, search: q || undefined });
      setMembers(res.members);
      setPage(res.page);
      setTotalPages(res.totalPages);
      setTotal(res.total);
      setError('');
    } catch (err: unknown) {
      setError((err as Error)?.message ?? 'Access denied');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !user) return;
    fetchData(1, '');
  }, [authLoading, user, fetchData]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setPage(1);
    fetchData(1, q);
  }, 400);

  const handleSearchChange = (q: string) => {
    setSearch(q);
    debouncedSearch(q);
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    setPage(newPage);
    fetchData(newPage, search);
  };

  if (authLoading) return null;

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-muted-foreground">Please sign in to access this page.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="text-5xl">🔒</div>
        <h2 className="text-lg font-bold text-foreground">Access Denied</h2>
        <p className="text-muted-foreground text-sm">{error}</p>
      </div>
    );
  }

  const rows = members.map(m => ({
    id: m.id,
    fullName: m.fullName,
    phone: m.phone,
    joinedAs: m.joinedAs,
    registeredAt: m.registeredAt,
  }));

  return (
    <div className="container mx-auto px-4 py-6 pb-24 max-w-5xl">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Users size={20} className="text-primary" />
        </div>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-foreground">Member Registration View</h1>
          <p className="text-xs text-muted-foreground">
            Last 1 month — Approved members (read-only)
            {!loading && <Badge variant="secondary" className="ml-2 text-[10px]">{total} total</Badge>}
          </p>
        </div>
        <button
          onClick={() => { setSearch(''); fetchData(1, ''); }}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted active:bg-muted transition-colors disabled:opacity-40"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {loading && members.length === 0 ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map(i => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <MrvTable
          rows={rows}
          search={search}
          onSearchChange={handleSearchChange}
          page={page}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          loading={loading}
        />
      )}
    </div>
  );
}

function MrvTable({
  rows,
  search,
  onSearchChange,
  page,
  totalPages,
  onPageChange,
  loading,
}: {
  rows: Record<string, unknown>[];
  search: string;
  onSearchChange: (q: string) => void;
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
  loading: boolean;
}) {
  return (
    <div className="space-y-3">
      {/* Search */}
      <div className="relative">
        <input
          type="text"
          placeholder="Search by name, phone, or member version…"
          value={search}
          onChange={e => onSearchChange(e.target.value)}
          className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      {/* Table */}
      <div className={loading ? 'opacity-60 pointer-events-none' : ''}>
        <AdminTable
          rows={rows}
          columns={MRV_COLUMNS}
          labels={MRV_LABELS}
          readOnly
        />
      </div>

      {/* Server-side pagination — sticky on mobile so chat bubble doesn't cover it */}
      {totalPages > 1 && (
        <div className="fixed bottom-16 left-0 right-0 z-50 bg-background/95 backdrop-blur border-t border-border px-4 py-3 flex items-center justify-between sm:static sm:bg-transparent sm:backdrop-blur-none sm:border-0 sm:px-0 sm:py-2 sm:z-auto">
          <p className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="px-4 py-2 sm:px-3 sm:py-1.5 rounded-md border border-border text-sm sm:text-xs font-medium disabled:opacity-40 hover:bg-muted active:bg-muted transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className="px-4 py-2 sm:px-3 sm:py-1.5 rounded-md border border-border text-sm sm:text-xs font-medium disabled:opacity-40 hover:bg-muted active:bg-muted transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
