import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPublicEvents, getPublicAnnouncements, getHeroSlides, getMyProfile, getBirthdayData, getLiveScoreboard, getSiteSettings } from 'zitejs/api';
import type { GetPublicEventsOutputType, GetPublicAnnouncementsOutputType, GetHeroSlidesOutputType, GetBirthdayDataOutputType, GetLiveScoreboardOutputType } from 'zitejs/api';
import HomeBirthdayBanner from '@/components/HomeBirthdayBanner';
import LiveVideoSection from '@/components/LiveVideoSection';
import YoutubeVideoSection from '@/components/YoutubeVideoSection';
import AnimatedAlbum from '@/components/AnimatedAlbum';
import { useAuth } from '@project/components/lib/legacyAuth';
import { Button } from '@project/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { Skeleton } from '@project/components/ui/skeleton';
import { CalendarDays, MapPin, Bell, ChevronRight, Users, ChevronLeft, AlertCircle, X, Zap, Trophy, Clock } from 'lucide-react';
import { format } from 'date-fns';

type Event = GetPublicEventsOutputType['events'][0];
type Announcement = GetPublicAnnouncementsOutputType['announcements'][0];
type Slide = GetHeroSlidesOutputType['slides'][0];
type LiveMatch = GetLiveScoreboardOutputType['liveMatches'][0];

const categoryColor: Record<string, string> = {
  Meetup: 'bg-green-100 text-green-700 border-green-200',
  Event: 'bg-blue-100 text-blue-700 border-blue-200',
  General: 'bg-gray-100 text-gray-700 border-gray-200'
};

function formatMatchDate(isoStr: string, fmt: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  const local = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes());
  return format(local, fmt);
}

