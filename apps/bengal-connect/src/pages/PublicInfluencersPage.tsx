import { useEffect, useState } from 'react';
import { getPublicInfluencers } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Instagram, ExternalLink } from 'lucide-react';

type Influencer = { id: string; memberName: string; instagramLink: string; profilePhotoUrl: string };

export default function PublicInfluencersPage() {
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPublicInfluencers({})
      .then(r => setInfluencers(r.influencers))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const extractUsername = (url: string) => {
    try {
      const path = new URL(url).pathname.replace(/\//g, '');
      return path || url;
    } catch { return url; }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 text-white px-5 py-2 rounded-full text-sm font-semibold mb-4">
          <Instagram size={16} />
          Community Influencers
        </div>
        <h1 className="text-3xl font-bold text-foreground">Our Influencers</h1>
        <p className="text-muted-foreground mt-2 max-w-md mx-auto">Discover and follow our amazing community influencers on Instagram</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="aspect-square rounded-2xl" />)}
        </div>
      ) : influencers.length === 0 ? (
        <div className="text-center py-16">
          <Instagram size={48} className="mx-auto text-muted-foreground/30 mb-4" />
          <p className="text-muted-foreground">No influencers listed yet. Check back soon!</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
          {influencers.map(inf => (
            <InfluencerCard key={inf.id} influencer={inf} extractUsername={extractUsername} />
          ))}
        </div>
      )}
    </div>
  );
}

function InfluencerCard({ influencer, extractUsername }: { influencer: Influencer; extractUsername: (url: string) => string }) {
  return (
    <a
      href={influencer.instagramLink}
      target="_blank"
      rel="noopener noreferrer"
      className="group relative bg-card border border-border rounded-2xl overflow-hidden hover:border-pink-400/50 hover:shadow-lg transition-all duration-300"
    >
      <div className="aspect-square bg-muted flex items-center justify-center overflow-hidden">
        {influencer.profilePhotoUrl ? (
          <img src={influencer.profilePhotoUrl} alt={influencer.memberName} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        ) : (
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-400 via-purple-500 to-indigo-500 flex items-center justify-center text-white text-2xl font-bold">
            {influencer.memberName.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
      <div className="p-3 text-center">
        <p className="font-semibold text-sm text-foreground truncate">{influencer.memberName}</p>
        <p className="text-xs text-pink-500 flex items-center justify-center gap-1 mt-1">
          <Instagram size={12} />
          @{extractUsername(influencer.instagramLink)}
        </p>
      </div>
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 dark:bg-black/70 rounded-full p-1.5">
        <ExternalLink size={14} className="text-pink-500" />
      </div>
    </a>
  );
}
