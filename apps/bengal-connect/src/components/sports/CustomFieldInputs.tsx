import { useEffect, useState } from 'react';
import { getFormFields, getSports } from 'zitejs/api';
import type { GetFormFieldsOutputType } from 'zitejs/api';

export type TournamentField = GetFormFieldsOutputType['fields'][0];
export const TOURNAMENT_FORM_TYPE = 'Tournament Registration';

const SKIP = ['Upload Screenshot', 'Upload Audio/Video', 'Member Multi Select'];

/** Loads the admin-managed extra fields for tournament registration. */
export function useTournamentFields() {
  const [fields, setFields] = useState<TournamentField[]>([]);
  useEffect(() => {
    getFormFields({ formType: TOURNAMENT_FORM_TYPE })
      .then(r => setFields(r.fields.filter(f => f.fieldKey && !SKIP.includes(f.fieldType ?? ''))))
      .catch(() => setFields([]));
  }, []);
  return fields;
}

/** Payment QR / UPI: the sport's own if set, otherwise the Tournament Registration form's from Form Builder. */
export function useTournamentPayment(sportName?: string) {
  const [p, setP] = useState<{ qrUrl: string; upiId: string }>({ qrUrl: '', upiId: '' });
  useEffect(() => {
    Promise.all([
      getFormFields({ formType: TOURNAMENT_FORM_TYPE }).catch(() => null),
      sportName ? getSports({}).catch(() => null) : Promise.resolve(null),
    ]).then(([f, s]) => {
      const sp = s?.sports.find(x => x.sportName.trim().toLowerCase() === (sportName ?? '').trim().toLowerCase());
      if (sp && (sp.paymentQrUrl || sp.paymentUpiId)) setP({ qrUrl: sp.paymentQrUrl, upiId: sp.paymentUpiId });
      else setP({ qrUrl: f?.paymentQrUrl || '', upiId: f?.paymentUpiId || '' });
    });
  }, [sportName]);
  return p;
}

/** Keeps the questions that apply to this sport and registration type. */
export function fieldsFor(fields: TournamentField[], sportName: string, mode: 'Individual' | 'Team') {
  const sport = sportName.trim().toLowerCase();
  return fields.filter(f => {
    const m = f.showForMode || 'Both';
    if (m !== 'Both' && m !== mode) return false;
    const sports = (f.showForSports ?? '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
    return sports.length === 0 || sports.includes(sport);
  });
}

export function missingRequired(fields: TournamentField[], values: Record<string, string>) {
  return fields.find(f => f.required && !(values[f.fieldKey!] ?? '').trim());
}

const inputCls = 'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

function FieldInput({ f, value, onChange }: { f: TournamentField; value: string; onChange: (v: string) => void }) {
  const opts = (f.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
  const t = f.fieldType ?? 'Short Text';
  if (t === 'Radio Select' || t === 'Dropdown Select') {
    return (
      <div className="flex flex-wrap gap-2">
        {opts.map(o => (
          <button key={o} type="button" onClick={() => onChange(value === o ? '' : o)}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${value === o ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-primary/40'}`}>{o}</button>
        ))}
      </div>
    );
  }
  if (t === 'Multi Select') {
    const sel = value ? value.split(',').map(s => s.trim()).filter(Boolean) : [];
    const toggle = (o: string) => onChange((sel.includes(o) ? sel.filter(s => s !== o) : [...sel, o]).join(', '));
    return (
      <div className="flex flex-wrap gap-2">
        {opts.map(o => (
          <button key={o} type="button" onClick={() => toggle(o)}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${sel.includes(o) ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-primary/40'}`}>{o}</button>
        ))}
      </div>
    );
  }
  if (t === 'Long Text') {
    return <textarea rows={3} value={value} placeholder={f.placeholder} onChange={e => onChange(e.target.value)} className={`${inputCls} h-auto py-2`} />;
  }
  const type = t === 'Number' ? 'number' : t === 'Email' ? 'email' : t === 'Phone' ? 'tel' : t === 'Date' ? 'date' : 'text';
  return <input type={type} value={value} placeholder={f.placeholder} onChange={e => onChange(e.target.value)} className={inputCls} />;
}

export default function CustomFieldInputs({ fields, values, onChange }: {
  fields: TournamentField[]; values: Record<string, string>; onChange: (v: Record<string, string>) => void;
}) {
  return (
    <>
      {fields.map(f => (
        <div key={f.id}>
          <label className="text-xs font-semibold text-foreground mb-1.5 block">
            {f.fieldLabel}{f.required ? ' *' : <span className="font-normal text-muted-foreground"> (optional)</span>}
          </label>
          <FieldInput f={f} value={values[f.fieldKey!] ?? ''} onChange={v => onChange({ ...values, [f.fieldKey!]: v })} />
        </div>
      ))}
    </>
  );
}
