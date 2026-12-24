"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONFIG = void 0;
exports.loadConfig = loadConfig;
const zod_1 = require("zod");
const bool = zod_1.z.enum(['true', 'false']).transform((v) => v === 'true');
const csv = zod_1.z.string().transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean));
const Schema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(['development', 'test', 'production']).default('development'),
    APP_ENV: zod_1.z.enum(['development', 'staging', 'production']).default('development'),
    PORT: zod_1.z.coerce.number().default(4000),
    API_PUBLIC_URL: zod_1.z.string().url().default('http://localhost:4000'),
    /** THE one public URL of the platform. Public site at /, customer portal at /portal, staff console at /admin. */
    PUBLIC_WEB_URL: zod_1.z.string().url().default('https://lendwise-production-65e8c413.up.railway.app'),
    TRUST_PROXY: zod_1.z.coerce.number().default(1),
    DATABASE_URL: zod_1.z.string().min(10),
    VAULT_DATABASE_URL: zod_1.z.string().min(10),
    REDIS_URL: zod_1.z.string().default(''),
    COOKIE_PREFIX: zod_1.z.string().default(''),
    COOKIE_DOMAIN: zod_1.z.string().optional(),
    SESSION_SECRET: zod_1.z.string().min(32),
    CUSTOMER_SESSION_IDLE_MIN: zod_1.z.coerce.number().default(30),
    CUSTOMER_SESSION_MAX_HOURS: zod_1.z.coerce.number().default(12),
    STAFF_SESSION_IDLE_MIN: zod_1.z.coerce.number().default(15),
    STAFF_SESSION_MAX_HOURS: zod_1.z.coerce.number().default(8),
    STEP_UP_MAX_AGE_SEC: zod_1.z.coerce.number().default(300),
    MAX_FAILED_LOGINS: zod_1.z.coerce.number().default(5),
    LOCKOUT_MINUTES: zod_1.z.coerce.number().default(15),
    KMS_PROVIDER: zod_1.z.enum(['local', 'aws']).default('local'),
    LOCAL_KMS_MASTER_KEY: zod_1.z.string().optional(), // base64 32 bytes — DEVELOPMENT ONLY
    AWS_REGION: zod_1.z.string().optional(),
    KMS_KEY_ID_DOCUMENTS: zod_1.z.string().default('documents-v1'),
    KMS_KEY_ID_FIELDS: zod_1.z.string().default('fields-v1'),
    KMS_KEY_ID_VAULT: zod_1.z.string().default('vault-v1'),
    BLIND_INDEX_KEY: zod_1.z.string().min(32),
    /** Object storage: Backblaze B2 (via its S3-compatible API) or local disk (development only). */
    STORAGE_PROVIDER: zod_1.z.enum(['b2', 'local']).default('local'),
    B2_KEY_ID: zod_1.z.string().optional(),
    B2_APPLICATION_KEY: zod_1.z.string().optional(),
    /** e.g. https://s3.us-west-004.backblazeb2.com (shown on the bucket page in the B2 console) */
    B2_ENDPOINT: zod_1.z.string().url().optional(),
    /** e.g. us-west-004; derived from B2_ENDPOINT when omitted */
    B2_REGION: zod_1.z.string().optional(),
    B2_BUCKET_DOCUMENTS: zod_1.z.string().default('lending-documents'),
    B2_BUCKET_AUDIT_ARCHIVE: zod_1.z.string().default('lending-audit-archive'),
    /** >0 ⇒ audit archive objects are written with a COMPLIANCE object-lock retention (bucket must have Object Lock enabled) */
    B2_AUDIT_LOCK_DAYS: zod_1.z.coerce.number().default(0),
    LOCAL_STORAGE_DIR: zod_1.z.string().default('./.local-storage'),
    MAX_UPLOAD_MB: zod_1.z.coerce.number().default(15),
    DOWNLOAD_URL_TTL_SEC: zod_1.z.coerce.number().default(60),
    MALWARE_SCAN_REQUIRED: bool.default('true'),
    CLAMAV_HOST: zod_1.z.string().default('localhost'),
    CLAMAV_PORT: zod_1.z.coerce.number().default(3310),
    /** Email: Resend (https://resend.com). `console` logs the message and is DEVELOPMENT ONLY. */
    EMAIL_PROVIDER: zod_1.z.enum(['resend', 'console']).default('console'),
    RESEND_API_KEY: zod_1.z.string().optional(),
    EMAIL_FROM: zod_1.z.string().default('Meridian Credit <no-reply@example.test>'),
    EMAIL_REPLY_TO: zod_1.z.string().optional(),
    /** SMS: Telnyx (https://developers.telnyx.com/docs/messaging). `console` logs the message and is DEVELOPMENT ONLY. */
    SMS_PROVIDER: zod_1.z.enum(['telnyx', 'console']).default('console'),
    TELNYX_API_KEY: zod_1.z.string().optional(),
    TELNYX_FROM_NUMBER: zod_1.z.string().optional(),
    TELNYX_MESSAGING_PROFILE_ID: zod_1.z.string().optional(),
    GOOGLE_CLIENT_ID: zod_1.z.string().optional(),
    GOOGLE_CLIENT_SECRET: zod_1.z.string().optional(),
    RP_ID: zod_1.z.string().default('localhost'),
    RP_NAME: zod_1.z.string().default('Meridian Credit'),
    /** Origins from which passkeys may be used — with a single URL this is just PUBLIC_WEB_URL */
    WEBAUTHN_ORIGINS: csv.default('https://lendwise-production-65e8c413.up.railway.app'),
    /** Sandbox adapters return SIMULATED results. They are refused in production unless explicitly allowed. */
    /** true ⇒ run background jobs inside the API process (default). Set false when running `node dist/worker.js` as a separate service. */
    RUN_WORKER: bool.default('true'),
    ALLOW_SANDBOX_ADAPTERS: bool.default('false'),
    CREDIT_BUREAU_ADAPTER: zod_1.z.string().default('sandbox'),
    IDENTITY_SOURCE_ADAPTER: zod_1.z.string().default('sandbox'),
    BANK_VERIFICATION_ADAPTER: zod_1.z.string().default('sandbox'),
    PAYMENT_RAIL_ADAPTER: zod_1.z.string().default('sandbox'),
    WEBHOOK_SECRET: zod_1.z.string().min(16).optional(),
    SENTRY_DSN: zod_1.z.string().optional(),
    OTEL_EXPORTER_OTLP_ENDPOINT: zod_1.z.string().optional(),
    LOG_LEVEL: zod_1.z.string().default('info'),
    COMPANY_LEGAL_NAME: zod_1.z.string().default('[Configure legal entity name]'),
    COMPANY_REGISTRATION_INFO: zod_1.z.string().default('[Configure registered business information]'),
    SUPPORT_EMAIL: zod_1.z.string().default('support@example.test'),
    DPO_EMAIL: zod_1.z.string().default('privacy@example.test'),
    REPORTING_DATABASE_URL: zod_1.z.string().optional(),
    BOOTSTRAP_ADMIN_EMAIL: zod_1.z.string().email().optional(),
});
function loadConfig(env = process.env) {
    const parsed = Schema.safeParse(env);
    if (!parsed.success) {
        const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  ');
        throw new Error(`Invalid environment configuration:\n  ${msg}`);
    }
    const c = parsed.data;
    if (c.APP_ENV === 'production') {
        const problems = [];
        if (c.KMS_PROVIDER === 'local')
            problems.push('KMS_PROVIDER=local is not permitted in production (use a managed KMS/HSM)');
        if (c.STORAGE_PROVIDER === 'local')
            problems.push('STORAGE_PROVIDER=local is not permitted in production (use b2)');
        if (c.SMS_PROVIDER === 'console')
            problems.push('SMS_PROVIDER=console is not permitted in production (use telnyx)');
        if (c.EMAIL_PROVIDER === 'console')
            problems.push('EMAIL_PROVIDER=console is not permitted in production (use resend)');
        if (!c.MALWARE_SCAN_REQUIRED)
            problems.push('MALWARE_SCAN_REQUIRED must be true in production');
        if (c.ALLOW_SANDBOX_ADAPTERS)
            problems.push('ALLOW_SANDBOX_ADAPTERS must be false in production');
        if (!c.COOKIE_PREFIX.startsWith('__Host-'))
            problems.push('COOKIE_PREFIX must be "__Host-" in production');
        if (problems.length)
            throw new Error('Unsafe production configuration:\n  ' + problems.join('\n  '));
    }
    const missing = [];
    if (c.STORAGE_PROVIDER === 'b2') {
        if (!c.B2_KEY_ID)
            missing.push('B2_KEY_ID');
        if (!c.B2_APPLICATION_KEY)
            missing.push('B2_APPLICATION_KEY');
        if (!c.B2_ENDPOINT)
            missing.push('B2_ENDPOINT');
    }
    if (c.EMAIL_PROVIDER === 'resend' && !c.RESEND_API_KEY)
        missing.push('RESEND_API_KEY');
    if (c.SMS_PROVIDER === 'telnyx') {
        if (!c.TELNYX_API_KEY)
            missing.push('TELNYX_API_KEY');
        if (!c.TELNYX_FROM_NUMBER && !c.TELNYX_MESSAGING_PROFILE_ID)
            missing.push('TELNYX_FROM_NUMBER or TELNYX_MESSAGING_PROFILE_ID');
    }
    if (missing.length)
        throw new Error(`Missing required configuration for the selected providers: ${missing.join(', ')}`);
    if (c.KMS_PROVIDER === 'local' && !c.LOCAL_KMS_MASTER_KEY)
        throw new Error('LOCAL_KMS_MASTER_KEY is required for the local KMS provider (dev only)');
    return c;
}
exports.CONFIG = Symbol('APP_CONFIG');
//# sourceMappingURL=config.js.map