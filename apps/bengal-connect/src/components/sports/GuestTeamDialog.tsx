import { useRef, useState } from 'react';
import { registerGuestTeam } from 'zitejs/api';
import type { GetTournamentsOutputType } from 'zitejs/api';
import { uploadFile } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { toast } from 'sonner';
import { Upload, CheckCircle2 } from 'lucide-react';
import CustomFieldInputs, { useTournamentFields, missingRequired, fieldsFor } from './CustomFieldInputs';
import TeamPlayersEditor, { emptyPlayer, validatePlayers, type TeamPlayer } from './TeamPlayersEditor';

type Tournament = GetTournamentsOutputType['tournaments'][0];
export const PAYMENT_QR_URL = 'https://images.fillout.com/orgid-525266/flowpublicid-7leyc5rnts/widgetid-default/8ekNjWBRjaWSQBdVQmtuR3/pasted-image-1783619019671-qfxdeshv.jpeg';

export default function GuestTeamDialog({ tournament: t, onClose }: { tournament: Tournament; onClose: () => void }) {
  const [teamName, setTeamName] = useState('');
  const [captainName, setCaptainName] = useState('');
  const [contact, setContact] = useState('');
  const [players, setPlayers] = useState<TeamPlayer[]>([emptyPlayer()]);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [passId, setPassId] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const customFields = fieldsFor(useTournamentFields(), t.sportName, 'Team');
  const [customValues, setCustomValues] = useState<Record<string, string>>({});

  const submit = async () => {
    if (!teamName.trim()) return toast.error('Enter your team name');
    if (!captainName.trim()) return toast.error('Enter the captain name');
    if (!/^(\+91|0)?[6-9][0-9]{9}$/.test(contact.replace(/[\s\-().]/g, ''))) return toast.error('Enter a valid contact number');
    const err = validatePlayers(players);
    if (err) return toast.error(err);
    const missing = missingRequired(customFields, customValues);
    if (missing) return toast.error(`Please answer: ${missing.fieldLabel}`);
    if (!file) return toast.error('Upload the payment screenshot');
    setSubmitting(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      const r = await registerGuestTeam({
        tournamentId: t.id, teamName: teamName.trim(), captainName: captainName.trim(),
        contactNumber: contact.trim(), players, paymentScreenshotUrl: fileUrl, customResponses: customValues,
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
          <DialogTitle className="flex items-center gap-2"><span className="text-2xl">{t.sportEmoji}</span> Team Registration — {t.tournamentName}</DialogTitle>
        </DialogHeader>
        {passId ? (
          <div className="text-center py-6 space-y-3">
            <CheckCircle2 className="mx-auto text-green-600" size={40} />
            <p className="font-semibold">Team registered!</p>
            <p className="text-sm text-muted-foreground">Your entry is pending the organiser's payment review. Save your entry pass ID:</p>
            <p className="font-mono text-lg font-bold text-primary">{passId}</p>
            <Button onClick={onClose}>Done</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
              Not a BBB member? You can register as a <strong>team</strong>. The organiser will review your payment and confirm.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="text-xs font-semibold mb-1 block">Team Name *</label><Input value={teamName} onChange={e => setTeamName(e.target.value)} /></div>
              <div><label className="text-xs font-semibold mb-1 block">Captain Name *</label><Input value={captainName} onChange={e => setCaptainName(e.target.value)} /></div>
              <div className="sm:col-span-2"><label className="text-xs font-semibold mb-1 block">Contact Number *</label><Input inputMode="tel" placeholder="10-digit mobile" value={contact} onChange={e => setContact(e.target.value)} /></div>
            </div>
            <TeamPlayersEditor players={players} onChange={setPlayers} />
            <CustomFieldInputs fields={customFields} values={customValues} onChange={setCustomValues} />
            <div className="text-center rounded-xl border border-border p-3">
              <p className="text-xs text-muted-foreground">Team Fee</p>
              <p className="text-2xl font-bold text-primary">₹{t.teamFee}/-</p>
              <div className="inline-block p-2 bg-white rounded-lg border border-border mt-2">
                <img src={PAYMENT_QR_URL} alt="Payment QR Code" className="w-[180px] rounded" />
              </div>
              <p className="text-xs text-muted-foreground mt-1">Scan to pay, then upload the screenshot</p>
            </div>
            <div>
              <label className="text-xs font-semibold mb-1 block">Payment Screenshot *</label>
              <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={e => setFile(e.target.files?.[0] ?? null)} />
              <Button type="button" variant="outline" className="w-full gap-2" onClick={() => inputRef.current?.click()}>
                <Upload size={14} /> {file ? file.name : 'Upload screenshot'}
              </Button>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={submit} disabled={submitting}>{submitting ? 'Submitting…' : 'Register Team'}</Button>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
