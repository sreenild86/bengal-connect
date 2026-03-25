import { Link, useLocation } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Menu, X } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { getMyProfile, getNavConfig, GetMyProfileOutputType, GetNavConfigOutputType } from 'zite-endpoints-sdk';
import NotificationBell from '@/components/NotificationBell';

type NavConfig = GetNavConfigOutputType;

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

export default function Navbar() {
  const { user, isLoading, loginWithRedirect, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [memberStatus, setMemberStatus] = useState<string | undefined>(undefined);
  const [memberFullName, setMemberFullName] = useState<string | undefined>(undefined);
  const [navConfig, setNavConfig] = useState<NavConfig | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (user) {
      Promise.all([getMyProfile({}), getNavConfig({})]).then(([profile, nav]) => {
        setMemberStatus(profile.status);
        if (profile.fullName) setMemberFullName(profile.fullName);
        setNavConfig(nav);
      }).catch(() => {
        getMyProfile({}).then((profile: GetMyProfileOutputType) => {
          setMemberStatus(profile.status);
          if (profile.fullName) setMemberFullName(profile.fullName);
        }).catch(() => {});
      });
    } else {
      setMemberStatus(undefined);
      setMemberFullName(undefined);
      // Fetch nav config even for non-logged-in users to enforce public page visibility
      getNavConfig({}).then(nav => setNavConfig(nav)).catch(() => {});
    }
  }, [user, isLoading]);

  const isApproved = memberStatus === 'Approved';
  const isAdmin = user?.role === 'Admin';

  const displayName = isApproved && memberFullName
    ? memberFullName.trim().split(/\s+/)[0]
    : (user?.firstName || user?.email);

  const hiddenSlugs = navConfig?.hiddenSlugs ?? [];
  const customPageLinks = (navConfig?.customPages ?? []).map(p => ({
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
    return ALL_BASE_LINKS
      .filter(l => l.slug !== 'members')
      .filter(l => !hiddenSlugs.includes(l.slug))
      .map(l => ({ to: l.to, label: l.label }));
  }, [isAdmin, user, hiddenSlugs, customPageLinks]);

  return (
    <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b border-border shadow-sm">
      <div className="container mx-auto px-4 flex items-center justify-between h-16">
        <Link to="/" className="flex items-center gap-2">
          <img src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/Hbp11G28gjj9kyUgi1KrIX7fKpOi6Jt4_Bongo_Buddies_cultural_emblem.png" alt="Bongo Buddies Bengaluru logo" className="h-11 w-11 rounded-full object-cover" />
          <span className='font-bold text-lg text-primary'>বঙ্গ বাডিজ ইন বেঙ্গালুরু</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map(link => (
            <Link key={link.to} to={link.to} className={`text-sm font-medium transition-colors hover:text-primary ${location.pathname === link.to ? 'text-primary' : 'text-muted-foreground'}`}>
              {link.label}
            </Link>
          ))}
          {isAdmin && ADMIN_LINKS.map(link => (
            <Link key={link.to} to={link.to} className={`text-sm font-medium transition-colors hover:text-primary ${location.pathname === link.to ? 'text-primary' : 'text-muted-foreground'}`}>
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-2">
          {user && <NotificationBell />}

          {user && isApproved && (
            <Link to="https://chat.whatsapp.com/DnYncXCuudVCAqbPXXW83i?mode=gi_t" target="_blank" rel="noopener noreferrer">
              <img
                src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/JOX5IBX7J1KntWJJ9U9rrOIH6Z3yzlUn_WhatsApp.svg.webp"
                alt="WhatsApp"
                className="w-10 h-10 object-contain"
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
                  {isApproved && <DropdownMenuItem asChild><Link to="/my-submissions">My Submissions</Link></DropdownMenuItem>}
                  {isAdmin && <DropdownMenuItem asChild><Link to="/admin">Admin Panel</Link></DropdownMenuItem>}
                  {isAdmin && <DropdownMenuItem asChild><Link to="/admin/telemetry">Telemetry</Link></DropdownMenuItem>}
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
          {user && <Link to="/profile" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">My Profile</Link>}
          {user && isApproved && <Link to="/my-submissions" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">My Submissions</Link>}
          {!isLoading && !user && <Button size="sm" onClick={() => loginWithRedirect()}>Sign In</Button>}
          {user && <Button size="sm" variant="outline" onClick={() => logout()}>Sign Out</Button>}
        </div>
      )}
    </header>
  );
}
