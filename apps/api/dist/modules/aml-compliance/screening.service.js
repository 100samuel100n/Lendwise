"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScreeningService = void 0;
const common_1 = require("@nestjs/common");
const sync_1 = require("csv-parse/sync");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const http_1 = require("../../common/http");
const envelope_1 = require("../../infrastructure/encryption/envelope");
/**
 * Screening engine (own implementation over locally loaded official lists).
 * - normalises names (diacritics, transliteration folding), fuzzy-matches with Jaro-Winkler + token logic,
 *   corroborates with DOB / country, and raises ALERTS for human review.
 * - A hit is NEVER an automatic rejection and is never disclosed to the customer ("tipping-off" avoidance):
 *   applications are routed to compliance holds; the customer sees a neutral "under review".
 * Lists must be loaded from official publications on a schedule by the compliance team; list freshness is monitored.
 */
let ScreeningService = class ScreeningService {
    prisma;
    audit;
    constructor(prisma, audit) {
        this.prisma = prisma;
        this.audit = audit;
    }
    async screen(a) {
        const listTypes = a.listTypes ?? ['SANCTIONS', 'PEP', 'ADVERSE_MEDIA', 'INTERNAL_BLOCK'];
        const results = [];
        const q = (0, engine_1.normalizeName)(a.name);
        const tokens = q.split(' ').filter((t) => t.length > 2);
        for (const lt of listTypes) {
            // candidate retrieval: any normalized name sharing a token (index-assisted), then precise fuzzy scoring in memory
            const candidates = tokens.length
                ? await this.prisma.watchlistEntry.findMany({ where: { active: true, source: { listType: lt, active: true }, OR: tokens.map((t) => ({ normalizedNames: { hasSome: [t] } })).concat([{ normalizedNames: { hasSome: [q] } }]) }, take: 2000 })
                : [];
            const fuzzy = q ? await this.fuzzyCandidates(lt, q) : [];
            const all = [...new Map([...candidates, ...fuzzy].map((e) => [e.id, e])).values()];
            const matches = all
                .map((e) => ({ entry: e, m: (0, engine_1.screenSubject)({ name: a.name, dateOfBirth: a.dateOfBirth, countries: a.countries }, { names: e.names, dateOfBirth: e.dateOfBirth ?? undefined, countries: e.countries }) }))
                .filter((x) => x.m.strength !== 'NONE')
                .sort((x, y) => y.m.score - x.m.score)
                .slice(0, 10);
            const highest = matches[0]?.m.score ?? 0;
            const status = matches.some((x) => x.m.strength === 'STRONG' || x.m.strength === 'POSSIBLE') ? 'ALERT' : 'NO_MATCH';
            const row = await this.prisma.screeningResult.create({
                data: { subjectType: a.subjectType, subjectId: a.subjectId, applicationId: a.applicationId, listType: lt, queryName: a.name, highestScore: highest, status: status, matches: matches.map((x) => ({ entryId: x.entry.id, externalRef: x.entry.externalRef, listedName: x.m.bestName, score: x.m.score, strength: x.m.strength, dob: x.m.dob, country: x.m.country, programs: x.entry.programs })) },
            });
            results.push(row);
        }
        return results;
    }
    /**
     * Fuzzy candidate retrieval with pg_trgm (installed by prisma/sql/hardening.sql): catches typos/transliterations that exact
     * token overlap misses. Precise scoring (Jaro-Winkler + DOB/country corroboration) is then done in the engine.
     * For very large lists, materialise a (entryId, name) table with a GIN trigram index.
     */
    async fuzzyCandidates(lt, q) {
        const ids = await this.prisma.$queryRaw `
      SELECT e."id" FROM "WatchlistEntry" e JOIN "WatchlistSource" s ON s."id" = e."sourceId"
      WHERE e."active" AND s."active" AND s."listType"::text = ${lt}
        AND EXISTS (SELECT 1 FROM unnest(e."normalizedNames") n WHERE n % ${q})
      LIMIT 2000`;
        return ids.length ? this.prisma.watchlistEntry.findMany({ where: { id: { in: ids.map((r) => r.id) } } }) : [];
    }
    async resolve(auth, meta, id, resolution, note) {
        const r = await this.prisma.screeningResult.findUnique({ where: { id } });
        if (!r)
            throw (0, http_1.notFound)('Screening result');
        if (r.status !== 'ALERT')
            throw new http_1.DomainError('INVALID_STATE', 'Only open alerts can be resolved', 409);
        if (note.length < 10)
            throw new http_1.DomainError('RATIONALE_REQUIRED', 'Record your rationale', 422);
        await this.prisma.screeningResult.update({ where: { id }, data: { status: resolution, reviewedBy: auth.user.id, reviewedAt: new Date(), resolution: note } });
        if (resolution !== 'CLEARED') {
            await this.prisma.complianceCase.create({ data: { reference: (0, envelope_1.referenceCode)('CMP'), type: r.listType === 'PEP' ? 'PEP' : 'SANCTIONS', priority: resolution === 'CONFIRMED' ? 1 : 2, applicationId: r.applicationId, customerId: r.subjectId, summary: `Screening alert ${resolution.toLowerCase()} (${r.listType})`, openedBy: auth.user.id, assignedToId: auth.user.id, status: resolution === 'ESCALATED' ? 'ESCALATED' : 'IN_REVIEW' } });
        }
        await this.audit.record({ event: 'SCREENING_ALERT_RESOLVED', ...this.audit.fromAuth(auth, meta), customerId: r.subjectType === 'CUSTOMER' ? r.subjectId : null, resource: 'screening_result', resourceId: id, action: 'DECIDE', details: { resolution, listType: r.listType } });
    }
    alerts(q) {
        return this.prisma.screeningResult.findMany({ where: { status: q.status ?? 'ALERT', ...(q.listType ? { listType: q.listType } : {}) }, orderBy: [{ highestScore: 'desc' }, { createdAt: 'asc' }], take: q.take, skip: q.skip });
    }
    // ---------- list management ----------
    async importList(auth, meta, a) {
        const entries = a.format === 'JSON' ? this.parseJson(a.content) : a.format === 'OFAC_SDN_CSV' ? this.parseSdn(a.content) : this.parseSimple(a.content);
        if (!entries.length)
            throw new http_1.DomainError('EMPTY_LIST', 'No entries parsed from the file', 422);
        if (a.replaceExisting)
            await this.prisma.watchlistSource.updateMany({ where: { name: a.name, active: true }, data: { active: false } });
        const src = await this.prisma.watchlistSource.create({ data: { name: a.name, listType: a.listType, authority: a.authority, version: a.version, entryCount: entries.length, loadedBy: auth.user.id } });
        for (let i = 0; i < entries.length; i += 1000) {
            await this.prisma.watchlistEntry.createMany({ data: entries.slice(i, i + 1000).map((e) => ({ sourceId: src.id, externalRef: e.ref, entityType: e.type, names: e.names, normalizedNames: [...new Set(e.names.flatMap((n) => [(0, engine_1.normalizeName)(n), ...(0, engine_1.normalizeName)(n).split(' ').filter((t) => t.length > 2)]))], dateOfBirth: e.dob, countries: e.countries, programs: e.programs, remarks: e.remarks })) });
        }
        await this.audit.record({ event: 'WATCHLIST_IMPORTED', ...this.audit.fromAuth(auth, meta), resource: 'watchlist_source', resourceId: src.id, action: 'CREATE', details: { name: a.name, entries: entries.length, version: a.version } });
        return { sourceId: src.id, entries: entries.length };
    }
    async listSources() {
        const rows = await this.prisma.watchlistSource.findMany({ orderBy: { loadedAt: 'desc' }, take: 50 });
        return rows.map((r) => ({ ...r, ageDays: Math.floor((Date.now() - r.loadedAt.getTime()) / 86_400_000), stale: Date.now() - r.loadedAt.getTime() > 2 * 86_400_000 }));
    }
    parseSimple(csv) {
        // columns: ref,names(pipe-separated),dob,countries(pipe),programs(pipe),type,remarks
        const rows = (0, sync_1.parse)(csv, { columns: true, skip_empty_lines: true, trim: true });
        return rows.map((r) => ({ ref: r.ref, names: (r.names ?? '').split('|').filter(Boolean), dob: r.dob || undefined, countries: (r.countries ?? '').split('|').filter(Boolean), programs: (r.programs ?? '').split('|').filter(Boolean), type: r.type || 'PERSON', remarks: r.remarks }));
    }
    parseJson(s) {
        return JSON.parse(s).map((r) => ({ ref: r.ref, names: r.names ?? [], dob: r.dob, countries: r.countries ?? [], programs: r.programs ?? [], type: r.type ?? 'PERSON', remarks: r.remarks }));
    }
    /** OFAC SDN.CSV (no header): ent_num, SDN_Name, SDN_Type, Program, Title, Call_Sign, Vess_type, Tonnage, GRT, Vess_flag, Vess_owner, Remarks */
    parseSdn(csv) {
        const rows = (0, sync_1.parse)(csv, { skip_empty_lines: true, relax_column_count: true, relax_quotes: true });
        return rows.map((r) => {
            const name = (r[1] ?? '').trim();
            const [last, ...rest] = name.split(',');
            const natural = rest.length ? `${rest.join(' ').trim()} ${last.trim()}` : name;
            const remarks = r[11] ?? '';
            const dob = /DOB (\d{1,2}) (\w{3}) (\d{4})/.exec(remarks);
            const months = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
            return { ref: r[0], names: [...new Set([name, natural])], dob: dob ? `${dob[3]}-${months[dob[2]] ?? '01'}-${dob[1].padStart(2, '0')}` : /DOB (\d{4})/.exec(remarks)?.[1], countries: [], programs: (r[3] ?? '').split(';').map((x) => x.trim()).filter(Boolean), type: (r[2] ?? '').trim() === 'individual' ? 'PERSON' : 'ENTITY', remarks };
        });
    }
};
exports.ScreeningService = ScreeningService;
exports.ScreeningService = ScreeningService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService])
], ScreeningService);
//# sourceMappingURL=screening.service.js.map