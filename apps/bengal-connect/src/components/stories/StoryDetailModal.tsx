import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { format } from 'date-fns';
import InteractionPanel from '@/components/InteractionPanel';

type Story = {
  id: string;
  title: string;
  content: string;
  imageUrls: string[];
  authorName: string;
  category: string;
  submittedAt: string;
};

export default function StoryDetailModal({
  story,
  categoryColors,
  onClose,
}: {
  story: Story;
  categoryColors: Record<string, string>;
  onClose: () => void;
}) {
  const [imgIndex, setImgIndex] = useState(0);
  const colorClass = categoryColors[story.category] ?? 'bg-muted text-muted-foreground border-border';
  const images = story.imageUrls;

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-w-2xl h-[90vh] flex flex-col p-0 overflow-hidden gap-0">

        {/* ── Pinned header: title + author ── */}
        <div className="shrink-0 px-6 pt-5 pb-4 border-b border-border bg-background">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${colorClass}`}>
                  {story.category}
                </span>
                {story.submittedAt && (
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(story.submittedAt), 'MMMM d, yyyy')}
                  </span>
                )}
              </div>
              {/* DialogTitle is required by shadcn for accessibility */}
              <DialogTitle className="text-xl font-bold leading-snug text-foreground pr-2">
                {story.title}
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">by {story.authorName}</p>
            </div>
            <button
              onClick={onClose}
              className="shrink-0 mt-0.5 p-1.5 rounded-full hover:bg-muted text-muted-foreground transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* ── Scrollable: image carousel + story text ── */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {images.length > 0 && (
            <div className="relative bg-muted aspect-video">
              <img
                src={images[imgIndex]}
                alt={`Image ${imgIndex + 1}`}
                className="w-full h-full object-cover"
              />
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setImgIndex(i => (i - 1 + images.length) % images.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-1.5 transition-colors"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    onClick={() => setImgIndex(i => (i + 1) % images.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-1.5 transition-colors"
                  >
                    <ChevronRight size={18} />
                  </button>
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                    {images.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setImgIndex(i)}
                        className={`w-2 h-2 rounded-full transition-all ${i === imgIndex ? 'bg-white scale-125' : 'bg-white/50'}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          <div className="p-6">
            {story.content.split('\n').map((para, i) =>
              para.trim() ? (
                <p key={i} className="mb-3 leading-relaxed text-sm text-foreground/90">
                  {para}
                </p>
              ) : (
                <br key={i} />
              )
            )}
          </div>
        </div>

        {/* ── Pinned interaction bar ── */}
        <div className="shrink-0 bg-background border-t border-border px-6 py-4">
          <InteractionPanel targetType="Story" targetId={story.id} theme="light" />
        </div>

      </DialogContent>
    </Dialog>
  );
}
