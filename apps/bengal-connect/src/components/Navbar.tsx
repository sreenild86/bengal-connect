import { Link, useLocation } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Menu, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { getMyProfile, GetMyProfileOutputType } from 'zite-endpoints-sdk';
import NotificationBell from '@/components/NotificationBell';

const navLinks = [{
  to: '/',
  label: 'Home'
}, {
  to: '/register',
  label: 'BBB Registration'
}, {
  to: '/events',
  label: 'Events'
}, {
  to: '/media',
  label: 'Gallery'
}, {
  to: '/announcements',
  label: 'Announcements'
}, {
  to: '/stories',
  label: 'Stories'
}, {
  to: '/members',
  label: 'Members'
}];

export default function Navbar() {
  const { user, isLoading, loginWithRedirect, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [memberStatus, setMemberStatus] = useState<string | undefined>(undefined);
  const [memberFullName, setMemberFullName] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (user) {
      getMyProfile({}).then((profile: GetMyProfileOutputType) => {
        setMemberStatus(profile.status);
        if (profile.fullName) setMemberFullName(profile.fullName);
      }).catch(() => {});
    } else {
      setMemberStatus(undefined);
      setMemberFullName(undefined);
    }
  }, [user]);

  const isApproved = memberStatus === 'Approved';

  // Display name priority:
  // 1. Member table fullName (when approved & profile exists) → first word as display name
  // 2. Auth firstName (signed up but not yet profile complete)
  // 3. Email as last fallback
  const displayName = isApproved && memberFullName
    ? memberFullName.trim().split(/\s+/)[0]
    : (user?.firstName || user?.email);

  return <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b border-border shadow-sm">
      <div className="container mx-auto px-4 flex items-center justify-between h-16">
        <Link to="/" className="flex items-center gap-2">
          <img src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/Hbp11G28gjj9kyUgi1KrIX7fKpOi6Jt4_Bongo_Buddies_cultural_emblem.png" alt="Bongo Buddies Bengaluru logo" className="h-11 w-11 rounded-full object-cover" />
          <span className='font-bold text-lg text-primary'>বঙ্গ বাডিজ ইন বেঙ্গালুরু</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map(link => <Link key={link.to} to={link.to} className={`text-sm font-medium transition-colors hover:text-primary ${location.pathname === link.to ? 'text-primary' : 'text-muted-foreground'}`}>
              {link.label}
            </Link>)}
          {user?.role === 'Admin' && <>
              <Link to="/admin" className={`text-sm font-medium transition-colors hover:text-primary ${location.pathname === '/admin' ? 'text-primary' : 'text-muted-foreground'}`}>
                Admin
              </Link>
              <Link to="/admin/telemetry" className={`text-sm font-medium transition-colors hover:text-primary ${location.pathname === '/admin/telemetry' ? 'text-primary' : 'text-muted-foreground'}`}>
                Telemetry
              </Link>
            </>}
        </nav>

        {/* Right side: WhatsApp icon (all screens) + desktop user menu + mobile hamburger */}
        <div className="flex items-center gap-2">
          {/* Notification bell — only for logged-in users */}
          {user && <NotificationBell />}

          {/* WhatsApp icon — only for Approved members */}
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
                  {user.role === 'Admin' && <DropdownMenuItem asChild><Link to="/admin">Admin Panel</Link></DropdownMenuItem>}
                  {user.role === 'Admin' && <DropdownMenuItem asChild><Link to="/admin/telemetry">Telemetry</Link></DropdownMenuItem>}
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

      {open && <div className="md:hidden border-t border-border bg-background px-4 py-4 flex flex-col gap-3">
          {navLinks.map(link => <Link key={link.to} to={link.to} onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">{link.label}</Link>)}
          {user && <Link to="/profile" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">My Profile</Link>}
          {user && isApproved && <Link to="/my-submissions" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">My Submissions</Link>}
          {user?.role === 'Admin' && <Link to="/admin" onClick={() => setOpen(false)} className="text-sm font-medium text-muted-foreground hover:text-primary">Admin</Link>}
          {!isLoading && !user && <Button size="sm" onClick={() => loginWithRedirect()}>Sign In</Button>}
          {user && <Button size="sm" variant="outline" onClick={() => logout()}>Sign Out</Button>}
        </div>}
    </header>;
}
