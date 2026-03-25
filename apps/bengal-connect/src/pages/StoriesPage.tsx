import { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getPublicStories, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetPublicStoriesOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PenLine, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import StoryDetailModal from '@/components/stories/StoryDetailModal';

type Story = GetPublicStoriesOutputType['stories'][0];

const PAGE_SIZE = 18;
const AUTOPLAY_MS = 4500;
const CATEGORIES = ['All', 'Personal', 'Community', 'Culture', 'Food & Cooking', 'Travel', 'Other'];

const CATEGORY_COLORS: Record<string, string> = {
  Personal: 'bg-purple-100 text-purple-700 border-purple-200',
  Community: 'bg-sky-100 text-sky-700 border-sky-200',
  Culture: 'bg-orange-100 text-orange-700 border-orange-200',
  'Food & Cooking': 'bg-amber-100 text-amber-700 border-amber-200',
  Travel: 'bg-teal-100 text-teal-700 border-teal-200',
  Other: 'bg-muted text-muted-foreground border-border',
};

const slideVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? '100%' : '-100%', opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? '-100%' : '100%', opacity: 0 }),
};

// ── Mobile carousel card ─────────────────────────────────────────────────────
function CarouselCard({ story, categoryColors, autoplayMs }: {
  story: Story; categoryColors: Record<string, string>; autoplayMs: number;
}) {
  const hasImage = story.imageUrls.length > 0;
  const excerpt = story.content.slice(0, 180) + (story.content.length > 180 ? '…' : '');

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden select-none">
      {hasImage ? (
        <>
          <img src={story.imageUrls[0]} alt="" className="absolute inset-0 w-full h-full object-cover pointer-events-none" draggable={false} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/25 to-transparent" />
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-primary/25 flex items-center justify-center">
          <BookOpen size={90} className="text-primary/15" />
        </div>
      )}

      <div className={`absolute inset-x-0 bottom-0 p-5 pb-7 ${hasImage ? 'text-white' : 'text-foreground'}`}>
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
            hasImage ? 'bg-white/20 border-white/30 text-white' : (categoryColors[story.category] ?? 'bg-muted border-border text-muted-foreground')
          }`}>
            {story.category}
          </span>
          {story.submittedAt && (
            <span className={`text-xs ${hasImage ? 'text-white/70' : 'text-muted-foreground'}`}>
              {format(new Date(story.submittedAt), 'MMM d, yyyy')}
            </span>
          )}
        </div>
        <h3 className="text-xl font-bold leading-snug mb-1.5 line-clamp-2">{story.title}</h3>
        <p className={`text-sm leading-relaxed line-clamp-3 mb-3 ${hasImage ? 'text-white/80' : 'text-muted-foreground'}`}>{excerpt}</p>
        <div className="flex items-center justify-between">
          <span className={`text-xs font-medium ${hasImage ? 'text-white/70' : 'text-muted-foreground'}`}>by {story.authorName}</span>
          <span className={`text-xs font-semibold flex items-center gap-0.5 ${hasImage ? 'text-white' : 'text-primary'}`}>
            Tap to read <ChevronRight size={12} />
          </span>
        </div>
      </div>

      {/* Auto-advance progress bar */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/20">
        <motion.div
          key={story.id}
          className={`h-full ${hasImage ? 'bg-white/60' : 'bg-primary'}`}
          initial={{ width: '0%' }}
          animate={{ width: '100%' }}
          transition={{ duration: autoplayMs / 1000, ease: 'linear' }}
        />
      </div>
    </div>
  );
}

// ── Desktop grid card ────────────────────────────────────────────────────────
function StoryCard({ story, categoryColors, onClick }: {
  story: Story; categoryColors: Record<string, string>; onClick: () => void;
}) {
  const hasImage = story.imageUrls.length > 0;
  const excerpt = story.content.length > 140 ? story.content.slice(0, 140) + '…' : story.content;
  const colorClass = categoryColors[story.category] ?? categoryColors['Other'];

  return (
    <button onClick={onClick} className="group text-left rounded-2xl border border-border bg-card overflow-hidden hover:shadow-md hover:border-primary/30 transition-all duration-200">
      {hasImage ? (
        <div className="aspect-video overflow-hidden bg-muted">
          <img src={story.imageUrls[0]} alt={story.title} loading="lazy" decoding="async"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        </div>
      ) : (
        <div className="aspect-video bg-gradient-to-br from-primary/5 to-primary/15 flex items-center justify-center">
          <BookOpen size={32} className="text-primary/30" />
        </div>
      )}
      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${colorClass}`}>{story.category}</span>
          {story.submittedAt && <span className="text-xs text-muted-foreground">{format(new Date(story.submittedAt), 'MMM d, yyyy')}</span>}
        </div>
        <h3 className="font-semibold text-base leading-snug mb-1.5 group-hover:text-primary transition-colors line-clamp-2">{story.title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">{excerpt}</p>
        <div className="flex items-center justify-between mt-3">
          <span className="text-xs text-muted-foreground font-medium">by {story.authorName}</span>
          <span className="text-xs text-primary flex items-center gap-0.5 font-medium">Read <ChevronRight size={12} /></span>
        </div>
      </div>
    </button>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────
export default function StoriesPage() {
  const { user } = useAuth();
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [activeCategory, setActiveCategory] = useState('All');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);
  const offsetRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval>>();
  const isDragging = useRef(false);

  const fetchPage = useCallback(async (category: string, offset: number, replace: boolean) => {
    if (replace) setLoading(true); else setLoadingMore(true);
    try {
      const r = await getPublicStories({ category, offset, limit: PAGE_SIZE });
      if (replace) { setStories(r.stories); setCurrentIndex(0); }
      else setStories(prev => [...prev, ...r.stories]);
      setHasMore(r.hasMore);
      offsetRef.current = offset + r.stories.length;
    } finally { setLoading(false); setLoadingMore(false); }
  }, []);

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: '/stories', userAgent: navigator.userAgent, referrer: document.referrer }).catch(() => {});
  }, []);

  useEffect(() => { offsetRef.current = 0; fetchPage(activeCategory, 0, true); }, [activeCategory, fetchPage]);

  // Auto-advance carousel
  useEffect(() => {
    if (stories.length === 0) return;
    timerRef.current = setInterval(() => {
      setDirection(1);
      setCurrentIndex(prev => {
        const next = (prev + 1) % stories.length;
        if (next === stories.length - 2 && hasMore) fetchPage(activeCategory, offsetRef.current, false);
        return next;
      });
    }, AUTOPLAY_MS);
    return () => clearInterval(timerRef.current);
  }, [stories.length, hasMore, activeCategory, fetchPage]);

  const resetTimer = () => {
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setDirection(1);
      setCurrentIndex(prev => (prev + 1) % stories.length);
    }, AUTOPLAY_MS);
  };

  const handleNext = () => { resetTimer(); setDirection(1); setCurrentIndex(prev => (prev + 1) % stories.length); };
  const handlePrev = () => { resetTimer(); setDirection(-1); setCurrentIndex(prev => (prev - 1 + stories.length) % stories.length); };
  const handleDotClick = (i: number) => { resetTimer(); setDirection(i > currentIndex ? 1 : -1); setCurrentIndex(i); };

  const currentStory = stories[currentIndex];

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <BookOpen size={20} className="text-primary" />
          <div>
            <h1 className="text-2xl font-bold leading-tight">Community Stories</h1>
            <p className="text-xs text-muted-foreground hidden sm:block">Real stories from our Bongo Buddies ✨</p>
          </div>
        </div>
        {user?.role === 'Member' || user?.role === 'Admin' || user?.role === 'Super Admin' ? (
          <Button asChild size="sm"><Link to="/stories/submit"><PenLine size={14} className="mr-1.5" />Share</Link></Button>
        ) : (
          <Button variant="outline" size="sm" asChild><Link to="/register">Join to Share</Link></Button>
        )}
      </div>

      {/* Category filter — horizontal scroll, no scrollbar */}
      <div className="flex gap-2 mb-5 overflow-x-auto no-scrollbar pb-0.5">
        {CATEGORIES.map(cat => (
          <button key={cat} onClick={() => setActiveCategory(cat)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              activeCategory === cat ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
            }`}>
            {cat}
          </button>
        ))}
      </div>

      {/* ── MOBILE CAROUSEL ── */}
      <div className="block md:hidden">
        {loading ? (
          <Skeleton className="h-[420px] rounded-2xl w-full" />
        ) : stories.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-muted-foreground gap-3 rounded-2xl border border-border">
            <BookOpen size={36} className="opacity-30" />
            <p className="text-sm">No stories in this category yet.</p>
          </div>
        ) : (
          <>
            {/* Carousel container */}
            <div className="relative h-[430px] overflow-hidden rounded-2xl mb-4 shadow-md">
              <AnimatePresence initial={false} custom={direction}>
                <motion.div
                  key={currentIndex}
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ type: 'spring', stiffness: 320, damping: 38 }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.12}
                  style={{ touchAction: 'pan-y' }}
                  onDragStart={() => { isDragging.current = false; }}
                  onDragEnd={(_, info) => {
                    if (Math.abs(info.offset.x) > 40) {
                      isDragging.current = true;
                      if (info.offset.x < -40) handleNext(); else handlePrev();
                    }
                  }}
                  onClick={() => { if (!isDragging.current && currentStory) setSelectedStory(currentStory); isDragging.current = false; }}
                  className="absolute inset-0 cursor-pointer"
                >
                  {currentStory && <CarouselCard story={currentStory} categoryColors={CATEGORY_COLORS} autoplayMs={AUTOPLAY_MS} />}
                </motion.div>
              </AnimatePresence>

              {/* Prev / Next arrow buttons */}
              <button onClick={e => { e.stopPropagation(); handlePrev(); }}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 bg-black/30 hover:bg-black/55 text-white rounded-full p-1.5 transition-colors">
                <ChevronLeft size={18} />
              </button>
              <button onClick={e => { e.stopPropagation(); handleNext(); }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 bg-black/30 hover:bg-black/55 text-white rounded-full p-1.5 transition-colors">
                <ChevronRight size={18} />
              </button>
            </div>

            {/* Dots / counter */}
            <div className="flex items-center justify-center gap-1.5 mb-1">
              {stories.length <= 12 ? (
                stories.map((_, i) => (
                  <button key={i} onClick={() => handleDotClick(i)}
                    className={`rounded-full transition-all duration-300 ${i === currentIndex ? 'w-5 h-2 bg-primary' : 'w-2 h-2 bg-muted-foreground/30 hover:bg-muted-foreground/50'}`}
                  />
                ))
              ) : (
                <span className="text-xs text-muted-foreground font-medium tabular-nums">
                  {currentIndex + 1} / {stories.length}{hasMore ? '+' : ''}
                </span>
              )}
            </div>
            {loadingMore && <p className="text-center text-xs text-muted-foreground mt-1">Loading more…</p>}
          </>
        )}
      </div>

      {/* ── DESKTOP GRID ── */}
      <div className="hidden md:block">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-5">
            {Array(6).fill(0).map((_, i) => (
              <div key={i} className="rounded-2xl border border-border overflow-hidden">
                <Skeleton className="h-44 rounded-none" />
                <div className="p-4 space-y-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-5 w-full" /><Skeleton className="h-4 w-3/4" /></div>
              </div>
            ))}
          </div>
        ) : stories.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <BookOpen size={40} className="mx-auto mb-3 opacity-30" />
            <p className="text-lg font-medium">No stories yet in this category.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-5">
              {stories.map(story => (
                <StoryCard key={story.id} story={story} categoryColors={CATEGORY_COLORS} onClick={() => setSelectedStory(story)} />
              ))}
            </div>
            {hasMore && (
              <div className="mt-10 flex justify-center">
                <Button variant="outline" onClick={() => fetchPage(activeCategory, offsetRef.current, false)} disabled={loadingMore}>
                  {loadingMore ? 'Loading…' : 'Load More Stories'}
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {selectedStory && (
        <StoryDetailModal story={selectedStory} categoryColors={CATEGORY_COLORS} onClose={() => setSelectedStory(null)} />
      )}
    </div>
  );
}
