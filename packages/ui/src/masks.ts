/**
 * Input rules: one small, dependency-free engine for
 *   • keystroke filtering  – characters that are not allowed never appear (typing, pasting, drag-drop)
 *   • input masking / auto-formatting – the DISPLAY text is formatted as you type (e.g. 123-45-6789, GB82 WEST 1234 …)
 *   • character limiting   – hard cap on the CANONICAL value (not on the formatted text)
 *   • client-side validation – a message for the current value, shown after the field is touched
 *
 * Every rule keeps two forms of a value:
 *   canonical – what is stored / sent to the API (no separators, normalised case)
 *   display   – what the person sees (separators added)
 * parse(text) → canonical, format(canonical) → display, validate(canonical) → error message | null.
 * Client checks are a convenience: the API remains the authority and re-validates everything.
 */
export interface InputRule {
  id: string;
  parse: (text: string) => string;
  format?: (canonical: string) => string;
  validate?: (canonical: string) => string | null;
  inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email' | 'url';
  autoComplete?: string;
  placeholder?: string;
  maxLength?: number;          // limit on the canonical value
  allowedChar?: RegExp;        // single-character test used to block keystrokes before they are inserted
  autoCapitalize?: 'off' | 'characters' | 'words';
  hint?: string;
}

const cap = (s: string, n: number) => s.slice(0, n);
const digits = (s: string) => s.replace(/\D/g, '');
const group = (s: string, sizes: number[], sep: string) => { const out: string[] = []; let i = 0; for (const n of sizes) { if (i >= s.length) break; out.push(s.slice(i, i + n)); i += n; } if (i < s.length) out.push(s.slice(i)); return out.join(sep); };

export function ibanValid(iban: string): boolean {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const r = iban.slice(4) + iban.slice(0, 4); let rem = 0;
  for (const ch of r) { const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55); for (const d of v) rem = (rem * 10 + Number(d)) % 97; }
  return rem === 1;
}

