import { useEffect, useState, useMemo, useRef } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import CustomFieldInputs, { useTournamentFields, useTournamentPayment, missingRequired, fieldsFor } from '../components/sports/CustomFieldInputs';
import { getSports, getTournaments, joinTournament, getMyTournamentStatus, getMyOwnedTeams } from 'zitejs/api';
import type { GetSportsOutputType, GetTournamentsOutputType } from 'zitejs/api';
import { uploadFile } from 'zitejs/upload';
import { Skeleton } from '@project/components/ui/skeleton';
import { Button } from '@project/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { toast } from 'sonner';
import { Trophy, Calendar, MapPin, Users, ChevronRight, Ticket, CheckCircle2, Shield, Upload, BookOpen, BarChart3 } from 'lucide-react';
import TournamentDetailView from '@/components/sports/TournamentDetailView';
import MyParticipationsPanel from '@/components/sports/MyParticipationsPanel';
import MyOwnedTeamsPanel from '@/components/sports/MyOwnedTeamsPanel';
import PublicScoreboardSection from '@/components/sports/PublicScoreboardSection';
import { Markdown } from '@project/components/markdown';
import GuestTeamDialog from '@/components/sports/GuestTeamDialog';
import GuestRegistrationLookup from '@/components/sports/GuestRegistrationLookup';
import FormPage from './FormPage';
import TeamPlayersEditor, { emptyPlayer, validatePlayers, type TeamPlayer } from '@/components/sports/TeamPlayersEditor';

type Sport = GetSportsOutputType['sports'][0];
type Tournament = GetTournamentsOutputType['tournaments'][0];

