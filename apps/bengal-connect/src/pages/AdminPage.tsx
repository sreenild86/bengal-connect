import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import {
  adminGetEvents, adminGetAnnouncements, adminGetMediaPaginated,
  adminSaveEvent, adminDeleteEvent,
  adminSaveAnnouncement, adminDeleteAnnouncement,
  adminSaveMedia, adminDeleteMedia,
  adminGetSlides, adminSaveSlide, adminDeleteSlide,
  adminGetAllMedia,
  adminArchivePastEvents,
} from 'zitejs/api';
import type {
  AdminGetEventsOutputType, AdminGetAnnouncementsOutputType,
  AdminGetMediaPaginatedOutputType, AdminGetSlidesOutputType, AdminGetAllMediaOutputType,
} from 'zitejs/api';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { toast } from 'sonner';
import EventForm from '@/components/admin/EventForm';
import AnnouncementForm from '@/components/admin/AnnouncementForm';
import MediaForm from '@/components/admin/MediaForm';
import SlideForm from '@/components/admin/SlideForm';
import AdminTable from '@/components/admin/AdminTable';
import SlidesAdminTable from '@/components/admin/SlidesAdminTable';
import { Plus, Archive, Images, SlidersHorizontal } from 'lucide-react';
import MembersAdminPanel from '@/components/admin/MembersAdminPanel';
import FormBuilderPanel from '@/components/admin/FormBuilderPanel';
import BackgroundSettingsPanel from '@/components/admin/BackgroundSettingsPanel';
import EventRegistrationsAdminPanel from '@/components/admin/EventRegistrationsAdminPanel';
import StoriesAdminPanel from '@/components/admin/StoriesAdminPanel';
import BirthdayAdminPanel from '@/components/admin/BirthdayAdminPanel';
import LiveStreamPanel from '@/components/admin/LiveStreamPanel';
import FormSubmissionsPanel from '@/components/admin/FormSubmissionsPanel';
import TeamOwnersAdminPanel from '@/components/admin/TeamOwnersAdminPanel';
import WhatsAppGroupPanel from '@/components/admin/WhatsAppGroupPanel';
import WhatsAppLinksPanel from '@/components/admin/WhatsAppLinksPanel';
import MatchLabAdminPanel from '@/components/admin/MatchLabAdminPanel';
import MaintenancePanel from '@/components/admin/MaintenancePanel';
import ChatSummaryPanel from '@/components/admin/ChatSummaryPanel';
import RoleManagementPanel from '@/components/admin/RoleManagementPanel';
import PageAccessPanel from '@/components/admin/PageAccessPanel';
import YoutubeVideosAdminPanel from '@/components/admin/YoutubeVideosAdminPanel';
import ContactRequestsPanel from '@/components/admin/ContactRequestsPanel';
import InfluencerRequestsPanel from '@/components/admin/InfluencerRequestsPanel';
import HistoryPanel from '@/components/admin/HistoryPanel';
import { useDebouncedCallback } from 'use-debounce';
import { getSiteSettings, adminSaveSiteSettings } from 'zitejs/api';

type Slide = AdminGetSlidesOutputType['slides'][0];
type FolderItem = AdminGetAllMediaOutputType['folders'][0];

const TAB_OPTIONS = [
  { value: 'slides', label: '🖼 Slides' },
  { value: 'events', label: '📅 Events' },
  { value: 'announcements', label: '📣 Announcements' },
  { value: 'media', label: '🎞 Media' },
  { value: 'members', label: '👥 Registered as Members' },
  { value: 'event-registrations', label: '🎟 Event Registrations' },
  { value: 'formbuilder', label: '📋 Form Builder' },
  { value: 'formsubmissions', label: '📩 Form Submissions' },
  { value: 'teamowners', label: '👑 Sports Registrations' },
  { value: 'stories', label: '📖 Stories' },
  { value: 'birthdays', label: '🎂 Birthdays' },
  { value: 'backgrounds', label: '🖼️ Backgrounds' },
  { value: 'whatsapp', label: '💬 WhatsApp Group' },
  { value: 'whatsapp-links', label: '🔗 WhatsApp Groups' },
  { value: 'match-lab', label: '💞 Match Lab' },
  { value: 'maintenance', label: '🛠️ Maintenance' },
  { value: 'ai-chat', label: '🤖 AI Chat Summary' },
  { value: 'live', label: '🔴 Live' },
  { value: 'roles', label: '🎭 Roles' },
  { value: 'pages', label: '📄 Page Access' },
  { value: 'youtube', label: '▶️ YouTube Videos' },
  { value: 'contact-requests', label: '📨 Contact Requests' },
  { value: 'influencers', label: '📸 Social Profiles' },
  { value: 'history', label: '📦 History' },
];

