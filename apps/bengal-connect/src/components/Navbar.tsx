import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@project/components/lib/legacyAuth';
import { Button } from '@project/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@project/components/ui/dropdown-menu';
import { deleteMyAccount, getWhatsAppGroups } from 'zitejs/api';
import type { GetWhatsAppGroupsOutputType } from 'zitejs/api';
import { getCached, setCache } from '@/lib/sessionCache';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import { Menu, X, TriangleAlert, ChevronDown, HandHeart, ClipboardList, MapPin } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { useAppData } from '@/App';
import NotificationBell from '@/components/NotificationBell';
import { isMatchLabGender } from '@/lib/matchLabOptions';
import { toast } from 'sonner';


const ALL_BASE_LINKS = [
  { slug: 'home', to: '/', label: 'Home' },
  { slug: 'register', to: '/register', label: 'BBB Registration' },
  { slug: 'members', to: '/members', label: 'Members' },
  { slug: 'stories', to: '/stories', label: 'Stories' },
  { slug: 'media', to: '/media', label: 'Gallery' },
  { slug: 'events', to: '/events', label: 'Events' },
  { slug: 'community-rules', to: '/community-rules', label: 'Community Rules' },
  { slug: 'influencers', to: '/influencers', label: 'Social Profiles' },
  { slug: 'sports', to: '/sports', label: 'Sports' },
];

const ADMIN_LINKS = [
  { to: '/admin', label: 'Admin' },
];
const SUPER_ADMIN_LINKS = [
  { to: '/admin/super', label: '👑 Super Admin' },
];