export default function HomePage() {
  const { user, isLoading: authLoading } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [heroSlides, setHeroSlides] = useState<Slide[]>([]);
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);
  const [profileIncomplete, setProfileIncomplete] = useState(false);
  const [profileBannerDismissed, setProfileBannerDismissed] = useState(false);
  const [birthdayData, setBirthdayData] = useState<GetBirthdayDataOutputType | null>(null);
  const [liveData, setLiveData] = useState<GetLiveScoreboardOutputType | null>(null);
  const [heroMode, setHeroMode] = useState<'carousel' | 'album'>('carousel');

  const hasLiveMatches = (liveData?.liveMatches?.length ?? 0) > 0;

  // Fetch live scoreboard data
  useEffect(() => {
    const t = setTimeout(() => {
      getLiveScoreboard({}).then(setLiveData).catch(() => {});
    }, 1800);
    return () => clearTimeout(t);
  }, []);

  // Auto-refresh live scoreboard every 30s when live matches exist
  useEffect(() => {
    if (!hasLiveMatches) return;
    const interval = setInterval(() => {
      getLiveScoreboard({}).then(setLiveData).catch(() => {});
    }, 30_000);
    return () => clearInterval(interval);
  }, [hasLiveMatches]);

  useEffect(() => {
    if (authLoading || !user) return;
    const t = setTimeout(() => {
      getMyProfile({}).then(p => {
        if (!p.isProfileComplete) setProfileIncomplete(true);
      }).catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [user, authLoading]);

  useEffect(() => {
    getSiteSettings({}).then(r => {
      if (r.settings.heroMode === 'album') setHeroMode('album');
    }).catch(() => {});
    getHeroSlides({}).then(s => setHeroSlides(s.slides)).catch(() => {});
    const t1 = setTimeout(() => {
      getPublicEvents({ userEmail: user?.email ?? '' }).then(e => setEvents(e.events.slice(0, 3))).catch(() => {}).finally(() => setLoading(false));
    }, 600);
    const t2 = setTimeout(() => {
      getPublicAnnouncements({}).then(a => setAnnouncements(a.announcements.slice(0, 4))).catch(() => {});
    }, 1200);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [user]);

  useEffect(() => {
    if (authLoading || !user) return;
    const localNow = new Date();
    const localMM = String(localNow.getMonth() + 1).padStart(2, '0');
    const localDD = String(localNow.getDate()).padStart(2, '0');
    const t = setTimeout(() => {
      getBirthdayData({ todayDate: `${localMM}-${localDD}` }).then(bd => setBirthdayData(bd)).catch(() => {});
    }, 2000);
    return () => clearTimeout(t);
  }, [user, authLoading]);

  useEffect(() => {
    if (heroSlides.length < 2 || hasLiveMatches) return;
    const timer = setInterval(() => setSlide(s => (s + 1) % heroSlides.length), 5000);
    return () => clearInterval(timer);
  }, [heroSlides.length, hasLiveMatches]);

  const prev = () => setSlide(s => (s - 1 + heroSlides.length) % heroSlides.length);
  const next = () => setSlide(s => (s + 1) % heroSlides.length);
  const currentSlide = heroSlides[slide];

  return (
    <div>
      {/* Profile Incomplete Banner */}
      {user && profileIncomplete && !profileBannerDismissed && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-3">
          <div className="container mx-auto max-w-5xl flex items-center gap-3">
            <AlertCircle size={18} className="text-amber-600 shrink-0" />
            <p className="text-sm text-amber-800 flex-1">
              <span className="font-semibold">Your profile is incomplete.</span>{' '}
              Please add your phone number and hometown so the community can connect with you.
            </p>
            <Link to="/profile">
              <Button size="sm" variant="outline" className="border-amber-400 text-amber-800 hover:bg-amber-100 shrink-0 text-xs">
                Complete Profile
              </Button>
            </Link>
            <button onClick={() => setProfileBannerDismissed(true)} className="text-amber-600 hover:text-amber-800 shrink-0">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Birthday Banner */}
      {birthdayData && birthdayData.enabled && birthdayData.celebrants.length > 0 && (
        <HomeBirthdayBanner
          celebrants={birthdayData.celebrants}
          animStyle={birthdayData.style}
          colorScheme={birthdayData.colorScheme}
        />
      )}

      {/* Hero Section — live scoreboard > album > carousel */}
      {hasLiveMatches ? (
        <HeroLiveScore liveData={liveData!} />
      ) : heroMode === 'album' ? (
        <HeroAlbumWrapper />
      ) : (
        <HeroCarousel
          heroSlides={heroSlides}
          slide={slide}
          currentSlide={currentSlide}
          loading={loading}
          prev={prev}
          next={next}
          setSlide={setSlide}
        />
      )}

      {/* Live Video Section */}
      <LiveVideoSection />

      {/* Non-live scoreboard — upcoming/recent matches (shown when no live matches) */}
      {!hasLiveMatches && liveData?.tournament && (
        (liveData.upcomingMatches.length > 0 || liveData.recentMatches.length > 0) && (
          <NonLiveScoreboard data={liveData} />
        )
      )}

      {/* YouTube Community Videos */}
      <YoutubeVideoSection />

      {/* Announcements */}
      <section className="container mx-auto px-4 py-12 max-w-5xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold flex items-center gap-2"><Bell size={22} className="text-primary" /> Latest Announcements</h2>
          <Button asChild variant="ghost" size="sm"><Link to="/announcements" className="flex items-center gap-1">See all <ChevronRight size={16} /></Link></Button>
        </div>
        {loading ? (
          <div className="grid sm:grid-cols-2 gap-4">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
        ) : announcements.length === 0 ? (
          <p className="text-muted-foreground">No announcements yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {announcements.map(a => (
              <Card key={a.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base font-semibold">{a.title}</CardTitle>
                    {a.category && <span className={`text-xs px-2 py-0.5 rounded-full border font-medium shrink-0 ${categoryColor[a.category] ?? categoryColor.General}`}>{a.category}</span>}
                  </div>
                </CardHeader>
                <CardContent className="pt-0 space-y-1">
                  {a.content && <p className="text-sm text-muted-foreground line-clamp-2">{a.content}</p>}
                  <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                    {a.location && <span className="flex items-center gap-1"><MapPin size={11} />{a.location}</span>}
                    {a.eventDate && <span className="flex items-center gap-1"><CalendarDays size={11} />{format(new Date(a.eventDate), 'MMM d, yyyy')}</span>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Upcoming Events */}
      <section className="bg-muted/40 py-16">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold flex items-center gap-2"><CalendarDays size={22} className="text-primary" /> Upcoming Events</h2>
            <Button asChild variant="ghost" size="sm"><Link to="/events" className="flex items-center gap-1">See all <ChevronRight size={16} /></Link></Button>
          </div>
          {loading ? (
            <div className="grid sm:grid-cols-3 gap-4">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}</div>
          ) : events.length === 0 ? (
            <p className="text-muted-foreground">No upcoming events.</p>
          ) : (
            <div className="grid sm:grid-cols-3 gap-4">
              {events.map(event => (
                <Link to={`/events/${event.id}`} key={event.id}>
                  <Card className="h-full hover:shadow-md transition-shadow overflow-hidden relative">
                    {(event as any).displayStatus === 'Sold Out' && (
                      <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none bg-white/40">
                        <div className="border-[4px] border-red-600 rounded-full px-6 py-3 -rotate-12 opacity-80">
                          <span className="text-red-600 text-2xl font-black uppercase tracking-widest">Sold Out</span>
                        </div>
                      </div>
                    )}
                    {event.coverImageUrl && <img src={event.coverImageUrl} alt={event.eventTitle} className="w-full h-36 object-cover" />}
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-1">
                        <h3 className="font-semibold text-foreground">{event.eventTitle}</h3>
                        {(event as any).displayStatus === 'Upcoming' && (
                          <span className="text-[10px] bg-orange-100 text-orange-700 border border-orange-200 px-1.5 py-0.5 rounded-full font-medium shrink-0">Upcoming</span>
                        )}
                      </div>
                      {event.location && <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin size={11} />{event.location}</p>}
                      {event.eventDate && <p className="text-xs text-muted-foreground flex items-center gap-1"><CalendarDays size={11} />{format(new Date(event.eventDate), 'MMM d, yyyy')}</p>}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Footer Banner */}
      {heroSlides.length > 0 && heroSlides[0].imageUrl && (
        <section className="relative h-48 overflow-hidden">
          <img src={heroSlides[0].imageUrl} alt="" className="w-full h-full object-cover object-center" />
          <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
            <p className="text-white text-xl md:text-2xl font-semibold tracking-wide text-center px-4">আমরা বাংলার মানুষ — We are the people of Bengal 🌿</p>
          </div>
        </section>
      )}
    </div>
  );
}

/* ─── Hero: Live Score (replaces carousel when live match on) ─── */
function HeroLiveScore({ liveData }: { liveData: GetLiveScoreboardOutputType }) {
  const { tournament, liveMatches, upcomingMatches, recentMatches } = liveData;

  return (
    <section className="relative min-h-[90vh] overflow-hidden bg-gradient-to-br from-[#0a0e1a] via-[#111827] to-[#0a0e1a]">
      {/* Animated background accents */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-destructive/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center min-h-[90vh] px-4 py-8">
        {/* Logo */}
        <img
          src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/Hbp11G28gjj9kyUgi1KrIX7fKpOi6Jt4_Bongo_Buddies_cultural_emblem.png"
          alt="Bongo Buddies Bengaluru logo"
          className="w-36 h-36 object-cover mb-4"
        />

        {/* Tournament info */}
        {tournament && (
          <div className="flex items-center gap-2 mb-6">
            <span className="text-2xl">{tournament.sportEmoji}</span>
            <span className="text-white/90 font-bold text-lg">{tournament.name}</span>
          </div>
        )}

        {/* Live indicator */}
        <div className="flex items-center gap-2 mb-6">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
          </span>
          <span className="text-sm font-bold uppercase tracking-[0.2em] text-red-400">Live Now</span>
        </div>

        {/* Live Match Cards */}
        <div className="w-full max-w-xl space-y-4 mb-8">
          {liveMatches.map(m => (
            <HeroLiveMatchCard key={m.id} match={m} />
          ))}
        </div>

        {/* Upcoming / Recent compact strip */}
        {(upcomingMatches.length > 0 || recentMatches.length > 0) && (
          <div className="w-full max-w-2xl grid md:grid-cols-2 gap-4">
            {upcomingMatches.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 mb-2 flex items-center gap-1.5">
                  <Clock size={12} /> Up Next
                </h3>
                <div className="space-y-1.5">
                  {upcomingMatches.slice(0, 2).map(m => (
                    <div key={m.id} className="bg-white/5 backdrop-blur-sm rounded-lg px-3 py-2 flex items-center gap-2">
                      <span className="text-xs text-white/80 font-medium truncate">{m.teamA}</span>
                      <span className="text-[10px] text-white/40">vs</span>
                      <span className="text-xs text-white/80 font-medium truncate">{m.teamB}</span>
                      {m.matchDate && (
                        <span className="text-[10px] text-white/40 ml-auto shrink-0">
                          {formatMatchDate(m.matchDate, 'h:mm a')}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {recentMatches.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 mb-2 flex items-center gap-1.5">
                  <CalendarDays size={12} /> Recent
                </h3>
                <div className="space-y-1.5">
                  {recentMatches.slice(0, 2).map(m => (
                    <div key={m.id} className="bg-white/5 backdrop-blur-sm rounded-lg px-3 py-2 flex items-center gap-2">
                      <span className="text-xs text-white/80 font-medium truncate">{m.teamA}</span>
                      <span className="text-[10px] text-white/40">vs</span>
                      <span className="text-xs text-white/80 font-medium truncate">{m.teamB}</span>
                      <span className="text-xs font-bold text-white/90 ml-auto shrink-0 tabular-nums">
                        {m.scoreA} - {m.scoreB}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* CTA */}
        <div className="flex flex-wrap gap-3 justify-center mt-8">
          <Button asChild size="lg" className="shadow-lg">
            <Link to="/sports">View Full Scoreboard</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10 backdrop-blur-sm">
            <Link to="/events">Browse Events</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function HeroLiveMatchCard({ match }: { match: LiveMatch }) {
  return (
    <div className="relative rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/10 p-6 overflow-hidden">
      {/* Glow */}
      <div className="absolute -top-16 -right-16 w-40 h-40 bg-primary/15 rounded-full blur-3xl pointer-events-none" />

      <div className="flex items-center justify-center mb-1">
        <span className="text-xs font-medium text-white/50">{match.matchTitle}</span>
      </div>

      <div className="flex items-center justify-center gap-6 sm:gap-10 py-4">
        {/* Team A */}
        <div className="flex-1 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-2 border border-white/10">
            <span className="text-3xl font-black text-white">{match.teamA.charAt(0)}</span>
          </div>
          <p className="font-bold text-white text-sm truncate">{match.teamA}</p>
        </div>

        {/* Score */}
        <div className="text-center">
          <div className="flex items-center gap-4">
            <span className="text-5xl sm:text-6xl font-black text-white tabular-nums">{match.scoreA || '0'}</span>
            <span className="text-2xl font-bold text-white/30">:</span>
            <span className="text-5xl sm:text-6xl font-black text-white tabular-nums">{match.scoreB || '0'}</span>
          </div>
          {match.venue && (
            <p className="text-[10px] text-white/40 mt-2 flex items-center justify-center gap-1">
              <MapPin size={9} /> {match.venue}
            </p>
          )}
        </div>

        {/* Team B */}
        <div className="flex-1 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-2 border border-white/10">
            <span className="text-3xl font-black text-white">{match.teamB.charAt(0)}</span>
          </div>
          <p className="font-bold text-white text-sm truncate">{match.teamB}</p>
        </div>
      </div>
    </div>
  );
}

/* ─── Hero: Animated Album (replaces carousel when admin selects album mode) ─── */
function HeroAlbumWrapper() {
  return (
    <section className="relative h-[90vh] min-h-[500px] overflow-hidden bg-black">
      {/* Album fills the background */}
      <div className="absolute inset-0">
        <AnimatedAlbum embedded />
      </div>
      {/* Dark overlay for readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/25 to-black/70 pointer-events-none z-[1]" />

      {/* Content overlay — same structure as carousel hero */}
      <div className="relative z-[2] h-full flex flex-col items-center justify-center text-center px-4">
        <div className="container mx-auto px-4 absolute items-center justify-center h-48 w-48 top-0">
          <img src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/Hbp11G28gjj9kyUgi1KrIX7fKpOi6Jt4_Bongo_Buddies_cultural_emblem.png" alt="Bongo Buddies Bengaluru logo" className="w-48 h-48 object-cover" />
        </div>
        <div className="container mx-auto px-4 absolute items-center justify-center bottom-6">
          <h1 className="md:text-6xl font-bold text-white drop-shadow-lg text-5xl mt-12 mb-3">বঙ্গ বাডিজ ইন বেঙ্গালুরু</h1>
          <p className="text-lg md:text-xl text-white/85 mb-1 max-w-xl drop-shadow mx-auto">Our community memories, always alive</p>
          <span className="text-sm text-amber-300 font-semibold mb-8 tracking-widest uppercase">Community Album</span>
          <div className="flex flex-wrap gap-3 justify-center mt-4">
            <Button asChild size="lg" className="shadow-lg"><Link to="/register">Register as a new member!</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white text-black hover:bg-white/20 backdrop-blur-sm"><Link to="/events">Browse Events</Link></Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── Hero: Carousel (default when no live matches) ─── */
function HeroCarousel({
  heroSlides, slide, currentSlide, loading, prev, next, setSlide
}: {
  heroSlides: Slide[]; slide: number; currentSlide: Slide | undefined;
  loading: boolean; prev: () => void; next: () => void; setSlide: (n: number) => void;
}) {
  return (
    <section className="relative h-[90vh] min-h-[500px] overflow-hidden bg-muted">
      {heroSlides.length === 0 && loading && <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-muted animate-pulse" />}
      {heroSlides.map((img, i) => (
        <div key={img.id} className="absolute inset-0 transition-opacity duration-1000" style={{ opacity: i === slide ? 1 : 0 }}>
          <img src={img.imageUrl} alt={img.label} className="w-full h-full object-cover" onError={e => {
            (e.currentTarget as HTMLImageElement).src = 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/Howrah_bridge_at_dusk.jpg/1280px-Howrah_bridge_at_dusk.jpg';
          }} />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/25 to-black/70" />
        </div>
      ))}

      <div className="relative z-10 h-full flex flex-col items-center justify-center text-center px-4">
        <div className="container mx-auto px-4 absolute items-center justify-center h-48 w-48 top-0">
          <img src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/Hbp11G28gjj9kyUgi1KrIX7fKpOi6Jt4_Bongo_Buddies_cultural_emblem.png" alt="Bongo Buddies Bengaluru logo" className="w-48 h-48 object-cover" />
        </div>
        <div className="container mx-auto px-4 absolute items-center justify-center bottom-6">
          <h1 className="md:text-6xl font-bold text-white drop-shadow-lg text-5xl mt-12 mb-3">বঙ্গ বাডিজ ইন বেঙ্গালুরু</h1>
          {currentSlide && (
            <>
              <p className="text-lg md:text-xl text-white/85 mb-1 max-w-xl drop-shadow">{currentSlide.caption}</p>
              <span className="text-sm text-amber-300 font-semibold mb-8 tracking-widest uppercase">{currentSlide.label}</span>
            </>
          )}
          {!currentSlide && <div className="mb-8" />}
          <div className="flex flex-wrap gap-3 justify-center">
            <Button asChild size="lg" className="shadow-lg"><Link to="/register">Register as a new member!</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white text-black hover:bg-white/20 backdrop-blur-sm"><Link to="/events">Browse Events</Link></Button>
          </div>
        </div>
      </div>

      {heroSlides.length > 1 && (
        <>
          <button onClick={prev} className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-black/30 hover:bg-black/50 text-white rounded-full p-2 transition-colors backdrop-blur-sm"><ChevronLeft size={22} /></button>
          <button onClick={next} className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-black/30 hover:bg-black/50 text-white rounded-full p-2 transition-colors backdrop-blur-sm"><ChevronRight size={22} /></button>
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex gap-2">
            {heroSlides.map((_, i) => <button key={i} onClick={() => setSlide(i)} className={`w-2.5 h-2.5 rounded-full transition-all ${i === slide ? 'bg-amber-400 scale-125' : 'bg-white/50'}`} />)}
          </div>
        </>
      )}
    </section>
  );
}

/* ─── Non-live scoreboard (upcoming/recent when no live matches) ─── */
function NonLiveScoreboard({ data }: { data: GetLiveScoreboardOutputType }) {
  const { tournament, upcomingMatches, recentMatches } = data;
  if (!tournament) return null;

  return (
    <section className="py-12 bg-gradient-to-b from-card to-background">
      <div className="container mx-auto px-4 max-w-5xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Trophy size={22} className="text-primary" /> Sports Scoreboard
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-lg">{tournament.sportEmoji}</span>
              <span className="text-sm font-semibold text-foreground">{tournament.name}</span>
            </div>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/sports" className="flex items-center gap-1">View All <ChevronRight size={16} /></Link>
          </Button>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {upcomingMatches.length > 0 && (
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                <Clock size={14} /> Upcoming
              </h3>
              <div className="space-y-2">
                {upcomingMatches.map(m => (
                  <div key={m.id} className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-semibold text-foreground truncate">{m.teamA}</span>
                        <span className="text-muted-foreground text-xs">vs</span>
                        <span className="font-semibold text-foreground truncate">{m.teamB}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        {m.matchTitle && <span className="text-[10px] text-muted-foreground truncate">{m.matchTitle}</span>}
                        {m.matchDate && (
                          <span className="text-[10px] text-muted-foreground flex items-center gap-0.5 shrink-0">
                            <Clock size={9} /> {formatMatchDate(m.matchDate, 'MMM d, h:mm a')}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] font-medium bg-muted text-muted-foreground px-2 py-1 rounded-full shrink-0">Upcoming</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {recentMatches.length > 0 && (
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                <CalendarDays size={14} /> Recent Results
              </h3>
              <div className="space-y-2">
                {recentMatches.map(m => (
                  <div key={m.id} className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-semibold text-foreground truncate">{m.teamA}</span>
                        <span className="text-muted-foreground text-xs">vs</span>
                        <span className="font-semibold text-foreground truncate">{m.teamB}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold tabular-nums text-foreground">{m.scoreA} - {m.scoreB}</div>
                      {m.result && <p className="text-[10px] text-primary font-medium truncate max-w-[120px]">{m.result}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