/* ── Paginated Events Tab ── */
function EventsTab({ onArchive }: { onArchive: (id: string, title: string) => void }) {
  const [data, setData] = useState<AdminGetEventsOutputType | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [editingEvent, setEditingEvent] = useState<AdminGetEventsOutputType['events'][0] | null | 'new'>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  const fetchData = useCallback(async (p: number, ps: number, q: string) => {
    setLoading(true);
    try {
      const res = await adminGetEvents({ page: p, pageSize: ps, search: q || undefined });
      setData(res);
    } catch { toast.error('Failed to load events'); }
    finally { setLoading(false); }
  }, []);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q); setPage(1); fetchData(1, pageSize, q);
  }, 400);

  useEffect(() => { fetchData(1, pageSize, ''); }, []);

  const handleSaveEvent = async (values: Parameters<typeof adminSaveEvent>[0]) => {
    await adminSaveEvent(values); toast.success('Event saved!'); setEditingEvent(null); fetchData(page, pageSize, search);
  };
  const handleDeleteEvent = async (id: string) => {
    await adminDeleteEvent({ id }); toast.success('Deleted'); fetchData(page, pageSize, search);
  };
  const handleArchiveEvent = async (id: string, title: string) => {
    setArchivingId(id);
    try {
      const res = await adminArchivePastEvents({ eventId: id });
      toast.success(`Archived "${res.title}" with ${res.registrationsArchived} registrations`);
      fetchData(page, pageSize, search);
      onArchive(id, title);
    } catch (e: any) { toast.error(e.message || 'Archive failed'); }
    finally { setArchivingId(null); }
  };

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">Events ({data?.total ?? 0})</h2>
        <Button size="sm" onClick={() => setEditingEvent('new')}><Plus size={15} className="mr-1" />New Event</Button>
      </div>
      {!data && loading ? <Skeleton className="h-40 rounded-xl" /> : (
        <AdminTable
          rows={(data?.events ?? []) as Record<string, unknown>[]}
          columns={['eventTitle', 'location', 'eventDate', 'status']}
          labels={{ eventTitle: 'Title', location: 'Location', eventDate: 'Date', status: 'Status' }}
          onEdit={r => setEditingEvent(r as AdminGetEventsOutputType['events'][0])}
          onDelete={handleDeleteEvent}
          searchPlaceholder="Search events…"
          extraActions={r => {
            const status = (r.status as string) ?? '';
            const isCompleted = status === 'Completed';
            return (
              <Button size="icon" variant="ghost"
                className={`h-7 w-7 ${isCompleted ? 'text-muted-foreground hover:text-primary' : 'text-muted-foreground/30 cursor-not-allowed'}`}
                title={isCompleted ? 'Archive to History' : 'Change status to Completed to archive'}
                disabled={!isCompleted || archivingId === (r.id as string)}
                onClick={() => handleArchiveEvent(r.id as string, (r.eventTitle as string) ?? 'Event')}>
                <Archive size={13} />
              </Button>
            );
          }}
          serverPagination={{
            page: data?.page ?? 1, totalPages: data?.totalPages ?? 1, total: data?.total ?? 0,
            pageSize: data?.pageSize ?? pageSize, search: searchInput, loading,
            onPageChange: p => { setPage(p); fetchData(p, pageSize, search); },
            onPageSizeChange: ps => { setPageSize(ps); setPage(1); fetchData(1, ps, search); },
            onSearchChange: q => { setSearchInput(q); debouncedSearch(q); },
          }}
        />
      )}
      {editingEvent !== null && (
        <EventForm initial={editingEvent === 'new' ? undefined : editingEvent} onSave={handleSaveEvent} onClose={() => setEditingEvent(null)} />
      )}
    </>
  );
}

