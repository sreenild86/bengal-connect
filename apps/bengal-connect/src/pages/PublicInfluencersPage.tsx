import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import { getPublicInfluencers } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@project/components/ui/tabs';
import { Instagram, ExternalLink, Youtube, Sparkles, ShieldCheck, Linkedin } from 'lucide-react';

type Influencer = {
  id: string; memberName: string; instagramLink: string; youtubeLink: string;
  linkedinLink: string; linkedinVisibility: string; profilePhotoUrl: string; isAdmin: boolean;
};

const CARD_HEIGHT = 260;
const OVERSCAN = 4;

// Module-level cache so data survives navigation within the same session
let _cache: { data: Influencer[]; ts: number } | null = null;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export default function PublicInfluencersPage() {
  const { user } = useAuth();
  const isLoggedIn = !!user;
  const [all, setAll] = useState<Influencer[]>(_cache?.data ?? []);
  const [loading, setLoading] = useState(!_cache || Date.now() - _cache.ts > CACHE_TTL);

  useEffect(() => {
    if (_cache && Date.now() - _cache.ts <= CACHE_TTL) {
      setAll(_cache.data);
      setLoading(false);
      return;
    }
    getPublicInfluencers({})
      .then(r => {
        _cache = { data: r.influencers, ts: Date.now() };
        setAll(r.influencers);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const instaList = useMemo(() => all.filter(i => i.instagramLink.trim()), [all]);
  const ytList = useMemo(() => all.filter(i => i.youtubeLink.trim()), [all]);
  const liList = useMemo(() => all.filter(i => {
    if (!i.linkedinLink.trim()) return false;
    // Show only if Public visibility, or if the viewer is logged in (Members Only)
    if (i.linkedinVisibility === 'Public') return true;
    return isLoggedIn;
  }), [all, isLoggedIn]);

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-gradient-to-r from-primary via-accent to-secondary text-primary-foreground px-5 py-2 rounded-full text-sm font-semibold mb-4">
          <Sparkles size={16} />
          Community Social Profiles
        </div>
        <h1 className="text-3xl font-bold text-foreground">Social Profiles</h1>
        <p className="text-muted-foreground mt-2 max-w-md mx-auto">Discover and connect with our amazing community members</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {[1,2,3,4,5,6,7,8].map(i => <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />)}
        </div>
      ) : (
        <Tabs defaultValue="instagram">
          <TabsList className="mx-auto w-full max-w-lg mb-6">
            <TabsTrigger value="instagram" className="flex-1 gap-1.5">
              <Instagram size={14} /> Instagram ({instaList.length})
            </TabsTrigger>
            <TabsTrigger value="youtube" className="flex-1 gap-1.5">
              <Youtube size={14} /> YouTube ({ytList.length})
            </TabsTrigger>
            <TabsTrigger value="linkedin" className="flex-1 gap-1.5">
              <Linkedin size={14} /> LinkedIn ({liList.length})
            </TabsTrigger>
          </TabsList>
          <TabsContent value="instagram">
            <VirtualGrid items={instaList} type="instagram" />
          </TabsContent>
          <TabsContent value="youtube">
            <VirtualGrid items={ytList} type="youtube" />
          </TabsContent>
          <TabsContent value="linkedin">
            <VirtualGrid items={liList} type="linkedin" />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function useColumnCount() {
  const [cols, setCols] = useState(4);
  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      if (w < 640) setCols(2);
      else if (w < 768) setCols(3);
      else setCols(4);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return cols;
}

function VirtualGrid({ items, type }: { items: Influencer[]; type: 'instagram' | 'youtube' | 'linkedin' }) {
  const cols = useColumnCount();
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(800);

  const gap = 20;
  const rowCount = Math.ceil(items.length / cols);
  const rowHeight = CARD_HEIGHT + gap;
  const totalHeight = rowCount * rowHeight;

  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;
    setScrollTop(containerRef.current.scrollTop);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setContainerHeight(el.clientHeight);
    const ro = new ResizeObserver(() => setContainerHeight(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const startRow = Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN);
  const endRow = Math.min(rowCount - 1, Math.ceil((scrollTop + containerHeight) / rowHeight) + OVERSCAN);

  const visibleItems: { item: Influencer; rowIdx: number; colIdx: number }[] = [];
  for (let r = startRow; r <= endRow; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (idx < items.length) {
        visibleItems.push({ item: items[idx], rowIdx: r, colIdx: c });
      }
    }
  }

  const colWidth = `calc((100% - ${(cols - 1) * gap}px) / ${cols})`;

  if (items.length === 0) {
    const Icon = type === 'instagram' ? Instagram : type === 'youtube' ? Youtube : Linkedin;
    const label = type === 'instagram' ? 'Instagram' : type === 'youtube' ? 'YouTube' : 'LinkedIn';
    return (
      <div className="text-center py-16">
        <Icon size={48} className="mx-auto text-muted-foreground/30 mb-4" />
        <p className="text-muted-foreground">No {label} profiles listed yet.</p>
      </div>
    );
  }

  if (items.length < 50) {
    return (
      <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {items.map(inf => (
          <ProfileCard key={inf.id} influencer={inf} type={type} />
        ))}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="overflow-y-auto"
      style={{ height: 'min(70vh, 800px)' }}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>
        {visibleItems.map(({ item, rowIdx, colIdx }) => (
          <div
            key={item.id}
            style={{
              position: 'absolute',
              top: rowIdx * rowHeight,
              left: `calc(${colIdx} * (${colWidth} + ${gap}px))`,
              width: colWidth,
              height: CARD_HEIGHT,
            }}
          >
            <ProfileCard influencer={item} type={type} />
          </div>
        ))}
      </div>
    </div>
  );
}

function ProfileCard({ influencer, type }: { influencer: Influencer; type: 'instagram' | 'youtube' | 'linkedin' }) {
  const link = type === 'instagram' ? influencer.instagramLink : type === 'youtube' ? influencer.youtubeLink : influencer.linkedinLink;
  const Icon = type === 'instagram' ? Instagram : type === 'youtube' ? Youtube : Linkedin;

  const extractHandle = (url: string) => {
    try {
      const path = new URL(url).pathname.replace(/\//g, '');
      return path || url;
    } catch { return url; }
  };

  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="group relative bg-card border border-border rounded-2xl overflow-hidden hover:border-primary/40 hover:shadow-lg transition-all duration-300 h-full flex flex-col"
    >
      <div className="aspect-square bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
        {influencer.profilePhotoUrl ? (
          <img src={influencer.profilePhotoUrl} alt={influencer.memberName} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        ) : (
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary via-accent to-secondary flex items-center justify-center text-primary-foreground text-2xl font-bold">
            {influencer.memberName.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
      <div className="p-3 text-center flex-1 flex flex-col justify-center">
        <p className="font-semibold text-sm text-foreground truncate flex items-center justify-center gap-1">
          {influencer.memberName}
          {influencer.isAdmin && <ShieldCheck size={13} className="text-primary shrink-0" />}
        </p>
        <p className="text-xs text-primary flex items-center justify-center gap-1 mt-1">
          <Icon size={12} />
          {type === 'instagram' ? `@${extractHandle(link)}` : extractHandle(link)}
        </p>
      </div>
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-background/80 rounded-full p-1.5">
        <ExternalLink size={14} className="text-primary" />
      </div>
    </a>
  );
}
