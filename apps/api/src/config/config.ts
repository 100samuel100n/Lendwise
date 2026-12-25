import { z } from 'zod';

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const csv = z.string().transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean));

const Schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  API_PUBLIC_URL: z.string().url().default('http://localhost:4000'),
  /** THE one public URL of the platform. Public site at /, customer portal at /portal, staff console at /admin. */
  /** THE site address. Set it once (e.g. https://www.example.com) and it is used everywhere: emails, CORS, passkeys, the sitemap, canonical links. No trailing slash needed. */
  PUBLIC_WEB_URL: z.string().url().default('http://localhost:3000').transform((u) => u.replace(/\/+$/, '')),
  TRUST_PROXY: z.coerce.number().default(1),

  DATABASE_URL: z.string().min(10),
  VAULT_DATABASE_URL: z.string().min(10),
  MONGODB_URI: z.string().min(10).optional(),
  REDIS_URL: z.string().default(''),

  COOKIE_PREFIX: z.string().default(''),
  COOKIE_DOMAIN: z.string().optional(),
  SESSION_SECRET: z.string().min(32),
  CUSTOMER_SESSION_IDLE_MIN: z.coerce.number().default(30),
  CUSTOMER_SESSION_MAX_HOURS: z.coerce.number().default(12),
  STAFF_SESSION_IDLE_MIN: z.coerce.number().default(15),
  STAFF_SESSION_MAX_HOURS: z.coerce.number().default(8),
  STEP_UP_MAX_AGE_SEC: z.coerce.number().default(300),
  MAX_FAILED_LOGINS: z.coerce.number().default(5),
  LOCKOUT_MINUTES: z.coerce.number().default(15),

  KMS_PROVIDER: z.enum(['local', 'aws']).default('local'),
  LOCAL_KMS_MASTER_KEY: z.string().optional(), // base64 32 bytes — DEVELOPMENT ONLY
  AWS_REGION: z.string().optional(),
  KMS_KEY_ID_DOCUMENTS: z.string().default('documents-v1'),
  KMS_KEY_ID_FIELDS: z.string().default('fields-v1'),
  KMS_KEY_ID_VAULT: z.string().default('vault-v1'),
  BLIND_INDEX_KEY: z.string().min(32),

  /** Object storage: Backblaze B2 (via its S3-compatible API) or local disk (development only). */
  STORAGE_PROVIDER: z.enum(['b2', 'local']).default('local'),
  B2_KEY_ID: z.string().optional(),
  B2_APPLICATION_KEY: z.string().optional(),
  /** e.g. https://s3.us-west-004.backblazeb2.com (shown on the bucket page in the B2 console) */
  B2_ENDPOINT: z.string().url().optional(),
  /** e.g. us-west-004; derived from B2_ENDPOINT when omitted */
  B2_REGION: z.string().optional(),
  B2_BUCKET_DOCUMENTS: z.string().default('lending-documents'),
  B2_BUCKET_AUDIT_ARCHIVE: z.string().default('lending-audit-archive'),
  /** >0 ⇒ audit archive objects are written with a COMPLIANCE object-lock retention (bucket must have Object Lock enabled) */
  B2_AUDIT_LOCK_DAYS: z.coerce.number().default(0),
  LOCAL_STORAGE_DIR: z.string().default('./.local-storage'),
  MAX_UPLOAD_MB: z.coerce.number().default(15),
  DOWNLOAD_URL_TTL_SEC: z.coerce.number().default(60),

  MALWARE_SCAN_REQUIRED: bool.default('true'),
  CLAMAV_HOST: z.string().default('localhost'),
  CLAMAV_PORT: z.coerce.number().default(3310),

  /** Email: Resend (https://resend.com). `console` logs the message and is DEVELOPMENT ONLY. */
  EMAIL_PROVIDER: z.enum(['resend', 'console']).default('console'),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default('Meridian Credit <no-reply@example.test>'),
  EMAIL_REPLY_TO: z.string().optional(),
  /** SMS: Telnyx (https://developers.telnyx.com/docs/messaging). `console` logs the message and is DEVELOPMENT ONLY. */
  SMS_PROVIDER: z.enum(['telnyx', 'console']).default('console'),
  TELNYX_API_KEY: z.string().optional(),
  TELNYX_FROM_NUMBER: z.string().optional(),
  TELNYX_MESSAGING_PROFILE_ID: z.string().optional(),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  RP_ID: z.string().default(''), // optional: leave empty to derive from the request origin (see MfaService.rp)
  RP_NAME: z.string().default('Meridian Credit'),
  /** Origins from which passkeys may be used — with a single URL this is just PUBLIC_WEB_URL */
  WEBAUTHN_ORIGINS: csv.optional(), // optional: defaults to PUBLIC_WEB_URL and its www / non-www twin

  /** Sandbox adapters return SIMULATED results. They are refused in production unless explicitly allowed. */
  /** true ⇒ run background jobs inside the API process (default). Set false when running `node dist/worker.js` as a separate service. */
  RUN_WORKER: bool.default('true'),
  ALLOW_SANDBOX_ADAPTERS: bool.default('false'),
  CREDIT_BUREAU_ADAPTER: z.string().default('sandbox'),
  IDENTITY_SOURCE_ADAPTER: z.string().default('sandbox'),
  BANK_VERIFICATION_ADAPTER: z.string().default('sandbox'),
  PAYMENT_RAIL_ADAPTER: z.string().default('sandbox'),

  WEBHOOK_SECRET: z.string().min(16).optional(),
  SENTRY_DSN: z.string().optional(),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
  LOG_LEVEL: z.string().default('info'),

  COMPANY_LEGAL_NAME: z.string().default('[Configure legal entity name]'),
  COMPANY_REGISTRATION_INFO: z.string().default('[Configure registered business information]'),
  SUPPORT_EMAIL: z.string().default('support@example.test'),
  DPO_EMAIL: z.string().default('privacy@example.test'),
  REPORTING_DATABASE_URL: z.string().optional(),
  /** One or MORE super-admin emails, separated by commas: BOOTSTRAP_ADMIN_EMAIL=a@x.com,b@y.com */
  BOOTSTRAP_ADMIN_EMAIL: z.string().optional().refine((v) => !v || v.split(/[,;\s]+/).filter(Boolean).every((e) => z.string().email().safeParse(e).success), 'Every entry must be a valid email address; separate several with commas'),
});

