import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getMyNotifications, GetMyNotificationsOutputType } from 'zite-endpoints-sdk';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Bell, ThumbsUp, ThumbsDown, MessageCircle, Cake, ImageIcon, BookOpen, ArrowRight, ClipboardCheck, MessageSquare, AtSign } from 'lucide-react';

type Notifs = GetMyNotificationsOutputType;

const POLL_INTERVAL_MS = 15 * 1000; // 15 seconds for near real-time updates

// We store the last-seen total per user email to avoid stale counts across sessions
function getSeenKey(email: string) { return `bbb_notif_seen_${email}`; }
function getSeen(email: string): number {
  return parseInt(localStorage.getItem(getSeenKey(email)) ?? '0', 10) || 0;
}
function setSeen(email: string, total: number) {
  localStorage.setItem(getSeenKey(email), String(total));
}

function todayMMDD(): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${mm}-${dd}`;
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
  const [seen, setSeenState] = useState<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load per-user seen count when user is known
  useEffect(() => {
    if (user?.email) {
      setSeenState(getSeen(user.email));
    }
  }, [user?.email]);

  const fetchNotifs = async () => {
    if (!user?.email) return;
    try {
      const data = await getMyNotifications({ todayDate: todayMMDD() });
      setNotifs(data);
      // If total dropped below seen (due to 7-day cleanup), reset so new ones show correctly
      const currentSeen = getSeen(user.email);
      if (data.total < currentSeen) {
        setSeen(user.email, data.total);
        setSeenState(data.total);
      }
    } catch {
      // Silently fail — non-critical UI
    }
  };

  // Start polling only after user is confirmed logged in
  useEffect(() => {
    if (isLoading || !user?.email) return;
    fetchNotifs();
    timerRef.current = setInterval(fetchNotifs, POLL_INTERVAL_MS);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isLoading, user?.email]);

  // When panel opens, mark all current notifications as seen
  useEffect(() => {
    if (open && notifs && user?.email) {
      setSeen(user.email, notifs.total);
      setSeenState(notifs.total);
    }
  }, [open, notifs, user?.email]);

  const total = notifs?.total ?? 0;
  const unread = Math.max(0, total - seen);

  const hasStory = (notifs?.storyLikes ?? 0) + (notifs?.storyDislikes ?? 0) + (notifs?.storyComments ?? 0) > 0;
  const hasMedia = (notifs?.mediaLikes ?? 0) + (notifs?.mediaDislikes ?? 0) + (notifs?.mediaComments ?? 0) > 0;
  const hasBirthdays = (notifs?.todayBirthdays?.length ?? 0) > 0;
  const hasReviewed = (notifs?.reviewedSubmissions ?? 0) > 0;
  const hasAdminNotes = (notifs?.adminNotes ?? 0) > 0;
  const hasMentions = (notifs?.chatMentions ?? 0) > 0;
  const isEmpty = !hasStory && !hasMedia && !hasBirthdays && !hasReviewed && !hasAdminNotes && !hasMentions;

  function goTo(path: string) {
    setOpen(false);
    navigate(path);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative p-1.5 rounded-full hover:bg-muted transition-colors focus:outline-none"
          aria-label="Notifications"
        >
          <Bell size={22} className={unread > 0 ? 'text-primary' : 'text-muted-foreground'} />
          <BadgeDot count={unread} />
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2">
            <Bell size={15} className="text-primary" />
            <span className="font-semibold text-sm">Notifications</span>
          </div>
          {total > 0 && <span className="text-xs text-muted-foreground">{total} total</span>}
        </div>

        <div className="px-4 py-3 space-y-4 max-h-96 overflow-y-auto">
          {isEmpty && (
            <div className="py-6 text-center">
              <Bell size={32} className="mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No notifications yet</p>
              <p className="text-xs text-muted-foreground/70 mt-1">
                You'll see likes, comments &amp; birthdays here
              </p>
            </div>
          )}

          {/* Stories section */}
          {hasStory && (
            <div>
              <SectionHeader icon={<BookOpen size={12} />} label="Your Stories" onClick={() => goTo('/stories')} />
              <NotifRow icon={<ThumbsUp size={14} />} label="Likes" value={notifs!.storyLikes} colorClass="text-emerald-600" onClick={() => goTo('/stories')} />
              <NotifRow icon={<ThumbsDown size={14} />} label="Dislikes" value={notifs!.storyDislikes} colorClass="text-orange-600" onClick={() => goTo('/stories')} />
              <NotifRow icon={<MessageCircle size={14} />} label="Comments" value={notifs!.storyComments} colorClass="text-blue-600" onClick={() => goTo('/stories')} />
            </div>
          )}

          {/* Media section */}
          {hasMedia && (
            <div>
              <SectionHeader icon={<ImageIcon size={12} />} label="Your Gallery" onClick={() => goTo('/media')} />
              <NotifRow icon={<ThumbsUp size={14} />} label="Likes" value={notifs!.mediaLikes} colorClass="text-emerald-600" onClick={() => goTo('/media')} />
              <NotifRow icon={<ThumbsDown size={14} />} label="Dislikes" value={notifs!.mediaDislikes} colorClass="text-orange-600" onClick={() => goTo('/media')} />
              <NotifRow icon={<MessageCircle size={14} />} label="Comments" value={notifs!.mediaComments} colorClass="text-blue-600" onClick={() => goTo('/media')} />
            </div>
          )}

          {/* Chat Mentions */}
          {hasMentions && (() => {
            const slug = notifs!.latestMentionSlug;
            const path = slug === 'member-directory' ? '/members' : `/pages/${slug}`;
            return (
              <button
                onClick={() => goTo(path)}
                className="w-full text-left rounded-xl border border-primary/20 bg-primary/5 p-3 hover:bg-primary/10 transition-colors"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <AtSign size={15} className="text-primary" />
                    <span className="text-xs font-semibold text-primary uppercase tracking-wide">
                      Chat Mention{notifs!.chatMentions > 1 ? 's' : ''}
                    </span>
                  </div>
                  <ArrowRight size={13} className="text-primary" />
                </div>
                <p className="text-sm text-foreground font-medium">
                  You were tagged {notifs!.chatMentions === 1 ? 'once' : `${notifs!.chatMentions} times`} in chat
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">Click to go to the chat</p>
              </button>
            );
          })()}

          {/* Admin Notes */}
          {hasAdminNotes && (
            <button
              onClick={() => goTo('/my-submissions')}
              className="w-full text-left rounded-xl border border-primary/20 bg-primary/5 p-3 hover:bg-primary/10 transition-colors"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <MessageSquare size={15} className="text-primary" />
                  <span className="text-xs font-semibold text-primary uppercase tracking-wide">
                    Admin Note{notifs!.adminNotes > 1 ? 's' : ''}
                  </span>
                </div>
                <ArrowRight size={13} className="text-primary" />
              </div>
              <p className="text-sm text-foreground font-medium">
                {notifs!.adminNotes} submission{notifs!.adminNotes > 1 ? 's have' : ' has'} a new note from admin
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Click to view the message</p>
            </button>
          )}

          {/* Reviewed Submissions */}
          {hasReviewed && (
            <button
              onClick={() => goTo('/my-submissions')}
              className="w-full text-left rounded-xl border border-green-200 bg-green-50 p-3 hover:bg-green-100 transition-colors"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <ClipboardCheck size={15} className="text-green-600" />
                  <span className="text-xs font-semibold text-green-800 uppercase tracking-wide">
                    Form Submission{notifs!.reviewedSubmissions > 1 ? 's' : ''} Reviewed
                  </span>
                </div>
                <ArrowRight size={13} className="text-green-600" />
              </div>
              <p className="text-sm text-green-900 font-medium">
                {notifs!.reviewedSubmissions} submission{notifs!.reviewedSubmissions > 1 ? 's have' : ' has'} been reviewed by admin
              </p>
              <p className="text-xs text-green-700 mt-0.5">Click to view details</p>
            </button>
          )}

          {/* Birthdays */}
          {hasBirthdays && (
            <button
              onClick={() => goTo('/')}
              className="w-full text-left rounded-xl border border-yellow-200 bg-yellow-50 p-3 hover:bg-yellow-100 transition-colors"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <Cake size={15} className="text-yellow-600" />
                  <span className="text-xs font-semibold text-yellow-800 uppercase tracking-wide">
                    {notifs!.todayBirthdays.length === 1 ? "Today's Birthday" : "Today's Birthdays"} 🎂
                  </span>
                </div>
                <ArrowRight size={13} className="text-yellow-600" />
              </div>
              <p className="text-sm text-yellow-900 font-medium">
                {notifs!.todayBirthdays.length <= 3
                  ? notifs!.todayBirthdays.join(', ')
                  : `${notifs!.todayBirthdays.slice(0, 3).join(', ')} +${notifs!.todayBirthdays.length - 3} more`}
              </p>
              <p className="text-xs text-yellow-700 mt-0.5">
                {notifs!.todayBirthdays.length === 1 ? 'is celebrating their birthday today!' : 'are celebrating their birthdays today!'}
              </p>
            </button>
          )}
        </div>

        {/* Footer */}
        {!isEmpty && (
          <div className="px-4 py-2 border-t border-border bg-muted/20">
            <p className="text-xs text-muted-foreground text-center">
              Showing all-time activity on your content
            </p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
