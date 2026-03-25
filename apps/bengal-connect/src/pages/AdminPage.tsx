import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import {
  adminGetAll, adminSaveEvent, adminDeleteEvent,
  adminSaveAnnouncement, adminDeleteAnnouncement,
  adminSaveMedia, adminDeleteMedia,
  adminGetSlides, adminSaveSlide, adminDeleteSlide,
  adminGetAllMedia,
} from 'zite-endpoints-sdk';
import type { AdminGetAllOutputType, AdminGetSlidesOutputType, AdminGetAllMediaOutputType } from 'zite-endpoints-sdk';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import EventForm from '@/components/admin/EventForm';
import AnnouncementForm from '@/components/admin/AnnouncementForm';
import MediaForm from '@/components/admin/MediaForm';
import SlideForm from '@/components/admin/SlideForm';
import AdminTable from '@/components/admin/AdminTable';
import SlidesAdminTable from '@/components/admin/SlidesAdminTable';
import { Plus } from 'lucide-react';
import MembersAdminPanel from '@/components/admin/MembersAdminPanel';
import FormBuilderPanel from '@/components/admin/FormBuilderPanel';
import BackgroundSettingsPanel from '@/components/admin/BackgroundSettingsPanel';
import EventRegistrationsAdminPanel from '@/components/admin/EventRegistrationsAdminPanel';

type AdminData = AdminGetAllOutputType;
type Slide = AdminGetSlidesOutputType['slides'][0];
type MediaItem = AdminGetAllMediaOutputType['media'][0];
type FolderItem = AdminGetAllMediaOutputType['folders'][0];

