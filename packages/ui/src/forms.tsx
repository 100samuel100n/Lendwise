'use client';
import * as React from 'react';
import clsx from 'clsx';
import { currencyExp } from '@lending/api-client';
import { caretAfter, checkValue, getRule, inferRule, toDisplay, type InputRule } from './masks';

export function Field({ label, hint, error, required, children, htmlFor }: { label: string; hint?: string; error?: string; required?: boolean; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink-800">{label}{required && <span className="text-bad-600" aria-hidden> *</span>}</label>
      <div className="mt-1.5">{children}</div>
      {hint && !error && <p className="mt-1.5 text-xs leading-5 text-ink-500">{hint}</p>}
      {error && <p role="alert" id={htmlFor ? `${htmlFor}-err` : undefined} className="mt-1.5 text-xs font-medium text-bad-600">{error}</p>}
    </div>
  );
}
// 16px on phones: anything smaller makes iOS Safari zoom the page when a field is focused.
const base = 'block w-full rounded-[10px] border-0 bg-white px-3.5 py-2.5 text-base text-ink-900 shadow-[inset_0_1px_1px_rgba(18,29,46,.04)] ring-1 ring-inset ring-ink-300 transition placeholder:text-ink-400 hover:ring-ink-400 focus:ring-2 focus:ring-inset focus:ring-brand-600 disabled:bg-ink-50 disabled:text-ink-500 sm:text-sm';
type PlainInputProps = React.InputHTMLAttributes<HTMLInputElement>;
export type InputProps = PlainInputProps & { rule?: string | InputRule; onValueChange?: (canonical: string) => void };