export default function SportsPage() {
  const { user, loginWithRedirect } = useAuth();
  const [sports, setSports] = useState<Sport[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSport, setSelectedSport] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>(String(new Date().getFullYear()));
  const [viewingTournament, setViewingTournament] = useState<string | null>(null);
  const [showMyParticipations, setShowMyParticipations] = useState(false);
  const [registeringTournament, setRegisteringTournament] = useState<Tournament | null>(null);
  const [myRegistrations, setMyRegistrations] = useState<Set<string>>(new Set());
  const [showRules, setShowRules] = useState<Sport | null>(null);
  const [guestTournament, setGuestTournament] = useState<Tournament | null>(null);
  const [ownerTournament, setOwnerTournament] = useState<Tournament | null>(null);
  const [myOwnerTournaments, setMyOwnerTournaments] = useState<Set<string>>(new Set());
  const loadMyOwner = () => getMyOwnedTeams({}).then(r => setMyOwnerTournaments(new Set(r.teams.map(t => t.tournamentId)))).catch(() => {});
  useEffect(() => { if (user) loadMyOwner(); }, [user]);
  const isMember = user?.role === 'Member' || user?.role === 'Admin' || user?.role === 'Super Admin';

  useEffect(() => {
    Promise.all([
      getSports({}),
      getTournaments({ year: Number(selectedYear) }),
    ]).then(([s, t]) => {
      setSports(s.sports);
      setTournaments(t.tournaments);
    }).finally(() => setLoading(false));
  }, [selectedYear]);

  useEffect(() => {
    if (user) {
      getMyTournamentStatus({}).then(r => {
        setMyRegistrations(new Set(r.participations.filter(p => p.status !== 'Rejected').map(p => p.tournamentId)));
      }).catch(() => {});
    }
  }, [user]);

  const filtered = useMemo(() => {
    return tournaments.filter(t => {
      if (selectedSport !== 'all' && t.sportId !== selectedSport) return false;
      return true;
    });
  }, [tournaments, selectedSport]);

  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return [y - 1, y, y + 1];
  }, []);

  const handleRegisterClick = (t: Tournament) => {
    if (isMember) { setRegisteringTournament(t); return; }
    if (t.openToPublic || t.openToPublicTeams) { setGuestTournament(t); return; }
    if (!user) { loginWithRedirect({ redirectUrl: window.location.href }); return; }
    toast.error('This tournament is open to approved BBB members only.');
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <Skeleton className="h-12 w-64 mb-6" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-48 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (viewingTournament) {
    return (
      <div className="container mx-auto px-4 py-6 max-w-5xl">
        <Button variant="ghost" className="mb-4 gap-1.5" onClick={() => setViewingTournament(null)}>
          ← Back to Tournaments
        </Button>
        <TournamentDetailView tournamentId={viewingTournament} isLoggedIn={!!user} />
      </div>
    );
  }

  const sportsWithRules = sports.filter(s => s.rules && s.rulesStatus === 'Approved');

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-primary via-accent to-secondary text-primary-foreground px-5 py-2 rounded-full text-sm font-semibold mb-3">
            <Trophy size={16} /> Sports Arena
          </div>
          <h1 className="text-3xl font-bold text-foreground">Community Tournaments</h1>
          <p className="text-muted-foreground mt-1">Compete, cheer, and celebrate sportsmanship</p>
        </div>
        {user && (
          <Button variant="outline" className="gap-1.5" onClick={() => setShowMyParticipations(true)}>
            <Ticket size={14} /> My Participations
          </Button>
        )}
      </div>

      {/* Detailed Scoreboard */}
      <PublicScoreboardSection />

      {/* Sport Rules Cards */}
      {sportsWithRules.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-muted-foreground mb-2 flex items-center gap-1.5"><BookOpen size={14} /> Sport Rules</h3>
          <div className="flex flex-wrap gap-2">
            {sportsWithRules.map(s => (
              <Button key={s.id} variant="outline" size="sm" className="gap-1.5" onClick={() => setShowRules(s)}>
                {s.emoji} {s.sportName} Rules
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <Select value={selectedSport} onValueChange={setSelectedSport}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Sports" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sports</SelectItem>
            {sports.map(s => (
              <SelectItem key={s.id} value={s.id}>{s.emoji} {s.sportName}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={selectedYear} onValueChange={setSelectedYear}>
          <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Sport tabs */}
      {sports.length > 0 && (
        <Tabs value={selectedSport} onValueChange={setSelectedSport} className="mb-6">
          <TabsList className="flex-wrap h-auto gap-1 bg-muted/50 p-1">
            <TabsTrigger value="all" className="gap-1">🏅 All</TabsTrigger>
            {sports.map(s => (
              <TabsTrigger key={s.id} value={s.id} className="gap-1">{s.emoji} {s.sportName}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      {/* Tournament Cards */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-border rounded-2xl">
          <Trophy size={48} className="mx-auto text-muted-foreground/30 mb-3" />
          <p className="text-muted-foreground font-medium">No tournaments found</p>
          <p className="text-sm text-muted-foreground mt-1">Try a different filter or check back later</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map(t => (
            <TournamentCard
              key={t.id}
              tournament={t}
              isLoggedIn={!!user}
              isRegistered={myRegistrations.has(t.id)}
              onView={() => setViewingTournament(t.id)}
              onRegister={() => handleRegisterClick(t)}
              onOwnerRegister={() => setOwnerTournament(t)}
              isOwner={myOwnerTournaments.has(t.id)}
            />
          ))}
        </div>
      )}

      {!user && tournaments.some(t => t.status !== 'Completed' && (t.openToPublic || t.openToPublicTeams || t.ownerFormPublic)) && <div className="mt-8"><GuestRegistrationLookup /></div>}

      <Dialog open={!!ownerTournament} onOpenChange={o => { if (!o) setOwnerTournament(null); }}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto p-0 [&_.min-h-\[80vh\]]:min-h-0">
          <DialogHeader className="sr-only"><DialogTitle>Register as Team Owner</DialogTitle></DialogHeader>
          {ownerTournament?.teamOwnerFormId && (
            <FormPage embedded={{
              formId: ownerTournament.teamOwnerFormId, tournamentId: ownerTournament.id,
              onDone: () => { loadMyOwner(); return getTournaments({ year: Number(selectedYear) }).then(r => setTournaments(r.tournaments)).catch(() => {}); },
            }} />
          )}
        </DialogContent>
      </Dialog>

      {/* Registration Dialog with Payment Upload */}
      {guestTournament && (
        <GuestTeamDialog tournament={guestTournament} onClose={() => setGuestTournament(null)} />
      )}

      {registeringTournament && (
        <RegistrationDialog
          tournament={registeringTournament}
          onClose={() => setRegisteringTournament(null)}
          onSuccess={() => {
            setMyRegistrations(prev => new Set([...prev, registeringTournament.id]));
            setRegisteringTournament(null);
          }}
        />
      )}

      {/* My Participations Dialog */}
      {showMyParticipations && (
        <Dialog open onOpenChange={o => !o && setShowMyParticipations(false)}>
          <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><Ticket size={18} /> My Tournament Participations</DialogTitle></DialogHeader>
            <MyOwnedTeamsPanel />
            <MyParticipationsPanel onViewTournament={(id) => { setShowMyParticipations(false); setViewingTournament(id); }} />
          </DialogContent>
        </Dialog>
      )}

      {/* Sport Rules Dialog */}
      {showRules && (
        <Dialog open onOpenChange={o => !o && setShowRules(null)}>
          <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span className="text-2xl">{showRules.emoji}</span> {showRules.sportName} Rules
              </DialogTitle>
            </DialogHeader>
            <div className="prose prose-sm max-w-none">
              <Markdown>{showRules.rules}</Markdown>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// ─── Registration Dialog ──────────────────────────────────────────
function RegistrationDialog({ tournament: t, onClose, onSuccess }: {
  tournament: Tournament; onClose: () => void; onSuccess: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [playingPosition, setPlayingPosition] = useState('');
  const [level, setLevel] = useState('');
  const allCustomFields = useTournamentFields();
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const canIndividual = !(t.maxParticipants > 0 && t.individualCount >= t.maxParticipants);
  const canTeam = t.teamFee > 0 && !(t.maxTeams > 0 && t.teamRegCount >= t.maxTeams);
  const [regType, setRegType] = useState<'Individual' | 'Team'>(canIndividual || !canTeam ? 'Individual' : 'Team');
  const [teamName, setTeamName] = useState('');
  const [players, setPlayers] = useState<TeamPlayer[]>([emptyPlayer()]);
  const isTeam = regType === 'Team';
  const customFields = fieldsFor(allCustomFields, t.sportName, regType);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast.error('Please upload an image file'); return; }
    if (f.size > 10 * 1024 * 1024) { toast.error('File too large (max 10MB)'); return; }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleSubmit = async () => {
    if (!file) { toast.error('Please upload a payment screenshot'); return; }
    if (isTeam) {
      if (!teamName.trim()) { toast.error('Please enter your team name'); return; }
      const err = validatePlayers(players);
      if (err) { toast.error(err); return; }
    } else {
      if (!playingPosition.trim()) { toast.error('Please enter your playing position'); return; }
      if (!level) { toast.error('Please select your level'); return; }
    }
    const missing = missingRequired(customFields, customValues);
    if (missing) { toast.error(`Please answer: ${missing.fieldLabel}`); return; }
    setUploading(true);
    try {
      let fileUrl: string;
      try {
        const result = await uploadFile({ data: file, filename: file.name });
        fileUrl = result.fileUrl;
      } catch (uploadErr: any) {
        toast.error(uploadErr?.message || 'Payment screenshot upload failed. Please try again.');
        return;
      }
      await joinTournament(isTeam
        ? { tournamentId: t.id, paymentScreenshotUrl: fileUrl, registrationType: 'Team', teamName: teamName.trim(), players, customResponses: customValues }
        : { tournamentId: t.id, paymentScreenshotUrl: fileUrl, registrationType: 'Individual', playingPosition: playingPosition.trim(), level, customResponses: customValues });
      toast.success('Registration submitted! Your payment will be reviewed by the organiser.');
      onSuccess();
    } catch (e: any) {
      const msg = e?.message || e?.error?.message || (typeof e === 'string' ? e : '');
      toast.error(msg || 'Registration failed. Please check your profile is approved and try again.');
    } finally {
      setUploading(false);
    }
  };

  const { qrUrl: paymentQrUrl, upiId: paymentUpiId } = useTournamentPayment(t.sportName);
  const individualFee = t.individualFee > 0 ? t.individualFee : (t.sportName.toLowerCase().includes('badminton') ? 400 : 500);
  const fee = isTeam ? t.teamFee : individualFee;

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-2xl">{t.sportEmoji}</span> Register for {t.tournamentName}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground space-y-1">
            <p>📋 Your name, phone, and location will be auto-filled from your profile.</p>
            <p>💳 Scan the QR below to make payment, then upload the screenshot.</p>
            <p>⏳ Your entry will be reviewed and approved by the organiser.</p>
            {t.maxParticipants > 0 && (
              <p className="font-medium text-foreground">
                🎯 Slots: {t.individualCount}/{t.maxParticipants} 
                {t.maxParticipants - t.individualCount <= 5 && t.maxParticipants - t.individualCount > 0 && (
                  <span className="text-destructive ml-1">— Only {t.maxParticipants - t.individualCount} left!</span>
                )}
              </p>
            )}
          </div>

          {t.teamFee > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {(['Individual', 'Team'] as const).map(opt => {
                const disabled = opt === 'Individual' ? !canIndividual : !canTeam;
                return (
                  <button key={opt} type="button" disabled={disabled} onClick={() => setRegType(opt)}
                    className={`rounded-xl border p-3 text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${regType === opt ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40'}`}>
                    <p className="text-sm font-semibold">{opt === 'Individual' ? '🙋 Individual' : '👥 Team'}</p>
                    <p className="text-xs text-muted-foreground">₹{opt === 'Individual' ? individualFee : t.teamFee}{disabled ? ' · Full' : ''}</p>
                  </button>
                );
              })}
            </div>
          )}

          {isTeam && (
            <>
              <div>
                <label className="text-xs font-semibold text-foreground mb-1.5 block">Team Name *</label>
                <input value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="Your team name"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
                <p className="text-[11px] text-muted-foreground mt-1">You'll be registered as the team captain.</p>
              </div>
              <TeamPlayersEditor players={players} onChange={setPlayers} />
            </>
          )}

          {/* Payment QR Code */}
          <div className="text-center">
            {(paymentQrUrl || paymentUpiId) && (
              <div className="inline-block p-3 bg-white rounded-xl border border-border shadow-sm">
                {paymentQrUrl && <img src={paymentQrUrl} alt="Payment QR Code" className="w-[200px] mx-auto rounded-lg" />}
                {paymentUpiId && <p className="text-xs text-center mt-1">UPI: <span className="font-mono font-medium select-all">{paymentUpiId}</span></p>}
              </div>
            )}
            <p className="text-sm font-semibold text-primary mt-2">Registration Fee: ₹{fee}/-</p>
            {paymentQrUrl && <p className="text-xs text-muted-foreground mt-1">Scan this QR code to make your payment</p>}
          </div>

          {!isTeam && <>
          {/* Playing Position */}
          <div>
            <label className="text-xs font-semibold text-foreground mb-1.5 block">Playing Position *</label>
            <input
              type="text"
              value={playingPosition}
              onChange={e => setPlayingPosition(e.target.value)}
              placeholder="e.g. Batsman, Goalkeeper, Forward, All-rounder"
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          {/* Level */}
          <div>
            <label className="text-xs font-semibold text-foreground mb-1.5 block">Level *</label>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger><SelectValue placeholder="Select your level" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Beginner">Beginner</SelectItem>
                <SelectItem value="Amateur">Amateur</SelectItem>
                <SelectItem value="Intermediate">Intermediate</SelectItem>
                <SelectItem value="Advanced">Advanced</SelectItem>
              </SelectContent>
            </Select>
          </div>

          </>}

          <CustomFieldInputs fields={customFields} values={customValues} onChange={setCustomValues} />

          {/* Payment Screenshot Upload */}
          <div>
            <label className="text-xs font-semibold text-foreground mb-2 block">Payment Screenshot *</label>
            <input type="file" accept="image/*" ref={inputRef} onChange={handleFileChange} className="hidden" />
            {!preview ? (
              <button
                onClick={() => inputRef.current?.click()}
                className="w-full border-2 border-dashed border-border rounded-xl p-6 hover:border-primary/40 transition-colors flex flex-col items-center gap-2 text-muted-foreground"
              >
                <Upload size={24} className="text-muted-foreground/50" />
                <p className="text-sm font-medium">Upload payment screenshot</p>
                <p className="text-xs">JPG, PNG up to 10MB</p>
              </button>
            ) : (
              <div className="relative rounded-xl border border-border overflow-hidden">
                <img src={preview} alt="Payment screenshot" className="w-full max-h-48 object-contain bg-muted/30" />
                <button
                  onClick={() => { setFile(null); setPreview(''); if (inputRef.current) inputRef.current.value = ''; }}
                  className="absolute top-2 right-2 bg-background/80 backdrop-blur rounded-full p-1.5 text-xs font-medium border border-border hover:bg-destructive hover:text-destructive-foreground transition-colors"
                >
                  ✕ Remove
                </button>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <Button className="flex-1" onClick={handleSubmit} disabled={uploading || !file || (!isTeam && (!playingPosition.trim() || !level))}>
              {uploading ? 'Submitting…' : 'Submit Registration'}
            </Button>
            <Button variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Tournament Card ──────────────────────────────────────────────
function TournamentCard({ tournament: t, isLoggedIn, isRegistered, onView, onRegister, onOwnerRegister, isOwner }: {
  onOwnerRegister: () => void; isOwner: boolean;
  tournament: Tournament; isLoggedIn: boolean; isRegistered: boolean;
  onView: () => void; onRegister: () => void;
}) {
  const statusColor: Record<string, string> = {
    'Registration Open': 'bg-green-100 text-green-700 border-green-200',
    'Registration Closed': 'bg-orange-100 text-orange-700 border-orange-200',
    'In Progress': 'bg-blue-100 text-blue-700 border-blue-200',
    'Completed': 'bg-muted text-muted-foreground border-border',
  };

  const indivFull = t.maxParticipants > 0 && t.individualCount >= t.maxParticipants;
  const teamFull = t.teamFee <= 0 || (t.maxTeams > 0 && t.teamRegCount >= t.maxTeams);
  const isFull = indivFull && teamFull;

  return (
    <div className="group rounded-2xl border border-border bg-card hover:border-primary/40 hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col">
      <div className="px-4 pt-4 pb-3 bg-gradient-to-br from-primary/5 to-accent/5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-2xl">{t.sportEmoji}</span>
          <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${statusColor[t.status] ?? 'bg-muted text-muted-foreground border-border'}`}>
            {t.status}
          </span>
        </div>
        <h3 className="font-bold text-foreground leading-tight">{t.tournamentName}</h3>
        <p className="text-xs text-primary font-medium mt-0.5">{t.sportName}</p>
      </div>

      <div className="px-4 py-3 flex-1 flex flex-col">
        <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
          <div className="flex items-center gap-1.5"><Calendar size={12} /> {t.month} {t.year}</div>
          {t.venue && <div className="flex items-center gap-1.5"><MapPin size={12} /> {t.venue}</div>}
          <div className="flex items-center gap-1.5">
            <Users size={12} /> {t.individualCount}{t.maxParticipants > 0 ? `/${t.maxParticipants}` : ''} players
            {t.teamFee > 0 && <> · {t.teamRegCount}{t.maxTeams > 0 ? `/${t.maxTeams}` : ''} teams registered</>}
          </div>
          {t.teamFee > 0 && <div className="flex items-center gap-1.5">💳 Team ₹{t.teamFee}{t.individualFee > 0 ? ` · Individual ₹${t.individualFee}` : ''}</div>}
          {(t.openToPublic || t.openToPublicTeams) && <div className="flex items-center gap-1.5">🌐 Open to non-members — {t.openToPublic && t.openToPublicTeams ? 'players & teams' : t.openToPublic ? 'players' : 'teams'}</div>}
          {t.organiserName && <div className="flex items-center gap-1.5"><Shield size={12} /> Organised by {t.organiserName}</div>}
        </div>

        <div className="flex gap-2 mt-3 pt-3 border-t border-border">
          <Button variant="outline" size="sm" className="flex-1 gap-1" onClick={onView}>
            View <ChevronRight size={12} />
          </Button>
          {t.status === 'Registration Open' && !isRegistered && !isFull && (
            <Button size="sm" className="flex-1 gap-1" onClick={onRegister}>
              Register
            </Button>
          )}
          {t.status === 'Registration Open' && isFull && !isRegistered && (
            <span className="flex items-center text-xs text-destructive font-medium px-2">Full</span>
          )}
          {isRegistered && (
            <span className="flex items-center gap-1 text-xs text-green-600 font-medium px-2">
              <CheckCircle2 size={12} /> Registered
            </span>
          )}
        </div>
        {t.teamOwnerFormId && t.status !== 'Completed' && (isOwner ? (
          <div className="mt-2 flex items-center justify-center gap-1.5 rounded-md border border-green-200 bg-green-50 text-green-700 text-xs font-semibold py-2">
            <CheckCircle2 size={12} /> You're registered as Team Owner
          </div>
        ) : t.ownerSpotsTotal > 0 && t.ownerSpotsFilled >= t.ownerSpotsTotal ? (
          <div className="mt-2 flex items-center justify-center gap-1.5 rounded-md border border-border bg-muted text-muted-foreground text-xs font-semibold py-2 cursor-not-allowed" aria-disabled>
            👑 Team Owner spots full ({t.ownerSpotsFilled}/{t.ownerSpotsTotal})
          </div>
        ) : (
          <button type="button" onClick={onOwnerRegister} className="mt-2 w-full flex items-center justify-center gap-1.5 rounded-md border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-semibold py-2 transition-colors">
            👑 Register as Team Owner{t.ownerSpotsTotal > 0 ? ` · ${t.ownerSpotsTotal - t.ownerSpotsFilled} of ${t.ownerSpotsTotal} left` : ''}
          </button>
        ))}
      </div>
    </div>
  );
}
