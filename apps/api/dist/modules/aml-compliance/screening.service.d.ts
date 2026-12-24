import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { AuthContext, RequestMeta } from '../../common/types';
type ListType = 'SANCTIONS' | 'PEP' | 'ADVERSE_MEDIA' | 'INTERNAL_BLOCK';
/**
 * Screening engine (own implementation over locally loaded official lists).
 * - normalises names (diacritics, transliteration folding), fuzzy-matches with Jaro-Winkler + token logic,
 *   corroborates with DOB / country, and raises ALERTS for human review.
 * - A hit is NEVER an automatic rejection and is never disclosed to the customer ("tipping-off" avoidance):
 *   applications are routed to compliance holds; the customer sees a neutral "under review".
 * Lists must be loaded from official publications on a schedule by the compliance team; list freshness is monitored.
 */
export declare class ScreeningService {
    private readonly prisma;
    private readonly audit;
    constructor(prisma: PrismaService, audit: AuditService);
    screen(a: {
        subjectType: 'CUSTOMER' | 'BUSINESS' | 'BENEFICIAL_OWNER' | 'GUARANTOR';
        subjectId: string;
        applicationId?: string;
        name: string;
        dateOfBirth?: string;
        countries?: string[];
        listTypes?: ListType[];
    }): Promise<any[]>;
    /**
     * Fuzzy candidate retrieval with pg_trgm (installed by prisma/sql/hardening.sql): catches typos/transliterations that exact
     * token overlap misses. Precise scoring (Jaro-Winkler + DOB/country corroboration) is then done in the engine.
     * For very large lists, materialise a (entryId, name) table with a GIN trigram index.
     */
    private fuzzyCandidates;
    resolve(auth: AuthContext, meta: RequestMeta, id: string, resolution: 'CLEARED' | 'CONFIRMED' | 'ESCALATED', note: string): Promise<void>;
    alerts(q: {
        status?: string;
        listType?: string;
        take: number;
        skip: number;
    }): import(".prisma/client").Prisma.PrismaPromise<{
        status: import(".prisma/client").$Enums.ScreeningStatus;
        id: string;
        createdAt: Date;
        reviewedBy: string | null;
        reviewedAt: Date | null;
        applicationId: string | null;
        listType: import(".prisma/client").$Enums.ListType;
        subjectType: string;
        subjectId: string;
        queryName: string;
        matches: import("@prisma/client/runtime/library").JsonValue;
        highestScore: import("@prisma/client/runtime/library").Decimal;
        resolution: string | null;
    }[]>;
    importList(auth: AuthContext, meta: RequestMeta, a: {
        name: string;
        listType: ListType;
        authority?: string;
        version?: string;
        format: 'SIMPLE_CSV' | 'OFAC_SDN_CSV' | 'JSON';
        content: string;
        replaceExisting?: boolean;
    }): Promise<{
        sourceId: string;
        entries: number;
    }>;
    listSources(): Promise<{
        ageDays: number;
        stale: boolean;
        name: string;
        id: string;
        active: boolean;
        version: string | null;
        authority: string | null;
        listType: import(".prisma/client").$Enums.ListType;
        entryCount: number;
        loadedAt: Date;
        loadedBy: string | null;
    }[]>;
    private parseSimple;
    private parseJson;
    /** OFAC SDN.CSV (no header): ent_num, SDN_Name, SDN_Type, Program, Title, Call_Sign, Vess_type, Tonnage, GRT, Vess_flag, Vess_owner, Remarks */
    private parseSdn;
}
export {};