export default function Navbar() {
  const { user, isLoading, loginWithRedirect, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const { profile, navConfig: navConfigFromContext } = useAppData();

  const memberStatus = profile?.status;
  const memberFullName = profile?.fullName;
  const memberJoinedAs = profile?.joinedAs;
  const canMatchLab = profile?.status === 'Approved' && (profile?.customFields?.['wantToParticipateInMatchmakingFun'] ?? '').toLowerCase() === 'yes' && isMatchLabGender(profile?.gender || profile?.customFields?.['gender']);
  const customRoleNames = useMemo(() => (profile?.customRoles ?? []).map(r => r.name), [profile]);
  const isVolunteer = useMemo(() => customRoleNames.some(r => r.toLowerCase() === 'volunteer'), [customRoleNames]);

  // WhatsApp groups (cached 15 min in sessionStorage)
  const [waGroups, setWaGroups] = useState<GetWhatsAppGroupsOutputType['groups']>([]);
  useEffect(() => {
    if (!user) return;
    const cached = getCached<GetWhatsAppGroupsOutputType['groups']>('bbb_whatsAppGroups');
    if (cached) { setWaGroups(cached); return; }
    getWhatsAppGroups({}).then(r => { setWaGroups(r.groups); setCache('bbb_whatsAppGroups', r.groups); }).catch(() => {});
  }, [user]);
  const whatsAppLink = memberJoinedAs
    ? waGroups.find(g => g.joinedAsValue.trim().toLowerCase() === memberJoinedAs.trim().toLowerCase())?.whatsAppLink
    : undefined;

  // Delete account dialog state
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isApproved = memberStatus === 'Approved';
  const isAdmin = user?.role === 'Admin' || user?.role === 'Super Admin';
  const isSuperAdmin = user?.role === 'Super Admin';

  const displayName = isApproved && memberFullName
    ? memberFullName.trim().split(/\s+/)[0]
    : (user?.firstName || user?.email);

  const hiddenSlugs = navConfigFromContext?.hiddenSlugs ?? [];
  const customPageLinks = (navConfigFromContext?.customPages ?? []).map(p => ({
    to: `/pages/${p.slug}`,
    label: `${p.icon ? p.icon + ' ' : ''}${p.pageName}`,
  }));

  // "Your Role" menu items — volunteer/admin items + custom pages
  const hasVolunteerAccess = isAdmin || isVolunteer;
  const yourRoleItems = useMemo(() => {
    const items: { to: string; label: string; icon?: React.ReactNode }[] = [];
    // Volunteer items (for volunteers, admins, super admins)
    if (hasVolunteerAccess) {
      items.push({ to: '/volunteer', label: '📋 Form Submissions' });
      items.push({ to: '/volunteer/zones', label: '📍 Zone-wise Members' });
    }
    // My Social Profiles (for all logged-in users)
    items.push({ to: '/influencer', label: '🌟 My Social Profiles' });
    // Sports Organiser (for admins and organiser roles)
    const isSportsOrganiser = customRoleNames.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (hasVolunteerAccess || isSportsOrganiser) {
      items.push({ to: '/sports/organise', label: '🏆 Sports Organiser' });
    }
    // ERA - Event Registration Approver
    const isERA = customRoleNames.some(r => r.toLowerCase().includes('era') || r.toLowerCase().includes('event'));
    if (hasVolunteerAccess || isERA) {
      items.push({ to: '/events/approver', label: '📋 Event Approver' });
    }
    // MRV - Member Registration View
    const isMRV = customRoleNames.some(r => r.toLowerCase().includes('mrv'));
    if (isAdmin || isMRV) {
      items.push({ to: '/members/mrv', label: '👥 Member Registration View' });
    }
    // Custom pages (from navConfig — already filtered by role on the backend)
    for (const cp of customPageLinks) {
      items.push({ to: cp.to, label: cp.label });
    }
    return items;
  }, [hasVolunteerAccess, isAdmin, JSON.stringify(customRoleNames), JSON.stringify(customPageLinks)]);

  const showYourRole = !!user;

  // Main nav links — WITHOUT custom pages (those go under "Your Role")
  const navLinks = useMemo(() => {
    if (isAdmin) {
      return [
        { to: '/', label: 'Home' },
        { to: '/register', label: 'BBB Registration' },
        { to: '/members', label: 'Members' },
        { to: '/members/medical', label: '🩺 Medical' },
        { to: '/stories', label: 'Stories' },
        { to: '/media', label: 'Gallery' },
        { to: '/events', label: 'Events' },
        { to: '/announcements', label: 'Announcements' },
        { to: '/community-rules', label: 'Community Rules' },
        { to: '/influencers', label: 'Social Profiles' },
        { to: '/sports', label: 'Sports' },
      ];
    }
    if (user) {
      const base = ALL_BASE_LINKS
        .filter(l => l.slug !== 'register')
        .filter(l => !hiddenSlugs.includes(l.slug))
        .map(l => ({ to: l.to, label: l.label }));
      const mi = base.findIndex(l => l.to === '/members');
      base.splice(mi >= 0 ? mi + 1 : base.length, 0, { to: '/members/medical', label: '🩺 Medical' });
      return base;
    }
    return ALL_BASE_LINKS
      .filter(l => l.slug !== 'members')
      .filter(l => !hiddenSlugs.includes(l.slug))
      .map(l => ({ to: l.to, label: l.label }));
  }, [isAdmin, user, hiddenSlugs]);

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteMyAccount({});
      toast.success('Your account has been deleted. Goodbye!');
      setShowDeleteDialog(false);
      setTimeout(() => logout(), 1200);
    } catch {
      toast.error('Failed to delete account. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const isYourRoleActive = yourRoleItems.some(item => location.pathname === item.to || location.pathname.startsWith(item.to + '/'));

  return (
    <>
      <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b border-border shadow-sm">
        <div className="container mx-auto px-4 flex items-center justify-between h-12">
          <Link to="/" className="flex items-center gap-1.5">
            <img src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/Hbp11G28gjj9kyUgi1KrIX7fKpOi6Jt4_Bongo_Buddies_cultural_emblem.png" alt="Bongo Buddies Bengaluru logo" className="h-8 w-8 rounded-full object-cover" />
            <span className='font-bold text-sm text-primary'>বঙ্গ বাডিজ ইন বেঙ্গালুরু</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-3">
            {navLinks.map(link => (
              <Link key={link.to} to={link.to} className={`text-xs font-medium transition-colors hover:text-primary ${location.pathname === link.to ? 'text-primary' : 'text-muted-foreground'}`}>
                {link.label}
              </Link>
            ))}

            {/* "Your Role" dropdown */}
            {showYourRole && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className={`text-xs font-medium transition-colors hover:text-primary inline-flex items-center gap-1 ${isYourRoleActive ? 'text-primary' : 'text-muted-foreground'}`}>
                    🎭 Your Role <ChevronDown size={12} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-[180px]">
                  {hasVolunteerAccess && (
                    <>
                      <DropdownMenuItem asChild>
                        <Link to="/volunteer" className="gap-2">📋 Form Submissions</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to="/volunteer/zones" className="gap-2">📍 Zone-wise Members</Link>
                      </DropdownMenuItem>
                    </>
                  )}
                  {hasVolunteerAccess && <DropdownMenuSeparator />}
                  <DropdownMenuItem asChild>
                    <Link to="/influencer" className="gap-2">🌟 My Social Profiles</Link>
                  </DropdownMenuItem>
                  {(isAdmin || customRoleNames.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'))) && (
                    <DropdownMenuItem asChild>
                      <Link to="/sports/organise" className="gap-2">🏆 Sports Organiser</Link>
                    </DropdownMenuItem>
                  )}
                  {(isAdmin || customRoleNames.some(r => r.toLowerCase().includes('era') || r.toLowerCase().includes('event'))) && (
                    <DropdownMenuItem asChild>
                      <Link to="/events/approver" className="gap-2">📋 Event Approver</Link>
                    </DropdownMenuItem>
                  )}
                  {(isAdmin || customRoleNames.some(r => r.toLowerCase().includes('mrv'))) && (
                    <DropdownMenuItem asChild>
                      <Link to="/members/mrv" className="gap-2">👥 Member Registration View</Link>
                    </DropdownMenuItem>
                  )}
                  {customPageLinks.length > 0 && <DropdownMenuSeparator />}
                  {customPageLinks.map(cp => (
                    <DropdownMenuItem key={cp.to} asChild>
                      <Link to={cp.to}>{cp.label}</Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {isAdmin && ADMIN_LINKS.map(link => (
              <Link key={link.to} to={link.to} className={`text-xs font-medium transition-colors hover:text-primary ${location.pathname === link.to ? 'text-primary' : 'text-muted-foreground'}`}>
                {link.label}
              </Link>
            ))}
            {isSuperAdmin && SUPER_ADMIN_LINKS.map(link => (
              <Link key={link.to} to={link.to} className={`text-xs font-medium transition-colors hover:text-primary ${location.pathname === link.to ? 'text-primary' : 'text-muted-foreground'}`}>
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2">
            {user && <NotificationBell />}

            {user && isApproved && whatsAppLink && (
              <Link
                to={whatsAppLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                <img
                  src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/JOX5IBX7J1KntWJJ9U9rrOIH6Z3yzlUn_WhatsApp.svg.webp"
                  alt="WhatsApp"
                  className="w-7 h-7 object-contain"
                />
              </Link>
            )}

            {/* Desktop: Sign In / User dropdown */}
            <div className="hidden md:flex items-center gap-2">
              {!isLoading && !user && <Button size="sm" onClick={() => loginWithRedirect()}>Sign In</Button>}
              {user && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">{displayName}</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild><Link to="/profile">My Profile</Link></DropdownMenuItem>
                    {!isAdmin && (
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive focus:bg-destructive/10 gap-1.5"
                        onClick={() => setShowDeleteDialog(true)}
                      >
                        <TriangleAlert size={13} />
                        Delete My Account
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    {isApproved && <DropdownMenuItem asChild><Link to="/my-submissions">My Submissions</Link></DropdownMenuItem>}
                    {canMatchLab && <DropdownMenuItem asChild><Link to="/match-lab">💞 Fun Match Lab</Link></DropdownMenuItem>}
                    {isAdmin && <DropdownMenuItem asChild><Link to="/admin">Admin Panel</Link></DropdownMenuItem>}
                    {isSuperAdmin && <DropdownMenuItem asChild><Link to="/admin/super">👑 Super Admin</Link></DropdownMenuItem>}
                    <DropdownMenuItem onClick={() => logout()}>Sign Out</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>

            {/* Mobile hamburger */}
            <button className="md:hidden" onClick={() => setOpen(!open)}>
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {open && (
          <div className="md:hidden border-t border-border bg-background px-4 py-4 flex flex-col gap-3">
            {navLinks.map(link => (
              <Link key={link.to} to={link.to} onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">
                {link.label}
              </Link>
            ))}

            {/* Your Role section in mobile */}
            {showYourRole && (
              <>
                <div className="text-[11px] uppercase tracking-widest text-muted-foreground/70 font-semibold pt-2 border-t border-border">
                  🎭 Your Role
                </div>
                {hasVolunteerAccess && (
                  <>
                    <Link to="/volunteer" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary pl-3">
                      📋 Form Submissions
                    </Link>
                    <Link to="/volunteer/zones" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary pl-3">
                      📍 Zone-wise Members
                    </Link>
                  </>
                )}
                <Link to="/influencer" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary pl-3">
                  🌟 My Social Profiles
                </Link>
                {(isAdmin || customRoleNames.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'))) && (
                  <Link to="/sports/organise" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary pl-3">
                    🏆 Sports Organiser
                  </Link>
                )}
                {(isAdmin || customRoleNames.some(r => r.toLowerCase().includes('era') || r.toLowerCase().includes('event'))) && (
                  <Link to="/events/approver" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary pl-3">
                    📋 Event Approver
                  </Link>
                )}
                {(isAdmin || customRoleNames.some(r => r.toLowerCase().includes('mrv'))) && (
                  <Link to="/members/mrv" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary pl-3">
                    👥 Member Registration View
                  </Link>
                )}
                {customPageLinks.map(cp => (
                  <Link key={cp.to} to={cp.to} onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary pl-3">
                    {cp.label}
                  </Link>
                ))}
              </>
            )}

            {isAdmin && ADMIN_LINKS.map(link => (
              <Link key={link.to} to={link.to} onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">
                {link.label}
              </Link>
            ))}
            {isSuperAdmin && SUPER_ADMIN_LINKS.map(link => (
              <Link key={link.to} to={link.to} onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">
                {link.label}
              </Link>
            ))}
            {user && <Link to="/profile" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">My Profile</Link>}
            {user && isApproved && <Link to="/my-submissions" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">My Submissions</Link>}
            {user && canMatchLab && <Link to="/match-lab" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">💞 Fun Match Lab</Link>}
            {user && !isAdmin && !isSuperAdmin && (
              <button
                onClick={() => { setOpen(false); setShowDeleteDialog(true); }}
                className="text-left text-sm font-medium text-destructive hover:opacity-80"
              >
                Delete My Account
              </button>
            )}
            {!isLoading && !user && <Button size="sm" onClick={() => loginWithRedirect()}>Sign In</Button>}
            {user && <Button size="sm" variant="outline" onClick={() => logout()}>Sign Out</Button>}
          </div>
        )}
      </header>

      {/* Delete Account Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={open => !deleting && setShowDeleteDialog(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
                <TriangleAlert size={20} className="text-destructive" />
              </div>
              <AlertDialogTitle className="text-destructive">Delete Your Account?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="space-y-2 text-sm">
              <span className="block">This will <strong>permanently delete your membership</strong> from Bongo Buddies Bengaluru. You will:</span>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                <li>Lose access to all member-only content and pages</li>
                <li>Be removed from the member directory</li>
                <li>Contact <strong>Admin Team</strong> to re-activate your account within 14 days after deletion</li>
              </ul>
              <span className="block pt-1 font-medium text-foreground">This action cannot be undone.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? 'Deleting…' : 'Yes, Delete My Account'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
