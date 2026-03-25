import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getPublicStories, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetPublicStoriesOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { PenLine, BookOpen, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import StoryDetailModal from '@/components/stories/StoryDetailModal';

type Story = GetPublicStoriesOutputType['stories'][0];

const CATEGORIES = ['All', 'Personal', 'Community', 'Culture', 'Food & Cooking', 'Travel', 'Other'];

const CATEGORY_COLORS: Record<string, string> = {
  Personal: 'bg-purple-100 text-purple-700 border-purple-200',
  Community: 'bg-sky-100 text-sky-700 border-sky-200',
  Culture: 'bg-orange-100 text-orange-700 border-orange-200',
  'Food & Cooking': 'bg-amber-100 text-amber-700 border-amber-200',
  Travel: 'bg-teal-100 text-teal-700 border-teal-200',
  Other: 'bg-muted text-muted-foreground border-border',
};

export default function StoriesPage() {
  const { user } = useAuth();
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);

  useEffect(() => {
    setLoading(true);
    getPublicStories({ category: activeCategory })
      .then(r => setStories(r.stories))
      .finally(() => setLoading(false));
  }, [activeCategory]);

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BookOpen size={22} className="text-primary" />
            <h1 className="text-3xl font-bold">Community Stories</h1>
          </div>
          <p className="text-muted-foreground">Real stories from our Bongo Buddies community ✨</p>
        </div>
        {user?.role === 'Member' || user?.role === 'Admin' ? (
          <Button asChild>
            <Link to="/stories/submit">
              <PenLine size={15} className="mr-1.5" /> Share Your Story
            </Link>
          </Button>
        ) : (
          <Button variant="outline" asChild>
            <Link to="/register">Join to Share Your Story</Link>
          </Button>
        )}
      </div>

      {/* Category filter */}
      <div className="flex flex-wrap gap-2 mb-8">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition-all ${
              activeCategory === cat
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Stories grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array(6).fill(0).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border overflow-hidden">
              <Skeleton className="h-44 rounded-none" />
              <div className="p-4 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : stories.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <BookOpen size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-lg font-medium">No stories yet in this category.</p>
          <p className="text-sm mt-1">Be the first to share yours!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {stories.map(story => (
            <StoryCard key={story.id} story={story} categoryColors={CATEGORY_COLORS} onClick={() => setSelectedStory(story)} />
          ))}
        </div>
      )}

      {selectedStory && (
        <StoryDetailModal
          story={selectedStory}
          categoryColors={CATEGORY_COLORS}
          onClose={() => setSelectedStory(null)}
        />
      )}
    </div>
  );
}

function StoryCard({ story, categoryColors, onClick }: {
  story: Story;
  categoryColors: Record<string, string>;
  onClick: () => void;
}) {
  const hasImage = story.imageUrls.length > 0;
  const excerpt = story.content.length > 140 ? story.content.slice(0, 140) + '…' : story.content;
  const colorClass = categoryColors[story.category] ?? categoryColors['Other'];

  return (
    <button
      onClick={onClick}
      className="group text-left rounded-2xl border border-border bg-card overflow-hidden hover:shadow-md hover:border-primary/30 transition-all duration-200"
    >
      {hasImage && (
        <div className="aspect-video overflow-hidden bg-muted">
          <img
            src={story.imageUrls[0]}
            alt={story.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      )}
      {!hasImage && (
        <div className="aspect-video bg-gradient-to-br from-primary/5 to-primary/15 flex items-center justify-center">
          <BookOpen size={32} className="text-primary/30" />
        </div>
      )}
      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${colorClass}`}>
            {story.category}
          </span>
          {story.submittedAt && (
            <span className="text-xs text-muted-foreground">
              {format(new Date(story.submittedAt), 'MMM d, yyyy')}
            </span>
          )}
        </div>
        <h3 className="font-semibold text-base leading-snug mb-1.5 group-hover:text-primary transition-colors line-clamp-2">
          {story.title}
        </h3>
        <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">{excerpt}</p>
        <div className="flex items-center justify-between mt-3">
          <span className="text-xs text-muted-foreground font-medium">by {story.authorName}</span>
          <span className="text-xs text-primary flex items-center gap-0.5 font-medium">
            Read <ChevronRight size={12} />
          </span>
        </div>
      </div>
    </button>
  );
}
