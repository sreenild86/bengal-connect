import { useUpload } from 'zitejs/upload';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Button } from '@project/components/ui/button';
import { Upload, X } from 'lucide-react';
import { toast } from 'sonner';

export type PaymentSettings = { maxSubmissions?: number; feeAmount?: number; paymentQrUrl?: string; paymentUpiId?: string };

/** Fee, QR/UPI and registration-limit settings for a form. */
export default function FormPaymentSettings({ value, onChange }: { value: PaymentSettings; onChange: (v: PaymentSettings) => void }) {
  const { upload, isUploading } = useUpload();
  const num = (s: string) => (s === '' ? undefined : Number(s));

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try { const { url } = await upload(f); onChange({ ...value, paymentQrUrl: url }); }
    catch { toast.error('QR upload failed'); }
  };

  return (
    <div className="rounded-xl border border-border p-3 space-y-3">
      <p className="text-sm font-semibold">Fees & Limit</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Fee Amount (₹)</Label>
          <Input type="number" min={0} placeholder="e.g. 2000" value={value.feeAmount ?? ''} onChange={e => onChange({ ...value, feeAmount: num(e.target.value) })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Max Registrations</Label>
          <Input type="number" min={0} placeholder="No limit" value={value.maxSubmissions ?? ''} onChange={e => onChange({ ...value, maxSubmissions: num(e.target.value) })} />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">UPI ID / Number</Label>
        <Input placeholder="e.g. 98xxxxxx10@upi" value={value.paymentUpiId ?? ''} onChange={e => onChange({ ...value, paymentUpiId: e.target.value })} />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Payment QR Code</Label>
        {value.paymentQrUrl ? (
          <div className="flex items-center gap-3">
            <img src={value.paymentQrUrl} alt="Payment QR" className="h-20 w-20 rounded-md border object-contain bg-white" />
            <label className="inline-flex items-center gap-1 rounded-md border border-border px-3 h-9 text-sm cursor-pointer hover:bg-muted">
              <Upload size={13} />{isUploading ? 'Uploading…' : 'Replace'}
              <input type="file" accept="image/*" className="hidden" onChange={onFile} disabled={isUploading} />
            </label>
            <Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...value, paymentQrUrl: '' })}><X size={13} className="mr-1" />Remove</Button>
          </div>
        ) : (
          <label className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border p-3 text-xs text-muted-foreground cursor-pointer hover:border-primary/40">
            <Upload size={14} />{isUploading ? 'Uploading…' : 'Upload QR image'}
            <input type="file" accept="image/*" className="hidden" onChange={onFile} disabled={isUploading} />
          </label>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Leave fee and QR empty for free forms. When a limit is set, the form closes once it's reached.</p>
    </div>
  );
}