/* ── Paginated Announcements Tab ── */
function AnnouncementsTab() {
  const [data, setData] = useState<AdminGetAnnouncementsOutputType | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [editingAnn, setEditingAnn] = useState<AdminGetAnnouncementsOutputType['announcements'][0] | null | 'new'>(null);

  const fetchData = useCallback(async (p: number, ps: number, q: string) => {
    setLoading(true);
    try {
      const res = await adminGetAnnouncements({ page: p, pageSize: ps, search: q || undefined });
      setData(res);
    } catch { toast.error('Failed to load announcements'); }
    finally { setLoading(false); }
  }, []);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q); setPage(1); fetchData(1, pageSize, q);
  }, 400);

  useEffect(() => { fetchData(1, pageSize, ''); }, []);

  const handleSaveAnn = async (values: Parameters<typeof adminSaveAnnouncement>[0]) => {
    await adminSaveAnnouncement(values); toast.success('Announcement saved!'); setEditingAnn(null); fetchData(page, pageSize, search);
  };
  const handleDeleteAnn = async (id: string) => {
    await adminDeleteAnnouncement({ id }); toast.success('Deleted'); fetchData(page, pageSize, search);
  };

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">Announcements ({data?.total ?? 0})</h2>
        <Button size="sm" onClick={() => setEditingAnn('new')}><Plus size={15} className="mr-1" />New Announcement</Button>
      </div>
      {!data && loading ? <Skeleton className="h-40 rounded-xl" /> : (
        <AdminTable
          rows={(data?.announcements ?? []) as Record<string, unknown>[]}
          columns={['title', 'category', 'location', 'eventDate', 'status']}
          labels={{ title: 'Title', category: 'Category', location: 'Location', eventDate: 'Date', status: 'Status' }}
          onEdit={r => setEditingAnn(r as AdminGetAnnouncementsOutputType['announcements'][0])}
          onDelete={handleDeleteAnn}
          searchPlaceholder="Search announcements…"
          serverPagination={{
            page: data?.page ?? 1, totalPages: data?.totalPages ?? 1, total: data?.total ?? 0,
            pageSize: data?.pageSize ?? pageSize, search: searchInput, loading,
            onPageChange: p => { setPage(p); fetchData(p, pageSize, search); },
            onPageSizeChange: ps => { setPageSize(ps); setPage(1); fetchData(1, ps, search); },
            onSearchChange: q => { setSearchInput(q); debouncedSearch(q); },
          }}
        />
      )}
      {editingAnn !== null && (
        <AnnouncementForm initial={editingAnn === 'new' ? undefined : editingAnn} onSave={handleSaveAnn} onClose={() => setEditingAnn(null)} />
      )}
    </>
  );
}