/**
 * Text input. Without `rule` it is a normal input. With `rule` (e.g. "phone", "ssn", "iban", "postal", "name", or a custom InputRule) it:
 *  - blocks characters that are not allowed as they are typed or pasted (keystroke filtering),
 *  - re-formats the visible text as you type (masking / auto-format) while keeping the caret where you expect it,
 *  - enforces the rule's character limit on the real value,
 *  - sets the right mobile keyboard, autocomplete and capitalisation.
 * `value` / `onValueChange` use the CANONICAL value (no separators); `onChange` still fires with the DOM event for compatibility.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input({ className, rule, onValueChange, ...p }, ref) {
  const r = getRule(rule);
  const inner = React.useRef<HTMLInputElement | null>(null);
  const pendingCaret = React.useRef<number | null>(null);
  React.useLayoutEffect(() => { if (pendingCaret.current !== null && inner.current && document.activeElement === inner.current) { inner.current.setSelectionRange(pendingCaret.current, pendingCaret.current); } pendingCaret.current = null; });
  const setRefs = (el: HTMLInputElement | null) => { inner.current = el; if (typeof ref === 'function') ref(el); else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = el; };
  if (!r) return <input ref={setRefs} {...p} className={clsx(base, className)} />;
  const canonical = p.value === undefined || p.value === null ? '' : String(p.value);
  const display = toDisplay(r, r.parse(canonical));
  return <input ref={setRefs} {...p} type={p.type === 'password' ? 'password' : 'text'} value={display} className={clsx(base, className)}
    inputMode={p.inputMode ?? r.inputMode} autoComplete={p.autoComplete ?? r.autoComplete} placeholder={p.placeholder ?? r.placeholder} autoCapitalize={r.autoCapitalize} spellCheck={false}
    maxLength={undefined /* the limit is applied to the canonical value in parse(); a DOM maxLength would cut formatted text short */}
    onBeforeInput={(e) => { const d = (e.nativeEvent as InputEvent).data; if (d && r.allowedChar && ![...d].every((c) => r.allowedChar!.test(c))) e.preventDefault(); p.onBeforeInput?.(e); }}
    onChange={(e) => {
      const el = e.target; const raw = el.value; const canon = r.parse(raw); const disp = toDisplay(r, canon);
      pendingCaret.current = caretAfter(r, raw.slice(0, el.selectionStart ?? raw.length), disp);
      el.value = disp; // keep the DOM in step so the caret restore above lands in the right place
      onValueChange?.(canon); p.onChange?.(e);
    }} />;
});
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) { return <textarea ref={ref} rows={4} {...p} className={clsx(base, className)} />; });
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[]; placeholder?: string }>(function Select({ options, placeholder, className, ...p }, ref) {
  return <select ref={ref} {...p} className={clsx(base, className)}>{placeholder !== undefined && <option value="">{placeholder}</option>}{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
});
export function Checkbox({ label, checked, onChange, description, disabled }: { label: React.ReactNode; checked: boolean; onChange: (v: boolean) => void; description?: string; disabled?: boolean }) {
  return (
    <label className="flex items-start gap-3 text-sm leading-6">
      <input type="checkbox" className="mt-0.5 h-[18px] w-[18px] shrink-0 rounded-[5px] border-ink-300 text-brand-700 focus:ring-brand-600" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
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
      <input {...p} inputMode="decimal" autoComplete="off" className={clsx(base, 'pl-12 tabular-nums')} value={text}
        onBeforeInput={(e) => { const d = (e.nativeEvent as InputEvent).data; if (d && !/^[\d.]+$/.test(d)) e.preventDefault(); }}
        onChange={(e) => {
          // digits and ONE decimal point only; decimals capped at the currency's exponent; integer part capped at 12 digits
          let t = e.target.value.replace(/[^\d.]/g, ''); const dot = t.indexOf('.');
          if (dot >= 0) t = t.slice(0, dot + 1) + t.slice(dot + 1).replace(/\./g, '').slice(0, exp);
          const [i0 = '', f = ''] = t.split('.'); const i = i0.replace(/^0+(?=\d)/, '').slice(0, 12);
          t = dot >= 0 ? (exp === 0 ? i : `${i}.${f}`) : i; setText(t);
          if (t === '' || t === '.') onChange(undefined); else onChange(Number(i || '0') * 10 ** exp + Number((f + '0'.repeat(exp)).slice(0, exp) || 0));
        }}
        onBlur={() => value !== undefined && setText((value / 10 ** exp).toFixed(exp))} />
    </div>
  );
}

export type FieldDef = {
  name: string; label: string; type?: 'text' | 'date' | 'number' | 'email' | 'tel' | 'select' | 'money' | 'checkbox' | 'textarea' | 'multi';
  options?: { value: string; label: string }[]; required?: boolean; hint?: string; placeholder?: string; show?: (v: Record<string, any>) => boolean; span?: 1 | 2; autoComplete?: string; maxLength?: number; min?: number; max?: number;
  /** input rule id (see masks.ts). If omitted it is inferred from the field name/type. Use rule:'none' to opt out. */
  rule?: string | InputRule;
  /** date fields: 'past' = today or earlier (e.g. date of birth), 'future' = today or later (e.g. expiry) */
  dates?: 'past' | 'future';
};

const todayIso = () => new Date().toISOString().slice(0, 10);
export const ruleFor = (f: FieldDef): InputRule | undefined => (f.rule === 'none' ? undefined : getRule(f.rule) ?? getRule(inferRule(f.name, f.type)));

/** Client-side validation of a whole field list (required, rule, number range, date range). Returns { fieldName: message } for the visible fields only. */
export function validateFields(fields: FieldDef[], values: Record<string, any>): Record<string, string> {
  const get = (path: string) => path.split('.').reduce((o: any, k) => (o == null ? undefined : o[k]), values);
  const out: Record<string, string> = {};
  for (const f of fields) {
    if (f.show && !f.show(values)) continue;
    if (f.type === 'checkbox' || f.type === 'multi') continue;
    const v = get(f.name); const label = f.label.replace(/\s*\(optional\)\s*$/i, '');
    let msg = checkValue(f.type === 'select' || f.type === 'money' || f.type === 'date' || f.type === 'textarea' ? undefined : ruleFor(f), v, { required: f.required, label });
    if (!msg && v !== undefined && v !== '') {
      if (f.type === 'number') { if (f.min !== undefined && Number(v) < f.min) msg = `Must be at least ${f.min}`; else if (f.max !== undefined && Number(v) > f.max) msg = `Must be at most ${f.max}`; }
      if (f.type === 'date') { const d = String(v); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) msg = 'Enter a valid date'; else if (f.dates === 'past' && d > todayIso()) msg = 'This date cannot be in the future'; else if (f.dates === 'future' && d < todayIso()) msg = 'This date has already passed'; }
    }
    if (msg) out[f.name] = msg;
  }
  return out;
}

