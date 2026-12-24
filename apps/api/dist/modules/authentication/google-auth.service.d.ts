import Redis from 'ioredis';
import { AppConfig } from '../../config/config';
import type { RequestMeta } from '../../common/types';
import { AuthService } from './auth.service';
/**
 * "Continue with Google" — OpenID Connect authorization-code flow with PKCE, run entirely on the server.
 * Google only proves ownership of an e-mail address (the FIRST factor). Everything after that — lockout, risk checks, mandatory MFA for
 * staff, MFA for customers who enabled it, session issuing — is the same code path as a password sign-in (AuthService.loginWithGoogle).
 * Staff accounts are never created here: only a pre-provisioned STAFF user can sign in this way, and they still pass MFA.
 */
export declare class GoogleAuthService {
    private readonly auth;
    private readonly redis;
    private readonly cfg;
    constructor(auth: AuthService, redis: Redis, cfg: AppConfig);
    get enabled(): boolean;
    /** Register EXACTLY this URL as an "Authorized redirect URI" in the Google Cloud console. */
    get redirectUri(): string;
    /** Deep links are honoured only inside our own two areas. */
    private safeNext;
    begin(next?: string): Promise<{
        state: string;
        url: string;
    }>;
    complete(q: {
        code?: string;
        state?: string;
        error?: string;
    }, cookieState: string | undefined, meta: RequestMeta): Promise<{
        next: string | undefined;
        result: {
            status: "OK";
            session: {
                token: string;
                csrf: string;
                expiresAt: Date;
            };
            user: {
                id: string;
                type: string;
            };
        } | {
            status: "MFA_REQUIRED";
            challengeId: string;
            methods: string[];
        } | {
            status: "MFA_ENROLLMENT_REQUIRED";
            enrollmentToken: string;
        };
        audience: import("./session.service").Audience;
        created: boolean;
    }>;
    /** Park "what happens next" (MFA challenge / enrolment) so the browser can resume it without secrets in the URL. */
    park(value: unknown): Promise<string>;
    takeParked(id?: string): Promise<any>;
}
