import { TwoPersonService } from './two-person.service';
import type { AuthContext } from '../../common/types';
export declare class AuthorizationController {
    private readonly twoPerson;
    constructor(twoPerson: TwoPersonService);
    pending(auth: AuthContext): Promise<{
        status: import(".prisma/client").$Enums.TwoPersonStatus;
        id: string;
        createdAt: Date;
        expiresAt: Date;
        payload: import("@prisma/client/runtime/library").JsonValue;
        resourceId: string;
        action: string;
        resourceType: string;
        requesterId: string;
        payloadHash: string;
        approverId: string | null;
        decidedAt: Date | null;
        comment: string | null;
        consumedAt: Date | null;
    }[]>;
    decide(id: string, body: {
        approve: boolean;
        comment?: string;
    }, auth: AuthContext): Promise<{
        status: import(".prisma/client").$Enums.TwoPersonStatus;
        id: string;
        createdAt: Date;
        expiresAt: Date;
        payload: import("@prisma/client/runtime/library").JsonValue;
        resourceId: string;
        action: string;
        resourceType: string;
        requesterId: string;
        payloadHash: string;
        approverId: string | null;
        decidedAt: Date | null;
        comment: string | null;
        consumedAt: Date | null;
    }>;
    roles(): {
        role: string;
        description: any;
        permissions: any;
    }[];
}
