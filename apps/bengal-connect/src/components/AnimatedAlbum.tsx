import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getAlbumMedia } from 'zitejs/api';
import type { GetAlbumMediaOutputType } from 'zitejs/api';
import { X, ChevronLeft, ChevronRight, Play, Pause, Images } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@project/components/ui/button';

type MediaItem = GetAlbumMediaOutputType['groups'][0]['items'][0];
type MediaGroup = GetAlbumMediaOutputType['groups'][0];

const TRANSITION_INTERVAL = 4500;

const layouts = ['single', 'duo', 'grid4', 'featured-left', 'featured-right'] as const;
type Layout = typeof layouts[number];

function pickLayout(count: number, prevLayout: Layout): Layout {
  const available = count >= 4
    ? layouts
    : count >= 2
      ? (['single', 'duo', 'featured-left', 'featured-right'] as Layout[])
      : (['single'] as Layout[]);
  const filtered = available.filter(l => l !== prevLayout);
  return filtered[Math.floor(Math.random() * filtered.length)] || 'single';
}

export default function AnimatedAlbum({ embedded }: { embedded?: boolean }) {
  const [groups, setGroups] = useState<MediaGroup[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [layout, setLayout] = useState<Layout>('grid4');
  const [displayItems, setDisplayItems] = useState<MediaItem[]>([]);
  const [currentGroupLabel, setCurrentGroupLabel] = useState('');
  const [paused, setPaused] = useState(false);
  const [popup, setPopup] = useState<MediaItem | null>(null);
  const [layoutKey, setLayoutKey] = useState(0);

  // Track which group and which offset within it
  const groupIdxRef = useRef(0);
  const itemIdxRef = useRef(0);
  const layoutRef = useRef<Layout>('grid4');

  useEffect(() => {
    getAlbumMedia({}).then(r => {
      if (r.groups.length > 0) {
        // Shuffle items within each group
        const shuffledGroups = r.groups.map(g => ({
          ...g,
          items: [...g.items].sort(() => Math.random() - 0.5),
        }));
        setGroups(shuffledGroups);
        // Show first group's first items
        const first = shuffledGroups[0];
        const initial = first.items.slice(0, Math.min(4, first.items.length));
        setDisplayItems(initial);
        setCurrentGroupLabel(first.eventTitle || first.folderName);
        setLayout(pickLayout(initial.length, 'single'));
        layoutRef.current = 'grid4';
      }
      setLoaded(true);
    }).catch(() => setLoaded(true));
  }, []);

  const advance = useCallback(() => {
    if (groups.length === 0) return;

    const group = groups[groupIdxRef.current];
    const remaining = group.items.length - itemIdxRef.current;

    const newLayout = pickLayout(Math.min(remaining, group.items.length), layoutRef.current);
    layoutRef.current = newLayout;
    setLayout(newLayout);

    const slotCount = newLayout === 'grid4' ? 4 : newLayout === 'duo' ? 2 : (newLayout === 'featured-left' || newLayout === 'featured-right') ? 3 : 1;

    if (itemIdxRef.current + slotCount >= group.items.length) {
      // We've shown all items in this group — move to next group
      groupIdxRef.current = (groupIdxRef.current + 1) % groups.length;
      itemIdxRef.current = 0;
      const nextGroup = groups[groupIdxRef.current];
      setCurrentGroupLabel(nextGroup.eventTitle || nextGroup.folderName);

      const newCount = pickLayout(nextGroup.items.length, layoutRef.current);
      layoutRef.current = newCount;
      setLayout(newCount);
      const slots = newCount === 'grid4' ? 4 : newCount === 'duo' ? 2 : (newCount === 'featured-left' || newCount === 'featured-right') ? 3 : 1;
      setDisplayItems(nextGroup.items.slice(0, Math.min(slots, nextGroup.items.length)));
      itemIdxRef.current = Math.min(slots, nextGroup.items.length);
    } else {
      // Show next batch from current group
      const next = group.items.slice(itemIdxRef.current, itemIdxRef.current + slotCount);
      setDisplayItems(next);
      itemIdxRef.current += next.length;
    }
    setLayoutKey(k => k + 1);
  }, [groups]);

  useEffect(() => {
    if (groups.length === 0 || paused || popup) return;
    const timer = setInterval(advance, TRANSITION_INTERVAL);
    return () => clearInterval(timer);
  }, [groups, paused, popup, advance]);

  if (!loaded || groups.length === 0) return null;

  const allItems = groups.flatMap(g => g.items);

  const isVideo = (item: MediaItem): boolean =>
    item.mediaType === 'Video' || !!(item.mediaUrl?.match(/\.(mp4|webm|mov)(\?|$)/i));

  const gridEl = (
    <div className={`relative overflow-hidden ${embedded ? 'h-full w-full' : 'rounded-2xl bg-black/5 dark:bg-white/5'}`} style={embedded ? undefined : { minHeight: 360 }}>
      <AnimatePresence mode="wait">
        <motion.div
          key={layoutKey}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeInOut' }}
        >
          <AlbumLayout layout={layout} items={displayItems} isVideo={isVideo} onClickItem={setPopup} fullHeight />
        </motion.div>
      </AnimatePresence>
      {/* Event label badge */}
      {currentGroupLabel && (
        <div className="absolute top-3 left-3 z-10 bg-black/50 backdrop-blur-sm text-white text-xs font-semibold px-3 py-1.5 rounded-full pointer-events-none">
          {currentGroupLabel}
        </div>
      )}
      {embedded && (
        <button onClick={() => setPaused(p => !p)} className="absolute bottom-3 right-3 z-10 bg-black/40 hover:bg-black/60 text-white rounded-full p-2 backdrop-blur-sm transition-colors" title={paused ? 'Play' : 'Pause'}>
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
      )}
    </div>
  );

  if (embedded) return (<>{gridEl}<LightboxPopup popup={popup} setPopup={setPopup} items={allItems} isVideo={isVideo} /></>);

  return (
    <>
      <section className="py-12 bg-gradient-to-b from-background to-muted/30">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold flex items-center gap-2"><Images size={22} className="text-primary" /> Community Album</h2>
            <div className="flex items-center gap-2">
              <button onClick={() => setPaused(p => !p)} className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-lg hover:bg-muted" title={paused ? 'Play' : 'Pause'}>
                {paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
              <Button asChild variant="ghost" size="sm"><Link to="/media" className="flex items-center gap-1 text-sm">View Gallery <ChevronRight size={16} /></Link></Button>
            </div>
          </div>
          {gridEl}
        </div>
      </section>
      <LightboxPopup popup={popup} setPopup={setPopup} items={allItems} isVideo={isVideo} />
    </>
  );
}

/* ─── Lightbox Popup ─── */
function LightboxPopup({ popup, setPopup, items, isVideo }: { popup: MediaItem | null; setPopup: (i: MediaItem | null) => void; items: MediaItem[]; isVideo: (i: MediaItem) => boolean; }) {
  return (
    <AnimatePresence>
      {popup && (
        <motion.div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPopup(null)}>
          <motion.div className="relative max-w-4xl max-h-[85vh] w-full" initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.85, opacity: 0 }} transition={{ type: 'spring', damping: 25, stiffness: 300 }} onClick={e => e.stopPropagation()}>
            <button onClick={() => setPopup(null)} className="absolute -top-10 right-0 text-white/80 hover:text-white z-10"><X size={24} /></button>
            {isVideo(popup) ? (
              <video src={popup.mediaUrl} controls autoPlay className="w-full max-h-[80vh] rounded-xl object-contain" />
            ) : (
              <img src={popup.mediaUrl} alt={popup.title || ''} className="w-full max-h-[80vh] rounded-xl object-contain" />
            )}
            {(popup.title || popup.caption) && (
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4 rounded-b-xl">
                {popup.title && <p className="text-white font-semibold text-sm">{popup.title}</p>}
                {popup.caption && <p className="text-white/70 text-xs mt-0.5">{popup.caption}</p>}
              </div>
            )}
            <button className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-2" onClick={() => { const idx = items.findIndex(i => i.id === popup.id); setPopup(items[(idx - 1 + items.length) % items.length]); }}><ChevronLeft size={20} /></button>
            <button className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-2" onClick={() => { const idx = items.findIndex(i => i.id === popup.id); setPopup(items[(idx + 1) % items.length]); }}><ChevronRight size={20} /></button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ─── Layout Renderer ─── */
function AlbumLayout({ layout, items, isVideo, onClickItem, fullHeight }: { layout: Layout; items: MediaItem[]; isVideo: (i: MediaItem) => boolean; onClickItem: (i: MediaItem) => void; fullHeight?: boolean; }) {
  const h = fullHeight ? 'h-full' : 'h-[360px]';
  if (layout === 'duo' && items.length >= 2) {
    return (<div className={`grid grid-cols-2 gap-0 ${h}`}>{items.slice(0, 2).map((item, i) => (<AlbumCell key={item.id + '-' + i} item={item} isVideo={isVideo} onClick={() => onClickItem(item)} />))}</div>);
  }
  if (layout === 'grid4' && items.length >= 4) {
    return (<div className={`grid grid-cols-2 grid-rows-2 gap-0 ${h}`}>{items.slice(0, 4).map((item, i) => (<AlbumCell key={item.id + '-' + i} item={item} isVideo={isVideo} onClick={() => onClickItem(item)} />))}</div>);
  }
  if (layout === 'featured-left' && items.length >= 3) {
    return (<div className={`grid grid-cols-2 gap-0 ${h}`}><AlbumCell item={items[0]} isVideo={isVideo} onClick={() => onClickItem(items[0])} /><div className="grid grid-rows-2 gap-0 h-full"><AlbumCell item={items[1]} isVideo={isVideo} onClick={() => onClickItem(items[1])} /><AlbumCell item={items[2]} isVideo={isVideo} onClick={() => onClickItem(items[2])} /></div></div>);
  }
  if (layout === 'featured-right' && items.length >= 3) {
    return (<div className={`grid grid-cols-2 gap-0 ${h}`}><div className="grid grid-rows-2 gap-0 h-full"><AlbumCell item={items[0]} isVideo={isVideo} onClick={() => onClickItem(items[0])} /><AlbumCell item={items[1]} isVideo={isVideo} onClick={() => onClickItem(items[1])} /></div><AlbumCell item={items[2]} isVideo={isVideo} onClick={() => onClickItem(items[2])} /></div>);
  }
  return (<div className={h}>{items[0] && <AlbumCell item={items[0]} isVideo={isVideo} onClick={() => onClickItem(items[0])} />}</div>);
}

/* ─── Single Cell ─── */
function AlbumCell({ item, isVideo, onClick }: { item: MediaItem; isVideo: (i: MediaItem) => boolean; onClick: () => void; }) {
  return (
    <motion.div className="relative overflow-hidden cursor-pointer group min-h-0" animate={{ scale: 1 }} whileHover={{ scale: 1.02 }} transition={{ duration: 0.3 }} onClick={onClick}>
      {isVideo(item) ? (
        <video src={item.mediaUrl} muted loop autoPlay playsInline className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        <img src={item.mediaUrl} alt={item.title || ''} className="absolute inset-0 w-full h-full object-cover transition-transform duration-[2000ms] group-hover:scale-110" loading="lazy" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3">
        {(item.title || item.caption) && (<div>{item.title && <p className="text-white text-sm font-semibold drop-shadow">{item.title}</p>}{item.caption && <p className="text-white/70 text-xs drop-shadow">{item.caption}</p>}</div>)}
      </div>
    </motion.div>
  );
}