/* ── Paginated Media Tab ── */
function MediaTab() {
  const [data, setData] = useState<AdminGetMediaPaginatedOutputType | null>(null);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [editingMedia, setEditingMedia] = useState<AdminGetMediaPaginatedOutputType['media'][0] | null | 'new'>(null);

  const fetchData = useCallback(async (p: number, ps: number, q: string) => {
    setLoading(true);
    try {
      const [res, foldersRes] = await Promise.all([
        adminGetMediaPaginated({ page: p, pageSize: ps, search: q || undefined }),
        folders.length === 0 ? adminGetAllMedia({}) : Promise.resolve(null),
      ]);
      setData(res);
      if (foldersRes) setFolders(foldersRes.folders);
    } catch { toast.error('Failed to load media'); }
    finally { setLoading(false); }
  }, [folders.length]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q); setPage(1); fetchData(1, pageSize, q);
  }, 400);

  useEffect(() => { fetchData(1, pageSize, ''); }, []);

  const handleSaveMedia = async (values: Parameters<typeof adminSaveMedia>[0]) => {
    await adminSaveMedia(values); toast.success('Media saved!'); setEditingMedia(null); fetchData(page, pageSize, search);
  };
  const handleDeleteMedia = async (id: string) => {
    await adminDeleteMedia({ id }); toast.success('Deleted'); fetchData(page, pageSize, search);
  };

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">Media ({data?.total ?? 0})</h2>
        <Button size="sm" onClick={() => setEditingMedia('new')}><Plus size={15} className="mr-1" />Upload Media</Button>
      </div>
      {!data && loading ? <Skeleton className="h-40 rounded-xl" /> : (
        <AdminTable
          rows={(data?.media ?? []) as Record<string, unknown>[]}
          columns={['title', 'mediaType', 'status', 'uploadedAt']}
          labels={{ title: 'Title', mediaType: 'Type', status: 'Status', uploadedAt: 'Uploaded' }}
          onEdit={r => setEditingMedia(r as AdminGetMediaPaginatedOutputType['media'][0])}
          onDelete={handleDeleteMedia}
          searchPlaceholder="Search media…"
          serverPagination={{
            page: data?.page ?? 1, totalPages: data?.totalPages ?? 1, total: data?.total ?? 0,
            pageSize: data?.pageSize ?? pageSize, search: searchInput, loading,
            onPageChange: p => { setPage(p); fetchData(p, pageSize, search); },
            onPageSizeChange: ps => { setPageSize(ps); setPage(1); fetchData(1, ps, search); },
            onSearchChange: q => { setSearchInput(q); debouncedSearch(q); },
          }}
        />
      )}
      {editingMedia !== null && (
        <MediaForm initial={editingMedia === 'new' ? undefined : editingMedia as any} folders={folders} onSave={handleSaveMedia} onClose={() => setEditingMedia(null)} />
      )}
    </>
  );
}

