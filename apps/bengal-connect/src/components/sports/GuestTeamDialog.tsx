import { useRef, useState } from 'react';
import { registerGuestTeam } from 'zitejs/api';
import type { GetTournamentsOutputType } from 'zitejs/api';
import { uploadFile } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { toast } from 'sonner';
import { Upload, CheckCircle2 } from 'lucide-react';
import CustomFieldInputs, { useTournamentFields, useTournamentPayment, missingRequired, fieldsFor } from './CustomFieldInputs';
import TeamPlayersEditor, { emptyPlayer, validatePlayers, type TeamPlayer } from './TeamPlayersEditor';

type Tournament = GetTournamentsOutputType['tournaments'][0];
export const PAYMENT_QR_URL = 'https://images.fillout.com/orgid-525266/flowpublicid-7leyc5rnts/widgetid-default/8ekNjWBRjaWSQBdVQmtuR3/pasted-image-1783619019671-qfxdeshv.jpeg';

/** Fees non-members pay: the public fee if set, otherwise the member fee. */
function publicFees(t: Tournament) {
  const memberIndividual = t.individualFee > 0 ? t.individualFee : (t.sportName.toLowerCase().includes('badminton') ? 400 : 500);
  return {
    individual: t.publicIndividualFee > 0 ? t.publicIndividualFee : memberIndividual,
    team: t.publicTeamFee > 0 ? t.publicTeamFee : t.teamFee,
  };
}

