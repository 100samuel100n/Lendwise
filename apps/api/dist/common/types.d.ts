import type { Request } from 'express';
import type { Permission, StaffRole } from '@lending/shared';
export interface AuthContext {
    user: {
        id: string;
        type: 'CUSTOMER' | 'STAFF';
        email: string;
        country: string | null;
    };
    session: {
        id: string;
        mfaVerifiedAt: Date | null;
        stepUpAt: Date | null;
        breakGlass: boolean;
        ip: string | null;
        deviceHash: string | null;
    };
    roles: StaffRole[];
    permissions: Set<Permission>;
    staff?: {
        countries: string[];
        specialisms: string[];
        fullName: string;
    };
    customerId?: string;
}
export interface AuthedRequest extends Request {
    auth?: AuthContext;
    requestId?: string;
}
export interface RequestMeta {
    ip: string | null;
    userAgent: string | null;
    deviceHash: string | null;
    geoCountry: string | null;
    geo?: import('./geo').GeoInfo | null;
    clientTimezone?: string | null;
    clientLanguage?: string | null;
    requestId: string;
}
export type Tx = import('@prisma/client').Prisma.TransactionClient;
