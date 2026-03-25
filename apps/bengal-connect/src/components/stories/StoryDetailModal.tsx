import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
      {/* Fixed height modal that is split: scrollable content on top, pinned interaction bar on bottom */}
      <DialogContent className="max-w-2xl h-[90vh] flex flex-col p-0 overflow-hidden">

        {/* ── Scrollable section ── */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {/* Image carousel */}
          {images.length > 0 && (
            <div className="relative bg-muted aspect-video shrink-0">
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

          <div className="p-6 space-y-4">
            <DialogHeader>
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
              <DialogTitle className="text-xl font-bold leading-snug text-left">{story.title}</DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">by {story.authorName}</p>
            </DialogHeader>

            <div className="prose prose-sm max-w-none text-foreground">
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
        </div>

        {/* ── Pinned interaction bar ── */}
        <div className="shrink-0 bg-background border-t border-border px-6 py-4">
          <InteractionPanel targetType="Story" targetId={story.id} theme="light" />
        </div>

      </DialogContent>
    </Dialog>
  );
}
