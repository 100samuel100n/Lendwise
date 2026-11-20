'use client';
import * as React from 'react';
import clsx from 'clsx';
import { currencyExp } from '@lending/api-client';

export function Field({ label, hint, error, required, children, htmlFor }: { label: string; hint?: string; error?: string; required?: boolean; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink-800">{label}{required && <span className="text-bad-600" aria-hidden> *</span>}</label>
      <div className="mt-1">{children}</div>
      {hint && !error && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-xs text-bad-600">{error}</p>}
    </div>
  );
}
const base = 'block w-full rounded-xl border-0 bg-white px-3.5 py-2.5 text-sm text-ink-900 shadow-sm ring-1 ring-inset ring-ink-200 transition placeholder:text-ink-400 hover:ring-ink-300 focus:ring-2 focus:ring-inset focus:ring-brand-600 disabled:bg-ink-50 disabled:text-ink-500';
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) { return <input ref={ref} {...p} className={clsx(base, className)} />; });
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) { return <textarea ref={ref} rows={4} {...p} className={clsx(base, className)} />; });
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[]; placeholder?: string }>(function Select({ options, placeholder, className, ...p }, ref) {
  return <select ref={ref} {...p} className={clsx(base, className)}>{placeholder !== undefined && <option value="">{placeholder}</option>}{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
});
export function Checkbox({ label, checked, onChange, description, disabled }: { label: React.ReactNode; checked: boolean; onChange: (v: boolean) => void; description?: string; disabled?: boolean }) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-600" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span><span className="font-medium text-ink-800">{label}</span>{description && <span className="block text-xs text-ink-500">{description}</span>}</span>
    </label>
  );
}

/** Money input: user types major units ("1250.50"); value emitted as INTEGER MINOR UNITS — no float money in state. */
export function MoneyInput({ value, onChange, currency, ...p }: { value: number | undefined; onChange: (minor: number | undefined) => void; currency: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const exp = currencyExp(currency);
  const [text, setText] = React.useState(value === undefined ? '' : (value / 10 ** exp).toFixed(exp));
  React.useEffect(() => { setText(value === undefined ? '' : (value / 10 ** exp).toFixed(exp)); }, [currency]); // eslint-disable-line
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-medium text-ink-500">{currency}</span>
      <Input {...p} inputMode="decimal" className="pl-12 tabular-nums" value={text}
        onChange={(e) => { const t = e.target.value.replace(/[^\d.]/g, ''); setText(t); if (t === '') onChange(undefined); else { const [i, f = ''] = t.split('.'); onChange(Number(i) * 10 ** exp + Number((f + '0'.repeat(exp)).slice(0, exp) || 0)); } }}
        onBlur={() => value !== undefined && setText((value / 10 ** exp).toFixed(exp))} />
    </div>
  );
}

export type FieldDef = {
  name: string; label: string; type?: 'text' | 'date' | 'number' | 'email' | 'tel' | 'select' | 'money' | 'checkbox' | 'textarea' | 'multi';
  options?: { value: string; label: string }[]; required?: boolean; hint?: string; placeholder?: string; show?: (v: Record<string, any>) => boolean; span?: 1 | 2; autoComplete?: string; maxLength?: number; min?: number; max?: number;
};

/** Data-driven form: renders from a field list; values keyed by (dot-path) names; money fields in minor units. */
export function FormFields({ fields, values, onChange, currency, errors }: { fields: FieldDef[]; values: Record<string, any>; onChange: (v: Record<string, any>) => void; currency?: string; errors?: Record<string, string> }) {
  const get = (path: string) => path.split('.').reduce((o: any, k) => (o == null ? undefined : o[k]), values);
  const set = (path: string, val: any) => {
    const next = structuredClone(values ?? {});
    const parts = path.split('.'); let cur: any = next;
    parts.slice(0, -1).forEach((k) => { cur[k] = cur[k] ?? {}; cur = cur[k]; });
    if (val === undefined || val === '') delete cur[parts[parts.length - 1]]; else cur[parts[parts.length - 1]] = val;
    onChange(next);
  };
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {fields.filter((f) => !f.show || f.show(values)).map((f) => {
        const id = `f-${f.name}`; const v = get(f.name); const err = errors?.[f.name];
        const span = f.span === 2 || f.type === 'textarea' || f.type === 'checkbox' || f.type === 'multi' ? 'sm:col-span-2' : '';
        return (
          <div key={f.name} className={span}>
            {f.type === 'checkbox' ? <Checkbox label={f.label} checked={!!v} onChange={(c) => set(f.name, c)} description={f.hint} />
              : <Field label={f.label} htmlFor={id} hint={f.hint} error={err} required={f.required}>
                {f.type === 'select' ? <Select id={id} value={v ?? ''} placeholder="Select…" options={f.options ?? []} onChange={(e) => set(f.name, e.target.value)} />
                  : f.type === 'money' ? <MoneyInput id={id} currency={currency ?? 'USD'} value={v} onChange={(m) => set(f.name, m)} />
                  : f.type === 'textarea' ? <Textarea id={id} value={v ?? ''} maxLength={f.maxLength} onChange={(e) => set(f.name, e.target.value)} />
                  : f.type === 'multi' ? <div className="flex flex-wrap gap-3">{(f.options ?? []).map((o) => <Checkbox key={o.value} label={o.label} checked={(v ?? []).includes(o.value)} onChange={(c) => set(f.name, c ? [...(v ?? []), o.value] : (v ?? []).filter((x: string) => x !== o.value))} />)}</div>
                  : <Input id={id} type={f.type ?? 'text'} value={v ?? ''} placeholder={f.placeholder} autoComplete={f.autoComplete} maxLength={f.maxLength} min={f.min} max={f.max} onChange={(e) => set(f.name, f.type === 'number' ? (e.target.value === '' ? undefined : Number(e.target.value)) : e.target.value)} />}
              </Field>}
          </div>
        );
      })}
    </div>
  );
}
