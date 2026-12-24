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
exports.BadRequestException = exports.iso = exports.toDate = exports.today = exports.dec = exports.num = exports.AllExceptionsFilter = exports.z$ = exports.ZodPipe = exports.conflict = exports.forbidden = exports.notFound = exports.DomainError = void 0;
exports.pageParams = pageParams;
exports.bi = bi;
const common_1 = require("@nestjs/common");
Object.defineProperty(exports, "BadRequestException", { enumerable: true, get: function () { return common_1.BadRequestException; } });
const zod_1 = require("zod");
class DomainError extends common_1.HttpException {
    code;
    extra;
    constructor(code, message, status = common_1.HttpStatus.UNPROCESSABLE_ENTITY, extra) {
        super({ code, message, ...extra }, status);
        this.code = code;
        this.extra = extra;
    }
}
exports.DomainError = DomainError;
const notFound = (what) => new DomainError('NOT_FOUND', `${what} not found`, 404);
exports.notFound = notFound;
const forbidden = (msg = 'You do not have permission to perform this action', code = 'FORBIDDEN') => new DomainError(code, msg, 403);
exports.forbidden = forbidden;
const conflict = (code, msg) => new DomainError(code, msg, 409);
exports.conflict = conflict;
let ZodPipe = class ZodPipe {
    schema;
    constructor(schema) {
        this.schema = schema;
    }
    transform(value) {
        const r = this.schema.safeParse(value);
        if (!r.success)
            throw new DomainError('VALIDATION_FAILED', 'Some fields are invalid', 422, { fields: flatten(r.error) });
        return r.data;
    }
};
exports.ZodPipe = ZodPipe;
exports.ZodPipe = ZodPipe = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [Object])
], ZodPipe);
const z$ = (s) => new ZodPipe(s);
exports.z$ = z$;
function flatten(e) {
    return e.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
}
/** Uniform error envelope. Never leaks stack traces, SQL or internal identifiers. */
let AllExceptionsFilter = class AllExceptionsFilter {
    log = new common_1.Logger('Errors');
    catch(ex, host) {
        const ctx = host.switchToHttp();
        const res = ctx.getResponse();
        const req = ctx.getRequest();
        let status = 500;
        let body = { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' };
        if (ex instanceof common_1.HttpException) {
            status = ex.getStatus();
            const r = ex.getResponse();
            body = typeof r === 'string' ? { code: 'ERROR', message: r } : { ...r };
            if (status === 429)
                body = { code: 'RATE_LIMITED', message: 'Too many requests. Please wait and try again.' };
        }
        else if (ex instanceof zod_1.ZodError) {
            status = 422;
            body = { code: 'VALIDATION_FAILED', message: 'Some fields are invalid', fields: flatten(ex) };
        }
        else {
            this.log.error(`[${req.requestId}] ${ex?.message}`, ex?.stack);
            try {
                require('@sentry/node').captureException(ex, { tags: { requestId: req.requestId } });
            }
            catch { /* sentry optional */ }
        }
        delete body.statusCode;
        res.status(status).json({ error: { ...body, requestId: req.requestId } });
    }
};
exports.AllExceptionsFilter = AllExceptionsFilter;
exports.AllExceptionsFilter = AllExceptionsFilter = __decorate([
    (0, common_1.Catch)()
], AllExceptionsFilter);
function pageParams(q, max = 100) {
    const take = Math.min(Math.max(Number(q.limit) || 25, 1), max);
    const page = Math.max(Number(q.page) || 1, 1);
    return { take, skip: (page - 1) * take, page };
}
function bi(v) {
    return BigInt(v ?? 0);
}
const num = (v) => Number(v ?? 0);
exports.num = num;
const dec = (v) => (v === null || v === undefined ? 0 : typeof v === 'object' ? v.toNumber() : Number(v));
exports.dec = dec;
const today = () => new Date().toISOString().slice(0, 10);
exports.today = today;
const toDate = (iso) => new Date(iso + 'T00:00:00.000Z');
exports.toDate = toDate;
const iso = (d) => (d ? d.toISOString().slice(0, 10) : null);
exports.iso = iso;
//# sourceMappingURL=http.js.map