import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@project/components/lib/legacyAuth';
import { getMyNotifications, GetMyNotificationsOutputType } from 'zitejs/api';
import { Popover, PopoverContent, PopoverTrigger } from '@project/components/ui/popover';
import {
  Bell, ThumbsUp, ThumbsDown, MessageCircle, Cake,
  ImageIcon, BookOpen, ArrowRight, ClipboardCheck, MessageSquare, AtSign,
} from 'lucide-react';

type Notifs = GetMyNotificationsOutputType;

// Snapshot stored in localStorage — represents what the user "already saw"
type Snapshot = {
  storyLikes: number; storyDislikes: number; storyComments: number;
  mediaLikes: number; mediaDislikes: number; mediaComments: number;
  reviewedSubmissions: number; adminNotes: number; chatMentions: number;
  todayBirthdayCount: number; contactRequestUpdates: number;
};

// No polling — fetch once on mount and refresh when bell is opened

function snapshotKey(email: string) { return `bbb_notif_snap_${email}`; }

function loadSnapshot(email: string): Snapshot {
  try {
    const raw = localStorage.getItem(snapshotKey(email));
    if (raw) return JSON.parse(raw) as Snapshot;
  } catch { /* ignore */ }
  return { storyLikes: 0, storyDislikes: 0, storyComments: 0, mediaLikes: 0, mediaDislikes: 0, mediaComments: 0, reviewedSubmissions: 0, adminNotes: 0, chatMentions: 0, todayBirthdayCount: 0, contactRequestUpdates: 0 };
}

function saveSnapshot(email: string, n: Notifs) {
  const snap: Snapshot = {
    storyLikes: n.storyLikes, storyDislikes: n.storyDislikes, storyComments: n.storyComments,
    mediaLikes: n.mediaLikes, mediaDislikes: n.mediaDislikes, mediaComments: n.mediaComments,
    reviewedSubmissions: n.reviewedSubmissions, adminNotes: n.adminNotes, chatMentions: n.chatMentions,
    todayBirthdayCount: n.todayBirthdays.length, contactRequestUpdates: n.contactRequestUpdates,
  };
  localStorage.setItem(snapshotKey(email), JSON.stringify(snap));
}

function delta(current: number, base: number) { return Math.max(0, current - base); }

