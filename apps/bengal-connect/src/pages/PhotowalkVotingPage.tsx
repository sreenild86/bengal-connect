import { useEffect, useState, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@project/components/lib/legacyAuth';
import { getVotingFolders, castVote } from 'zitejs/api';
import type { GetVotingFoldersOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { Input } from '@project/components/ui/input';
import { Heart, Search, ArrowUpDown, Camera, CalendarDays, RefreshCw, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'framer-motion';

type VotingFolder = GetVotingFoldersOutputType['folders'][0];
type VotingMedia = VotingFolder['media'][0];

type SortMode = 'votes' | 'newest';

/** Extract a theme alias from a folder name like "Green Space - Photowalk - 23rd Aug, 2026" → "Green Space" */
function extractTheme(name: string | null | undefined): string {
  if (!name) return 'Untitled';
  const idx = name.indexOf(' - ');
  return idx > 0 ? name.substring(0, idx).trim() : name;
}

/** Extract a date string from a folder name like "Green Space - Photowalk - 23rd Aug, 2026" → "23rd Aug, 2026" */
function extractDateLabel(name: string | null | undefined): string | null {
  if (!name) return null;
  // Take everything after the last " - "
  const parts = name.split(' - ');
  if (parts.length >= 3) return parts[parts.length - 1].trim();
  if (parts.length === 2) return parts[1].trim();
  return null;
}

/** Parse a human date like "23rd Aug, 2026" into a Date for comparison */
function parseFolderDate(label: string): Date | null {
  try {
    // Remove ordinal suffixes: 1st, 2nd, 3rd, 4th, etc.
    const cleaned = label.replace(/(\d+)(st|nd|rd|th)/i, '$1');
    const d = new Date(cleaned);
    if (!isNaN(d.getTime())) return d;
  } catch { /* ignore */ }
  return null;
}

export default function PhotowalkVotingPage() {
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const [searchParams] = useSearchParams();
  const preselectedFolder = searchParams.get('folder');

  const [folders, setFolders] = useState<VotingFolder[]>([]);
  const [myVotes, setMyVotes] = useState<{ folderId: string; mediaId: string }[]>([]);
  const [totalVotes, setTotalVotes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeFolderId, setActiveFolderId] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortMode>('votes');
  const [votingId, setVotingId] = useState<string | null>(null);
  const [activeDateLabel, setActiveDateLabel] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState<VotingMedia | null>(null);

  // Build date groups
  const dateGroups = useMemo(() => {
    const map = new Map<string, { label: string; parsed: Date | null; folderIds: string[] }>();
    for (const f of folders) {
      const dateLabel = extractDateLabel(f.folderName) ?? 'Other';
      if (!map.has(dateLabel)) {
        map.set(dateLabel, { label: dateLabel, parsed: parseFolderDate(dateLabel), folderIds: [] });
      }
      map.get(dateLabel)!.folderIds.push(f.id);
    }
    // Sort by parsed date descending (nearest first), nulls last
    const groups = Array.from(map.values());
    groups.sort((a, b) => {
      if (!a.parsed && !b.parsed) return 0;
      if (!a.parsed) return 1;
      if (!b.parsed) return -1;
      return b.parsed.getTime() - a.parsed.getTime();
    });
    return groups;
  }, [folders]);

  const load = useCallback(async () => {
    try {
      const res = await getVotingFolders({});
      setFolders(res.folders);
      setMyVotes(res.myVotes);
      setTotalVotes(res.totalVotes);

      if (res.folders.length > 0) {
        // Determine default date filter
        const allGroups = buildDateGroups(res.folders);

        if (preselectedFolder) {
          const pf = res.folders.find(f => f.id === preselectedFolder);
          if (pf) {
            const dl = extractDateLabel(pf.folderName) ?? 'Other';
            setActiveDateLabel(dl);
            setActiveFolderId(preselectedFolder);
            return;
          }
        }

        // Default: nearest (most recent) date
        if (allGroups.length > 0) {
          setActiveDateLabel(allGroups[0].label);
          setActiveFolderId(allGroups[0].folderIds[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [preselectedFolder]);

  useEffect(() => {
    if (!authLoading && user) load();
    else if (!authLoading && !user) setLoading(false);
  }, [authLoading, user, load]);

  // Folders visible under active date filter
  const visibleFolders = useMemo(() => {
    if (!activeDateLabel) return folders;
    return folders.filter(f => (extractDateLabel(f.folderName) ?? 'Other') === activeDateLabel);
  }, [folders, activeDateLabel]);

  const refreshFolder = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await getVotingFolders({});
      setFolders(res.folders);
      setMyVotes(res.myVotes);
      setTotalVotes(res.totalVotes);
      toast.success('Refreshed!');
    } finally {
      setRefreshing(false);
    }
  }, []);

  const activeFolder = folders.find(f => f.id === activeFolderId);
  const myVoteInFolder = myVotes.find(v => v.folderId === activeFolderId);

  const filteredMedia = (activeFolder?.media ?? [])
    .filter(m => !search || (m.title ?? '').toLowerCase().includes(search.toLowerCase()) || (m.uploadedBy ?? '').toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => sort === 'votes' ? b.voteCount - a.voteCount : (b.uploadedAt ?? '').localeCompare(a.uploadedAt ?? ''));

  const totalEntries = activeFolder?.media.length ?? 0;
  const folderVotes = activeFolder?.media.reduce((s, m) => s + m.voteCount, 0) ?? 0;
  const votedPhoto = myVoteInFolder ? activeFolder?.media.find(m => m.id === myVoteInFolder.mediaId) : null;

  const lightboxNav = useCallback((dir: 1 | -1) => {
    if (!lightboxMedia) return;
    const idx = filteredMedia.findIndex(m => m.id === lightboxMedia.id);
    const next = filteredMedia[idx + dir];
    if (next) setLightboxMedia(next);
  }, [lightboxMedia, filteredMedia]);

  // Close lightbox on Escape, arrow keys for nav
  useEffect(() => {
    if (!lightboxMedia) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxMedia(null);
      if (e.key === 'ArrowRight') lightboxNav(1);
      if (e.key === 'ArrowLeft') lightboxNav(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxMedia, lightboxNav]);

  const handleVote = async (media: VotingMedia) => {
    if (!user) { loginWithRedirect({ redirectUrl: window.location.href }); return; }
    if (votingId) return;

    setVotingId(media.id);

    // Optimistic update
    const oldMyVotes = [...myVotes];
    const oldFolders = folders.map(f => ({ ...f, media: f.media.map(m => ({ ...m })) }));

    setMyVotes(prev => {
      const filtered = prev.filter(v => v.folderId !== activeFolderId);
      return [...filtered, { folderId: activeFolderId, mediaId: media.id }];
    });

    setFolders(prev => prev.map(f => {
      if (f.id !== activeFolderId) return f;
      return {
        ...f,
        media: f.media.map(m => {
          if (m.id === media.id) return { ...m, voteCount: m.voteCount + 1 };
          if (myVoteInFolder && m.id === myVoteInFolder.mediaId) return { ...m, voteCount: Math.max(0, m.voteCount - 1) };
          return m;
        }),
      };
    }));

    try {
      await castVote({ mediaId: media.id, folderId: activeFolderId });
      toast.success('Vote recorded!');
    } catch {
      toast.error('Failed to vote');
      setMyVotes(oldMyVotes);
      setFolders(oldFolders);
    } finally {
      setVotingId(null);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-lg text-center space-y-4">
        <Heart size={48} className="mx-auto text-pink-500" />
        <h1 className="text-2xl font-bold">Photowalk Voting</h1>
        <p className="text-muted-foreground">Sign in to vote for your favourite photos</p>
        <button onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}
          className="inline-flex items-center px-5 py-2.5 rounded-lg bg-primary text-primary-foreground font-medium text-sm hover:bg-primary/90 transition-colors">
          Sign In
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-6xl space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-8 w-full max-w-xs" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array(8).fill(0).map((_, i) => <Skeleton key={i} className="aspect-[4/3] rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (folders.length === 0) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-lg text-center space-y-4">
        <Camera size={48} className="mx-auto text-muted-foreground" />
        <h1 className="text-2xl font-bold">No Voting Open</h1>
        <p className="text-muted-foreground">No photo themes have voting enabled right now. Check back later!</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-3 sm:px-4 py-6 max-w-6xl">
      {/* Header */}
      <div className="mb-5">
        <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
          <Heart size={24} className="text-pink-500 fill-pink-500" /> Photowalk Voting
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Pick your favourite photo in each theme — one vote per theme</p>
      </div>

      {/* Date filter */}
      {dateGroups.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 scrollbar-none">
          {dateGroups.map(g => (
            <button key={g.label} onClick={() => {
              setActiveDateLabel(g.label);
              // Auto-select first folder in that date group
              setActiveFolderId(g.folderIds[0]);
            }}
              className={`shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                g.label === activeDateLabel
                  ? 'bg-foreground text-background'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}>
              <CalendarDays size={12} /> {g.label}
            </button>
          ))}
        </div>
      )}

      {/* Theme tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4 scrollbar-none">
        {visibleFolders.map(f => (
          <button key={f.id} onClick={() => setActiveFolderId(f.id)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              f.id === activeFolderId
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}>
            {extractTheme(f.folderName)}
            {myVotes.some(v => v.folderId === f.id) && <span className="ml-1.5">✓</span>}
          </button>
        ))}
      </div>

      {/* Stats bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {totalEntries} {totalEntries === 1 ? 'entry' : 'entries'} · {folderVotes} vote{folderVotes !== 1 ? 's' : ''} cast
          </span>
          <button onClick={refreshFolder} disabled={refreshing}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-muted-foreground hover:bg-muted/60 transition-colors disabled:opacity-50"
            title="Refresh photos & votes">
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
        {votedPhoto && (
          <span className="text-xs text-muted-foreground">
            Your vote: <strong className="text-foreground">{votedPhoto.title ?? 'Untitled'}</strong>
          </span>
        )}
      </div>

      {/* Search + sort */}
      <div className="flex gap-2 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search photos…" value={search} onChange={e => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm" />
        </div>
        <button onClick={() => setSort(s => s === 'votes' ? 'newest' : 'votes')}
          className="flex items-center gap-1.5 px-3 h-9 rounded-lg border border-border text-xs font-medium hover:bg-muted/50 transition-colors">
          <ArrowUpDown size={12} /> {sort === 'votes' ? 'Top votes' : 'Newest'}
        </button>
      </div>

      {/* Photo grid */}
      {filteredMedia.length === 0 ? (
        <p className="text-center text-muted-foreground py-12 text-sm">No photos found</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {filteredMedia.map(m => {
            const isMyVote = myVoteInFolder?.mediaId === m.id;
            const isVoting = votingId === m.id;
            return (
              <div key={m.id} className={`rounded-xl border overflow-hidden bg-card transition-shadow ${isMyVote ? 'border-pink-500 shadow-md shadow-pink-500/10' : 'border-border'}`}>
                {m.mediaUrl ? (
                  <img src={m.mediaUrl} alt={m.title ?? 'Photo'}
                    onClick={() => setLightboxMedia(m)}
                    className="w-full aspect-[4/3] object-cover cursor-pointer hover:opacity-90 transition-opacity" loading="lazy" />
                ) : (
                  <div className="w-full aspect-[4/3] bg-muted flex items-center justify-center">
                    <Camera size={24} className="text-muted-foreground" />
                  </div>
                )}
                <div className="p-2.5">
                  <p className="text-sm font-medium text-foreground truncate">{m.title ?? 'Untitled'}</p>
                  {m.uploadedBy && (
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">by {m.uploadedBy}</p>
                  )}
                  <div className="flex items-center justify-between mt-2">
                    <span className={`flex items-center gap-1 text-sm ${isMyVote ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                      <Heart size={14} className={isMyVote ? 'fill-pink-500 text-pink-500' : ''} /> {m.voteCount}
                    </span>
                    {isMyVote ? (
                      <span className="text-xs bg-pink-500 text-white px-2 py-0.5 rounded-full font-medium">Your vote</span>
                    ) : (
                      <button
                        onClick={() => handleVote(m)}
                        disabled={!!votingId}
                        className="text-xs bg-primary text-primary-foreground px-3 py-1 rounded-full font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
                        {isVoting ? '…' : 'Vote'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxMedia && (() => {
          const isMyVote = myVoteInFolder?.mediaId === lightboxMedia.id;
          const idx = filteredMedia.findIndex(m => m.id === lightboxMedia.id);
          return (
            <motion.div key="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center"
              onClick={() => setLightboxMedia(null)}>
              {/* Close */}
              <button className="absolute top-4 right-4 text-white/80 hover:text-white z-10" onClick={() => setLightboxMedia(null)}>
                <X size={28} />
              </button>

              {/* Nav arrows */}
              {idx > 0 && (
                <button className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white z-10"
                  onClick={e => { e.stopPropagation(); lightboxNav(-1); }}>
                  <ChevronLeft size={36} />
                </button>
              )}
              {idx < filteredMedia.length - 1 && (
                <button className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white z-10"
                  onClick={e => { e.stopPropagation(); lightboxNav(1); }}>
                  <ChevronRight size={36} />
                </button>
              )}

              {/* Image */}
              <motion.img key={lightboxMedia.id} initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
                src={lightboxMedia.mediaUrl ?? ''} alt={lightboxMedia.title ?? 'Photo'}
                className="max-h-[75vh] max-w-[92vw] sm:max-w-[85vw] object-contain rounded-lg"
                onClick={e => e.stopPropagation()} />

              {/* Info + vote bar */}
              <div className="mt-3 flex items-center gap-3 bg-black/60 backdrop-blur-sm rounded-full px-4 py-2"
                onClick={e => e.stopPropagation()}>
                <div className="text-white text-sm font-medium truncate max-w-[40vw]">
                  {lightboxMedia.title ?? 'Untitled'}
                  {lightboxMedia.uploadedBy && <span className="text-white/60 ml-1.5 text-xs">by {lightboxMedia.uploadedBy}</span>}
                </div>
                <span className="text-white/70 text-sm flex items-center gap-1">
                  <Heart size={14} className={isMyVote ? 'fill-pink-500 text-pink-500' : ''} /> {lightboxMedia.voteCount}
                </span>
                {isMyVote ? (
                  <span className="text-xs bg-pink-500 text-white px-2 py-0.5 rounded-full font-medium">Your vote</span>
                ) : (
                  <button
                    onClick={() => { handleVote(lightboxMedia); setLightboxMedia(null); }}
                    disabled={!!votingId}
                    className="text-xs bg-white text-black px-3 py-1 rounded-full font-medium hover:bg-white/90 transition-colors disabled:opacity-50">
                    Vote
                  </button>
                )}
              </div>

              <p className="text-white/40 text-xs mt-2">{idx + 1} / {filteredMedia.length}</p>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}

/** Standalone helper used during load before state is set */
function buildDateGroups(folders: VotingFolder[]) {
  const map = new Map<string, { label: string; parsed: Date | null; folderIds: string[] }>();
  for (const f of folders) {
    const dateLabel = extractDateLabel(f.folderName) ?? 'Other';
    if (!map.has(dateLabel)) {
      map.set(dateLabel, { label: dateLabel, parsed: parseFolderDate(dateLabel), folderIds: [] });
    }
    map.get(dateLabel)!.folderIds.push(f.id);
  }
  const groups = Array.from(map.values());
  groups.sort((a, b) => {
    if (!a.parsed && !b.parsed) return 0;
    if (!a.parsed) return 1;
    if (!b.parsed) return -1;
    return b.parsed.getTime() - a.parsed.getTime();
  });
  return groups;
}
