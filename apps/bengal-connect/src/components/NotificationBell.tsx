import { useState, useEffect, useRef } from 'react';
import { getMyNotifications, GetMyNotificationsOutputType } from 'zite-endpoints-sdk';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Bell, ThumbsUp, ThumbsDown, MessageCircle, Cake, ImageIcon, BookOpen } from 'lucide-react';

type Notifs = GetMyNotificationsOutputType;

const POLL_INTERVAL_MS = 2 * 60 * 1000; // 2 minutes

function todayMMDD(): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${mm}-${dd}`;
}

function Badge({ count }: { count: number }) {
  if (count === 0) return null;
  const label = count > 99 ? '99+' : String(count);
  return (
    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold leading-none">
      {label}
    </span>
  );
}

function NotifRow({ icon, label, value, colorClass }: {
  icon: React.ReactNode;
  label: string;
  value: number;
  colorClass: string;
}) {
  if (value === 0) return null;
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <div className="flex items-center gap-2 text-sm text-foreground">
        <span className={colorClass}>{icon}</span>
        {label}
      </div>
      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${colorClass.replace('text-', 'bg-').replace('-600', '-100').replace('-700', '-100')} ${colorClass}`}>
        {value}
      </span>
    </div>
  );
}

export default function NotificationBell() {
  const [notifs, setNotifs] = useState<Notifs | null>(null);
  const [open, setOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetch = async () => {
    try {
      const data = await getMyNotifications({ todayDate: todayMMDD() });
      setNotifs(data);
    } catch {
      // Silently fail — non-critical UI
    }
  };

  useEffect(() => {
    fetch();
    timerRef.current = setInterval(fetch, POLL_INTERVAL_MS);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const total = notifs?.total ?? 0;

  const hasStory = (notifs?.storyLikes ?? 0) + (notifs?.storyDislikes ?? 0) + (notifs?.storyComments ?? 0) > 0;
  const hasMedia = (notifs?.mediaLikes ?? 0) + (notifs?.mediaDislikes ?? 0) + (notifs?.mediaComments ?? 0) > 0;
  const hasBirthdays = (notifs?.todayBirthdays?.length ?? 0) > 0;
  const isEmpty = !hasStory && !hasMedia && !hasBirthdays;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative p-1.5 rounded-full hover:bg-muted transition-colors focus:outline-none"
          aria-label="Notifications"
        >
          <Bell size={22} className={total > 0 ? 'text-primary' : 'text-muted-foreground'} />
          <Badge count={total} />
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2">
            <Bell size={15} className="text-primary" />
            <span className="font-semibold text-sm">Notifications</span>
          </div>
          {total > 0 && (
            <span className="text-xs text-muted-foreground">{total} total</span>
          )}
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
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 mb-1.5">
                <BookOpen size={12} className="text-muted-foreground" />
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your Stories</span>
              </div>
              <NotifRow icon={<ThumbsUp size={14} />} label="Likes" value={notifs!.storyLikes} colorClass="text-emerald-600" />
              <NotifRow icon={<ThumbsDown size={14} />} label="Dislikes" value={notifs!.storyDislikes} colorClass="text-orange-600" />
              <NotifRow icon={<MessageCircle size={14} />} label="Comments" value={notifs!.storyComments} colorClass="text-blue-600" />
            </div>
          )}

          {/* Media section */}
          {hasMedia && (
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 mb-1.5">
                <ImageIcon size={12} className="text-muted-foreground" />
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your Gallery</span>
              </div>
              <NotifRow icon={<ThumbsUp size={14} />} label="Likes" value={notifs!.mediaLikes} colorClass="text-emerald-600" />
              <NotifRow icon={<ThumbsDown size={14} />} label="Dislikes" value={notifs!.mediaDislikes} colorClass="text-orange-600" />
              <NotifRow icon={<MessageCircle size={14} />} label="Comments" value={notifs!.mediaComments} colorClass="text-blue-600" />
            </div>
          )}

          {/* Birthdays */}
          {hasBirthdays && (
            <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-3">
              <div className="flex items-center gap-2 mb-1.5">
                <Cake size={15} className="text-yellow-600" />
                <span className="text-xs font-semibold text-yellow-800 uppercase tracking-wide">
                  {notifs!.todayBirthdays.length === 1 ? "Today's Birthday" : "Today's Birthdays"} 🎂
                </span>
              </div>
              <p className="text-sm text-yellow-900 font-medium">
                {notifs!.todayBirthdays.length <= 3
                  ? notifs!.todayBirthdays.join(', ')
                  : `${notifs!.todayBirthdays.slice(0, 3).join(', ')} +${notifs!.todayBirthdays.length - 3} more`
                }
              </p>
              <p className="text-xs text-yellow-700 mt-0.5">
                {notifs!.todayBirthdays.length === 1
                  ? 'is celebrating their birthday today!'
                  : 'are celebrating their birthdays today!'}
              </p>
            </div>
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