function todayMMDD(): string {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function BadgeDot({ count }: { count: number }) {
  if (count <= 0) return null;
  const label = count > 99 ? '99+' : String(count);
  return (
    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold leading-none">
      {label}
    </span>
  );
}

function SectionHeader({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center justify-between group mb-1.5 hover:opacity-80 transition-opacity">
      <div className="flex items-center gap-1.5">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      </div>
      <span className="flex items-center gap-1 text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">
        View <ArrowRight size={11} />
      </span>
    </button>
  );
}

function NotifRow({ icon, label, value, colorClass, onClick }: {
  icon: React.ReactNode; label: string; value: number; colorClass: string; onClick: () => void;
}) {
  if (value === 0) return null;
  const bgClass = colorClass
    .replace('text-emerald-600', 'bg-emerald-100')
    .replace('text-orange-600', 'bg-orange-100')
    .replace('text-blue-600', 'bg-blue-100');
  return (
    <button onClick={onClick} className="w-full flex items-center justify-between gap-3 py-1.5 px-2 rounded-lg hover:bg-muted/50 transition-colors">
      <div className="flex items-center gap-2 text-sm text-foreground">
        <span className={colorClass}>{icon}</span>
        {label}
      </div>
      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${bgClass} ${colorClass}`}>{value}</span>
    </button>
  );
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const { user, isLoading } = useAuth();
  const [notifs, setNotifs] = useState<Notifs | null>(null);
  const [open, setOpen] = useState(false);
  const [snap, setSnap] = useState<Snapshot>(loadSnapshot(''));


  // Load snapshot when user is known
  useEffect(() => {
    if (user?.email) setSnap(loadSnapshot(user.email));
  }, [user?.email]);

  const fetchNotifs = async () => {
    if (!user?.email) return;
    try {
      const data = await getMyNotifications({ todayDate: todayMMDD() });
      setNotifs(data);
    } catch { /* silent */ }
  };

  // Fetch once on mount
  useEffect(() => {
    if (isLoading || !user?.email) return;
    fetchNotifs();
  }, [isLoading, user?.email]);

  // Refresh when bell is opened
  useEffect(() => {
    if (open && user?.email) fetchNotifs();
  }, [open]);

  // When bell CLOSES: save current counts as snapshot so next open shows only new activity
  useEffect(() => {
    if (!open && notifs && user?.email) {
      saveSnapshot(user.email, notifs);
      setSnap({
        storyLikes: notifs.storyLikes, storyDislikes: notifs.storyDislikes, storyComments: notifs.storyComments,
        mediaLikes: notifs.mediaLikes, mediaDislikes: notifs.mediaDislikes, mediaComments: notifs.mediaComments,
        reviewedSubmissions: notifs.reviewedSubmissions, adminNotes: notifs.adminNotes,
        chatMentions: notifs.chatMentions, todayBirthdayCount: notifs.todayBirthdays.length,
        contactRequestUpdates: notifs.contactRequestUpdates,
      });
    }
  }, [open]);

  // Compute deltas (new since last bell open)
  const newStoryLikes      = notifs ? delta(notifs.storyLikes,          snap.storyLikes) : 0;
  const newStoryDislikes   = notifs ? delta(notifs.storyDislikes,       snap.storyDislikes) : 0;
  const newStoryComments   = notifs ? delta(notifs.storyComments,       snap.storyComments) : 0;
  const newMediaLikes      = notifs ? delta(notifs.mediaLikes,          snap.mediaLikes) : 0;
  const newMediaDislikes   = notifs ? delta(notifs.mediaDislikes,       snap.mediaDislikes) : 0;
  const newMediaComments   = notifs ? delta(notifs.mediaComments,       snap.mediaComments) : 0;
  const newReviewed        = notifs ? delta(notifs.reviewedSubmissions, snap.reviewedSubmissions) : 0;
  const newAdminNotes      = notifs ? delta(notifs.adminNotes,          snap.adminNotes) : 0;
  const newChatMentions    = notifs ? delta(notifs.chatMentions,        snap.chatMentions) : 0;
  const newContactRequests = notifs ? delta(notifs.contactRequestUpdates, snap.contactRequestUpdates) : 0;
  const newBirthdays       = notifs ? notifs.todayBirthdays.slice(snap.todayBirthdayCount) : [];

  const unread =
    newStoryLikes + newStoryDislikes + newStoryComments +
    newMediaLikes + newMediaDislikes + newMediaComments +
    newReviewed + newAdminNotes + newChatMentions + newContactRequests + newBirthdays.length;

  const hasStory    = newStoryLikes + newStoryDislikes + newStoryComments > 0;
  const hasMedia    = newMediaLikes + newMediaDislikes + newMediaComments > 0;
  const hasMentions = newChatMentions > 0;
  const hasReviewed = newReviewed > 0;
  const hasNotes    = newAdminNotes > 0;
  const hasContactReqs = newContactRequests > 0;
  const hasBirthdays = newBirthdays.length > 0;
  const isEmpty     = unread === 0;

  function goTo(path: string) {
    setOpen(false);
    setTimeout(() => navigate(path), 50);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="relative p-1.5 rounded-full hover:bg-muted transition-colors focus:outline-none" aria-label="Notifications">
          <Bell size={22} className={unread > 0 ? 'text-primary' : 'text-muted-foreground'} />
          <BadgeDot count={unread} />
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2">
            <Bell size={15} className="text-primary" />
            <span className="font-semibold text-sm">New Notifications</span>
          </div>
          {unread > 0 && <span className="text-xs text-muted-foreground">{unread} new</span>}
        </div>

        <div className="px-4 py-3 space-y-4 max-h-96 overflow-y-auto">
          {isEmpty && (
            <div className="py-6 text-center">
              <Bell size={32} className="mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">You're all caught up!</p>
              <p className="text-xs text-muted-foreground/70 mt-1">New likes, tags &amp; birthdays will appear here</p>
            </div>
          )}

          {/* Stories */}
          {hasStory && (
            <div>
              <SectionHeader icon={<BookOpen size={12} />} label="Your Stories" onClick={() => goTo('/stories')} />
              <NotifRow icon={<ThumbsUp size={14} />} label="New Likes" value={newStoryLikes} colorClass="text-emerald-600" onClick={() => goTo('/stories')} />
              <NotifRow icon={<ThumbsDown size={14} />} label="New Dislikes" value={newStoryDislikes} colorClass="text-orange-600" onClick={() => goTo('/stories')} />
              <NotifRow icon={<MessageCircle size={14} />} label="New Comments" value={newStoryComments} colorClass="text-blue-600" onClick={() => goTo('/stories')} />
            </div>
          )}

          {/* Media */}
          {hasMedia && (
            <div>
              <SectionHeader icon={<ImageIcon size={12} />} label="Your Gallery" onClick={() => goTo('/media')} />
              <NotifRow icon={<ThumbsUp size={14} />} label="New Likes" value={newMediaLikes} colorClass="text-emerald-600" onClick={() => goTo('/media')} />
              <NotifRow icon={<ThumbsDown size={14} />} label="New Dislikes" value={newMediaDislikes} colorClass="text-orange-600" onClick={() => goTo('/media')} />
              <NotifRow icon={<MessageCircle size={14} />} label="New Comments" value={newMediaComments} colorClass="text-blue-600" onClick={() => goTo('/media')} />
            </div>
          )}

          {/* Chat Mentions */}
          {hasMentions && (() => {
            const slug = notifs!.latestMentionSlug;
            const path = slug === 'member-directory' ? '/members#chat' : `/pages/${slug}#chat`;
            return (
              <button onClick={() => goTo(path)} className="w-full text-left rounded-xl border border-primary/20 bg-primary/5 p-3 hover:bg-primary/10 transition-colors">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <AtSign size={15} className="text-primary" />
                    <span className="text-xs font-semibold text-primary uppercase tracking-wide">
                      New Chat Mention{newChatMentions > 1 ? 's' : ''}
                    </span>
                  </div>
                  <ArrowRight size={13} className="text-primary" />
                </div>
                <p className="text-sm text-foreground font-medium">
                  You were tagged {newChatMentions === 1 ? 'once' : `${newChatMentions} times`} in chat
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">Click to go to the chat</p>
              </button>
            );
          })()}

          {/* Contact Request Updates */}
          {hasContactReqs && (
            <div className="w-full text-left rounded-xl border border-primary/20 bg-primary/5 p-3">
              <div className="flex items-center gap-2 mb-1.5">
                <ClipboardCheck size={15} className="text-primary" />
                <span className="text-xs font-semibold text-primary uppercase tracking-wide">
                  Contact Request{newContactRequests > 1 ? 's' : ''} Updated
                </span>
              </div>
              <p className="text-sm text-foreground font-medium">
                {newContactRequests} contact request{newContactRequests > 1 ? 's have' : ' has'} been reviewed by admin
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Open the chatbot → "My Contact Requests" to see details</p>
            </div>
          )}

          {/* Admin Notes */}
          {hasNotes && (
            <button onClick={() => goTo('/my-submissions')} className="w-full text-left rounded-xl border border-primary/20 bg-primary/5 p-3 hover:bg-primary/10 transition-colors">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <MessageSquare size={15} className="text-primary" />
                  <span className="text-xs font-semibold text-primary uppercase tracking-wide">New Admin Note{newAdminNotes > 1 ? 's' : ''}</span>
                </div>
                <ArrowRight size={13} className="text-primary" />
              </div>
              <p className="text-sm text-foreground font-medium">
                {newAdminNotes} submission{newAdminNotes > 1 ? 's have' : ' has'} a new note from admin
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Click to view the message</p>
            </button>
          )}

          {/* Reviewed Submissions */}
          {hasReviewed && (
            <button onClick={() => goTo('/my-submissions')} className="w-full text-left rounded-xl border border-green-200 bg-green-50 p-3 hover:bg-green-100 transition-colors">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <ClipboardCheck size={15} className="text-green-600" />
                  <span className="text-xs font-semibold text-green-800 uppercase tracking-wide">Submission{newReviewed > 1 ? 's' : ''} Reviewed</span>
                </div>
                <ArrowRight size={13} className="text-green-600" />
              </div>
              <p className="text-sm text-green-900 font-medium">
                {newReviewed} submission{newReviewed > 1 ? 's have' : ' has'} been reviewed by admin
              </p>
              <p className="text-xs text-green-700 mt-0.5">Click to view details</p>
            </button>
          )}

          {/* Birthdays */}
          {hasBirthdays && (
            <button onClick={() => goTo('/')} className="w-full text-left rounded-xl border border-yellow-200 bg-yellow-50 p-3 hover:bg-yellow-100 transition-colors">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <Cake size={15} className="text-yellow-600" />
                  <span className="text-xs font-semibold text-yellow-800 uppercase tracking-wide">
                    {newBirthdays.length === 1 ? "Today's Birthday" : "Today's Birthdays"} 🎂
                  </span>
                </div>
                <ArrowRight size={13} className="text-yellow-600" />
              </div>
              <p className="text-sm text-yellow-900 font-medium">
                {newBirthdays.length <= 3 ? newBirthdays.join(', ') : `${newBirthdays.slice(0, 3).join(', ')} +${newBirthdays.length - 3} more`}
              </p>
              <p className="text-xs text-yellow-700 mt-0.5">
                {newBirthdays.length === 1 ? 'is celebrating their birthday today!' : 'are celebrating their birthdays today!'}
              </p>
            </button>
          )}
        </div>

        {!isEmpty && (
          <div className="px-4 py-2 border-t border-border bg-muted/20">
            <p className="text-xs text-muted-foreground text-center">
              Showing new activity since you last checked
            </p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
