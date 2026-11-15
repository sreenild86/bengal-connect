import { useEffect, useState } from 'react';
import { adminSaveForm } from 'zitejs/api';
import type { AdminGetFormsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import FormPaymentSettings, { type PaymentSettings } from './FormPaymentSettings';

type AppForm = AdminGetFormsOutputType['forms'][0];

/** Inline fees/QR/UPI editor shown directly on the selected form. */
export default function FormPaymentPanel({ form, onSaved }: { form: AppForm; onSaved: () => void }) {
  const init = (): PaymentSettings => ({ feeAmount: form.feeAmount, maxSubmissions: form.maxSubmissions, paymentQrUrl: form.paymentQrUrl, paymentUpiId: form.paymentUpiId });
  const [v, setV] = useState<PaymentSettings>(init);
  const [saving, setSaving] = useState(false);
  useEffect(() => setV(init()), [form.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setSaving(true);
    try {
      const f = form as any;
      await adminSaveForm({
        id: form.id, formName: form.formName ?? '', description: form.description, formType: (form.formType ?? 'Custom') as any,
        active: form.active ?? true, submitLabel: f.submitLabel ?? '', visibility: f.visibility ?? 'Public', linkedEventId: f.linkedEventId ?? undefined,
        maxSubmissions: v.maxSubmissions ?? null, feeAmount: v.feeAmount ?? null, paymentQrUrl: v.paymentQrUrl ?? '', paymentUpiId: v.paymentUpiId ?? '',
      });
      toast.success('Payment settings saved');
      onSaved();
    } catch (e: any) { toast.error(e?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  return (
    <div className="mb-4 space-y-2">
      <FormPaymentSettings value={v} onChange={setV} />
      {form.formType === 'Tournament Registration' && (
        <p className="text-xs text-muted-foreground">For sports, the QR and UPI here are shown on every tournament registration. Prices are set per tournament in Sports Organiser.</p>
      )}
      <Button size="sm" onClick={save} disabled={saving}>{saving && <Loader2 size={13} className="mr-1 animate-spin" />}Save payment settings</Button>
    </div>
  );
}
