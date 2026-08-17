import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import {
  eraGetEventRegistrations, eraUpdateRegistrationStatus,
  eraDeleteEventParticipant, eraExportEventRegistrations,
  eraCheckInParticipant, eraCheckInByPhone,
} from 'zitejs/api';
import type { EraGetEventRegistrationsOutputType, EraCheckInParticipantOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Skeleton } from '@project/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Input } from '@project/components/ui/input';
import { CalendarDays, CheckCircle2, XCircle, Trash2, Download, Search, Users, Settings, Image, ExternalLink, ScanLine, ClipboardList, AlertTriangle, RotateCcw, IndianRupee, QrCode, Phone } from 'lucide-react';
import EventBudgetPanel from '@/components/EventBudgetPanel';

type Reg = EraGetEventRegistrationsOutputType['registrations'][0];
type Evt = EraGetEventRegistrationsOutputType['events'][0];
type CheckInLogEntry = { name: string; entryPassId: string; event: string; time: string; alreadyCheckedIn: boolean; numberOfPeople: number; companionNames: string };

export default function EventApproverPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [activeTab, setActiveTab] = useState<'registrations' | 'checkin' | 'budget'>('registrations');
  const [checkedInLog, setCheckedInLog] = useState<CheckInLogEntry[]>([]);
  const [selectedEventMode, setSelectedEventMode] = useState<string>('Offline');

  // Reset to registrations tab if current tab becomes hidden for online events
  useEffect(() => {
    if (selectedEventMode === 'Online' && (activeTab === 'checkin' || activeTab === 'budget')) {
      setActiveTab('registrations');
    }
  }, [selectedEventMode, activeTab]);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  if (isLoading || !user) return <PageSkeleton />;
  const isAdmin = user.role === 'Admin' || user.role === 'Super Admin';

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="mb-6">
        <div className="inline-flex items-center gap-2 bg-gradient-to-r from-primary to-accent text-primary-foreground px-4 py-1.5 rounded-full text-xs font-semibold mb-3">
          <Settings size={13} /> Event Approver Dashboard
        </div>
        <h1 className="text-2xl font-bold text-foreground">Event Registration Management</h1>
        <p className="text-muted-foreground text-sm mt-1">Review, approve, and manage event registrations</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-border">
        <TabButton active={activeTab === 'registrations'} onClick={() => setActiveTab('registrations')} icon={<ClipboardList size={15} />} label="Registrations" />
        {selectedEventMode !== 'Online' && <TabButton active={activeTab === 'checkin'} onClick={() => setActiveTab('checkin')} icon={<ScanLine size={15} />} label="Check-in" />}
        {selectedEventMode !== 'Online' && <TabButton active={activeTab === 'budget'} onClick={() => setActiveTab('budget')} icon={<IndianRupee size={15} />} label="Budget & Expenses" />}
      </div>

      <div className={activeTab === 'registrations' ? '' : 'hidden'}>
        <RegistrationManager isAdmin={isAdmin} onEventModeChange={setSelectedEventMode} />
      </div>
      <div className={activeTab === 'checkin' ? '' : 'hidden'}>
        <CheckInScanner checkedInLog={checkedInLog} setCheckedInLog={setCheckedInLog} />
      </div>
      {activeTab === 'budget' && <EventBudgetPanel isAdmin={isAdmin} readOnly={!isAdmin} />}
    </div>
  );
}

function TabButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
        active
          ? 'border-primary text-primary'
          : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
      }`}
    >
      {icon} {label}
    </button>
  );
}

// ── Check-In Tab (QR + Phone) ─────────────────────────────────────
function CheckInScanner({ checkedInLog, setCheckedInLog }: { checkedInLog: CheckInLogEntry[]; setCheckedInLog: React.Dispatch<React.SetStateAction<CheckInLogEntry[]>> }) {
  const [checkinMode, setCheckinMode] = useState<'qr' | 'phone'>('qr');
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [scanKey, setScanKey] = useState(0);
  const [result, setResult] = useState<EraCheckInParticipantOutputType['registration'] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Phone check-in state
  const [phoneNumber, setPhoneNumber] = useState('');
  const [phoneEventId, setPhoneEventId] = useState('');
  const [phoneEvents, setPhoneEvents] = useState<{ id: string; eventTitle: string }[]>([]);

  // Load events for phone check-in
  useEffect(() => {
    eraGetEventRegistrations({}).then(res => setPhoneEvents(res.events)).catch(() => {});
  }, []);

  const parseQrData = (raw: string): { entryPassId: string } | null => {
    const lines = raw.split('\n');
    for (const line of lines) {
      const match = line.match(/Entry Pass:\s*(.+)/i);
      if (match) return { entryPassId: match[1].trim() };
    }
    if (raw.startsWith('EVT-')) return { entryPassId: raw.trim() };
    return null;
  };

  const addToLog = (reg: EraCheckInParticipantOutputType['registration']) => {
    setCheckedInLog(prev => [{
      name: reg.fullName, entryPassId: reg.entryPassId, event: reg.eventTitle,
      time: new Date().toLocaleTimeString(), alreadyCheckedIn: reg.alreadyCheckedIn,
      numberOfPeople: reg.numberOfPeople, companionNames: reg.companionNames,
    }, ...prev]);
  };

  const handleScan = async (value: string) => {
    setProcessing(true);
    setError(null);
    setResult(null);
    const parsed = parseQrData(value);
    if (!parsed) { setError('Invalid QR code. Could not find an Entry Pass ID.'); setProcessing(false); return; }
    try {
      const res = await eraCheckInParticipant({ entryPassId: parsed.entryPassId });
      setResult(res.registration);
      addToLog(res.registration);
    } catch (e: any) { setError(e.message || 'Check-in failed'); }
    finally { setProcessing(false); setScanning(false); }
  };

  const handlePhoneCheckin = async () => {
    if (!phoneNumber.trim() || !phoneEventId) { toast.error('Please enter phone number and select an event'); return; }
    setProcessing(true);
    setError(null);
    setResult(null);
    try {
      const res = await eraCheckInByPhone({ phone: phoneNumber.trim(), eventId: phoneEventId });
      setResult(res.registration);
      addToLog(res.registration);
    } catch (e: any) { setError(e.message || 'Check-in failed'); }
    finally { setProcessing(false); }
  };

  const resetState = () => {
    setResult(null);
    setError(null);
  };
  const resetScanner = () => {
    resetState();
    setScanning(true);
    setScanKey(k => k + 1);
  };
  const resetPhone = () => {
    resetState();
    setPhoneNumber('');
  };

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-4">
          {/* Mode toggle */}
          <div className="flex rounded-lg border border-border bg-muted/30 p-1 gap-1">
            <button onClick={() => { setCheckinMode('qr'); resetState(); }}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${checkinMode === 'qr' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
              <ScanLine size={15} /> QR Code
            </button>
            <button onClick={() => { setCheckinMode('phone'); resetState(); setScanning(false); }}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${checkinMode === 'phone' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
              <Phone size={15} /> Phone Number
            </button>
          </div>

          {/* QR Scanner */}
          {checkinMode === 'qr' && (
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <ScanLine size={16} className="text-primary" /> Scan QR Code
              </h3>

              {!scanning && !result && !error && (
                <div className="flex flex-col items-center py-10 gap-4">
                  <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center">
                    <ScanLine size={36} className="text-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground text-center max-w-xs">
                    Scan the member's event QR code to check them in
                  </p>
                  <Button onClick={() => { setScanning(true); setScanKey(k => k + 1); }} className="gap-2">
                    <ScanLine size={15} /> Start Scanning
                  </Button>
                </div>
              )}

              {scanning && !processing && (
                <div className="space-y-3">
                  <div className="relative rounded-lg overflow-hidden border border-border">
                    <ScannerLoader scanKey={scanKey} onScan={handleScan} />
                    <div className="absolute inset-0 pointer-events-none">
                      <div className="absolute inset-8 border-2 border-primary/50 rounded-xl" />
                      <div className="absolute top-8 left-8 w-6 h-6 border-t-3 border-l-3 border-primary rounded-tl-lg" />
                      <div className="absolute top-8 right-8 w-6 h-6 border-t-3 border-r-3 border-primary rounded-tr-lg" />
                      <div className="absolute bottom-8 left-8 w-6 h-6 border-b-3 border-l-3 border-primary rounded-bl-lg" />
                      <div className="absolute bottom-8 right-8 w-6 h-6 border-b-3 border-r-3 border-primary rounded-br-lg" />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground text-center">Point camera at the member's event QR code</p>
                  <Button variant="outline" size="sm" className="w-full" onClick={() => setScanning(false)}>Cancel</Button>
                </div>
              )}

              {checkinMode === 'qr' && processing && <ProcessingSpinner />}
              {checkinMode === 'qr' && result && !error && <CheckInResult result={result} onNext={resetScanner} />}
              {checkinMode === 'qr' && error && <CheckInError error={error} onRetry={resetScanner} />}
            </div>
          )}

          {/* Phone Check-in */}
          {checkinMode === 'phone' && (
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Phone size={16} className="text-primary" /> Check-in by Phone
              </h3>

              {!result && !error && (
                <div className="space-y-4">
                  <p className="text-xs text-muted-foreground">Enter the registrant's phone number and select the event to check them in.</p>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Event *</label>
                    <Select value={phoneEventId} onValueChange={setPhoneEventId}>
                      <SelectTrigger><SelectValue placeholder="Select event" /></SelectTrigger>
                      <SelectContent>
                        {phoneEvents.map(e => <SelectItem key={e.id} value={e.id}>{e.eventTitle}{(e as any).status === 'Upcoming' ? ' 🟡 Upcoming' : ''}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Phone Number *</label>
                    <Input placeholder="+91 98765 43210" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} type="tel" />
                  </div>
                  <Button className="w-full gap-2" onClick={handlePhoneCheckin} disabled={processing || !phoneNumber.trim() || !phoneEventId}>
                    {processing ? 'Checking in…' : <><CheckCircle2 size={15} /> Check In</>}
                  </Button>
                </div>
              )}

              {checkinMode === 'phone' && processing && !result && !error && <ProcessingSpinner />}
              {checkinMode === 'phone' && result && !error && <CheckInResult result={result} onNext={resetPhone} />}
              {checkinMode === 'phone' && error && <CheckInError error={error} onRetry={resetPhone} />}
            </div>
          )}
        </div>

        {/* Check-in Log */}
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <CheckCircle2 size={16} className="text-primary" /> Check-in Log
            {checkedInLog.length > 0 && (
              <span className="ml-auto text-xs font-normal bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                {checkedInLog.filter(l => !l.alreadyCheckedIn).reduce((sum, l) => sum + l.numberOfPeople, 0)} people checked in
              </span>
            )}
          </h3>
          {checkedInLog.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Users size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">No check-ins yet this session.</p>
              <p className="text-xs mt-1">Use QR scan or phone number to check in.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {checkedInLog.map((entry, i) => (
                <div key={i} className={`rounded-lg border p-3 text-sm ${entry.alreadyCheckedIn ? 'border-amber-200 bg-amber-50/50' : 'border-green-200 bg-green-50/50'}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-foreground">{entry.name}</span>
                    <span className="text-xs text-muted-foreground">{entry.time}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-muted-foreground">{entry.event}</span>
                    <span className="text-xs font-mono text-muted-foreground">· {entry.entryPassId}</span>
                    {entry.numberOfPeople > 1 && (
                      <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium">
                        {entry.numberOfPeople} people
                      </span>
                    )}
                  </div>
                  {entry.companionNames && (
                    <p className="text-xs text-muted-foreground mt-0.5">👥 {entry.companionNames.split('\n').filter(n => n.trim()).join(', ')}</p>
                  )}
                  {entry.alreadyCheckedIn && (
                    <span className="text-xs text-amber-600 font-medium mt-1 block">⚠ Was already checked in</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProcessingSpinner() {
  return (
    <div className="flex flex-col items-center py-10 gap-3">
      <div className="w-12 h-12 rounded-full border-4 border-primary/30 border-t-primary animate-spin" />
      <p className="text-sm text-muted-foreground">Checking in…</p>
    </div>
  );
}

function CheckInResult({ result, onNext }: { result: EraCheckInParticipantOutputType['registration']; onNext: () => void }) {
  return (
    <div className={`rounded-xl border-2 p-5 space-y-3 mt-4 ${result.alreadyCheckedIn ? 'border-amber-300 bg-amber-50' : 'border-green-300 bg-green-50'}`}>
      <div className="flex items-center gap-2">
        {result.alreadyCheckedIn ? <AlertTriangle size={20} className="text-amber-600" /> : <CheckCircle2 size={20} className="text-green-600" />}
        <span className="font-bold text-sm">{result.alreadyCheckedIn ? 'Already Checked In' : 'Checked In Successfully!'}</span>
      </div>
      <div className="space-y-1.5 text-sm">
        <InfoRow label="Name" value={result.fullName} />
        <InfoRow label="Event" value={result.eventTitle} />
        <InfoRow label="Phone" value={result.phone || '—'} />
        <InfoRow label="People" value={String(result.numberOfPeople)} />
        {result.companionNames && (
          <div className="pt-1">
            <span className="text-muted-foreground text-xs">Companions</span>
            <div className="mt-0.5 space-y-0.5">
              {result.companionNames.split('\n').filter((n: string) => n.trim()).map((name: string, i: number) => (
                <div key={i} className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <span className="w-4 h-4 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold">{i + 1}</span>
                  {name.trim()}
                </div>
              ))}
            </div>
          </div>
        )}
        <InfoRow label="Entry Pass" value={result.entryPassId} />
      </div>
      <Button onClick={onNext} className="w-full gap-2 mt-2"><RotateCcw size={14} /> Next</Button>
    </div>
  );
}

function CheckInError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border-2 border-destructive/30 bg-destructive/5 p-5 space-y-3 mt-4">
      <div className="flex items-center gap-2">
        <XCircle size={20} className="text-destructive" />
        <span className="font-bold text-sm text-destructive">Check-in Failed</span>
      </div>
      <p className="text-sm text-muted-foreground">{error}</p>
      <Button onClick={onRetry} variant="outline" className="w-full gap-2"><RotateCcw size={14} /> Try Again</Button>
    </div>
  );
}

