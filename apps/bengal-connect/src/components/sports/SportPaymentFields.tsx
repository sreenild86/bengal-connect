import { useUpload } from 'zitejs/upload';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Upload, X } from 'lucide-react';
import { toast } from 'sonner';

type V = { paymentQrUrl: string; paymentUpiId: string };

/** Per-sport payment QR + UPI; empty means use the Form Builder default. */
export default function SportPaymentFields({ value, onChange }: { value: V; onChange: (v: V) => void }) {
  const { upload, isUploading } = useUpload();
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try { const { url } = await upload(f); onChange({ ...value, paymentQrUrl: url }); }
    catch { toast.error('QR upload failed'); }
  };
  return (
    <div className="rounded-xl border border-border p-3 space-y-2">
      <p className="text-xs font-semibold">Payment (this sport)</p>
      <Input placeholder="UPI ID e.g. 98xxxxxx10@upi" value={value.paymentUpiId} onChange={e => onChange({ ...value, paymentUpiId: e.target.value })} />
      {value.paymentQrUrl ? (
        <div className="flex items-center gap-2">
          <img src={value.paymentQrUrl} alt="Payment QR" className="h-16 w-16 rounded-md border object-contain bg-white" />
          <label className="inline-flex items-center gap-1 rounded-md border border-border px-3 h-8 text-xs cursor-pointer hover:bg-muted">
            <Upload size={12} />{isUploading ? 'Uploading…' : 'Replace'}
            <input type="file" accept="image/*" className="hidden" onChange={onFile} disabled={isUploading} />
          </label>
          <Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...value, paymentQrUrl: '' })}><X size={12} className="mr-1" />Remove</Button>
        </div>
      ) : (
        <label className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border p-3 text-xs text-muted-foreground cursor-pointer hover:border-primary/40">
          <Upload size={14} />{isUploading ? 'Uploading…' : 'Upload QR image'}
          <input type="file" accept="image/*" className="hidden" onChange={onFile} disabled={isUploading} />
        </label>
      )}
      <p className="text-[11px] text-muted-foreground">Leave empty to use the Tournament Registration form's QR/UPI from Form Builder.</p>
    </div>
  );
}
