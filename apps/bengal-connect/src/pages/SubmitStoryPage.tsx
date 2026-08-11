import { useEffect, useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@project/components/lib/legacyAuth';
import { submitStory, updateMyStory, getMyStories } from 'zitejs/api';
import type { GetMyStoriesOutputType } from 'zitejs/api';
import { uploadFile } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { Skeleton } from '@project/components/ui/skeleton';
import { toast } from 'sonner';
import { PenLine, ImagePlus, X, Loader2, BookOpen, Clock, CheckCircle2, XCircle, EyeOff } from 'lucide-react';
import { format } from 'date-fns';

type MyStory = GetMyStoriesOutputType['stories'][0];

const CATEGORIES = ['Personal', 'Community', 'Culture', 'Food & Cooking', 'Travel', 'Other'];

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  Pending: { label: 'Under Review', color: 'bg-amber-100 text-amber-700 border-amber-200', icon: <Clock size={12} /> },
  Published: { label: 'Published', color: 'bg-green-100 text-green-700 border-green-200', icon: <CheckCircle2 size={12} /> },
  Rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700 border-red-200', icon: <XCircle size={12} /> },
};

export default function SubmitStoryPage() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Personal');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [anonymous, setAnonymous] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [myStories, setMyStories] = useState<MyStory[]>([]);
  const [loadingMine, setLoadingMine] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isLoading && user) {
      getMyStories({}).then(r => setMyStories(r.stories)).finally(() => setLoadingMine(false));
    }
  }, [isLoading, user]);

  if (isLoading) return null;

  if (!user || (user.role !== 'Member' && user.role !== 'Admin' && user.role !== 'Super Admin')) {
    return (
      <div className="container mx-auto px-4 py-20 text-center max-w-md">
        <BookOpen size={40} className="mx-auto mb-4 text-muted-foreground/40" />
        <h2 className="text-xl font-semibold mb-2">Members Only</h2>
        <p className="text-muted-foreground mb-4 text-sm">You need to be an approved BBB member to share your story.</p>
        <Button asChild><Link to="/register">Register to Join</Link></Button>
      </div>
    );
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    if (imageUrls.length + files.length > 5) { toast.error('Maximum 5 images per story.'); return; }

    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of files) {
        const { fileUrl } = await uploadFile({ data: file, filename: file.name });
        urls.push(fileUrl);
      }
      setImageUrls(prev => [...prev, ...urls]);
      toast.success(`${urls.length} image${urls.length > 1 ? 's' : ''} uploaded`);
    } catch {
      toast.error('Image upload failed. Please try again.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { toast.error('Title is required.'); return; }
    if (!content.trim()) { toast.error('Story content is required.'); return; }

    setSubmitting(true);
    try {
      if (editingId) {
        await updateMyStory({ id: editingId, title, content, category, imageUrls, anonymous });
        toast.success('Story updated! It\'s back in the review queue.');
      } else {
        await submitStory({ title, content, category, imageUrls, anonymous });
        toast.success('Story submitted! Our team will review it shortly.');
      }
      setTitle(''); setContent(''); setCategory('Personal'); setImageUrls([]); setAnonymous(false); setEditingId(null);
      const r = await getMyStories({});
      setMyStories(r.stories);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (story: MyStory) => {
    setEditingId(story.id);
    setTitle(story.title);
    setContent(story.content);
    setCategory(story.category || 'Personal');
    setImageUrls(story.imageUrls);
    setAnonymous(story.anonymous);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null); setTitle(''); setContent(''); setCategory('Personal'); setImageUrls([]); setAnonymous(false);
  };

  return (
    <div className="container mx-auto px-4 py-10 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-2 mb-6">
        <PenLine size={22} className="text-primary" />
        <div>
          <h1 className="text-2xl font-bold">{editingId ? 'Edit Story' : 'Share Your Story'}</h1>
          <p className="text-sm text-muted-foreground">
            {editingId ? 'Update your story — it will re-enter the review queue.' : 'Your story will be reviewed before publishing.'}
          </p>
        </div>
      </div>

      {/* Form */}
      <Card className="mb-10">
        <CardHeader>
          <CardTitle className="text-base">{editingId ? 'Edit Story' : 'New Story'}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label>Title <span className="text-destructive">*</span></Label>
              <Input
                placeholder="Give your story a title…"
                value={title}
                onChange={e => setTitle(e.target.value)}
                maxLength={120}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Your Story <span className="text-destructive">*</span></Label>
              <Textarea
                placeholder="Write your story here… share your experience, memory, or moment with the community."
                rows={8}
                value={content}
                onChange={e => setContent(e.target.value)}
                className="resize-y"
              />
              <p className="text-xs text-muted-foreground text-right">{content.length} chars</p>
            </div>

            {/* Image upload */}
            <div className="space-y-2">
              <Label>Images (optional, up to 5)</Label>
              <div className="flex flex-wrap gap-2">
                {imageUrls.map((url, i) => (
                  <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden border border-border group">
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImageUrls(prev => prev.filter((_, j) => j !== i))}
                      className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X size={16} className="text-white" />
                    </button>
                  </div>
                ))}
                {imageUrls.length < 5 && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="w-20 h-20 rounded-lg border-2 border-dashed border-border hover:border-primary/50 flex flex-col items-center justify-center gap-1 text-muted-foreground hover:text-primary transition-colors disabled:opacity-50"
                  >
                    {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
                    <span className="text-xs">{uploading ? 'Uploading' : 'Add'}</span>
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleImageUpload} />
            </div>

            {/* Anonymous toggle */}
            <button
              type="button"
              onClick={() => setAnonymous(v => !v)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-left ${
                anonymous
                  ? 'border-primary/50 bg-primary/5 text-primary'
                  : 'border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground'
              }`}
            >
              <div className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${anonymous ? 'bg-primary/15' : 'bg-muted'}`}>
                <EyeOff size={17} className={anonymous ? 'text-primary' : 'text-muted-foreground'} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium leading-tight">
                  {anonymous ? 'Posting anonymously' : 'Post anonymously'}
                </p>
                <p className="text-xs mt-0.5 opacity-70">
                  {anonymous
                    ? 'Your name will be hidden from the public story page. Admin can still see who posted.'
                    : 'Your name will appear publicly. Toggle to hide it.'}
                </p>
              </div>
              <div className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                anonymous ? 'bg-primary border-primary' : 'border-border'
              }`}>
                {anonymous && <div className="w-2 h-2 bg-primary-foreground rounded-sm" />}
              </div>
            </button>

            <div className="flex gap-2 pt-1">
              <Button type="submit" disabled={submitting || uploading} className="flex-1">
                {submitting ? <><Loader2 size={15} className="animate-spin mr-1.5" />Submitting…</> : editingId ? 'Update Story' : 'Submit for Review'}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={cancelEdit}>Cancel</Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* My submitted stories */}
      <div>
        <h2 className="text-lg font-semibold mb-4">My Submitted Stories</h2>
        {loadingMine ? (
          <div className="space-y-3">{Array(2).fill(0).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
        ) : myStories.length === 0 ? (
          <p className="text-muted-foreground text-sm text-center py-8">You haven't submitted any stories yet.</p>
        ) : (
          <div className="space-y-3">
            {myStories.map(story => {
              const statusCfg = STATUS_CONFIG[story.status] ?? STATUS_CONFIG['Pending'];
              return (
                <div key={story.id} className="border border-border rounded-xl p-4 bg-card flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border flex items-center gap-1 ${statusCfg.color}`}>
                        {statusCfg.icon}{statusCfg.label}
                      </span>
                      <span className="text-xs text-muted-foreground">{story.category}</span>
                      {story.anonymous && (
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full border border-border bg-muted text-muted-foreground flex items-center gap-1">
                          <EyeOff size={10} />Anonymous
                        </span>
                      )}
                      {story.submittedAt && (
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(story.submittedAt), 'MMM d, yyyy')}
                        </span>
                      )}
                    </div>
                    <p className="font-medium text-sm truncate">{story.title}</p>
                    {story.adminNote && (
                      <p className="text-xs text-muted-foreground mt-1 italic">
                        Admin note: {story.adminNote}
                      </p>
                    )}
                  </div>
                  {story.status === 'Pending' && (
                    <Button size="sm" variant="outline" onClick={() => startEdit(story)}>
                      Edit
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