export type AppConfig = Omit<z.infer<typeof Schema>, 'WEBAUTHN_ORIGINS'> & { WEBAUTHN_ORIGINS: string[]; WEB_ORIGINS: string[] };

/** The site address plus its www / non-www twin, so the site works on both after you point a domain at it. Localhost and IP addresses get no twin. */
export function originsFor(url: string): string[] {
  const u = new URL(url); const host = u.hostname;
  if (host === 'localhost' || /^[\d.]+$/.test(host) || host.endsWith('.railway.app') || host.endsWith('.up.railway.app')) return [u.origin];
  const twin = host.startsWith('www.') ? host.slice(4) : `www.${host}`;
  return [u.origin, `${u.protocol}//${twin}${u.port ? `:${u.port}` : ''}`];
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = Schema.safeParse(env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  ');
    throw new Error(`Invalid environment configuration:\n  ${msg}`);
  }
  const c = { ...parsed.data, WEBAUTHN_ORIGINS: parsed.data.WEBAUTHN_ORIGINS ?? originsFor(parsed.data.PUBLIC_WEB_URL), WEB_ORIGINS: originsFor(parsed.data.PUBLIC_WEB_URL) } as AppConfig;
  if (c.APP_ENV === 'production') {
    const problems: string[] = [];
    if (c.KMS_PROVIDER === 'local') problems.push('KMS_PROVIDER=local is not permitted in production (use a managed KMS/HSM)');
    if (c.STORAGE_PROVIDER === 'local') problems.push('STORAGE_PROVIDER=local is not permitted in production (use b2)');
    if (c.SMS_PROVIDER === 'console') problems.push('SMS_PROVIDER=console is not permitted in production (use telnyx)');
    if (c.EMAIL_PROVIDER === 'console') problems.push('EMAIL_PROVIDER=console is not permitted in production (use resend)');
    if (c.ALLOW_SANDBOX_ADAPTERS) problems.push('ALLOW_SANDBOX_ADAPTERS must be false in production');
    if (!c.COOKIE_PREFIX.startsWith('__Host-')) problems.push('COOKIE_PREFIX must be "__Host-" in production');
    if (problems.length) throw new Error('Unsafe production configuration:\n  ' + problems.join('\n  '));
  }
  const missing: string[] = [];
  if (c.STORAGE_PROVIDER === 'b2') { if (!c.B2_KEY_ID) missing.push('B2_KEY_ID'); if (!c.B2_APPLICATION_KEY) missing.push('B2_APPLICATION_KEY'); if (!c.B2_ENDPOINT) missing.push('B2_ENDPOINT'); }
  if (c.EMAIL_PROVIDER === 'resend' && !c.RESEND_API_KEY) missing.push('RESEND_API_KEY');
  if (c.SMS_PROVIDER === 'telnyx') {
    if (!c.TELNYX_API_KEY) missing.push('TELNYX_API_KEY');
    if (!c.TELNYX_FROM_NUMBER && !c.TELNYX_MESSAGING_PROFILE_ID) missing.push('TELNYX_FROM_NUMBER or TELNYX_MESSAGING_PROFILE_ID');
  }
  if (missing.length) throw new Error(`Missing required configuration for the selected providers: ${missing.join(', ')}`);
  if (c.KMS_PROVIDER === 'local' && !c.LOCAL_KMS_MASTER_KEY) throw new Error('LOCAL_KMS_MASTER_KEY is required for the local KMS provider (dev only)');
  return c;
}

export const CONFIG = Symbol('APP_CONFIG');