const LETTERS = /[\p{L}\p{M}]/u;
export const RULES: Record<string, InputRule> = {
  name: { id: 'name', autoComplete: 'name', maxLength: 80, autoCapitalize: 'words', allowedChar: /[\p{L}\p{M}' .\-’]/u,
    parse: (t) => t.replace(/[^\p{L}\p{M}' .\-’]/gu, '').replace(/\s{2,}/g, ' ').replace(/^\s+/, '').slice(0, 80),
    validate: (v) => (v.trim().length && [...v].filter((c) => LETTERS.test(c)).length < 2 ? 'Enter at least 2 letters' : null), hint: 'Letters, spaces, hyphens and apostrophes only' },
  businessName: { id: 'businessName', maxLength: 120, allowedChar: /[\p{L}\p{M}\p{N}' .,&()\-’/]/u, parse: (t) => t.replace(/[^\p{L}\p{M}\p{N}' .,&()\-’/]/gu, '').replace(/\s{2,}/g, ' ').replace(/^\s+/, '').slice(0, 120) },
  text: { id: 'text', maxLength: 200, parse: (t) => t.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/^\s+/, '').slice(0, 200) },
  address: { id: 'address', maxLength: 120, autoComplete: 'street-address', parse: (t) => t.replace(/[^\p{L}\p{M}\p{N}' .,#/\-’]/gu, '').replace(/\s{2,}/g, ' ').replace(/^\s+/, '').slice(0, 120), allowedChar: /[\p{L}\p{M}\p{N}' .,#/\-’]/u },
  email: { id: 'email', inputMode: 'email', autoComplete: 'email', maxLength: 160, autoCapitalize: 'off', allowedChar: /[A-Za-z0-9.!#$%&'*+/=?^_`{|}~@\-]/,
    parse: (t) => t.replace(/\s/g, '').toLowerCase().slice(0, 160), validate: (v) => (v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? 'Enter a valid email address' : null) },
  phone: { id: 'phone', inputMode: 'tel', autoComplete: 'tel', placeholder: '+14155550123', maxLength: 16, allowedChar: /[\d+]/, hint: 'International format, e.g. +14155550123',
    parse: (t) => { const lead = t.trim().startsWith('+') ? '+' : ''; return cap(lead + digits(t), 16); },
    format: (v) => v, validate: (v) => (v && !/^\+[1-9]\d{6,14}$/.test(v) ? 'Use international format, e.g. +14155550123' : null) },
  otp: { id: 'otp', inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6, allowedChar: /\d/, parse: (t) => cap(digits(t), 6), validate: (v) => (v && v.length !== 6 ? 'Enter the 6-digit code' : null) },
  digits: { id: 'digits', inputMode: 'numeric', allowedChar: /\d/, parse: (t) => digits(t), maxLength: 18 },
  int: { id: 'int', inputMode: 'numeric', allowedChar: /\d/, parse: (t) => cap(digits(t).replace(/^0+(?=\d)/, ''), 9), maxLength: 9 },
  percent: { id: 'percent', inputMode: 'decimal', allowedChar: /[\d.]/, maxLength: 6,
    parse: (t) => { const c = t.replace(/[^\d.]/g, ''); const [i = '', ...f] = c.split('.'); const v = f.length ? `${i.slice(0, 3)}.${f.join('').slice(0, 2)}` : i.slice(0, 3); return v; },
    validate: (v) => (v && Number(v) > 100 ? 'Cannot be more than 100%' : null) },
  year: { id: 'year', inputMode: 'numeric', maxLength: 4, allowedChar: /\d/, parse: (t) => cap(digits(t), 4), validate: (v) => { if (!v) return null; const y = Number(v); const now = new Date().getFullYear(); return v.length !== 4 || y < 1900 || y > now + 1 ? `Enter a year between 1900 and ${now + 1}` : null; } },
  postal: { id: 'postal', autoComplete: 'postal-code', maxLength: 10, autoCapitalize: 'characters', allowedChar: /[A-Za-z0-9 \-]/, parse: (t) => t.toUpperCase().replace(/[^A-Z0-9 \-]/g, '').replace(/\s{2,}/g, ' ').replace(/^[\s-]+/, '').slice(0, 10), validate: (v) => (v && v.replace(/[\s-]/g, '').length < 3 ? 'Enter a valid postal code' : null) },
  country2: { id: 'country2', maxLength: 2, autoCapitalize: 'characters', allowedChar: /[A-Za-z]/, parse: (t) => t.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2), validate: (v) => (v && v.length !== 2 ? 'Use the 2-letter country code' : null), hint: 'Two letters, e.g. US' },
  docNumber: { id: 'docNumber', maxLength: 24, autoCapitalize: 'characters', allowedChar: /[A-Za-z0-9 \-]/, parse: (t) => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24), validate: (v) => (v && v.length < 4 ? 'Document numbers have at least 4 characters' : null), hint: 'Letters and numbers only, exactly as printed' },
  alnumId: { id: 'alnumId', maxLength: 30, autoCapitalize: 'characters', allowedChar: /[A-Za-z0-9 \-./]/, parse: (t) => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 30), validate: (v) => (v && v.length < 4 ? 'That looks too short' : null) },
  ssn: { id: 'ssn', inputMode: 'numeric', maxLength: 9, placeholder: '123-45-6789', allowedChar: /[\d\- ]/, autoComplete: 'off',
    parse: (t) => cap(digits(t), 9), format: (v) => group(v, [3, 2, 4], '-'),
    validate: (v) => { if (!v) return null; if (v.length !== 9) return 'Enter all 9 digits'; if (/^(000|666|9)/.test(v) || v.slice(3, 5) === '00' || v.slice(5) === '0000') return 'That number is not a valid SSN'; return null; } },
  iban: { id: 'iban', maxLength: 34, autoCapitalize: 'characters', autoComplete: 'off', allowedChar: /[A-Za-z0-9 ]/, placeholder: 'GB82 WEST 1234 5698 7654 32',
    parse: (t) => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 34), format: (v) => group(v, [4, 4, 4, 4, 4, 4, 4, 4, 2], ' '),
    validate: (v) => (v && /^[A-Z]{2}\d{2}/.test(v) && !ibanValid(v) ? 'This IBAN does not pass the checksum — check for a typo' : null) },
  accountNumber: { id: 'accountNumber', inputMode: 'numeric', maxLength: 17, autoComplete: 'off', allowedChar: /[\d ]/, parse: (t) => cap(digits(t), 17), validate: (v) => (v && v.length < 5 ? 'Account numbers have at least 5 digits' : null) },
  routing: { id: 'routing', inputMode: 'numeric', maxLength: 9, allowedChar: /[\d\- ]/, parse: (t) => digits(t).slice(0, 9), validate: (v) => (v && v.length < 6 ? 'That looks too short' : null) },
  sortCode: { id: 'sortCode', inputMode: 'numeric', maxLength: 6, placeholder: '12-34-56', allowedChar: /[\d\- ]/, parse: (t) => cap(digits(t), 6), format: (v) => group(v, [2, 2, 2], '-'), validate: (v) => (v && v.length !== 6 ? 'Sort codes have 6 digits' : null) },
  vin: { id: 'vin', maxLength: 17, autoCapitalize: 'characters', allowedChar: /[A-HJ-NPR-Za-hj-npr-z0-9]/, parse: (t) => t.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, '').slice(0, 17), validate: (v) => (v && v.length !== 17 ? 'A VIN has 17 characters (no I, O or Q)' : null) },
  plate: { id: 'plate', maxLength: 12, autoCapitalize: 'characters', allowedChar: /[A-Za-z0-9 \-]/, parse: (t) => t.toUpperCase().replace(/[^A-Z0-9 \-]/g, '').replace(/\s{2,}/g, ' ').slice(0, 12) },
  serial: { id: 'serial', maxLength: 40, autoCapitalize: 'characters', allowedChar: /[A-Za-z0-9\-./]/, parse: (t) => t.toUpperCase().replace(/[^A-Z0-9\-./]/g, '').slice(0, 40) },
  url: { id: 'url', inputMode: 'url', maxLength: 200, autoCapitalize: 'off', parse: (t) => t.replace(/\s/g, '').slice(0, 200), validate: (v) => (v && !/^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(v) ? 'Enter a full web address starting with https://' : null) },
  code: { id: 'code', maxLength: 60, autoCapitalize: 'characters', allowedChar: /[A-Za-z0-9_\-]/, parse: (t) => t.toUpperCase().replace(/[^A-Z0-9_\-]/g, '').slice(0, 60) },
  reference: { id: 'reference', maxLength: 60, allowedChar: /[A-Za-z0-9_\-./ ]/, parse: (t) => t.replace(/[^A-Za-z0-9_\-./ ]/g, '').slice(0, 60) },
};

