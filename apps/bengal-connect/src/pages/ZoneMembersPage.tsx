import { useEffect } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import { HandHeart, MapPin } from 'lucide-react';
import ZoneMembersPanel from '@/components/volunteer/ZoneMembersPanel';

export default function ZoneMembersPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  if (isLoading || !user) return null;

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <MapPin size={20} className="text-primary" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Zone-wise Members</h1>
          <p className="text-sm text-muted-foreground">
            View all members grouped by their neighborhood in Bengaluru.
          </p>
        </div>
      </div>
      <ZoneMembersPanel />
    </div>
  );
}
