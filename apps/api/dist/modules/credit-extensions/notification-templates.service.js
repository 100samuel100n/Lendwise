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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationTemplatesService = void 0;
const common_1 = require("@nestjs/common");
const handlebars_1 = __importDefault(require("handlebars"));
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const notification_service_1 = require("../notifications/notification.service");
const http_1 = require("../../common/http");
/** Placeholders a template may use. Everything else (balances, account numbers, names…) is rejected: messages must never carry sensitive detail. */
const ALLOWED_VARS = new Set(['brand', 'code', 'link', 'reference', 'dueDate', 'expiry', 'effective', 'what']);
const CODE_ONLY = new Set(['code', 'link']); // only for events flagged `security`
/** Maker-checker management of the e-mail/SMS/in-app wording that overrides the built-in generic defaults. */
let NotificationTemplatesService = class NotificationTemplatesService {
    prisma;
    audit;
    policy;
    notify;
    constructor(prisma, audit, policy, notify) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
        this.notify = notify;
    }
    catalogue(auth) { this.policy.assert(auth, 'template:read'); return this.notify.events(); }
    list(auth, q) {
        this.policy.assert(auth, 'template:read');
        return this.prisma.notificationTemplate.findMany({ where: { ...(q.event ? { event: q.event } : {}), ...(q.status ? { status: q.status } : {}) }, orderBy: [{ event: 'asc' }, { channel: 'asc' }, { version: 'desc' }], take: 300 });
    }
    /** Static checks on the template text: it parses, and uses only allowed placeholders (code/link only on security events). */
    validate(event, text, subject) {
        const def = this.notify.events().find((e) => e.event === event);
        if (!def)
            throw new http_1.DomainError('UNKNOWN_EVENT', 'Unknown event', 422);
        const problems = [];
        for (const t of [text, subject ?? '']) {
            let ast;
            try {
                ast = handlebars_1.default.parse(t);
            }
            catch (e) {
                throw new http_1.DomainError('TEMPLATE_SYNTAX', `Template syntax error: ${e.message.split('\n')[0]}`, 422);
            }
            const walk = (n) => { if (!n)
                return; if (n.type === 'MustacheStatement' && n.path?.original) {
                const v = String(n.path.original);
                if (!ALLOWED_VARS.has(v))
                    problems.push(`{{${v}}} is not an allowed placeholder`);
                else if (CODE_ONLY.has(v) && !def.security)
                    problems.push(`{{${v}}} is only allowed on security messages`);
            } (n.body ?? []).forEach(walk); };
            walk(ast);
        }
        if (/\{\{\{/.test(text))
            problems.push('Unescaped {{{ }}} output is not allowed');
        if (problems.length)
            throw new http_1.DomainError('TEMPLATE_UNSAFE', problems.join('; '), 422, { problems });
    }
    async create(auth, meta, d) {
        this.policy.assert(auth, 'template:write');
        this.validate(d.event, d.body, d.subject);
        if (d.channel === 'SMS' && d.body.length > 320)
            throw new http_1.DomainError('SMS_TOO_LONG', 'SMS text should be 320 characters or fewer', 422);
        const country = d.country ? d.country.toUpperCase() : null;
        const last = await this.prisma.notificationTemplate.findFirst({ where: { event: d.event, channel: d.channel, country, language: d.language }, orderBy: { version: 'desc' } });
        const t = await this.prisma.notificationTemplate.create({ data: { event: d.event, channel: d.channel, country, language: d.language, version: (last?.version ?? 0) + 1, subject: d.subject, body: d.body, createdBy: auth.user.id } });
        await this.audit.record({ event: 'NOTIFICATION_TEMPLATE_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'notification_template', resourceId: t.id, action: 'CREATE', details: { event: d.event, channel: d.channel, version: t.version } });
        return t;
    }
    async submit(auth, meta, id) {
        this.policy.assert(auth, 'template:write');
        const t = await this.get(id);
        if (t.status !== 'DRAFT')
            throw new http_1.DomainError('BAD_STATE', 'Only drafts can be submitted for review', 422);
        await this.prisma.notificationTemplate.update({ where: { id }, data: { status: 'IN_REVIEW' } });
        await this.audit.record({ event: 'NOTIFICATION_TEMPLATE_SUBMITTED', ...this.audit.fromAuth(auth, meta), resource: 'notification_template', resourceId: id, action: 'UPDATE' });
        return { ok: true };
    }
    async approve(auth, meta, id) {
        this.policy.assert(auth, 'template:approve');
        const t = await this.get(id);
        if (t.status !== 'IN_REVIEW')
            throw new http_1.DomainError('BAD_STATE', 'Only templates in review can be approved', 422);
        if (t.createdBy === auth.user.id)
            throw (0, http_1.forbidden)('A different person must approve this template', 'FOUR_EYES');
        this.validate(t.event, t.body, t.subject);
        await this.prisma.$transaction([
            // the newly approved version supersedes earlier approved ones for the same event/channel/country/language
            this.prisma.notificationTemplate.updateMany({ where: { event: t.event, channel: t.channel, country: t.country, language: t.language, status: 'APPROVED' }, data: { status: 'RETIRED' } }),
            this.prisma.notificationTemplate.update({ where: { id }, data: { status: 'APPROVED', approvedBy: auth.user.id, approvedAt: new Date() } }),
        ]);
        await this.audit.record({ event: 'NOTIFICATION_TEMPLATE_APPROVED', ...this.audit.fromAuth(auth, meta), resource: 'notification_template', resourceId: id, action: 'UPDATE' });
        return { ok: true };
    }
    async retire(auth, meta, id) {
        this.policy.assert(auth, 'template:approve');
        await this.get(id);
        await this.prisma.notificationTemplate.update({ where: { id }, data: { status: 'RETIRED' } });
        await this.audit.record({ event: 'NOTIFICATION_TEMPLATE_RETIRED', ...this.audit.fromAuth(auth, meta), resource: 'notification_template', resourceId: id, action: 'UPDATE' });
        return { ok: true };
    }
    preview(auth, d) {
        this.policy.assert(auth, 'template:read');
        this.validate(d.event, d.body, d.subject);
        return { subject: d.subject ? this.notify.preview(d.subject) : null, body: this.notify.preview(d.body) };
    }
    async get(id) { const t = await this.prisma.notificationTemplate.findUnique({ where: { id } }); if (!t)
        throw (0, http_1.notFound)('Template'); return t; }
};
exports.NotificationTemplatesService = NotificationTemplatesService;
exports.NotificationTemplatesService = NotificationTemplatesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, notification_service_1.NotificationService])
], NotificationTemplatesService);
//# sourceMappingURL=notification-templates.service.js.map