export default function GuestTeamDialog({ tournament: t, onClose }: { tournament: Tournament; onClose: () => void }) {
  const fees = publicFees(t);
  const canIndividual = t.openToPublic && !(t.maxParticipants > 0 && t.individualCount >= t.maxParticipants);
  const canTeam = t.openToPublicTeams && fees.team > 0 && !(t.maxTeams > 0 && t.teamRegCount >= t.maxTeams);
  const [regType, setRegType] = useState<'Individual' | 'Team'>(canIndividual || !canTeam ? 'Individual' : 'Team');
  const isTeam = regType === 'Team';
  const [teamName, setTeamName] = useState('');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [position, setPosition] = useState('');
  const [level, setLevel] = useState('');
  const [players, setPlayers] = useState<TeamPlayer[]>([emptyPlayer()]);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [passId, setPassId] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const payment = useTournamentPayment(t.sportName);
  const customFields = fieldsFor(useTournamentFields(), t.sportName, regType);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const fee = isTeam ? fees.team : fees.individual;

  const submit = async () => {
    if (isTeam && !teamName.trim()) return toast.error('Enter your team name');
    if (!name.trim()) return toast.error(isTeam ? 'Enter the captain name' : 'Enter your name');
    if (!/^(\+91|0)?[6-9][0-9]{9}$/.test(contact.replace(/[\s\-().]/g, ''))) return toast.error('Enter a valid contact number');
    if (isTeam) { const err = validatePlayers(players); if (err) return toast.error(err); }
    else {
      if (!position.trim()) return toast.error('Enter your playing position');
      if (!level) return toast.error('Select your level');
    }
    const missing = missingRequired(customFields, customValues);
    if (missing) return toast.error(`Please answer: ${missing.fieldLabel}`);
    if (!file) return toast.error('Upload the payment screenshot');
    setSubmitting(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      const r = await registerGuestTeam({
        tournamentId: t.id, registrationType: regType, captainName: name.trim(), contactNumber: contact.trim(),
        paymentScreenshotUrl: fileUrl, customResponses: customValues,
        ...(isTeam ? { teamName: teamName.trim(), players } : { playingPosition: position.trim(), level }),
      });
      setPassId(r.entryPassId);
    } catch (e: any) {
      toast.error(e?.message || 'Registration failed. Please try again.');
    } finally { setSubmitting(false); }
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><span className="text-2xl">{t.sportEmoji}</span> Register — {t.tournamentName}</DialogTitle>
        </DialogHeader>
        {passId ? (
          <div className="text-center py-6 space-y-3">
            <CheckCircle2 className="mx-auto text-green-600" size={40} />
            <p className="font-semibold">Registration received!</p>
            <p className="text-sm text-muted-foreground">Your entry is pending the organiser's payment review. Save your entry pass ID:</p>
            <p className="font-mono text-lg font-bold text-primary">{passId}</p>
            <Button onClick={onClose}>Done</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
              Not a BBB member? This tournament accepts public {t.openToPublic && t.openToPublicTeams ? 'players and teams' : t.openToPublic ? 'players' : 'teams'}. The organiser will review your payment and confirm.
            </p>
            {t.openToPublic && t.openToPublicTeams && (
              <div className="grid grid-cols-2 gap-2">
                {(['Individual', 'Team'] as const).map(opt => {
                  const disabled = opt === 'Individual' ? !canIndividual : !canTeam;
                  return (
                    <button key={opt} type="button" disabled={disabled} onClick={() => setRegType(opt)}
                      className={`rounded-xl border p-3 text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${regType === opt ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40'}`}>
                      <p className="text-sm font-semibold">{opt === 'Individual' ? '🙋 Individual' : '👥 Team'}</p>
                      <p className="text-xs text-muted-foreground">₹{opt === 'Individual' ? fees.individual : fees.team}{disabled ? ' · Full' : ''}</p>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {isTeam && <div className="sm:col-span-2"><label className="text-xs font-semibold mb-1 block">Team Name *</label><Input value={teamName} onChange={e => setTeamName(e.target.value)} /></div>}
              <div><label className="text-xs font-semibold mb-1 block">{isTeam ? 'Captain Name *' : 'Your Name *'}</label><Input value={name} onChange={e => setName(e.target.value)} /></div>
              <div><label className="text-xs font-semibold mb-1 block">Contact Number *</label><Input inputMode="tel" placeholder="10-digit mobile" value={contact} onChange={e => setContact(e.target.value)} /></div>
              {!isTeam && <>
                <div><label className="text-xs font-semibold mb-1 block">Playing Position *</label><Input placeholder="e.g. Forward, All-rounder" value={position} onChange={e => setPosition(e.target.value)} /></div>
                <div><label className="text-xs font-semibold mb-1 block">Level *</label>
                  <Select value={level} onValueChange={setLevel}>
                    <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
                    <SelectContent>{['Beginner', 'Amateur', 'Intermediate', 'Advanced'].map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </>}
            </div>
            {isTeam && <TeamPlayersEditor players={players} onChange={setPlayers} />}
            <CustomFieldInputs fields={customFields} values={customValues} onChange={setCustomValues} />
            <div className="text-center rounded-xl border border-border p-3">
              <p className="text-xs text-muted-foreground">{isTeam ? 'Team' : 'Individual'} Fee</p>
              <p className="text-2xl font-bold text-primary">₹{fee}/-</p>
              {(payment.qrUrl || payment.upiId) && (
                <div className="inline-block p-2 bg-white rounded-lg border border-border mt-2">
                  {payment.qrUrl && <img src={payment.qrUrl} alt="Payment QR Code" className="w-[180px] rounded" />}
                  {payment.upiId && <p className="text-xs mt-1">UPI: <span className="font-mono font-medium select-all">{payment.upiId}</span></p>}
                </div>
              )}
              {payment.qrUrl && <p className="text-xs text-muted-foreground mt-1">Scan to pay, then upload the screenshot</p>}
            </div>
            <div>
              <label className="text-xs font-semibold mb-1 block">Payment Screenshot *</label>
              <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={e => setFile(e.target.files?.[0] ?? null)} />
              <Button type="button" variant="outline" className="w-full gap-2" onClick={() => inputRef.current?.click()}>
                <Upload size={14} /> {file ? file.name : 'Upload screenshot'}
              </Button>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={submit} disabled={submitting}>{submitting ? 'Submitting…' : 'Register'}</Button>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
