import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getSiteSettings } from 'zite-endpoints-sdk';

export type PageBgConfig = {
  url: string;
  blur: number;
  opacity: number;
};

export type PageBackgrounds = {
  global?: PageBgConfig;
  home?: PageBgConfig;
  events?: PageBgConfig;
  announcements?: PageBgConfig;
  media?: PageBgConfig;
  gallery?: PageBgConfig;
  register?: PageBgConfig;
};

const SETTING_KEY = 'page_backgrounds';

function routeToPageKey(pathname: string): keyof Omit<PageBackgrounds, 'global'> | null {
  if (pathname === '/') return 'home';
  if (pathname.startsWith('/events')) return 'events';
  if (pathname.startsWith('/announcements')) return 'announcements';
  if (pathname.startsWith('/media')) return 'media';
  if (pathname.startsWith('/gallery')) return 'gallery';
  if (pathname.startsWith('/register')) return 'register';
  return null;
}

export default function PageBackground() {
  const location = useLocation();
  const [backgrounds, setBackgrounds] = useState<PageBackgrounds>({});

  useEffect(() => {
    getSiteSettings({}).then(res => {
      const raw = res.settings[SETTING_KEY];
      if (raw) {
        try { setBackgrounds(JSON.parse(raw)); } catch { /* ignore */ }
      }
    }).catch(() => {});
  }, []);

  const pageKey = routeToPageKey(location.pathname);
  const pageBg = pageKey ? backgrounds[pageKey] : undefined;
  const globalBg = backgrounds.global;
  const active = (pageBg?.url ? pageBg : globalBg?.url ? globalBg : null);

  if (!active?.url) return null;

  const blur = active.blur ?? 6;
  const opacity = active.opacity ?? 0.25;

  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none', overflow: 'hidden' }}
    >
      {/* blurred background image layer */}
      <div
        style={{
          position: 'absolute',
          inset: `-${blur * 2}px`,
          backgroundImage: `url(${active.url})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: `blur(${blur}px)`,
          transform: 'scale(1.05)',
        }}
      />
      {/* dark overlay to maintain readability */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: `rgba(0,0,0,${opacity})`,
        }}
      />
    </div>
  );
}
