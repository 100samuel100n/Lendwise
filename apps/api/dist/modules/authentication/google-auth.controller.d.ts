import type { Request, Response } from 'express';
import { AppConfig } from '../../config/config';
import type { RequestMeta } from '../../common/types';
import { GoogleAuthService } from './google-auth.service';
import { SessionService } from './session.service';
export declare class GoogleAuthController {
    private readonly google;
    private readonly sessions;
    private readonly cfg;
    constructor(google: GoogleAuthService, sessions: SessionService, cfg: AppConfig);
    private cookie;
    /**
     * Land on our own origin with a 200 page that redirects, instead of a 302. After a cross-site hop the browser treats a 302 chain as
     * cross-site and withholds our SameSite=Strict session cookies from the next request; a navigation started by OUR page is same-site.
     */
    private bounce;
    config(): {
        enabled: boolean;
    };
    start(next: string | undefined, res: Response): Promise<void>;
    callback(q: {
        code?: string;
        state?: string;
        error?: string;
    }, req: Request, res: Response, meta: RequestMeta): Promise<void>;
    /** One-time read of the parked MFA/enrolment step. */
    pending(req: Request, res: Response): Promise<any>;
}
