export const SENSITIVE_KEYS = /(ssn|sin|nino|tfn|ird|password|passwd|secret|token|authorization|cookie|national_?identifier|identifier_?value|document_?number|iban|account_?number|routing|card|cvv|cvc|private_?key|dek|otp|code|mrz)/i;

/** Deep-redact sensitive keys so values never reach logs, audit payloads, analytics or error trackers. */
export function redact<T>(input: T, depth = 0): T {
  if (depth > 6 || input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) return input.map((x) => redact(x, depth + 1)) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) out[k] = SENSITIVE_KEYS.test(k) ? '[REDACTED]' : redact(v, depth + 1);
  return out as T;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