/** Best-effort rule from a field's name/type, so existing forms get masking with no changes. Explicit `rule` always wins. */
export function inferRule(name: string, type?: string): string | undefined {
  const n = name.toLowerCase(); const last = n.split('.').pop() ?? n;
  if (type === 'email' || last === 'email' || last.endsWith('email')) return 'email';
  if (type === 'tel' || /phone|mobile/.test(last)) return 'phone';
  if (/^(legal)?(first|last|middle)name$|^givenname$|^surname$|^holdername$|^fullname$|^coowners$/.test(last)) return 'name';
  if (/postalcode|zip|postcode/.test(last)) return 'postal';
  if (last === 'line1' || last === 'line2' || last === 'address') return 'address';
  if (/documentnumber|passportnumber/.test(last)) return 'docNumber';
  if (/issuingcountry/.test(last)) return 'country2';
  if (/^vin$/.test(last)) return 'vin';
  if (/registrationnumber|plate/.test(last)) return n.includes('selfemployed') || n.includes('business') ? 'alnumId' : 'plate';
  if (/serialnumber/.test(last)) return 'serial';
  if (/^year|yearbuilt|yearofmanufacture/.test(last)) return 'year';
  if (/iban|accountidentifier/.test(last)) return 'iban';
  if (/routing/.test(last)) return 'routing';
  if (/sortcode/.test(last)) return 'sortCode';
  if (/pct$|percent/.test(last)) return 'percent';
  return undefined;
}

export const getRule = (id?: string | InputRule): InputRule | undefined => (typeof id === 'string' ? RULES[id] : id);
export const toDisplay = (rule: InputRule, canonical: string) => (rule.format ? rule.format(canonical) : canonical);

/** Where should the caret go in the re-formatted text? Keeps it after the same number of real characters, so typing in the middle of a masked value feels natural. */
export function caretAfter(rule: InputRule, rawBeforeCaret: string, display: string): number {
  const want = rule.parse(rawBeforeCaret).length; if (!want) return 0;
  let seen = 0;
  for (let i = 0; i < display.length; i++) { if (rule.parse(display[i]).length) seen++; if (seen >= want) return i + 1; }
  return display.length;
}

/** Message for the value, or null. `required` is checked first. */
export function checkValue(rule: InputRule | undefined, canonical: unknown, opts: { required?: boolean; label?: string } = {}): string | null {
  const v = canonical === undefined || canonical === null ? '' : String(canonical);
  if (!v.trim()) return opts.required ? `${opts.label ?? 'This field'} is required` : null;
  return rule?.validate ? rule.validate(v) : null;
}