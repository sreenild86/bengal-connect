import { Button } from '@project/components/ui/button';

export default function MaintenanceScreen({ message, loggedIn, onLogin, onLogout }: {
  message: string; loggedIn: boolean; onLogin: () => void; onLogout: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background px-4">
      <div className="max-w-md w-full text-center space-y-5">
        <img
          src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/Hbp11G28gjj9kyUgi1KrIX7fKpOi6Jt4_Bongo_Buddies_cultural_emblem.png"
          alt="BBB" className="w-20 h-20 rounded-full object-cover mx-auto"
        />
        <div className="text-4xl">🛠️</div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">We'll be right back</h1>
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed whitespace-pre-line">{message}</p>
        </div>
        {loggedIn
          ? <Button variant="outline" onClick={onLogout}>Sign out</Button>
          : <Button onClick={onLogin}>Log in</Button>}
      </div>
    </div>
  );
}
