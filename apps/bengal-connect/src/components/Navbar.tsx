import { Link, useLocation } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Menu, X, TriangleAlert } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { getMyProfile, deleteMyAccount, GetMyProfileOutputType } from 'zite-endpoints-sdk';
import { useNavConfig } from '@/App';
import NotificationBell from '@/components/NotificationBell';
import { toast } from 'sonner';


const ALL_BASE_LINKS = [
  { slug: 'home', to: '/', label: 'Home' },
  { slug: 'register', to: '/register', label: 'BBB Registration' },
  { slug: 'members', to: '/members', label: 'Members' },
  { slug: 'stories', to: '/stories', label: 'Stories' },
  { slug: 'media', to: '/media', label: 'Gallery' },
  { slug: 'events', to: '/events', label: 'Events' },
  { slug: 'announcements', to: '/announcements', label: 'Announcements' },
];

const ADMIN_LINKS = [
  { to: '/admin', label: 'Admin' },
  { to: '/admin/telemetry', label: 'Telemetry' },
];
const SUPER_ADMIN_LINKS = [
  { to: '/admin/super', label: '👑 Super Admin' },
];

export default function Navbar() {
  const { user, isLoading, loginWithRedirect, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [memberStatus, setMemberStatus] = useState<string | undefined>(undefined);
  const [memberFullName, setMemberFullName] = useState<string | undefined>(undefined);
  const [memberJoinedAs, setMemberJoinedAs] = useState<string | undefined>(undefined);
  const [isVolunteer, setIsVolunteer] = useState(false);
  const navConfigFromContext = useNavConfig();

  // Delete account dialog state
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (user) {
      // Delay 600ms so Navbar's getMyProfile doesn't collide with page-load requests
      const t = setTimeout(() => {
        getMyProfile({}).then((profile: GetMyProfileOutputType) => {
          setMemberStatus(profile.status);
          if (profile.fullName) setMemberFullName(profile.fullName);
          if (profile.joinedAs) setMemberJoinedAs(profile.joinedAs);
          setIsVolunteer((profile.customRoles ?? []).some(r => r.name.toLowerCase() === 'volunteer'));
        }).catch(() => {});
      }, 600);
      return () => clearTimeout(t);
    } else {
      setMemberStatus(undefined);
      setMemberFullName(undefined);
    }
  }, [user, isLoading]);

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

  const navLinks = useMemo(() => {
    if (isAdmin) {
      return [
        { to: '/', label: 'Home' },
        { to: '/register', label: 'BBB Registration' },
        { to: '/members', label: 'Members' },
        { to: '/stories', label: 'Stories' },
        { to: '/media', label: 'Gallery' },
        { to: '/events', label: 'Events' },
        { to: '/announcements', label: 'Announcements' },
        ...customPageLinks,
      ];
    }
    if (user) {
      const base = ALL_BASE_LINKS
        .filter(l => l.slug !== 'register')
        .filter(l => !hiddenSlugs.includes(l.slug));
      return [...base.map(l => ({ to: l.to, label: l.label })), ...customPageLinks];
    }
    return [
      ...ALL_BASE_LINKS
        .filter(l => l.slug !== 'members')
        .filter(l => !hiddenSlugs.includes(l.slug))
        .map(l => ({ to: l.to, label: l.label })),
      ...customPageLinks,
    ];
  }, [isAdmin, user, hiddenSlugs, customPageLinks]);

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

            {user && isApproved && memberJoinedAs !== 'Bongo Buddies Member 1.0' && (
              <Link
                to="https://chat.whatsapp.com/I7W3hHnpyUuKe0xyjqiJHL"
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
                    {isAdmin && <DropdownMenuItem asChild><Link to="/admin">Admin Panel</Link></DropdownMenuItem>}
                    {isAdmin && <DropdownMenuItem asChild><Link to="/admin/telemetry">Telemetry</Link></DropdownMenuItem>}
                    {isSuperAdmin && <DropdownMenuItem asChild><Link to="/admin/super">👑 Super Admin</Link></DropdownMenuItem>}
                    {isVolunteer && <DropdownMenuItem asChild><Link to="/volunteer">🤝 Volunteer Panel</Link></DropdownMenuItem>}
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
            {user && isVolunteer && <Link to="/volunteer" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">🤝 Volunteer Panel</Link>}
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