// Lazy-load the scanner to avoid loading webcam/barcode-detector on the registrations tab
function ScannerLoader({ scanKey, onScan }: { scanKey: number; onScan: (value: string, format: string) => void }) {
  const [Scanner, setScanner] = useState<React.ComponentType<{ onScan: (v: string, f: string) => void; confirmations?: number }> | null>(null);

  useEffect(() => {
    import('@/components/BarcodeScanner').then(m => setScanner(() => m.default));
  }, []);

  if (!Scanner) return <div className="aspect-video bg-muted animate-pulse rounded-lg" />;
  return <Scanner key={scanKey} onScan={onScan} confirmations={2} />;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}

// ── Registration Manager Tab ──────────────────────────────────────
function RegistrationManager({ isAdmin, onEventModeChange }: { isAdmin: boolean; onEventModeChange: (mode: string) => void }) {
  const [events, setEvents] = useState<Evt[]>([]);
  const [registrations, setRegistrations] = useState<Reg[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [updating, setUpdating] = useState<string | null>(null);
  const [deletingReg, setDeletingReg] = useState<Reg | null>(null);
  const [exporting, setExporting] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [qrReg, setQrReg] = useState<Reg | null>(null);

  const load = useCallback(async (eventId?: string) => {
    setLoading(true);
    try {
      const res = await eraGetEventRegistrations({ eventId: eventId && eventId !== 'all' ? eventId : undefined });
      setEvents(res.events);
      setRegistrations(res.registrations);

      // On first load, auto-select the last event if available
      if (!initialLoaded) {
        setInitialLoaded(true);
        if (res.events.length > 0) {
          const lastEvent = res.events[res.events.length - 1];
          setSelectedEventId(lastEvent.id);
          const filtered = await eraGetEventRegistrations({ eventId: lastEvent.id });
          setRegistrations(filtered.registrations);
        }
      }
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, [initialLoaded]);

  useEffect(() => { load(); }, [load]);

  const handleEventChange = (val: string) => { setSelectedEventId(val); load(val); };

  const handleStatus = async (id: string, status: 'Approved' | 'Rejected') => {
    setUpdating(id);
    try {
      await eraUpdateRegistrationStatus({ id, status });
      toast.success(`Registration ${status.toLowerCase()}`);
      load(selectedEventId);
    } catch { toast.error('Failed'); }
    finally { setUpdating(null); }
  };

  const handleDelete = async () => {
    if (!deletingReg) return;
    try { await eraDeleteEventParticipant({ id: deletingReg.id }); toast.success('Participant removed'); load(selectedEventId); }
    catch { toast.error('Failed'); }
    setDeletingReg(null);
  };

  const handleExport = async () => {
    if (selectedEventId === 'all') { toast.error('Please select an event first'); return; }
    setExporting(true);
    try {
      const res = await eraExportEventRegistrations({ eventId: selectedEventId });
      const blob = new Blob(['\uFEFF' + res.csvData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${res.eventTitle.replace(/[^a-zA-Z0-9]/g, '_')}_approved_registrations.csv`;
      a.click(); URL.revokeObjectURL(url);
      toast.success('Export downloaded');
    } catch { toast.error('Export failed'); }
    finally { setExporting(false); }
  };

  const filtered = registrations.filter(r => {
    if (!search) return true;
    const q = search.toLowerCase();
    return r.fullName.toLowerCase().includes(q) || r.phone.includes(q) || r.email.toLowerCase().includes(q);
  });

  // Detect event mode
  const selectedEvt = events.find(e => e.id === selectedEventId);
  const isOnline = selectedEventId !== 'all' && selectedEvt?.eventMode === 'Online';
  const currentMode = selectedEventId === 'all' ? 'Offline' : (selectedEvt?.eventMode ?? 'Offline');

  useEffect(() => { onEventModeChange(currentMode); }, [currentMode, onEventModeChange]);

  const totalHeadcount = registrations.reduce((sum, r) => sum + (r.numberOfPeople || 1), 0);
  const pendingCount = registrations.filter(r => r.status === 'Pending').length;
  const approvedCount = registrations.filter(r => r.status === 'Approved').length;
  const checkedInCount = registrations.filter(r => r.status === 'Checked In').reduce((sum, r) => sum + (r.numberOfPeople || 1), 0);
  const totalAmount = registrations.reduce((sum, r) => sum + (r.amountPaid ?? 0), 0);

  // For online events, extract custom response keys for columns
  const customKeys: string[] = [];
  if (isOnline && filtered.length > 0) {
    const keySet = new Set<string>();
    for (const r of filtered) {
      if (r.customResponses) {
        try {
          const obj = JSON.parse(r.customResponses);
          Object.keys(obj).forEach(k => keySet.add(k));
        } catch {}
      }
    }
    customKeys.push(...keySet);
  }

  const friendlyKey = (k: string) => k.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());

  return (
    <>
      {/* Stats */}
      {isOnline ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
          <StatCard icon={<Users size={16} className="text-primary" />} label="Registrations" value={registrations.length} />
          <StatCard icon={<CheckCircle2 size={16} className="text-green-600" />} label="Approved" value={approvedCount} />
          <StatCard icon={<CalendarDays size={16} className="text-amber-600" />} label="Pending" value={pendingCount} />
        </div>
      ) : (
        <div className={`grid grid-cols-2 gap-3 mb-5 ${isAdmin ? 'sm:grid-cols-6' : 'sm:grid-cols-5'}`}>
          <StatCard icon={<Users size={16} className="text-primary" />} label="Registrations" value={registrations.length} />
          <StatCard icon={<Users size={16} className="text-indigo-600" />} label="Total Head-count" value={totalHeadcount} highlight />
          <StatCard icon={<CheckCircle2 size={16} className="text-green-600" />} label="Approved" value={approvedCount} />
          <StatCard icon={<CalendarDays size={16} className="text-amber-600" />} label="Pending" value={pendingCount} />
          <StatCard icon={<ScanLine size={16} className="text-emerald-600" />} label="Checked In (People)" value={checkedInCount} />
          {isAdmin && <StatCard icon={<IndianRupee size={16} className="text-primary" />} label="Total Amount" value={totalAmount} highlight currency />}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Select value={selectedEventId} onValueChange={handleEventChange}>
          <SelectTrigger className="w-[220px]"><SelectValue placeholder="All Events" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Events</SelectItem>
            {events.map(e => <SelectItem key={e.id} value={e.id}>{e.eventTitle}{e.status === 'Upcoming' ? ' 🟡 Upcoming' : ''}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="relative flex-1 max-w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…"
            className="flex h-9 w-full rounded-md border border-input bg-transparent pl-8 pr-3 py-1 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
        </div>
        <div className="flex-1" />
        <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => load(selectedEventId)} disabled={loading}>
          <RotateCcw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </Button>
        <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={handleExport}
          disabled={exporting || selectedEventId === 'all' || approvedCount === 0}>
          <Download size={13} /> {exporting ? 'Exporting…' : 'Export Approved CSV'}
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground border border-dashed rounded-xl">
          <Users size={36} className="mx-auto mb-3 opacity-30" />
          <p>No registrations found.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-x-auto bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Phone</th>
                {!isOnline && (
                  <>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">People</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Companions</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Type</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Coupon</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Amount</th>
                  </>
                )}
                {isOnline && customKeys.map(k => (
                  <th key={k} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">{friendlyKey(k)}</th>
                ))}
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Status</th>
                {!isOnline && (
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Payment</th>
                )}
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(r => {
                let parsedCustom: Record<string, string> = {};
                if (isOnline && r.customResponses) {
                  try { parsedCustom = JSON.parse(r.customResponses); } catch {}
                }
                return (
                <tr key={r.id} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.fullName}</p>
                    <p className="text-xs text-muted-foreground">{r.email}</p>
                    {r.eventTitle && <p className="text-xs text-primary">{r.eventTitle}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{r.phone || '—'}</td>
                  {!isOnline && (
                    <>
                      <td className="px-4 py-3 text-xs font-medium">{r.numberOfPeople}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {r.companionNames ? (
                          <div className="space-y-0.5">
                            {r.companionNames.split('\n').filter((n: string) => n.trim()).map((name: string, i: number) => (
                              <div key={i} className="flex items-center gap-1">
                                <span className="w-3.5 h-3.5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[9px] font-bold shrink-0">{i + 1}</span>
                                <span className="truncate max-w-[120px]">{name.trim()}</span>
                              </div>
                            ))}
                          </div>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${r.registrationType === 'Guest' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                          {r.registrationType || 'Member'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-muted-foreground">{r.couponApplied || '—'}</td>
                      <td className="px-4 py-3 text-xs font-semibold">₹{r.amountPaid ?? (849 * (r.numberOfPeople || 1))}{r.numberOfPeople > 1 && <span className="text-muted-foreground font-normal ml-0.5">(₹849×{r.numberOfPeople})</span>}</td>
                    </>
                  )}
                  {isOnline && customKeys.map(k => (
                    <td key={k} className="px-4 py-3 text-xs text-muted-foreground max-w-[180px] truncate">{parsedCustom[k] || '—'}</td>
                  ))}
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  {!isOnline && (
                    <td className="px-4 py-3">
                      {r.paymentScreenshotUrl ? (
                        <a href={r.paymentScreenshotUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                          <Image size={12} /> View <ExternalLink size={10} />
                        </a>
                      ) : <span className="text-xs text-muted-foreground">—</span>}
                    </td>
                  )}
                  <td className="px-4 py-3 text-right">
                    <div className="flex gap-1 justify-end flex-wrap">
                      {!isOnline && isAdmin && (r.status === 'Approved' || r.status === 'Checked In') && (
                        <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setQrReg(r)}>
                          <QrCode size={11} /> QR
                        </Button>
                      )}
                      {r.status === 'Pending' && (
                        <>
                          <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-green-600" disabled={updating === r.id} onClick={() => handleStatus(r.id, 'Approved')}>
                            <CheckCircle2 size={11} /> Approve
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-red-500" disabled={updating === r.id} onClick={() => handleStatus(r.id, 'Rejected')}>
                            <XCircle size={11} /> Reject
                          </Button>
                        </>
                      )}
                      {r.status === 'Approved' && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" disabled={updating === r.id} onClick={() => handleStatus(r.id, 'Rejected')}>Revoke</Button>
                      )}
                      {r.status === 'Rejected' && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" disabled={updating === r.id} onClick={() => handleStatus(r.id, 'Approved')}>Approve</Button>
                      )}
                      {isAdmin && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-destructive" onClick={() => setDeletingReg(r)}>
                          <Trash2 size={11} />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AlertDialog open={!!deletingReg} onOpenChange={o => !o && setDeletingReg(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Remove &quot;{deletingReg?.fullName}&quot;?</AlertDialogTitle>
          <AlertDialogDescription>This will permanently delete this registration.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* QR Code Dialog for Admin/ERA to show to guests */}
      {qrReg && (
        <QrDialog reg={qrReg} onClose={() => setQrReg(null)} />
      )}
    </>
  );
}

function QrDialog({ reg, onClose }: { reg: Reg; onClose: () => void }) {
  const companionLine = reg.companionNames ? `\nCompanions: ${reg.companionNames.replace(/\n/g, ', ')}` : '';
  const qrData = `Name: ${reg.fullName}\nPhone: ${reg.phone || 'N/A'}\nEvent: ${reg.eventTitle}\nPeople: ${reg.numberOfPeople}${companionLine}\nEntry Pass: ${reg.entryPassId}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(qrData)}`;
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await fetch(qrUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `QR_${reg.fullName.replace(/[^a-zA-Z0-9]/g, '_')}_${reg.entryPassId}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to download QR code');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AlertDialog open onOpenChange={o => !o && onClose()}>
      <AlertDialogContent className="max-w-xs">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-center text-base">Event Pass QR Code</AlertDialogTitle>
          <AlertDialogDescription className="sr-only">QR code for {reg.fullName}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col items-center gap-3 py-2">
          <div className="p-3 bg-white rounded-xl border border-border shadow-sm">
            <img src={qrUrl} alt="Event Pass QR" className="w-[180px] h-[180px]" />
          </div>
          <div className="text-center space-y-1">
            <p className="font-bold text-foreground">{reg.fullName}</p>
            <p className="text-sm text-primary font-medium">{reg.eventTitle}</p>
            <p className="text-xs text-muted-foreground">{reg.phone || 'No phone'}</p>
            <p className="text-xs text-muted-foreground">{reg.numberOfPeople} {reg.numberOfPeople > 1 ? 'people' : 'person'}</p>
            {reg.companionNames && (
              <p className="text-xs text-muted-foreground">
                👥 {reg.companionNames.split('\n').filter((n: string) => n.trim()).join(', ')}
              </p>
            )}
            <p className="text-xs text-muted-foreground font-mono">{reg.entryPassId}</p>
            {reg.registrationType === 'Guest' && (
              <span className="inline-block text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium mt-1">Guest</span>
            )}
          </div>
        </div>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-col">
          <Button onClick={handleDownload} disabled={downloading} className="w-full gap-2">
            <Download size={14} /> {downloading ? 'Downloading…' : 'Download QR'}
          </Button>
          <AlertDialogCancel className="w-full">Close</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function StatCard({ icon, label, value, highlight, currency }: { icon: React.ReactNode; label: string; value: number; highlight?: boolean; currency?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 flex items-center gap-3 ${highlight ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`}>
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${highlight ? 'bg-primary/10' : 'bg-muted'}`}>{icon}</div>
      <div><p className={`text-xl font-bold ${highlight ? 'text-primary' : 'text-foreground'}`}>{currency ? `₹${value.toLocaleString('en-IN')}` : value}</p><p className="text-xs text-muted-foreground">{label}</p></div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const c: Record<string, string> = {
    'Pending': 'bg-amber-100 text-amber-700', 'Approved': 'bg-green-100 text-green-700',
    'Rejected': 'bg-red-100 text-red-600', 'Confirmed': 'bg-blue-100 text-blue-700',
    'Checked In': 'bg-emerald-100 text-emerald-700',
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c[status] ?? 'bg-muted text-muted-foreground'}`}>{status}</span>;
}

function PageSkeleton() {
  return <div className="container mx-auto px-4 py-8 max-w-5xl">{[1,2,3].map(i => <Skeleton key={i} className="h-32 rounded-xl mb-4" />)}</div>;
}
