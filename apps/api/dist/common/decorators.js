"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Meta = exports.Auth = exports.StepUp = exports.AnyPermission = exports.Permissions = exports.Audience = exports.Public = exports.STEP_UP = exports.ANY_PERMS = exports.PERMS = exports.AUDIENCE = exports.IS_PUBLIC = void 0;
const geo_1 = require("./geo");
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
exports.IS_PUBLIC = 'isPublic';
exports.AUDIENCE = 'audience';
exports.PERMS = 'perms';
exports.ANY_PERMS = 'anyPerms';
exports.STEP_UP = 'stepUp';
const Public = () => (0, common_1.SetMetadata)(exports.IS_PUBLIC, true);
exports.Public = Public;
const Audience = (a) => (0, common_1.SetMetadata)(exports.AUDIENCE, a);
exports.Audience = Audience;
const Permissions = (...p) => (0, common_1.SetMetadata)(exports.PERMS, p);
exports.Permissions = Permissions;
const AnyPermission = (...p) => (0, common_1.SetMetadata)(exports.ANY_PERMS, p);
exports.AnyPermission = AnyPermission;
/** Require a recent strong re-authentication (MFA/passkey/OTP) for this action. */
const StepUp = (maxAgeSec) => (0, common_1.SetMetadata)(exports.STEP_UP, maxAgeSec ?? true);
exports.StepUp = StepUp;
exports.Auth = (0, common_1.createParamDecorator)((_d, ctx) => {
    const req = ctx.switchToHttp().getRequest();
    if (!req.auth)
        throw new Error('Auth context missing');
    return req.auth;
});
exports.Meta = (0, common_1.createParamDecorator)((_d, ctx) => {
    const req = ctx.switchToHttp().getRequest();
    const ua = req.headers['user-agent'] ?? null;
    const devId = req.headers['x-device-id'] ?? '';
    const ip0 = (0, geo_1.clientIp)(req);
    const geo0 = (0, geo_1.geoFor)(req, ip0);
    return {
        ip: ip0,
        userAgent: ua ? ua.slice(0, 300) : null,
        deviceHash: devId ? (0, node_crypto_1.createHash)('sha256').update(devId).digest('hex').slice(0, 32) : null,
        geoCountry: geo0.country,
        geo: geo0,
        clientTimezone: req.headers['x-client-tz']?.slice(0, 64) ?? null,
        clientLanguage: req.headers['x-client-lang']?.slice(0, 35) ?? null,
        requestId: req.requestId ?? '',
    };
});
//# sourceMappingURL=decorators.js.map