export default function AdminPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [data, setData] = useState<AdminData | null>(null);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [mediaFolders, setMediaFolders] = useState<FolderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingEvent, setEditingEvent] = useState<AdminData['events'][0] | null | 'new'>(null);
  const [editingAnn, setEditingAnn] = useState<AdminData['announcements'][0] | null | 'new'>(null);
  const [editingMedia, setEditingMedia] = useState<MediaItem | null | 'new'>(null);
  const [editingSlide, setEditingSlide] = useState<Slide | null | 'new'>(null);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user]);

  const loadData = () => {
    setLoading(true);
    Promise.all([adminGetAll({}), adminGetSlides({}), adminGetAllMedia({})]).then(([d, s, m]) => {
      setData(d);
      setSlides(s.slides);
      setMediaItems(m.media);
      setMediaFolders(m.folders);
    }).catch(() => toast.error('Failed to load admin data')).finally(() => setLoading(false));
  };

  useEffect(() => { if (user?.role === 'Admin') loadData(); }, [user]);

  if (isLoading || !user) return null;
  if (user.role !== 'Admin') return <div className="container mx-auto px-4 py-20 text-center"><p className="text-muted-foreground text-lg">Access denied. Admins only.</p></div>;

  const handleSaveEvent = async (values: Parameters<typeof adminSaveEvent>[0]) => { await adminSaveEvent(values); toast.success('Event saved!'); setEditingEvent(null); loadData(); };
  const handleDeleteEvent = async (id: string) => { await adminDeleteEvent({ id }); toast.success('Deleted'); loadData(); };
  const handleSaveAnn = async (values: Parameters<typeof adminSaveAnnouncement>[0]) => { await adminSaveAnnouncement(values); toast.success('Announcement saved!'); setEditingAnn(null); loadData(); };
  const handleDeleteAnn = async (id: string) => { await adminDeleteAnnouncement({ id }); toast.success('Deleted'); loadData(); };
  const handleSaveMedia = async (values: Parameters<typeof adminSaveMedia>[0]) => { await adminSaveMedia(values); toast.success('Media saved!'); setEditingMedia(null); loadData(); };
  const handleDeleteMedia = async (id: string) => { await adminDeleteMedia({ id }); toast.success('Deleted'); loadData(); };
  const handleSaveSlide = async (values: Parameters<typeof adminSaveSlide>[0]) => { await adminSaveSlide(values); toast.success('Slide saved!'); setEditingSlide(null); loadData(); };
  const handleDeleteSlide = async (id: string) => { await adminDeleteSlide({ id }); toast.success('Deleted'); loadData(); };

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <h1 className="text-3xl font-bold mb-1">Admin Panel</h1>
      <p className="text-muted-foreground mb-8">Manage events, announcements, media, and homepage slides.</p>

      <Tabs defaultValue="slides">
        <TabsList className="mb-6">
          <TabsTrigger value="slides">🖼 Slides</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="announcements">Announcements</TabsTrigger>
          <TabsTrigger value="media">Media</TabsTrigger>
          <TabsTrigger value="members">👥 Members</TabsTrigger>
          <TabsTrigger value="event-registrations">🎟 Registrations</TabsTrigger>
          <TabsTrigger value="formbuilder">📋 Form Builder</TabsTrigger>
          <TabsTrigger value="backgrounds">🖼️ Backgrounds</TabsTrigger>
        </TabsList>

        <TabsContent value="slides">
          <div className="flex justify-between items-center mb-3">
            <div>
              <h2 className="text-lg font-semibold">Homepage Slides ({slides.length})</h2>
              <p className="text-sm text-muted-foreground">Upload or link your own images for Howrah Bridge, Durga Puja, etc. Defaults are shown when no slides are added.</p>
            </div>
            <Button size="sm" onClick={() => setEditingSlide('new')}><Plus size={15} className="mr-1" />Add Slide</Button>
          </div>
          {loading ? <Skeleton className="h-40 rounded-xl" /> : (
            <SlidesAdminTable slides={slides} onEdit={s => setEditingSlide(s)} onDelete={handleDeleteSlide} />
          )}
          {editingSlide !== null && (
            <SlideForm initial={editingSlide === 'new' ? undefined : editingSlide} onSave={handleSaveSlide} onClose={() => setEditingSlide(null)} />
          )}
        </TabsContent>

        <TabsContent value="events">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Events ({data?.events.length ?? 0})</h2>
            <Button size="sm" onClick={() => setEditingEvent('new')}><Plus size={15} className="mr-1" />New Event</Button>
          </div>
          {loading ? <Skeleton className="h-40 rounded-xl" /> : (
            <AdminTable rows={data?.events ?? []} columns={['eventTitle', 'location', 'eventDate', 'status']} labels={{ eventTitle: 'Title', location: 'Location', eventDate: 'Date', status: 'Status' }} onEdit={r => setEditingEvent(r as AdminData['events'][0])} onDelete={handleDeleteEvent} />
          )}
          {editingEvent !== null && <EventForm initial={editingEvent === 'new' ? undefined : editingEvent} onSave={handleSaveEvent} onClose={() => setEditingEvent(null)} />}
        </TabsContent>

        <TabsContent value="announcements">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Announcements ({data?.announcements.length ?? 0})</h2>
            <Button size="sm" onClick={() => setEditingAnn('new')}><Plus size={15} className="mr-1" />New Announcement</Button>
          </div>
          {loading ? <Skeleton className="h-40 rounded-xl" /> : (
            <AdminTable rows={data?.announcements ?? []} columns={['title', 'category', 'location', 'eventDate', 'status']} labels={{ title: 'Title', category: 'Category', location: 'Location', eventDate: 'Date', status: 'Status' }} onEdit={r => setEditingAnn(r as AdminData['announcements'][0])} onDelete={handleDeleteAnn} />
          )}
          {editingAnn !== null && <AnnouncementForm initial={editingAnn === 'new' ? undefined : editingAnn} onSave={handleSaveAnn} onClose={() => setEditingAnn(null)} />}
        </TabsContent>

        <TabsContent value="media">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Media ({mediaItems.length})</h2>
            <Button size="sm" onClick={() => setEditingMedia('new')}><Plus size={15} className="mr-1" />Upload Media</Button>
          </div>
          {loading ? <Skeleton className="h-40 rounded-xl" /> : (
            <AdminTable rows={mediaItems} columns={['title', 'mediaType', 'status', 'uploadedAt']} labels={{ title: 'Title', mediaType: 'Type', status: 'Status', uploadedAt: 'Uploaded' }} onEdit={r => setEditingMedia(r as MediaItem)} onDelete={handleDeleteMedia} />
          )}
          {editingMedia !== null && <MediaForm initial={editingMedia === 'new' ? undefined : editingMedia} folders={mediaFolders} onSave={handleSaveMedia} onClose={() => setEditingMedia(null)} />}
        </TabsContent>

        <TabsContent value="members">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Member Registrations</h2>
            <p className="text-sm text-muted-foreground">Review and manage community member applications.</p>
          </div>
          <MembersAdminPanel />
        </TabsContent>

        <TabsContent value="event-registrations">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Event Registrations</h2>
            <p className="text-sm text-muted-foreground">View registrations for all events or filter by a specific event and export to Excel.</p>
          </div>
          <EventRegistrationsAdminPanel />
        </TabsContent>

        <TabsContent value="formbuilder">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Registration Form Builder</h2>
            <p className="text-sm text-muted-foreground">Add, remove, or reorder fields on the public member registration form. Core fields cannot be deleted.</p>
          </div>
          <FormBuilderPanel />
        </TabsContent>

        <TabsContent value="backgrounds">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Page Background Images</h2>
            <p className="text-sm text-muted-foreground">Upload blurred background images for each page. Control blur intensity and overlay darkness.</p>
          </div>
          <BackgroundSettingsPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
