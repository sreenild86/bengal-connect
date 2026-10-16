import { useCallback, useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '@project/components/lib/legacyAuth';
import { getPublicEvents, getFormFields, registerForEvent, registerForEventEnhanced, getMyEventRegistrations, validateCoupon, registerGuestForEvent, lookupRegistrationByPhone, getMyAssignedCoupon, getMyProfile } from 'zitejs/api';
import type { GetPublicEventsOutputType, GetFormFieldsOutputType, GetMyEventRegistrationsOutputType } from 'zitejs/api';
import { uploadFile } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Checkbox } from '@project/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Skeleton } from '@project/components/ui/skeleton';
import { CalendarDays, MapPin, Users, ArrowLeft, CheckCircle2, Upload, ImageIcon, QrCode, Ticket, Clock, XCircle } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

type Event = GetPublicEventsOutputType['events'][0];
type FormField = GetFormFieldsOutputType['fields'][0];
type MyReg = GetMyEventRegistrationsOutputType['registrations'][0];

const DEFAULT_FIELDS: FormField[] = [
  { id: 'fullName', fieldKey: 'fullName', fieldLabel: 'Full Name', fieldType: 'Short Text', placeholder: 'Your full name', required: true, options: undefined, isCore: undefined, sortOrder: undefined, condition: undefined },
  { id: 'email', fieldKey: 'email', fieldLabel: 'Email', fieldType: 'Email', placeholder: 'your@email.com', required: true, options: undefined, isCore: undefined, sortOrder: undefined, condition: undefined },
  { id: 'phone', fieldKey: 'phone', fieldLabel: 'Phone (optional)', fieldType: 'Phone', placeholder: '+91 98765 43210', required: false, options: undefined, isCore: undefined, sortOrder: undefined, condition: undefined },
];

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const [event, setEvent] = useState<Event | null>(null);
  const [formFields, setFormFields] = useState<FormField[]>([]);
  const [formVisibility, setFormVisibility] = useState<'Public' | 'Members Only' | 'Draft' | null>(null);
  const [submitLabel, setSubmitLabel] = useState('Register Now');
  const [loading, setLoading] = useState(true);
  const [values, setValues] = useState<Record<string, string>>({});
  const [multiValues, setMultiValues] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [useEnhanced, setUseEnhanced] = useState(false);
  const [myReg, setMyReg] = useState<MyReg | null>(null);
  const [showQr, setShowQr] = useState(false);

  const fetchEventData = useCallback(() => {
    getPublicEvents({ userEmail: user?.email ?? '' }).then(async r => {
      const found = r.events.find(e => e.id === id) ?? null;
      setEvent(found);
      if (found?.registrationFormId) {
        try {
          const fRes = await getFormFields({ formId: found.registrationFormId });
          setFormVisibility((fRes.visibility ?? 'Public') as 'Public' | 'Members Only' | 'Draft');
          if (fRes.submitLabel) setSubmitLabel(fRes.submitLabel);
          setFormFields(fRes.fields.length > 0 ? fRes.fields : DEFAULT_FIELDS);
          // Check if form has payment-related fields → use enhanced
          const hasPayment = fRes.fields.some(f => f.fieldType === 'Upload Screenshot');
          setUseEnhanced(hasPayment);
        } catch { setFormFields(DEFAULT_FIELDS); setFormVisibility('Public'); }
      } else {
        setFormFields(DEFAULT_FIELDS);
        setFormVisibility('Public');
        setUseEnhanced(true); // Default to enhanced registration
      }
    }).finally(() => setLoading(false));
  }, [id, user]);

  useEffect(() => { fetchEventData(); }, [fetchEventData]);

  // Auto-fill Full Name and Phone from member profile for logged-in users
  useEffect(() => {
    if (!user) return;
    getMyProfile({}).then(p => {
      setValues(prev => ({
        ...prev,
        ...(p.fullName && !prev['fullName'] ? { fullName: p.fullName } : {}),
        ...(p.phone && !prev['phone'] ? { phone: p.phone } : {}),
        ...(p.email && !prev['email'] ? { email: p.email } : {}),
      }));
    }).catch(() => {});
  }, [user]);

  // Fetch my registration status
  useEffect(() => {
    if (!user || !id) return;
    getMyEventRegistrations({}).then(r => {
      const mine = r.registrations.find(reg => reg.eventId === id);
      if (mine) { setMyReg(mine); setRegistered(true); }
    }).catch(() => {});
  }, [user, id]);

  useEffect(() => {
    let last = Date.now();
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 5 * 60_000) return;
      last = Date.now();
      fetchEventData();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchEventData]);

  const setValue = (key: string, val: string) => setValues(v => ({ ...v, [key]: val }));
  const toggleMulti = (key: string, opt: string) =>
    setMultiValues(v => { const cur = v[key] ?? []; return { ...v, [key]: cur.includes(opt) ? cur.filter(x => x !== opt) : [...cur, opt] }; });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    for (const f of formFields) {
      if (f.required && !values[f.fieldKey ?? '']?.trim() && (multiValues[f.fieldKey ?? ''] ?? []).length === 0) {
        toast.error(`"${f.fieldLabel}" is required.`); return;
      }
    }
    const fieldValues: Record<string, string> = {};
    for (const f of formFields) {
      const key = f.fieldKey ?? '';
      fieldValues[key] = f.fieldType === 'Multi Select' ? (multiValues[key] ?? []).join(', ') : (values[key] ?? '');
    }
    setSubmitting(true);
    try {
      const res = await registerForEvent({ eventId: id, fieldValues });
      if (res.success) { setRegistered(true); toast.success(res.message); }
      else toast.error(res.message);
    } catch { toast.error('Registration failed.'); }
    finally { setSubmitting(false); }
  };

  if (loading) return <div className="container mx-auto px-4 py-10 max-w-3xl space-y-4"><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-40 rounded-xl" /></div>;
  if (!event) return (
    <div className="container mx-auto px-4 py-20 text-center">
      <p className="text-muted-foreground">Event not found.</p>
      <Button asChild variant="link" className="mt-2"><Link to="/events">Back to Events</Link></Button>
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-10 max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link to="/events" className="flex items-center gap-1"><ArrowLeft size={15} />Back to Events</Link>
      </Button>

      {event.coverImageUrl && <img src={event.coverImageUrl} alt={event.eventTitle} className="w-full h-64 object-cover rounded-xl mb-6" />}
      <h1 className="text-3xl font-bold mb-3">{event.eventTitle}</h1>
      <div className="flex flex-wrap gap-4 text-sm font-bold mb-6">
        {event.location && <span className="flex items-center gap-1"><MapPin size={15} />{event.location}</span>}
        {event.eventDate && <span className="flex items-center gap-1"><CalendarDays size={15} />{format(new Date(event.eventDate), 'MMMM d, yyyy · h:mm a')}</span>}
{/* Max attendees hidden from public view */}
      </div>
      {event.description && <p className="text-md font-bold mb-8 leading-relaxed whitespace-pre-line">{event.description}</p>}

      {/* My Registration Status */}
      {myReg && (
        <div className="mb-6">
          <MyRegistrationCard reg={myReg} onShowQr={() => setShowQr(true)} />
        </div>
      )}

      {/* Phone Lookup for QR */}
      {!myReg && event.eventMode !== 'Online' && <PhoneLookupQr eventId={id!} event={event} />}

      {/* Sold Out Banner */}
      {(event as any).displayStatus === 'Sold Out' && !registered && (
        <Card className="mb-6">
          <CardContent className="p-6 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto">
              <XCircle size={32} className="text-red-500" />
            </div>
            <h3 className="text-lg font-bold text-red-700">Sold Out</h3>
            <p className="text-sm text-muted-foreground">
              This event has reached its capacity. Registration is no longer available.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Registration Form */}
      {!registered && (event as any).displayStatus !== 'Sold Out' && (
        <Card>
          <CardHeader><CardTitle className="text-lg">Register for this Event</CardTitle></CardHeader>
          <CardContent>
            {formVisibility === 'Draft' ? (
              <div className="flex flex-col items-center py-6 gap-3 text-center text-muted-foreground">
                <span className="text-4xl">📝</span>
                <p className="font-medium">Registration is not available yet.</p>
              </div>
            ) : formVisibility === 'Members Only' && !authLoading && !user ? (
              <div className="flex flex-col items-center py-6 gap-3 text-center">
                <span className="text-4xl">🔐</span>
                <p className="font-semibold">Members Only</p>
                <Button onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}>Sign In to Register</Button>
              </div>
            ) : useEnhanced ? (
              <EnhancedRegistrationForm eventId={id!} event={event} onSuccess={(reg) => { setRegistered(true); setMyReg(reg); }} />
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {formFields.map(field => (
                  <DynamicField key={field.id} field={field} value={values[field.fieldKey ?? ''] ?? ''} multiValue={multiValues[field.fieldKey ?? ''] ?? []}
                    onChange={val => setValue(field.fieldKey ?? '', val)} onToggle={opt => toggleMulti(field.fieldKey ?? '', opt)} />
                ))}
                <Button type="submit" className="w-full" disabled={submitting}>{submitting ? 'Registering...' : submitLabel}</Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {/* QR Code Dialog */}
      {showQr && myReg && (
        <Dialog open onOpenChange={o => !o && setShowQr(false)}>
          <DialogContent className="max-w-xs">
            <DialogHeader><DialogTitle className="text-center text-base">Event Pass QR Code</DialogTitle></DialogHeader>
            <EventQrCard reg={myReg} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// ── My Registration Card ──────────────────────────────────────────
function MyRegistrationCard({ reg, onShowQr }: { reg: MyReg; onShowQr: () => void }) {
  const statusConfig: Record<string, { bg: string; icon: React.ReactNode; text: string }> = {
    Approved: { bg: 'bg-green-50 border-green-200', icon: <CheckCircle2 size={16} className="text-green-600" />, text: 'Your registration has been approved!' },
    Pending: { bg: 'bg-amber-50 border-amber-200', icon: <Clock size={16} className="text-amber-600" />, text: 'Your registration is pending approval.' },
    Rejected: { bg: 'bg-red-50 border-red-200', icon: <XCircle size={16} className="text-red-500" />, text: 'Your registration was rejected.' },
    'Checked In': { bg: 'bg-emerald-50 border-emerald-200', icon: <CheckCircle2 size={16} className="text-emerald-600" />, text: 'You have been checked in! Enjoy the event! 🎉' },
  };
  const cfg = statusConfig[reg.status] ?? statusConfig['Pending'];

  return (
    <div className={`rounded-xl border p-4 ${cfg.bg}`}>
      <div className="flex items-center gap-2 mb-2">{cfg.icon}<span className="font-semibold text-sm">{cfg.text}</span></div>
      {reg.entryPassId && <p className="text-xs text-muted-foreground font-mono">Entry Pass: {reg.entryPassId}</p>}
      {(reg.status === 'Approved' || reg.status === 'Checked In') && (
        <Button variant="outline" size="sm" className="mt-3 gap-1.5 text-xs" onClick={onShowQr}>
          <QrCode size={13} /> View Event Pass QR
        </Button>
      )}
    </div>
  );
}

// ── Event QR Card ─────────────────────────────────────────────────
function EventQrCard({ reg }: { reg: { fullName: string; phone?: string; eventTitle: string; numberOfPeople: number; companionNames?: string; entryPassId: string } }) {
  const companionLine = reg.companionNames ? `\nCompanions: ${reg.companionNames.replace(/\n/g, ', ')}` : '';
  const qrData = `Name: ${reg.fullName}\nPhone: ${reg.phone ?? 'N/A'}\nEvent: ${reg.eventTitle}\nPeople: ${reg.numberOfPeople}${companionLine}\nEntry Pass: ${reg.entryPassId}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qrData)}`;

  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <div className="p-3 bg-white rounded-xl border border-border shadow-sm">
        <img src={qrUrl} alt="Event Pass QR" className="w-[180px] h-[180px]" />
      </div>
      <div className="text-center space-y-1">
        <p className="font-bold text-foreground">{reg.fullName}</p>
        <p className="text-sm text-primary font-medium">{reg.eventTitle}</p>
        <p className="text-xs text-muted-foreground">{reg.numberOfPeople} {reg.numberOfPeople > 1 ? 'people' : 'person'}</p>
        {reg.companionNames && (
          <p className="text-xs text-muted-foreground">
            👥 {reg.companionNames.split('\n').filter(n => n.trim()).join(', ')}
          </p>
        )}
        <p className="text-xs text-muted-foreground font-mono">{reg.entryPassId}</p>
      </div>
    </div>
  );
}

// ── Enhanced Registration Form ────────────────────────────────────
function EnhancedRegistrationForm({ eventId, event, onSuccess }: {
  eventId: string; event: Event;
  onSuccess: (reg: MyReg) => void;
}) {
  const { user, loginWithRedirect } = useAuth();
  const [mode, setMode] = useState<'form' | 'success'>('form');
  // Guest fields
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [numberOfPeople, setNumberOfPeople] = useState(1);
  const [companionNames, setCompanionNames] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [uploading, setUploading] = useState(false);
  const [successEntryPassId, setSuccessEntryPassId] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponLoading, setCouponLoading] = useState(false);
  const [autoApplied, setAutoApplied] = useState(false);

  // Auto-fetch assigned coupon for logged-in members
  useEffect(() => {
    if (!user) return;
    getMyAssignedCoupon({}).then(res => {
      if (res.found && res.couponCode) {
        setCouponCode(res.couponCode);
        setCouponApplied(true);
        setCouponDiscount(res.discountAmount);
        setAutoApplied(true);
        toast.success(res.message);
      }
    }).catch(() => {});
  }, [user]);

  const PER_HEAD_PRICE = 849;
  const totalBeforeDiscount = PER_HEAD_PRICE * numberOfPeople;
  const finalPrice = couponApplied ? totalBeforeDiscount - couponDiscount : totalBeforeDiscount;

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    try {
      const res = await validateCoupon({ couponCode: couponCode.trim() });
      if (res.valid) {
        setCouponApplied(true);
        setCouponDiscount(res.discountAmount);
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } catch (e: any) { toast.error(e.message || 'Failed to validate coupon'); }
    finally { setCouponLoading(false); }
  };

  const handleRemoveCoupon = () => {
    setCouponApplied(false);
    setCouponDiscount(0);
    setCouponCode('');
  };

  if (mode === 'success') {
    return (
      <div className="rounded-xl border-2 border-green-200 bg-green-50 p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto">
          <CheckCircle2 size={28} className="text-green-600" />
        </div>
        <h3 className="text-lg font-bold text-green-800">Registration Submitted Successfully!</h3>
        <p className="text-sm text-green-700 leading-relaxed max-w-md mx-auto">
          Your registration is now <span className="font-semibold">pending approval</span> by the Event Registration Approver (ERA).
          Once approved, please collect your <span className="font-semibold">QR Code entry pass</span> from the <span className="font-semibold">Admin team</span> at the event venue.
        </p>
        <div className="bg-white/70 rounded-lg border border-green-200 p-3 inline-block">
          <p className="text-xs text-muted-foreground mb-0.5">Entry Pass ID</p>
          <p className="font-mono font-bold text-foreground">{successEntryPassId}</p>
        </div>
        <p className="text-xs text-green-600/80">
          You can check your registration status anytime using your phone number on this page.
        </p>
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast.error('Please upload an image file'); return; }
    if (f.size > 10 * 1024 * 1024) { toast.error('Max 10MB'); return; }
    setFile(f); setPreview(URL.createObjectURL(f));
  };

  const handleSubmit = async () => {
    // Validate guest fields if not logged in
    if (!user) {
      if (!guestName.trim()) { toast.error('Please enter your full name'); return; }
      if (!guestPhone.trim() || guestPhone.trim().length < 6) { toast.error('Please enter a valid phone number'); return; }
    }
    if (numberOfPeople > 1) {
      const names = companionNames.split('\n').filter(n => n.trim());
      if (names.length < numberOfPeople - 1) {
        toast.error(`Please enter names of all ${numberOfPeople - 1} accompanying ${numberOfPeople - 1 === 1 ? 'person' : 'people'}`);
        return;
      }
    }
    if (!file) { toast.error('Please upload payment screenshot'); return; }
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      if (user) {
        // Member registration (logged in)
        const res = await registerForEventEnhanced({ eventId, paymentScreenshotUrl: fileUrl, numberOfPeople, companionNames: companionNames.trim() || undefined, couponCode: couponApplied ? couponCode.trim() : undefined });
        setSuccessEntryPassId(res.entryPassId);
        setMode('success');
        onSuccess({
          id: '', eventId, eventTitle: event.eventTitle ?? '', eventDate: event.eventDate ?? '',
          eventLocation: event.location ?? '', status: 'Pending', entryPassId: res.entryPassId,
          fullName: user.firstName ?? '', phone: '', foodPreference: '', numberOfPeople,
          companionNames: companionNames.trim(), registeredAt: new Date().toISOString(),
        });
      } else {
        // Guest registration (not logged in)
        const res = await registerGuestForEvent({
          eventId, fullName: guestName.trim(), phone: guestPhone.trim(),
          paymentScreenshotUrl: fileUrl, numberOfPeople,
          companionNames: companionNames.trim() || undefined,
          couponCode: couponApplied ? couponCode.trim() : undefined,
        });
        setSuccessEntryPassId(res.entryPassId);
        setMode('success');
      }
    } catch (e: any) { toast.error(e.message || 'Registration failed'); }
    finally { setUploading(false); }
  };

  const paymentQrUrl = 'https://images.fillout.com/orgid-525266/flowpublicid-7leyc5rnts/widgetid-default/8ekNjWBRjaWSQBdVQmtuR3/pasted-image-1783619019671-qfxdeshv.jpeg';

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground space-y-1">
        {user ? (
          <p>📋 Your name, phone, and details will be auto-filled from your profile.</p>
        ) : (
          <p>📋 Enter your name and phone number below to register.</p>
        )}
        <p>💳 Scan the QR below to make payment of <span className="font-bold text-foreground">₹{finalPrice}/-</span>{numberOfPeople > 1 && <span className="text-muted-foreground"> (₹{PER_HEAD_PRICE} × {numberOfPeople})</span>}{couponApplied && <span className="text-green-600 font-medium"> (₹{couponDiscount} discount applied!)</span>}, then upload the screenshot.</p>
        <p>🎟️ Tournament finalists can apply a discount coupon below.</p>
        <p>⏳ Your registration will be reviewed and approved by the ERA.</p>
        <p className="font-bold text-foreground bg-primary/10 border border-primary/30 rounded-md px-2 py-1 mt-1">🥗 This event will have a <span className="text-primary">Pure Veg</span> menu only.</p>
        <p className="text-xs text-muted-foreground mt-1">📲 <strong>Members:</strong> Show the QR code generated after registration approval to check-in for the event.</p>
        <p className="text-xs text-muted-foreground">📞 <strong>Non-members:</strong> Use the same phone number used during registration to collect your QR code from the Admin team after approval.</p>
      </div>

      {/* Sign-in prompt for non-logged-in users */}
      {!user && (
        <div className="rounded-lg border border-border bg-muted/30 p-3 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">BBB member? <span className="font-semibold text-foreground">Sign in</span> for faster registration.</p>
          <Button variant="outline" size="sm" className="text-xs" onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}>Sign In</Button>
        </div>
      )}

      {/* Guest name & phone fields */}
      {!user && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-foreground mb-1.5 block">Full Name *</label>
            <Input placeholder="Your full name" value={guestName} onChange={e => setGuestName(e.target.value)} className="text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-foreground mb-1.5 block">Phone Number *</label>
            <Input placeholder="+91 98765 43210" value={guestPhone} onChange={e => setGuestPhone(e.target.value)} type="tel" className="text-sm" />
          </div>
        </div>
      )}

      {/* Coupon Code */}
      <div>
        <label className="text-xs font-semibold text-foreground mb-1.5 block">Discount Coupon (Optional)</label>
        {!couponApplied ? (
          <div className="flex gap-2">
            <Input placeholder="Enter coupon code" value={couponCode} onChange={e => setCouponCode(e.target.value.toUpperCase())} className="text-sm font-mono uppercase" />
            <Button variant="outline" onClick={handleApplyCoupon} disabled={couponLoading || !couponCode.trim()}>
              {couponLoading ? 'Checking...' : 'Apply'}
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-3 py-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-green-600" />
              <span className="text-sm font-mono font-semibold text-green-800">{couponCode}</span>
              <span className="text-xs text-green-600">{couponDiscount >= 10000 ? '(FREE Entry 🎉)' : `(-₹${couponDiscount})`}</span>
              {autoApplied && <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full font-medium">Auto-applied</span>}
            </div>
            {!autoApplied && <button onClick={handleRemoveCoupon} className="text-xs text-red-500 hover:text-red-700 font-medium">Remove</button>}
          </div>
        )}
      </div>

      {/* Payment QR */}
      <div className="text-center">
        <label className="text-xs font-semibold text-foreground mb-2 block">Scan to Pay</label>
        <div className="inline-block p-3 bg-white rounded-xl border border-border shadow-sm">
          <img src={paymentQrUrl} alt="Payment QR Code" className="w-[200px] mx-auto rounded-lg" />
        </div>
        <p className="text-sm font-bold text-primary mt-2">Amount: ₹{finalPrice}/-{numberOfPeople > 1 && <span className="text-xs font-normal text-muted-foreground ml-1">(₹{PER_HEAD_PRICE} × {numberOfPeople})</span>}{couponApplied && <span className="text-xs font-normal text-muted-foreground ml-1 line-through">₹{totalBeforeDiscount}/-</span>}</p>
        <p className="text-xs text-muted-foreground mt-1">Scan this QR code to make your payment</p>
      </div>

      {/* Number of People */}
      <div>
        <label className="text-xs font-semibold text-foreground mb-1.5 block">Number of People (including you) *</label>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setNumberOfPeople(p => Math.max(1, p - 1))} disabled={numberOfPeople <= 1}>−</Button>
          <span className="text-lg font-bold w-8 text-center">{numberOfPeople}</span>
          <Button variant="outline" size="sm" onClick={() => setNumberOfPeople(p => Math.min(20, p + 1))} disabled={numberOfPeople >= 20}>+</Button>
        </div>
      </div>

      {/* Companion Names */}
      {numberOfPeople > 1 && (
        <div>
          <label className="text-xs font-semibold text-foreground mb-1.5 block">Names of Accompanying People *</label>
          <Textarea
            placeholder={`Enter names of ${numberOfPeople - 1} accompanying ${numberOfPeople - 1 === 1 ? 'person' : 'people'} (one per line)`}
            value={companionNames} onChange={e => setCompanionNames(e.target.value)}
            rows={Math.min(numberOfPeople - 1, 5)} className="text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            {companionNames.split('\n').filter(n => n.trim()).length} of {numberOfPeople - 1} names entered
          </p>
        </div>
      )}

      {/* Payment Screenshot */}
      <div>
        <label className="text-xs font-semibold text-foreground mb-2 block">Payment Screenshot *</label>
        <input type="file" accept="image/*" ref={inputRef} onChange={handleFileChange} className="hidden" />
        {!preview ? (
          <button onClick={() => inputRef.current?.click()}
            className="w-full border-2 border-dashed border-border rounded-xl p-6 hover:border-primary/40 transition-colors flex flex-col items-center gap-2 text-muted-foreground">
            <Upload size={24} className="text-muted-foreground/50" />
            <p className="text-sm font-medium">Upload payment screenshot</p>
            <p className="text-xs">JPG, PNG up to 10MB</p>
          </button>
        ) : (
          <div className="relative rounded-xl border border-border overflow-hidden">
            <img src={preview} alt="Payment screenshot" className="w-full max-h-48 object-contain bg-muted/30" />
            <button onClick={() => { setFile(null); setPreview(''); if (inputRef.current) inputRef.current.value = ''; }}
              className="absolute top-2 right-2 bg-background/80 backdrop-blur rounded-full p-1.5 text-xs font-medium border border-border hover:bg-destructive hover:text-destructive-foreground transition-colors">
              ✕ Remove
            </button>
          </div>
        )}
      </div>

      <Button className="w-full" onClick={handleSubmit} disabled={uploading || !file}>
        {uploading ? 'Submitting…' : 'Submit Registration'}
      </Button>
    </div>
  );
}

// ── Phone Check for Registration Status ───────────────────────────
function PhoneLookupQr({ eventId }: { eventId: string; event: Event }) {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ status: string; fullName: string; entryPassId: string } | null>(null);
  const [notFound, setNotFound] = useState(false);

  const handleCheck = async () => {
    if (!phone.trim()) return;
    setLoading(true);
    setNotFound(false);
    setResult(null);
    try {
      const res = await lookupRegistrationByPhone({ phone: phone.trim(), eventId });
      if (res.found && res.registration) {
        setResult({ status: res.registration.status, fullName: res.registration.fullName, entryPassId: res.registration.entryPassId });
      } else {
        setNotFound(true);
      }
    } catch { setNotFound(true); }
    finally { setLoading(false); }
  };

  return (
    <Card className="mb-6">
      <CardHeader><CardTitle className="text-base flex items-center gap-2"><Ticket size={18} /> Check Your Registration</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">Enter your phone number to check if you're registered for this event.</p>
        <div className="flex gap-2">
          <Input placeholder="+91 98765 43210" value={phone} onChange={e => setPhone(e.target.value)} type="tel" className="text-sm" />
          <Button onClick={handleCheck} disabled={loading || !phone.trim()} variant="outline">
            {loading ? 'Checking…' : 'Check'}
          </Button>
        </div>
        {notFound && <p className="text-xs text-destructive">No registration found for this phone number. Please register below.</p>}
        {result && (
          <div className="mt-3">
            {result.status === 'Approved' || result.status === 'Checked In' ? (
              <div className="rounded-xl border-2 border-green-200 bg-green-50 p-4 text-center space-y-2">
                <CheckCircle2 size={28} className="text-green-600 mx-auto" />
                <p className="text-sm font-bold text-green-800">You're registered, {result.fullName}! ✅</p>
                <p className="text-sm text-green-700">Please collect your <span className="font-bold">QR Code entry pass</span> from the <span className="font-bold">Admin team</span> at the event venue.</p>
                <p className="text-xs text-muted-foreground font-mono mt-1">Entry Pass: {result.entryPassId}</p>
              </div>
            ) : result.status === 'Pending' ? (
              <div className="rounded-xl border-2 border-amber-200 bg-amber-50 p-4 text-center space-y-2">
                <Clock size={28} className="text-amber-600 mx-auto" />
                <p className="text-sm font-bold text-amber-800">Registration Pending</p>
                <p className="text-sm text-amber-700">Your registration is awaiting approval. Once approved, please collect your <span className="font-bold">QR Code entry pass</span> from the <span className="font-bold">Admin team</span>.</p>
                <p className="text-xs text-muted-foreground font-mono mt-1">Entry Pass: {result.entryPassId}</p>
              </div>
            ) : (
              <div className="rounded-xl border-2 border-red-200 bg-red-50 p-4 text-center space-y-2">
                <XCircle size={28} className="text-red-500 mx-auto" />
                <p className="text-sm font-bold text-red-800">Registration {result.status}</p>
                <p className="text-xs text-muted-foreground font-mono mt-1">Entry Pass: {result.entryPassId}</p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Legacy Dynamic Field Component ────────────────────────────────
function UploadScreenshotField({ id, label, placeholder, value, onChange }: {
  id: string; label: React.ReactNode; placeholder: string; value: string; onChange: (v: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(value || null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please upload an image file.'); return; }
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      setPreview(fileUrl); onChange(fileUrl); toast.success('Screenshot uploaded!');
    } catch { toast.error('Upload failed.'); }
    finally { setUploading(false); }
  };

  return (
    <div className="space-y-2">{label}
      <label htmlFor={id} className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl p-6 cursor-pointer transition-colors ${uploading ? 'opacity-60 pointer-events-none' : 'hover:bg-muted/40 border-border'}`}>
        {preview ? (
          <div className="w-full flex flex-col items-center gap-2">
            <img src={preview} alt="Uploaded" className="max-h-48 rounded-lg object-contain border border-border" />
            <span className="text-xs text-muted-foreground">Click to replace</span>
          </div>
        ) : (
          <>
            {uploading ? <Upload size={28} className="text-primary animate-bounce" /> : <ImageIcon size={28} className="text-muted-foreground" />}
            <span className="text-sm font-medium text-muted-foreground">{uploading ? 'Uploading...' : (placeholder || 'Click to upload')}</span>
          </>
        )}
        <input id={id} type="file" accept="image/*" className="sr-only" onChange={handleFile} />
      </label>
    </div>
  );
}

function DynamicField({ field, value, multiValue, onChange, onToggle }: {
  field: FormField; value: string; multiValue: string[]; onChange: (v: string) => void; onToggle: (opt: string) => void;
}) {
  const id = field.fieldKey ?? field.id;
  const lbl = <Label htmlFor={id}>{field.fieldLabel}{field.required && <span className="text-destructive ml-1">*</span>}</Label>;
  const ph = field.placeholder ?? '';
  const opts = field.options ? field.options.split(',').map(o => o.trim()).filter(Boolean) : [];

  switch (field.fieldType) {
    case 'Email': return <div className="space-y-1.5">{lbl}<Input id={id} type="email" placeholder={ph} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Phone': return <div className="space-y-1.5">{lbl}<Input id={id} type="tel" placeholder={ph} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Date': return <div className="space-y-1.5">{lbl}<Input id={id} type="date" value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Long Text': return <div className="space-y-1.5">{lbl}<Textarea id={id} rows={3} placeholder={ph} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Number': return <div className="space-y-1.5">{lbl}<Input id={id} type="number" placeholder={ph || '0'} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Upload Screenshot': return <UploadScreenshotField id={id} label={lbl} placeholder={ph} value={value} onChange={onChange} />;
    case 'Dropdown Select':
      return (
        <div className="space-y-1.5">{lbl}
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger><SelectValue placeholder={ph || 'Select'} /></SelectTrigger>
            <SelectContent>{opts.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      );
    case 'Multi Select':
      return (
        <div className="space-y-2">{lbl}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {opts.map(opt => (
              <label key={opt} className={`flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer text-sm transition-colors ${multiValue.includes(opt) ? 'bg-primary/10 border-primary' : 'border-border hover:bg-muted/50'}`}>
                <Checkbox checked={multiValue.includes(opt)} onCheckedChange={() => onToggle(opt)} />{opt}
              </label>
            ))}
          </div>
        </div>
      );
    default: return <div className="space-y-1.5">{lbl}<Input id={id} type="text" placeholder={ph} value={value} onChange={e => onChange(e.target.value)} /></div>;
  }
}