/** Data-driven form: renders from a field list; values keyed by (dot-path) names; money fields in minor units. */
export function FormFields({ fields, values, onChange, currency, errors, showAllErrors }: { fields: FieldDef[]; values: Record<string, any>; onChange: (v: Record<string, any>) => void; currency?: string; errors?: Record<string, string>; showAllErrors?: boolean }) {
  const get = (path: string) => path.split('.').reduce((o: any, k) => (o == null ? undefined : o[k]), values);
  const set = (path: string, val: any) => {
    const next = structuredClone(values ?? {});
    const parts = path.split('.'); let cur: any = next;
    parts.slice(0, -1).forEach((k) => { cur[k] = cur[k] ?? {}; cur = cur[k]; });
    if (val === undefined || val === '') delete cur[parts[parts.length - 1]]; else cur[parts[parts.length - 1]] = val;
    onChange(next);
  };
  const [touched, setTouched] = React.useState<Record<string, boolean>>({});
  const touch = (n: string) => setTouched((t) => (t[n] ? t : { ...t, [n]: true }));
  const client = React.useMemo(() => validateFields(fields, values), [fields, values]);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {fields.filter((f) => !f.show || f.show(values)).map((f) => {
        const id = `f-${f.name}`; const v = get(f.name); const rule = ruleFor(f);
        const err = errors?.[f.name] ?? (touched[f.name] || showAllErrors ? client[f.name] : undefined);
        const span = f.span === 2 || f.type === 'textarea' || f.type === 'checkbox' || f.type === 'multi' ? 'sm:col-span-2' : '';
        const common = { id, onBlur: () => touch(f.name), 'aria-invalid': err ? true : undefined, 'aria-describedby': err ? `${id}-err` : undefined } as const;
        return (
          <div key={f.name} className={span}>
            {f.type === 'checkbox' ? <Checkbox label={f.label} checked={!!v} onChange={(c) => set(f.name, c)} description={f.hint} />
              : <Field label={f.label} htmlFor={id} hint={f.hint ?? rule?.hint} error={err} required={f.required}>
                {f.type === 'select' ? <Select {...common} value={v ?? ''} placeholder="Select…" options={f.options ?? []} onChange={(e) => set(f.name, e.target.value)} />
                  : f.type === 'money' ? <MoneyInput {...common} currency={currency ?? 'USD'} value={v} onChange={(m) => set(f.name, m)} />
                  : f.type === 'textarea' ? <Textarea {...common} value={v ?? ''} maxLength={f.maxLength ?? 1000} onChange={(e) => set(f.name, e.target.value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''))} />
                  : f.type === 'multi' ? <div className="flex flex-wrap gap-3">{(f.options ?? []).map((o) => <Checkbox key={o.value} label={o.label} checked={(v ?? []).includes(o.value)} onChange={(c) => set(f.name, c ? [...(v ?? []), o.value] : (v ?? []).filter((x: string) => x !== o.value))} />)}</div>
                  : f.type === 'number' ? <Input {...common} rule={f.min !== undefined && f.min < 0 ? undefined : 'int'} inputMode="numeric" value={v ?? ''} maxLength={f.maxLength} onValueChange={(c) => set(f.name, c === '' ? undefined : Number(c))} placeholder={f.placeholder} />
                  : f.type === 'date' ? <Input {...common} type="date" value={v ?? ''} min={f.dates === 'future' ? todayIso() : undefined} max={f.dates === 'past' ? todayIso() : '9999-12-31'} onChange={(e) => set(f.name, e.target.value)} />
                  : <Input {...common} type={f.type === 'email' || f.type === 'tel' ? 'text' : f.type ?? 'text'} rule={rule} value={v ?? ''} placeholder={f.placeholder} autoComplete={f.autoComplete} maxLength={rule ? undefined : f.maxLength ?? 200} onValueChange={(c) => set(f.name, c)} onChange={rule ? undefined : (e) => set(f.name, e.target.value.replace(/[\u0000-\u001f]/g, ''))} />}
              </Field>}
          </div>
        );
      })}
    </div>
  );
}