export default function AdminPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [activeTab, setActiveTab] = useState('slides');
  const [slides, setSlides] = useState<Slide[]>([]);
  const [slidesLoading, setSlidesLoading] = useState(true);
  const [editingSlide, setEditingSlide] = useState<Slide | null | 'new'>(null);
  const [heroMode, setHeroMode] = useState<'carousel' | 'album'>('carousel');
  const [heroModeLoading, setHeroModeLoading] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user]);

  const loadSlides = useCallback(() => {
    setSlidesLoading(true);
    adminGetSlides({}).then(s => setSlides(s.slides))
      .catch(() => toast.error('Failed to load slides'))
      .finally(() => setSlidesLoading(false));
  }, []);

  useEffect(() => { if (user?.role === 'Admin' || user?.role === 'Super Admin') loadSlides(); }, [user]);

  // Load hero mode setting
  useEffect(() => {
    if (user?.role === 'Admin' || user?.role === 'Super Admin') {
      getSiteSettings({}).then(r => {
        if (r.settings.heroMode === 'album') setHeroMode('album');
      }).catch(() => {});
    }
  }, [user]);

  if (isLoading || !user) return null;
  if (user.role !== 'Admin' && user.role !== 'Super Admin') return (
    <div className="container mx-auto px-4 py-20 text-center">
      <p className="text-muted-foreground text-lg">Access denied. Admins only.</p>
    </div>
  );

  const handleSaveSlide = async (values: Parameters<typeof adminSaveSlide>[0]) => {
    await adminSaveSlide(values); toast.success('Slide saved!'); setEditingSlide(null); loadSlides();
  };
  const handleDeleteSlide = async (id: string) => {
    await adminDeleteSlide({ id }); toast.success('Deleted'); loadSlides();
  };

  const toggleHeroMode = async () => {
    const next = heroMode === 'carousel' ? 'album' : 'carousel';
    setHeroModeLoading(true);
    try {
      await adminSaveSiteSettings({ settingKey: 'heroMode', settingValue: next });
      setHeroMode(next);
      toast.success(`Homepage hero switched to ${next === 'album' ? 'Animated Album' : 'Image Carousel'}`);
    } catch { toast.error('Failed to update'); }
    setHeroModeLoading(false);
  };

  const activeLabel = TAB_OPTIONS.find(t => t.value === activeTab)?.label ?? 'Select section';

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      <h1 className="text-2xl sm:text-3xl font-bold mb-1">Admin Panel</h1>
      <p className="text-muted-foreground mb-6 text-sm">Manage events, announcements, media, slides, and settings.</p>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        {/* Mobile: dropdown nav */}
        <div className="md:hidden mb-4">
          <Select value={activeTab} onValueChange={setActiveTab}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={activeLabel} />
            </SelectTrigger>
            <SelectContent>
              {TAB_OPTIONS.map(tab => (
                <SelectItem key={tab.value} value={tab.value}>{tab.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Desktop: tab strip */}
        <TabsList className="hidden md:flex flex-wrap h-auto gap-1 mb-6 p-1">
          {TAB_OPTIONS.map(tab => (
            <TabsTrigger key={tab.value} value={tab.value} className="text-xs">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Slides */}
        <TabsContent value="slides">
          {/* Hero Mode Toggle */}
          <div className="flex items-center justify-between mb-4 p-3 rounded-xl border border-border bg-card">
            <div className="flex items-center gap-3">
              {heroMode === 'album' ? <Images size={18} className="text-primary" /> : <SlidersHorizontal size={18} className="text-primary" />}
              <div>
                <p className="text-sm font-semibold">Homepage Hero Display</p>
                <p className="text-xs text-muted-foreground">
                  Currently showing: <span className="font-medium text-foreground">{heroMode === 'album' ? 'Animated Album (from Gallery)' : 'Image Carousel (Slides)'}</span>
                </p>
              </div>
            </div>
            <Button size="sm" variant="outline" disabled={heroModeLoading} onClick={toggleHeroMode}>
              {heroModeLoading ? 'Saving…' : heroMode === 'album' ? 'Switch to Carousel' : 'Switch to Album'}
            </Button>
          </div>

          <div className="flex justify-between items-center mb-3">
            <div>
              <h2 className="text-lg font-semibold">Homepage Slides ({slides.length})</h2>
              <p className="text-xs text-muted-foreground">Upload or link images for the hero carousel.</p>
            </div>
            <Button size="sm" onClick={() => setEditingSlide('new')}><Plus size={15} className="mr-1" />Add Slide</Button>
          </div>
          {slidesLoading ? <Skeleton className="h-40 rounded-xl" /> : (
            <SlidesAdminTable slides={slides} onEdit={s => setEditingSlide(s)} onDelete={handleDeleteSlide} />
          )}
          {editingSlide !== null && (
            <SlideForm initial={editingSlide === 'new' ? undefined : editingSlide} onSave={handleSaveSlide} onClose={() => setEditingSlide(null)} />
          )}
        </TabsContent>

        {/* Events — server-side paginated */}
        <TabsContent value="events">
          <EventsTab onArchive={() => {}} />
        </TabsContent>

        {/* Announcements — server-side paginated */}
        <TabsContent value="announcements">
          <AnnouncementsTab />
        </TabsContent>

        {/* Media — server-side paginated */}
        <TabsContent value="media">
          <MediaTab />
        </TabsContent>

        {/* Members */}
        <TabsContent value="members">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Member Registrations</h2>
            <p className="text-sm text-muted-foreground">Review and manage community member applications.</p>
          </div>
          <MembersAdminPanel />
        </TabsContent>

        {/* Event Registrations */}
        <TabsContent value="event-registrations">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Event Registrations</h2>
            <p className="text-sm text-muted-foreground">View registrations for all events or filter by event and export.</p>
          </div>
          <EventRegistrationsAdminPanel />
        </TabsContent>

        {/* Form Builder */}
        <TabsContent value="formbuilder">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Registration Form Builder</h2>
            <p className="text-sm text-muted-foreground">Add, remove, or reorder fields on the public member registration form.</p>
          </div>
          <FormBuilderPanel />
        </TabsContent>

        {/* Form Submissions */}
        <TabsContent value="formsubmissions">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Form Submissions</h2>
            <p className="text-sm text-muted-foreground">Review responses submitted through your forms. Mark as reviewed or delete entries.</p>
          </div>
          <FormSubmissionsPanel />
        </TabsContent>

        <TabsContent value="teamowners">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Sports Registrations — Team Owners</h2>
            <p className="text-sm text-muted-foreground">Review every team owner application, approve them as owners, and update team names or details.</p>
          </div>
          <TeamOwnersAdminPanel />
        </TabsContent>

        {/* Stories */}
        <TabsContent value="stories">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Community Stories</h2>
            <p className="text-sm text-muted-foreground">Review, approve, or reject member-submitted stories.</p>
          </div>
          <StoriesAdminPanel />
        </TabsContent>

        {/* Birthdays */}
        <TabsContent value="birthdays">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Birthday Animation System</h2>
            <p className="text-sm text-muted-foreground">Configure the birthday celebration animations shown to members and on the home page.</p>
          </div>
          <BirthdayAdminPanel />
        </TabsContent>

        {/* Backgrounds */}
        <TabsContent value="backgrounds">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Page Background Images</h2>
            <p className="text-sm text-muted-foreground">Upload blurred background images for each page.</p>
          </div>
          <BackgroundSettingsPanel />
        </TabsContent>

        {/* WhatsApp Group */}
        <TabsContent value="whatsapp">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">WhatsApp Group Tracker</h2>
            <p className="text-sm text-muted-foreground">Track which approved members have joined the WhatsApp group. Reject members who haven't joined.</p>
          </div>
          <WhatsAppGroupPanel />
        </TabsContent>

        {/* WhatsApp Group Links */}
        <TabsContent value="whatsapp-links">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">WhatsApp Groups</h2>
            <p className="text-sm text-muted-foreground">Manage the WhatsApp link for each member group. Members only see the link for their own group when it's visible.</p>
          </div>
          <WhatsAppLinksPanel />
        </TabsContent>

        <TabsContent value="match-lab">
          <MatchLabAdminPanel />
        </TabsContent>

        <TabsContent value="maintenance">
          <MaintenancePanel />
        </TabsContent>

        {/* AI Chat Summary */}
        <TabsContent value="ai-chat">
          <div className="mb-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">🤖 AI Chat Summariser</h2>
            <p className="text-sm text-muted-foreground mt-1">Upload a WhatsApp group chat export (.txt) and get an AI-generated summary for any time period.</p>
          </div>
          <ChatSummaryPanel />
        </TabsContent>

        {/* Roles */}
        <TabsContent value="roles">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Role Management</h2>
            <p className="text-sm text-muted-foreground">Create custom roles (e.g. Volunteer, Drama Member) and assign them to approved members.</p>
          </div>
          <RoleManagementPanel />
        </TabsContent>

        {/* Page Access Control */}
        <TabsContent value="pages">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Page Access Control</h2>
            <p className="text-sm text-muted-foreground">Control which roles can view each page, and create new custom pages with role-based access and form fields.</p>
          </div>
          <PageAccessPanel />
        </TabsContent>

        {/* YouTube Videos */}
        <TabsContent value="youtube">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">YouTube Videos</h2>
            <p className="text-sm text-muted-foreground">Manage community YouTube videos shown on the home page below the carousel.</p>
          </div>
          <YoutubeVideosAdminPanel />
        </TabsContent>

        {/* Contact Requests */}
        <TabsContent value="contact-requests">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Contact Requests</h2>
            <p className="text-sm text-muted-foreground">Members can request permission to connect with professionals in the community. Review and approve or reject requests here.</p>
          </div>
          <ContactRequestsPanel />
        </TabsContent>

        {/* Influencer Requests */}
        <TabsContent value="influencers">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Social Profile Requests</h2>
            <p className="text-sm text-muted-foreground">Review and approve member requests to be listed in the community social profiles directory.</p>
          </div>
          <InfluencerRequestsPanel />
        </TabsContent>

        {/* History / Archive */}
        <TabsContent value="history">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Event & Tournament History</h2>
            <p className="text-sm text-muted-foreground">Archive past events/tournaments and download their registration data as CSV. Archived registrations are removed from the database to keep it clean.</p>
          </div>
          <HistoryPanel />
        </TabsContent>

        {/* Live Streaming */}
        <TabsContent value="live">
          <div className="mb-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              🔴 Live Event Broadcasting
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Record a live event directly from your camera. A LIVE banner shows on the Home page while recording, and the video is auto-saved to the Gallery when you stop.
            </p>
          </div>
          <LiveStreamPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
