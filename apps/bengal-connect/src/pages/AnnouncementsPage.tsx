import { useEffect, useState } from 'react';
import { getPublicAnnouncements, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetPublicAnnouncementsOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarDays, MapPin } from 'lucide-react';
import { format } from 'date-fns';

type Announcement = GetPublicAnnouncementsOutputType['announcements'][0];

const categoryColor: Record<string, string> = {
  Meetup: 'bg-green-100 text-green-700 border-green-200',
  Event: 'bg-blue-100 text-blue-700 border-blue-200',
  General: 'bg-gray-100 text-gray-700 border-gray-200',
};

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: '/announcements', userAgent: navigator.userAgent, referrer: document.referrer }).catch(() => {});
    getPublicAnnouncements({}).then(r => setAnnouncements(r.announcements)).finally(() => setLoading(false));
  }, []);

  return (
    <div className="container mx-auto px-4 py-10 max-w-4xl">
      <h1 className="text-3xl font-bold mb-2">Announcements</h1>
      <p className="text-muted-foreground mb-8">Stay updated with the latest news, meetups, and notifications from the Bengali community.</p>

      {loading ? (
        <div className="space-y-4">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
      ) : announcements.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">No announcements yet. Check back soon!</div>
      ) : (
        <div className="space-y-4">
          {announcements.map(a => (
            <Card key={a.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base font-semibold">{a.title}</CardTitle>
                  {a.category && (
                    <span className={`text-xs px-2.5 py-0.5 rounded-full border font-medium shrink-0 ${categoryColor[a.category] ?? categoryColor.General}`}>
                      {a.category}
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-0 space-y-2">
                {a.content && <p className="text-sm text-muted-foreground font-bold mb-8 whitespace-pre-line">{a.content}</p>}
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  {a.location && <span className="flex items-center gap-1"><MapPin size={11} />{a.location}</span>}
                  {a.eventDate && <span className="flex items-center gap-1"><CalendarDays size={11} />{format(new Date(a.eventDate), 'MMMM d, yyyy')}</span>}
                  {a.createdAt && <span className="text-muted-foreground/60">Posted {format(new Date(a.createdAt), 'MMM d, yyyy')}</span>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
